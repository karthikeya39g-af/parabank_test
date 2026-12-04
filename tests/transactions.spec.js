const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { RegisterPage } = require('../pages/RegisterPage');
const { AccountsPage } = require('../pages/AccountsPage');
const { TransferPage } = require('../pages/TransferPage');
const { TransactionPage } = require('../pages/TransactionPage');
const { createUser, mutationTestsEnabled } = require('../test-data/userData');

const SKIP_REASON = 'Needs transactions, which are created only when financial tests are on.';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];

let testUser;

// One customer for this file. When financial tests are on, setup also creates
// transactions on checking: a $100 debit (opening savings) and a $10 credit (transfer back).
test.beforeAll(async ({ browser }, testInfo) => {
    testInfo.setTimeout(120000);
    const context = await browser.newContext({
        baseURL: testInfo.project.use.baseURL,
        timezoneId: testInfo.project.use.timezoneId
    });
    const page = await context.newPage();
    try {
        const loginPage = new LoginPage(page);
        const registerPage = new RegisterPage(page);
        const candidate = createUser();
        await loginPage.openLoginPage();
        await loginPage.openRegistration();
        await registerPage.register(candidate);
        await expect(registerPage.resultPanel).toContainText('Your account was created successfully.');

        if (mutationTestsEnabled()) {
            const accountsPage = new AccountsPage(page);
            await accountsPage.openAccountsOverview();
            const [checking] = await accountsPage.getOverviewAccounts();

            await accountsPage.openNewAccount();
            expect(await accountsPage.createAccount('SAVINGS', checking.number)).toBe(true);
            const savingsNumber = await accountsPage.getNewAccountNumber();

            const transferPage = new TransferPage(page);
            await transferPage.openTransfer();
            await transferPage.transferFunds('10.00', savingsNumber, checking.number);
            await expect(transferPage.resultPanel).toContainText('Transfer Complete');

            candidate.checkingNumber = checking.number;
            candidate.savingsNumber = savingsNumber;
        }
        testUser = candidate;
    } finally {
        await context.close();
    }
});

async function login(page) {
    const loginPage = new LoginPage(page);
    await loginPage.openLoginPage();
    await loginPage.login(testUser.username, testUser.password);
    await expect(loginPage.logoutLink).toBeVisible();
}

// Opens Find Transactions with the given account selected.
async function openSearch(page, accountNumber) {
    const transactionPage = new TransactionPage(page);
    await transactionPage.openFindTransactions();
    if (accountNumber) await transactionPage.selectSearchAccount(accountNumber);
    return transactionPage;
}

// Date of the newest activity row as ParaBank shows it (MM-DD-YYYY).
async function activityDate(page) {
    const transactionPage = new TransactionPage(page);
    await transactionPage.openAccountActivity(testUser.checkingNumber);
    const [firstRow] = await transactionPage.getTransactionRows();
    expect(firstRow[0]).toMatch(/^\d{2}-\d{2}-\d{4}$/);
    return firstRow[0];
}

test('TXN-01 Open one account and view account activity and transactions', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    await login(page);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    const accountLink = accountsPage.accountRows.filter({ hasText: testUser.checkingNumber }).getByRole('link');
    await accountLink.click();

    const transactionPage = new TransactionPage(page);
    await expect(transactionPage.accountIdText).toHaveText(testUser.checkingNumber);
    await expect(transactionPage.accountTypeText).toHaveText('CHECKING');
    await expect(transactionPage.balanceText).toContainText('$');
    await expect(transactionPage.transactionTable).toBeVisible();
    await expect(transactionPage.transactionRows).toHaveCount(2);
});

test('TXN-02 Account activity supports Credit and Debit filtering', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    await login(page);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openAccountActivity(testUser.checkingNumber);
    await expect(transactionPage.transactionTypeFilter.locator('option')).toHaveText(['All', 'Credit', 'Debit']);

    await transactionPage.filterActivity('All', 'Debit');
    const debitRows = await transactionPage.getTransactionRows();
    expect(debitRows.length).toBeGreaterThan(0);
    for (const row of debitRows) {
        expect(row[2]).toContain('$');
        expect(row[3]).toBe('');
    }

    await transactionPage.filterActivity('All', 'Credit');
    const creditRows = await transactionPage.getTransactionRows();
    expect(creditRows.length).toBeGreaterThan(0);
    for (const row of creditRows) {
        expect(row[2]).toBe('');
        expect(row[3]).toContain('$');
    }
});

test('TXN-03 Find Transactions page exposes its supported search fields', async ({ page }) => {
    await login(page);
    const transactionPage = await openSearch(page);
    for (const control of [
        transactionPage.accountNumber, transactionPage.transactionId, transactionPage.amount,
        transactionPage.transactionDate, transactionPage.fromDate, transactionPage.toDate,
        transactionPage.findByIdButton, transactionPage.findByDateButton,
        transactionPage.findByDateRangeButton, transactionPage.findByAmountButton
    ]) {
        await expect(control).toBeVisible();
    }
});

test('TXN-04 Searching for a non-existent valid-range transaction ID returns zero rows', async ({ page }) => {
    await login(page);
    const transactionPage = await openSearch(page);
    await transactionPage.findByTransactionId('99999999');
    await expect(transactionPage.resultPanel).toContainText('Transaction Results');
    await expect(transactionPage.transactionRows).toHaveCount(0);
});

test('TXN-05 Searching with non-numeric transaction ID displays validation error', async ({ page }) => {
    await login(page);
    const transactionPage = await openSearch(page);
    await transactionPage.findByTransactionId('abc');
    await expect(transactionPage.visibleErrors).toContainText(['Invalid transaction ID']);
});

