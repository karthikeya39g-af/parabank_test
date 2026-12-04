const { test, expect } = require('@playwright/test');

const { LoginPage } = require('../pages/LoginPage');
const { RegisterPage } = require('../pages/RegisterPage');
const { createUser } = require('../test-data/userData');
const { attachScreenshot, knownDefect } = require('./helpers/financialSetup');

async function openRegistration(page) {
    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);
    await loginPage.openLoginPage();
    await loginPage.openRegistration();
    return { loginPage, registerPage };
}

test('REG-01 Register a new customer with valid details', async ({ page }) => {
    const { registerPage } = await openRegistration(page);
    const user = createUser();

    await registerPage.register(user);

    await expect(registerPage.resultPanel)
        .toContainText('Your account was created successfully.');

    await expect(page.getByRole('link', {
        name: 'Accounts Overview'
    })).toBeVisible();
});

test('REG-02 Registration rejects a username that already exists', async ({ page }) => {
    const { loginPage, registerPage } = await openRegistration(page);
    const user = createUser();

    await registerPage.fillRegistrationForm(user);
    await expect(registerPage.resultPanel).toContainText('Your account was created successfully.');

    await loginPage.logout();
    await loginPage.openRegistration();
    await registerPage.fillRegistrationForm(user);
    await expect(registerPage.validationMessage).toContainText('This username already exists');
});

test('REG-03 Registration shows validation for missing required details', async ({ page }) => {
    const { registerPage } = await openRegistration(page);
    await registerPage.registerButton.click();

    await expect(registerPage.validationMessage).toHaveCount(10);
    await expect(registerPage.resultPanel).toContainText('First name is required.');
    await expect(registerPage.resultPanel).toContainText('Password confirmation is required.');
});

test('REG-04 Registration rejects passwords that do not match', async ({ page }) => {
    const { registerPage } = await openRegistration(page);
    const user = createUser();
    await registerPage.fillRegistrationForm(user, user.password, 'DifferentPassword123');

    await expect(registerPage.validationMessage).toContainText('Passwords did not match');
});

test('REG-10 Registration supports a one-character first name', async ({ page }) => {
    const { registerPage } = await openRegistration(page);
    const user = createUser();
    user.firstName = 'A';

    await registerPage.register(user);

    await expect(registerPage.resultPanel)
        .toContainText('Your account was created successfully.');
    await expect(registerPage.resultPanel).toContainText(user.username);
});

test('REG-11 Registration succeeds when optional phone number is left blank', async ({ page }) => {
    const { registerPage } = await openRegistration(page);
    const user = createUser();
    user.phone = '';

    await registerPage.register(user);

    await expect(registerPage.resultPanel)
        .toContainText('Your account was created successfully.');
    await expect(registerPage.resultPanel).toContainText(user.username);
});

test('REG-12 A username registered with surrounding spaces can log in without them', async ({ page }) => {
    const { loginPage, registerPage } = await openRegistration(page);
    const user = createUser();
    const rawUsername = user.username;
    user.username = `  ${rawUsername}  `;

    await registerPage.register(user);
    await expect(registerPage.resultPanel).toContainText('Your account was created successfully.');

    await loginPage.logout();
    await loginPage.openLoginPage();
    await loginPage.login(rawUsername, user.password);
    await attachScreenshot(page, 'trimmed-username-login.png');

    // ParaBank saves the spaces as part of the username, so the trimmed name is rejected.
    knownDefect('DEF-14', 'username spaces are saved, so the trimmed username cannot log in');
    await expect(page.getByRole('heading', { name: 'Accounts Overview' })).toBeVisible();
});

// REG-13 to REG-22: each required field on its own.
const REQUIRED_FIELDS = [
    ['REG-13', 'firstName', 'First name is required.'],
    ['REG-14', 'lastName', 'Last name is required.'],
    ['REG-15', 'address', 'Address is required.'],
    ['REG-16', 'city', 'City is required.'],
    ['REG-17', 'state', 'State is required.'],
    ['REG-18', 'zipCode', 'Zip Code is required.'],
    ['REG-19', 'ssn', 'Social Security Number is required.'],
    ['REG-20', 'username', 'Username is required.'],
    ['REG-21', 'password', 'Password is required.'],
    ['REG-22', 'confirmPassword', 'Password confirmation is required.']
];

for (const [id, field, message] of REQUIRED_FIELDS) {
    test(`${id} Registration requires ${field} on its own`, async ({ page }) => {
        const { registerPage } = await openRegistration(page);
        const user = createUser();

        if (field === 'password') {
            await registerPage.fillRegistrationForm(user, '', user.password);
        } else if (field === 'confirmPassword') {
            await registerPage.fillRegistrationForm(user, user.password, '');
        } else {
            user[field] = '';
            await registerPage.register(user);
        }

        // Filter by text: an empty password can also raise a "did not match" message.
        await expect(registerPage.validationMessage.filter({ hasText: message })).toHaveCount(1);
        await expect(registerPage.resultPanel).not.toContainText('Your account was created successfully.');
    });
}

test('REG-23 Registration rejects required fields that contain only spaces', async ({ page }) => {
    const { registerPage } = await openRegistration(page);
    const user = createUser();
    user.firstName = '   ';
    user.lastName = '   ';
    user.address = '   ';

    await registerPage.register(user);
    await attachScreenshot(page);

    // ParaBank only checks that the field is not empty, so spaces pass.
    knownDefect('DEF-15', 'required registration fields accept spaces only');
    await expect(registerPage.resultPanel).not.toContainText('Your account was created successfully.');
});

for (const [id, field, value] of [
    ['REG-24', 'zipCode', 'ABCDE'],
    ['REG-25', 'phone', 'phone-text'],
    ['REG-26', 'ssn', 'ssn-text']
]) {
    test(`${id} Registration rejects letters in ${field}`, async ({ page }) => {
        const { registerPage } = await openRegistration(page);
        const user = createUser();
        user[field] = value;

        await registerPage.register(user);
        await attachScreenshot(page);

        knownDefect('DEF-12', `registration saves a non-numeric ${field}`);
        await expect(registerPage.resultPanel).not.toContainText('Your account was created successfully.');
    });
}

test('REG-27 Registration handles a 256-character first name without an internal error', async ({ page }) => {
    const { registerPage } = await openRegistration(page);
    const user = createUser();
    user.firstName = 'A'.repeat(256);

    await registerPage.register(user);

    await expect(registerPage.resultPanel).not.toContainText('An internal error has occurred');
    const created = await registerPage.resultPanel.innerText();
    const accepted = created.includes('Your account was created successfully.');
    const rejected = await registerPage.validationMessage.count() > 0;
    expect(accepted || rejected, 'The form should either save or show a validation message').toBe(true);
});

test('REG-28 Registration shows HTML in the name as plain text', async ({ page }) => {
    const { loginPage, registerPage } = await openRegistration(page);
    const user = createUser();
    user.firstName = '<b>QA</b>';

    await registerPage.register(user);
    await expect(registerPage.resultPanel).toContainText('Your account was created successfully.');

    // The welcome line should show the tags as text, not render them as bold.
    await expect(loginPage.welcomeText).toContainText('<b>QA</b>');
    await expect(loginPage.welcomeText.locator('b', { hasText: /^QA$/ })).toHaveCount(0);
});
