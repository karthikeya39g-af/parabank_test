const { test, expect } = require('./fixtures');
const { LoginPage } = require('../pages/LoginPage');
const { AccountsPage } = require('../pages/AccountsPage');
const { TransferPage } = require('../pages/TransferPage');
const { TransactionPage } = require('../pages/TransactionPage');
const { getExistingAccountUser, mutationTestsEnabled, toCents } = require('../test-data/userData');

async function login(page, customerStatus) {
    test.skip(!customerStatus.authenticated, 'Configured customer authentication failed in the single preflight check.');
    const loginPage = new LoginPage(page);
    const credentials = getExistingAccountUser();
    await loginPage.openLoginPage();
    await loginPage.login(credentials.username, credentials.password);
    if (!(await loginPage.logoutLink.isVisible().catch(() => false))) {
        test.skip(true, 'Configured demo customer credentials could not authenticate.');
    }
}

test('Transfer page displays amount and source and destination account fields', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    test.skip(!customerStatus.hasTwoAccounts, 'Two configured customer accounts are required to transfer funds.');
    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    await expect(transferPage.amount).toBeVisible();
    await expect(transferPage.fromAccount).toBeVisible();
    await expect(transferPage.toAccount).toBeVisible();
});

test('Transfer a controlled amount and verify both account balances change', async ({ page, customerStatus }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run fund-transfer tests.');
    await login(page, customerStatus);
    test.skip(!customerStatus.hasTwoAccounts, 'Two configured customer accounts are required to transfer funds.');
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    const rows = accountsPage.accountRows;
    const before = await accountsPage.getOverviewAccounts();
    test.skip(before.length < 2, 'At least two accounts are required for a transfer.');
    const sourceAccount = before[0];
    const destinationAccount = before[1];
    test.skip(toCents(sourceAccount.balance) < 100, 'The source account must have at least $1 available.');

    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    const sourceOptions = await transferPage.getAccountOptions(transferPage.fromAccount);
    const destinationOptions = await transferPage.getAccountOptions(transferPage.toAccount);
    const source = sourceOptions.find(value => value === sourceAccount.number);
    const destination = destinationOptions.find(value => value === destinationAccount.number);
    test.skip(!source || !destination || source === destination, 'Two distinct accounts are required.');
    await transferPage.transferFunds('1.00', source, destination);
    await expect(transferPage.resultPanel).toContainText('Transfer Complete');

    await accountsPage.openAccountsOverview();
    const after = await accountsPage.getOverviewAccounts();
    const sourceAfter = after.find(account => account.number === source);
    const destinationAfter = after.find(account => account.number === destination);
    expect(toCents(sourceAfter.balance)).toBe(toCents(sourceAccount.balance) - 100);
    expect(toCents(destinationAfter.balance)).toBe(toCents(destinationAccount.balance) + 100);

    const transactionPage = new TransactionPage(page);
    await rows.filter({ hasText: source }).getByRole('link').click();
    const transferRow = transactionPage.transactionRows.filter({ hasText: 'Transfer' }).last();
    await expect(transferRow).toBeVisible();
    const transactionHref = await transferRow.locator('a').getAttribute('href');
    const transactionId = new URL(transactionHref, page.url()).searchParams.get('id');
    expect(transactionId).not.toBeNull();

    await transactionPage.openFindTransactions();
    await transactionPage.findByTransactionId(transactionId);
    await expect(transactionPage.transactionRows).toHaveCount(1);
    const transactionDetails = (await transactionPage.getTransactionRows())[0].join(' ');
    const resultHrefs = await transactionPage.getTransactionHrefs();
    expect(resultHrefs[0]).toContain(`id=${transactionId}`);
    expect(transactionDetails).toContain('Transfer');
    expect(transactionDetails).toContain('$1.00');
});