test('TXN-06 Search by non-matching amount returns empty Transaction Results', async ({ page }) => {
    await login(page);
    const transactionPage = await openSearch(page);
    await transactionPage.findByAmount('7777.77');
    await expect(transactionPage.resultPanel).toContainText('Transaction Results');
    await expect(transactionPage.transactionRows).toHaveCount(0);
});

test('TXN-07 Search by invalid amount shows validation error', async ({ page }) => {
    await login(page);
    const transactionPage = await openSearch(page);
    await transactionPage.findByAmount('abc');
    await expect(transactionPage.visibleErrors).toContainText(['Invalid amount']);
});

test('TXN-08 Search by non-matching transaction date returns empty Transaction Results', async ({ page }) => {
    await login(page);
    const transactionPage = await openSearch(page);
    await transactionPage.findByDate('01-01-2020');
    await expect(transactionPage.resultPanel).toContainText('Transaction Results');
    await expect(transactionPage.transactionRows).toHaveCount(0);
});

test('TXN-09 Search by invalid transaction date format shows validation error', async ({ page }) => {
    await login(page);
    const transactionPage = await openSearch(page);
    await transactionPage.findByDate('not-a-date');
    await expect(transactionPage.visibleErrors).toContainText(['Invalid date format']);
});

test('TXN-10 Search by date range returns rows and a reversed range returns zero rows', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(60000);
    await login(page);
    let transactionPage = await openSearch(page, testUser.checkingNumber);
    await transactionPage.findByDateRange('01-01-2020', '12-31-2030');
    await expect(transactionPage.resultPanel).toContainText('Transaction Results');
    await expect(transactionPage.transactionRows).toHaveCount(2);

    transactionPage = await openSearch(page, testUser.checkingNumber);
    await transactionPage.findByDateRange('12-31-2030', '01-01-2020');
    await expect(transactionPage.resultPanel).toContainText('Transaction Results');
    await expect(transactionPage.transactionRows).toHaveCount(0);
});

test('TXN-11 Find by amount returns the matching transaction', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    await login(page);
    const transactionPage = await openSearch(page, testUser.checkingNumber);
    await transactionPage.findByAmount('10.00');

    await expect(transactionPage.transactionRows).toHaveCount(1);
    const [row] = await transactionPage.getTransactionRows();
    expect(row.join(' ')).toContain('Funds Transfer Received');
    expect(row.join(' ')).toContain('$10.00');
});

test('TXN-12 Find by date returns that day\'s transactions', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    await login(page);
    const date = await activityDate(page);

    const transactionPage = await openSearch(page, testUser.checkingNumber);
    await transactionPage.findByDate(date);

    await expect(transactionPage.transactionRows).toHaveCount(2);
    for (const row of await transactionPage.getTransactionRows()) expect(row[0]).toBe(date);
});

test('TXN-13 A one-day date range returns the same rows as a date search', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    await login(page);
    const date = await activityDate(page);

    const transactionPage = await openSearch(page, testUser.checkingNumber);
    await transactionPage.findByDateRange(date, date);

    await expect(transactionPage.transactionRows).toHaveCount(2);
});

test('TXN-14 Find by ID returns exactly that transaction', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    await login(page);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openAccountActivity(testUser.checkingNumber);
    const [href] = await transactionPage.getTransactionHrefs();
    const transactionId = new URL(href, page.url()).searchParams.get('id');
    expect(transactionId).toMatch(/^\d+$/);

    await transactionPage.openFindTransactions();
    await transactionPage.findByTransactionId(transactionId);

    await expect(transactionPage.transactionRows).toHaveCount(1);
    expect((await transactionPage.getTransactionHrefs())[0]).toContain(`id=${transactionId}`);
});

test('TXN-15 Activity filtered to the current month lists this month\'s transactions', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    await login(page);
    const date = await activityDate(page);
    const monthName = MONTHS[Number(date.slice(0, 2)) - 1];

    const transactionPage = new TransactionPage(page);
    await transactionPage.filterActivity(monthName, 'All');

    await expect(transactionPage.transactionRows).toHaveCount(2);
});

test('TXN-16 A transaction ID above the 32-bit range is handled without an error page', async ({ page }) => {
    await login(page);
    const transactionPage = await openSearch(page);
    await transactionPage.findByTransactionId('99999999999');

    await expect(transactionPage.resultPanel).toContainText('Transaction Results');
    await expect(transactionPage.searchError).toBeHidden();
    await expect(transactionPage.transactionRows).toHaveCount(0);
});

for (const [id, label, search, error] of [
    ['TXN-17a', 'transaction ID', p => p.findByTransactionId(''), p => p.transactionIdError],
    ['TXN-17b', 'transaction date', p => p.findByDate(''), p => p.transactionDateError],
    ['TXN-17c', 'date range', p => p.findByDateRange('', ''), p => p.dateRangeError],
    ['TXN-17d', 'amount', p => p.findByAmount(''), p => p.amountError]
]) {
    test(`${id} Find Transactions rejects an empty ${label}`, async ({ page }) => {
        await login(page);
        const transactionPage = await openSearch(page);
        await search(transactionPage);

        await expect(error(transactionPage)).not.toBeEmpty();
        await expect(transactionPage.transactionTable).toBeHidden();
    });
}

test('TXN-18 Searching another account only returns that account\'s transactions', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    await login(page);
    const transactionPage = await openSearch(page, testUser.savingsNumber);
    await transactionPage.findByAmount('10.00');

    await expect(transactionPage.transactionRows).toHaveCount(1);
    const [row] = await transactionPage.getTransactionRows();
    expect(row.join(' ')).toContain('Funds Transfer Sent');
});
