
const { test, expect } = require('@playwright/test');

const { LoginPage } = require('../pages/LoginPage');
const { RegisterPage } = require('../pages/RegisterPage');
const { createUser } = require('../test-data/userData');

test('Register a new customer with valid details', async ({ page }) => {

    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);

    const user = createUser();

    await loginPage.openLoginPage();

    await loginPage.openRegistration();

    await registerPage.register(user);

    await expect(registerPage.resultPanel)
        .toContainText('Your account was created successfully.');

    await expect(page.getByRole('link', {
        name: 'Accounts Overview'
    })).toBeVisible();
});

test('Registration rejects a username that already exists', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);
    const user = createUser();

    await loginPage.openLoginPage();
    await loginPage.openRegistration();
    await registerPage.fillRegistrationForm(user);
    await expect(registerPage.resultPanel).toContainText('Your account was created successfully.');

    await loginPage.logout();
    await loginPage.openRegistration();
    await registerPage.fillRegistrationForm(user);
    await expect(registerPage.validationMessage).toContainText('This username already exists');
});

test('Registration shows validation for missing required details', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);
    await loginPage.openLoginPage();
    await loginPage.openRegistration();
    await registerPage.registerButton.click();

    await expect(registerPage.validationMessage.first()).toBeVisible();
});

test('Registration rejects passwords that do not match', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);
    const user = createUser();
    await loginPage.openLoginPage();
    await loginPage.openRegistration();
    await registerPage.fillRegistrationForm(user, user.password, 'DifferentPassword123');

    await expect(registerPage.validationMessage).toContainText('Passwords did not match');
});