test('Transfer accepts $0.50 and updates both balances exactly', async ({ page, customerStatus }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run transfer boundary checks.');
    await login(page, customerStatus);
    test.skip(!customerStatus.hasTwoAccounts, 'Two configured customer accounts are required to transfer funds.');
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    const before = await accountsPage.getOverviewAccounts();
    test.skip(before.length < 2, 'Two accounts are required for a transfer.');
    const source = before[0];
    const destination = before[1];
    test.skip(toCents(source.balance) < 50, 'The source account must have at least $0.50 available.');

    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    await transferPage.transferFunds('0.50', source.number, destination.number);
    await expect(transferPage.resultPanel).toContainText('Transfer Complete');
    await accountsPage.openAccountsOverview();
    const after = await accountsPage.getOverviewAccounts();
    expect(toCents(after.find(account => account.number === source.number).balance))
        .toBe(toCents(source.balance) - 50);
    expect(toCents(after.find(account => account.number === destination.number).balance))
        .toBe(toCents(destination.balance) + 50);
});

test('Reloading transfer confirmation page does not duplicate the transfer', async ({ page, customerStatus }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run transfer boundary checks.');
    await login(page, customerStatus);
    test.skip(!customerStatus.hasTwoAccounts, 'Two configured customer accounts are required to transfer funds.');
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    const before = await accountsPage.getOverviewAccounts();
    test.skip(before.length < 2, 'Two accounts are required for a transfer.');
    const source = before[0];
    const destination = before[1];
    test.skip(toCents(source.balance) < 100, 'The source account must have at least $1 available.');

    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    await transferPage.transferFunds('1.00', source.number, destination.number);
    await expect(transferPage.resultPanel).toContainText('Transfer Complete');

    await page.reload();
    await expect(transferPage.amount).toBeVisible();

    await accountsPage.openAccountsOverview();
    const after = await accountsPage.getOverviewAccounts();
    expect(toCents(after.find(account => account.number === source.number).balance))
        .toBe(toCents(source.balance) - 100);
    expect(toCents(after.find(account => account.number === destination.number).balance))
        .toBe(toCents(destination.balance) + 100);
});

for (const scenario of [
    ['empty amount', ''],
    ['non-numeric amount', 'abc'],
    ['zero amount', '0'],
    ['negative amount', '-1'],
    ['amount above available balance', 'above-balance'],
    ['very large amount', '999999999999']
]) {
    test(`Transfer rejects ${scenario[0]}`, async ({ page, customerStatus }) => {
        test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run transfer boundary checks.');
        await login(page, customerStatus);
        test.skip(!customerStatus.hasTwoAccounts, 'Two configured customer accounts are required to check transfer validation.');
        const accountsPage = new AccountsPage(page);
        await accountsPage.openAccountsOverview();
        const before = await accountsPage.getOverviewAccounts();
        test.skip(before.length < 2, 'Two accounts are required to check transfer validation.');
        const source = before[0];
        const destination = before[1];
        const transferPage = new TransferPage(page);
        await transferPage.openTransfer();
        const amount = scenario[1] === 'above-balance'
            ? ((toCents(source.balance) + 100) / 100).toFixed(2)
            : scenario[1];
        await transferPage.transferFunds(amount, source.number, destination.number);
        await expect(transferPage.resultPanel).not.toContainText('Transfer Complete');
        await accountsPage.openAccountsOverview();
        const after = await accountsPage.getOverviewAccounts();
        expect(toCents(after.find(account => account.number === source.number).balance))
            .toBe(toCents(source.balance));
        expect(toCents(after.find(account => account.number === destination.number).balance))
            .toBe(toCents(destination.balance));
    });
}

test('Transfer validation handles selecting the same account twice', async ({ page, customerStatus }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run transfer boundary checks.');
    await login(page, customerStatus);
    test.skip(!customerStatus.hasAccount, 'A configured customer account is required for this check.');
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    const before = await accountsPage.getOverviewAccounts();
    test.skip(before.length === 0, 'A source account is required.');
    const account = before[0];
    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    await transferPage.transferFunds('1.00', account.number, account.number);
    await expect(transferPage.resultPanel).not.toContainText('Transfer Complete');
    await accountsPage.openAccountsOverview();
    const after = await accountsPage.getOverviewAccounts();
    expect(toCents(after.find(item => item.number === account.number).balance)).toBe(toCents(account.balance));
});
