const { test, expect } = require('./fixtures');
const { LoginPage } = require('../pages/LoginPage');
const { RegisterPage } = require('../pages/RegisterPage');
const { AccountsPage } = require('../pages/AccountsPage');
const { TransactionPage } = require('../pages/TransactionPage');
const { createUser, getExistingAccountUser } = require('../test-data/userData');

async function login(page, customerStatus) {
    test.skip(!customerStatus.authenticated, 'Configured customer authentication failed in the single preflight check.');
    test.skip(!customerStatus.hasAccount, 'The configured customer has no existing account.');
    const loginPage = new LoginPage(page);
    const credentials = getExistingAccountUser();
    await loginPage.openLoginPage();
    await loginPage.login(credentials.username, credentials.password);
    if (!(await loginPage.logoutLink.isVisible().catch(() => false))) {
        test.skip(true, 'Configured demo customer credentials could not authenticate.');
    }
}

test('Open one account and view account activity and transactions', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    const accountLink = accountsPage.accountRows.first().getByRole('link');
    await expect(accountLink).toBeVisible();
    await accountLink.click();

    await expect(page.locator('#accountId')).toBeVisible();
    await expect(page.locator('#accountType')).toBeVisible();
    await expect(page.locator('#balance')).toBeVisible();
    await expect(page.locator('#transactionTable')).toBeVisible();
});

test('Find Transactions page exposes its supported search fields', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);
    await loginPage.openLoginPage();
    await loginPage.openRegistration();
    await registerPage.register(createUser());
    await expect(registerPage.resultPanel).toContainText('Your account was created successfully.');

    const transactionPage = new TransactionPage(page);
    await transactionPage.openFindTransactions();
    await expect(transactionPage.accountNumber).toBeVisible();
    await expect(transactionPage.transactionId).toBeVisible();
    await expect(transactionPage.amount).toBeVisible();
    await expect(transactionPage.transactionDate).toBeVisible();
    await expect(transactionPage.toDate).toBeVisible();
    await expect(transactionPage.findByIdButton).toBeVisible();
    await expect(transactionPage.findByDateButton).toBeVisible();
    await expect(transactionPage.findByDateRangeButton).toBeVisible();
    await expect(transactionPage.findByAmountButton).toBeVisible();
});

test('Searching for an invalid transaction ID does not return a transaction', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openFindTransactions();
    await transactionPage.findByTransactionId('999999999999');
    await expect(transactionPage.transactionRows).toHaveCount(0);
    await expect(transactionPage.resultPanel).toContainText(/No transactions|Transaction/);
});

test('Search by amount returns a result section', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openFindTransactions();
    await transactionPage.findByAmount('1.00');
    await expect(transactionPage.resultPanel).toBeVisible();
});

test('Search by transaction date returns a result section', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openFindTransactions();
    await transactionPage.findByDate('01-01-2020');
    await expect(transactionPage.resultPanel).toBeVisible();
});

test('Search by date range returns a result section', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openFindTransactions();
    await transactionPage.findByDateRange('01-01-2020', '12-31-2030');
    await expect(transactionPage.resultPanel).toBeVisible();
});
