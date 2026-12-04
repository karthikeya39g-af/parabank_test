const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../../pages/LoginPage');
const { RegisterPage } = require('../../pages/RegisterPage');
const { AccountsPage } = require('../../pages/AccountsPage');
const { TransactionPage } = require('../../pages/TransactionPage');
const { createUser, toCents } = require('../../test-data/userData');

async function registerCustomer(page) {
    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);
    const user = createUser();

    await loginPage.openLoginPage();
    await loginPage.openRegistration();
    await registerPage.register(user);
    await expect(registerPage.resultPanel).toContainText('Your account was created successfully.');

    return user;
}

async function registerFundedCustomer(page) {
    const user = await registerCustomer(page);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    const accounts = await accountsPage.getOverviewAccounts();
    test.skip(accounts.length === 0, 'A fresh customer did not receive an account.');

    const source = accounts.find(account => toCents(account.balance) >= 10000);
    test.skip(!source, 'A fresh customer needs a source account with at least $100.');
    const activityPage = new TransactionPage(page);
    await activityPage.openAccountActivity(source.number);
    await expect(activityPage.accountTypeText).toHaveText('CHECKING');
    await accountsPage.openAccountsOverview();
    return { user, accountsPage, accounts, source };
}

async function addSecondAccount(page, accountsPage, source) {
    await accountsPage.openNewAccount();
    const options = await accountsPage.getSourceAccountOptions();
    test.skip(!options.includes(source.number), 'The funded account is not selectable as an account source.');

    const created = await accountsPage.createAccount('SAVINGS', source.number);
    expect(created).toBe(true);
    await expect(accountsPage.resultPanel).toContainText('Account Opened!');
    const number = await accountsPage.getNewAccountNumber();
    expect(number).toMatch(/^\d+$/);

    await accountsPage.openAccountsOverview();
    const accounts = await accountsPage.getOverviewAccounts();
    expect(accounts.some(account => account.number === number)).toBe(true);
    return accounts;
}

async function captureBankResponse(page, submit, responsePath) {
    const responses = [];
    const pending = [];
    const expectedResponse = responsePath
        ? page.waitForResponse(response => response.url().includes(responsePath), { timeout: 5000 }).catch(() => null)
        : null;
    const listener = response => {
        if (!response.url().includes('/parabank/')) return;
        pending.push((async () => {
            responses.push({
                method: response.request().method(),
                path: new URL(response.url()).pathname,
                status: response.status(),
                body: await response.text().catch(() => '')
            });
        })());
    };

    page.on('response', listener);
    let result;
    try {
        result = await submit();
        if (expectedResponse) await expectedResponse;
        await Promise.all(pending);
    } finally {
        page.off('response', listener);
    }
    return { result, responses };
}

async function attachFinancialEvidence(before, responses, after, transactions = []) {
    await test.info().attach('financial-evidence.json', {
        body: JSON.stringify({ before, responses, after, transactions }, null, 2),
        contentType: 'application/json'
    });
}

async function attachScreenshot(page, name = 'screenshot.png') {
    await test.info().attach(name, {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png'
    });
}

function knownDefect(id, reason) {
    test.info().fail(true, `${id}: ${reason}`);
}

module.exports = {
    registerCustomer,
    registerFundedCustomer,
    addSecondAccount,
    captureBankResponse,
    attachFinancialEvidence,
    attachScreenshot,
    knownDefect
};
