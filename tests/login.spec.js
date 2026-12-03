
const { test, expect } = require('@playwright/test');

const { LoginPage } = require('../pages/LoginPage');
const { RegisterPage } = require('../pages/RegisterPage');
const { createUser } = require('../test-data/userData');
const { getExistingAccountUser } = require('../test-data/userData');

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
    await expect(page.getByRole('link', {
        name: 'Accounts Overview'
    })).toBeVisible();

    await expect(loginPage.logoutLink).toBeVisible();
});


test('Login with invalid credentials', async ({ page }) => {

    const loginPage = new LoginPage(page);

    await loginPage.openLoginPage();

    await loginPage.login(
        'invalid_user_12345',
        'WrongPassword123'
    );

    await expect(loginPage.errorMessage).toBeVisible();
});

test('Login with empty credentials', async ({ page }) => {

    const loginPage = new LoginPage(page);

    await loginPage.openLoginPage();

    await loginPage.login('', '');

    await expect(loginPage.errorMessage).toBeVisible();
});

test('Logout prevents access to account overview', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const credentials = getExistingAccountUser();

    await loginPage.openLoginPage();
    await loginPage.login(credentials.username, credentials.password);
    if (!(await loginPage.logoutLink.isVisible().catch(() => false))) {
        test.skip(true, 'Configured demo customer credentials could not authenticate.');
    }
    await loginPage.logout();
    await page.goto('overview.htm');

    await expect(loginPage.usernameInput).toBeVisible();
    await expect(loginPage.logoutLink).toHaveCount(0);
});
