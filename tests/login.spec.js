
const { test, expect } = require('@playwright/test');

const { LoginPage } = require('../pages/LoginPage');
const { RegisterPage } = require('../pages/RegisterPage');
const { createUser } = require('../test-data/userData');

test('Login with valid registered credentials', async ({ page }) => {

    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);

    const user = createUser();

    // Create a user for this test
    await loginPage.openLoginPage();
    await loginPage.openRegistration();

    await registerPage.register(user);

    await expect(registerPage.resultPanel)
        .toContainText('Your account was created successfully.');

    // Logout
    await loginPage.logout();

    // Login using the same credentials
    await loginPage.openLoginPage();
    await loginPage.login(user.username, user.password);

    // Validate successful login
    await expect(page.getByRole('heading', { name: 'Accounts Overview' })).toBeVisible();

    await expect(loginPage.logoutLink).toBeVisible();
});


test('Login with invalid credentials', async ({ page }) => {

    const loginPage = new LoginPage(page);

    await loginPage.openLoginPage();

    await loginPage.login(
        'invalid_user_12345',
        'WrongPassword123'
    );

    await expect(loginPage.errorMessage).toContainText('The username and password could not be verified.');
});

test('Login with empty credentials', async ({ page }) => {

    const loginPage = new LoginPage(page);

    await loginPage.openLoginPage();

    await loginPage.login('', '');

    await expect(loginPage.errorMessage).toContainText('Please enter a username and password.');
});

test('Login does not trim leading or trailing spaces on username', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);
    const user = createUser();

    await loginPage.openLoginPage();
    await loginPage.openRegistration();
    await registerPage.register(user);
    await expect(registerPage.resultPanel).toContainText('Your account was created successfully.');

    await loginPage.logout();
    await loginPage.openLoginPage();
    await loginPage.login(`  ${user.username}  `, user.password);

    await expect(loginPage.errorMessage).toContainText('The username and password could not be verified.');
    await expect(loginPage.logoutLink).toHaveCount(0);
});

test('Logout prevents direct access to protected pages and enforces session on reload after back navigation', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);
    const user = createUser();

    await loginPage.openLoginPage();
    await loginPage.openRegistration();
    await registerPage.register(user);
    await expect(registerPage.resultPanel).toContainText('Your account was created successfully.');

    await page.getByRole('link', { name: 'Accounts Overview', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Accounts Overview' })).toBeVisible();

    await loginPage.logout();

    for (const protectedPath of ['overview.htm', 'transfer.htm', 'billpay.htm']) {
        await page.goto(protectedPath);
        await expect(loginPage.usernameInput).toBeVisible();
        await expect(loginPage.logoutLink).toHaveCount(0);
    }

    // Navigating back to cached overview then reloading should require login again.
    await page.goto('overview.htm');
    await page.reload();
    await expect(loginPage.usernameInput).toBeVisible();
    await expect(loginPage.logoutLink).toHaveCount(0);
});
