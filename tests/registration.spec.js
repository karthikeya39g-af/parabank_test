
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

test('Registration behavior is recorded for whitespace and invalid-looking contact values', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);
    const user = createUser();
    user.firstName = '  QA  ';
    user.phone = 'phone-text';
    user.zipCode = 'zip-text';
    user.ssn = 'ssn-text';

    await loginPage.openLoginPage();
    await loginPage.openRegistration();
    await registerPage.register(user);

    const response = (await registerPage.resultPanel.innerText()).trim();
    expect(response.length).toBeGreaterThan(0);
    const created = response.includes('Your account was created successfully.');
    const rejected = await registerPage.validationMessage.count() > 0;
    expect(created || rejected).toBe(true);
    test.info().annotations.push({
        type: 'exploration',
        description: created
            ? 'ParaBank accepted the supplied whitespace and contact formats.'
            : `ParaBank rejected the supplied values: ${response}`
    });
});

test('Registration supports a one-character first name', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);
    const user = createUser();
    user.firstName = 'A';

    await loginPage.openLoginPage();
    await loginPage.openRegistration();
    await registerPage.register(user);

    await expect(registerPage.resultPanel)
        .toContainText('Your account was created successfully.');
    await expect(registerPage.resultPanel).toContainText(user.username);
});
