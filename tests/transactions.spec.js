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
    const selectedAccountNumber = (await accountLink.textContent()).trim();
    await accountLink.click();

    const transactionPage = new TransactionPage(page);
    await expect(transactionPage.accountIdText).toHaveText(selectedAccountNumber);
    await expect(transactionPage.accountTypeText).toHaveText(/CHECKING|SAVINGS/);
    await expect(transactionPage.balanceText).toContainText('$');
    await expect(transactionPage.transactionTable.or(transactionPage.noTransactionsMessage)).toBeVisible();
});

test('Account activity supports Credit and Debit filtering', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    const accountLink = accountsPage.accountRows.first().getByRole('link');
    const selectedAccountNumber = (await accountLink.textContent()).trim();

    const transactionPage = new TransactionPage(page);
    await transactionPage.openAccountActivity(selectedAccountNumber);
    await expect(transactionPage.transactionTypeFilter.locator('option')).toHaveText(['All', 'Credit', 'Debit']);

    await transactionPage.filterActivity('All', 'Debit');
    const debitRows = await transactionPage.getTransactionRows();
    for (const row of debitRows) {
        expect(row[2]).toContain('$');
        expect(row[3]).toBe('');
    }

    await transactionPage.filterActivity('All', 'Credit');
    const creditRows = await transactionPage.getTransactionRows();
    for (const row of creditRows) {
        expect(row[2]).toBe('');
        expect(row[3]).toContain('$');
    }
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
    await expect(transactionPage.fromDate).toBeVisible();
    await expect(transactionPage.toDate).toBeVisible();
    await expect(transactionPage.findByIdButton).toBeVisible();
    await expect(transactionPage.findByDateButton).toBeVisible();
    await expect(transactionPage.findByDateRangeButton).toBeVisible();
    await expect(transactionPage.findByAmountButton).toBeVisible();
});

test('Searching for a non-existent valid-range transaction ID returns zero rows', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openFindTransactions();
    await transactionPage.findByTransactionId('99999999');
    await expect(transactionPage.resultPanel).toContainText('Transaction Results');
    await expect(transactionPage.transactionRows).toHaveCount(0);
});

test('Searching with non-numeric transaction ID displays validation error', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openFindTransactions();
    await transactionPage.findByTransactionId('abc');
    await expect(transactionPage.visibleErrors).toContainText(['Invalid transaction ID']);
});

test('Search by non-matching amount returns empty Transaction Results', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openFindTransactions();
    await transactionPage.findByAmount('7777.77');
    await expect(transactionPage.resultPanel).toContainText('Transaction Results');
    await expect(transactionPage.transactionRows).toHaveCount(0);
});

test('Search by invalid amount shows validation error', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openFindTransactions();
    await transactionPage.findByAmount('abc');
    await expect(transactionPage.visibleErrors).toContainText(['Invalid amount']);
});

test('Search by non-matching transaction date returns empty Transaction Results', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openFindTransactions();
    await transactionPage.findByDate('01-01-2020');
    await expect(transactionPage.resultPanel).toContainText('Transaction Results');
    await expect(transactionPage.transactionRows).toHaveCount(0);
});

test('Search by invalid transaction date format shows validation error', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openFindTransactions();
    await transactionPage.findByDate('not-a-date');
    await expect(transactionPage.visibleErrors).toContainText(['Invalid date format']);
});

test('Search by date range returns Transaction Results and reversed range returns zero rows', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openFindTransactions();
    await transactionPage.findByDateRange('01-01-2020', '12-31-2030');
    await expect(transactionPage.resultPanel).toContainText('Transaction Results');

    await transactionPage.openFindTransactions();
    await transactionPage.findByDateRange('12-31-2030', '01-01-2020');
    await expect(transactionPage.resultPanel).toContainText('Transaction Results');
    await expect(transactionPage.transactionRows).toHaveCount(0);
});
