const { test, expect } = require('@playwright/test');

const { LoginPage } = require('../pages/LoginPage');
const { AccountsPage } = require('../pages/AccountsPage');
const { CustomerLookupPage } = require('../pages/CustomerLookupPage');
const { createUser } = require('../test-data/userData');
const { registerCustomer, attachScreenshot, knownDefect } = require('./helpers/financialSetup');

test('LOG-01 Login with valid registered credentials', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const user = await registerCustomer(page);

    await loginPage.logout();
    await loginPage.openLoginPage();
    await loginPage.login(user.username, user.password);

    await expect(new AccountsPage(page).heading).toBeVisible();
    await expect(loginPage.logoutLink).toBeVisible();
});

test('LOG-02 Login with invalid credentials', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.openLoginPage();
    await loginPage.login('invalid_user_12345', 'WrongPassword123');

    await expect(loginPage.errorMessage).toContainText('The username and password could not be verified.');
});

test('LOG-03 Login with empty credentials', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.openLoginPage();
    await loginPage.login('', '');

    await expect(loginPage.errorMessage).toContainText('Please enter a username and password.');
});

test('LOG-04 Login does not trim leading or trailing spaces on username', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const user = await registerCustomer(page);

    await loginPage.logout();
    await loginPage.openLoginPage();
    await loginPage.login(`  ${user.username}  `, user.password);

    await expect(loginPage.errorMessage).toContainText('The username and password could not be verified.');
    await expect(loginPage.logoutLink).toHaveCount(0);
});

test('LOG-05 Logout prevents direct access to protected pages and requires login after reload', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const accountsPage = new AccountsPage(page);
    await registerCustomer(page);

    await accountsPage.overviewLink.click();
    await expect(accountsPage.heading).toBeVisible();

    await loginPage.logout();

    for (const protectedPath of ['overview.htm', 'transfer.htm', 'billpay.htm']) {
        await page.goto(protectedPath);
        await expect(loginPage.usernameInput).toBeVisible();
        await expect(loginPage.logoutLink).toHaveCount(0);
    }

    await page.goto('overview.htm');
    await page.reload();
    await expect(loginPage.usernameInput).toBeVisible();
    await expect(loginPage.logoutLink).toHaveCount(0);
});

for (const [id, label, makeCredentials, message] of [
    ['LOG-06', 'a wrong password', user => [user.username, 'WrongPass#1'], 'The username and password could not be verified.'],
    ['LOG-07', 'an empty password', user => [user.username, ''], 'Please enter a username and password.'],
    ['LOG-08', 'an empty username', user => ['', user.password], 'Please enter a username and password.']
]) {
    test(`${id} Login rejects ${label} for a registered customer`, async ({ page }) => {
        const loginPage = new LoginPage(page);
        const user = await registerCustomer(page);
        await loginPage.logout();

        await loginPage.openLoginPage();
        await loginPage.login(...makeCredentials(user));

        await expect(loginPage.errorMessage).toContainText(message);
        await expect(loginPage.logoutLink).toHaveCount(0);
    });
}

test('LOG-09 Login rejects the username typed in upper case', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const user = await registerCustomer(page);
    await loginPage.logout();

    await loginPage.openLoginPage();
    await loginPage.login(user.username.toUpperCase(), user.password);

    await expect(loginPage.errorMessage).toContainText('The username and password could not be verified.');
    await expect(loginPage.logoutLink).toHaveCount(0);
});

test('LOG-10 Login rejects an SQL injection string without an internal error', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.openLoginPage();
    await loginPage.login("' OR '1'='1", "' OR '1'='1");

    await expect(page.locator('#rightPanel')).not.toContainText('An internal error has occurred');
    await expect(loginPage.errorMessage).toContainText('The username and password could not be verified.');
    await expect(loginPage.logoutLink).toHaveCount(0);
});

test('LOG-11 Browser Back after logout does not show account data', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const accountsPage = new AccountsPage(page);
    await registerCustomer(page);
    await accountsPage.openAccountsOverview();
    await expect(accountsPage.accountRows.first()).toBeVisible();

    await loginPage.logout();
    await page.goBack();

    await expect(accountsPage.accountRows).toHaveCount(0);
    await page.reload();
    await expect(loginPage.logoutLink).toHaveCount(0);
});

test('LOG-12 Forgot login info finds a registered customer', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const lookupPage = new CustomerLookupPage(page);
    const user = await registerCustomer(page);
    await loginPage.logout();

    await loginPage.openForgotLogin();
    await lookupPage.lookup(user);

    await expect(lookupPage.resultPanel).toContainText('Your login information was located successfully.');
    await expect(lookupPage.resultPanel).toContainText(user.username);
});

test('LOG-13 Forgot login info rejects details that match no customer', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const lookupPage = new CustomerLookupPage(page);
    const stranger = createUser();

    await loginPage.openLoginPage();
    await loginPage.openForgotLogin();
    await lookupPage.lookup(stranger);

    await expect(lookupPage.errors).toContainText(['The customer information provided could not be found.']);
    await expect(loginPage.logoutLink).toHaveCount(0);
});

test('LOG-15 Forgot login info does not log in with a matching SSN but a different name and address', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const lookupPage = new CustomerLookupPage(page);
    const user = await registerCustomer(page);
    await loginPage.logout();

    const someoneElse = createUser();
    someoneElse.firstName = 'Other';
    someoneElse.lastName = 'Person';
    someoneElse.address = '9 Different Road';
    someoneElse.ssn = user.ssn;

    await loginPage.openForgotLogin();
    await lookupPage.lookup(someoneElse);
    await attachScreenshot(page);

    // ParaBank looks the customer up by SSN only and then shows the username and password.
    knownDefect('DEF-17', 'Forgot login info matches on SSN alone and reveals the password');
    await expect(lookupPage.resultPanel).not.toContainText(user.username);
    await expect(loginPage.logoutLink).toHaveCount(0);
});

test('LOG-14 Forgot login info requires every field', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const lookupPage = new CustomerLookupPage(page);

    await loginPage.openLoginPage();
    await loginPage.openForgotLogin();
    await lookupPage.findButton.click();

    for (const message of [
        'First name is required.',
        'Last name is required.',
        'Address is required.',
        'City is required.',
        'State is required.',
        'Zip Code is required.',
        'Social Security Number is required.'
    ]) {
        await expect(lookupPage.errors.filter({ hasText: message })).toHaveCount(1);
    }
});
