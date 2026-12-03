const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { RegisterPage } = require('../pages/RegisterPage');
const { TransferPage } = require('../pages/TransferPage');
const { TransactionPage } = require('../pages/TransactionPage');
const { createUser, mutationTestsEnabled, toCents } = require('../test-data/userData');
const { registerFundedCustomer, addSecondAccount, captureBankResponse, attachFinancialEvidence } = require('./helpers/financialSetup');

async function prepareTransfer(page) {
    const setup = await registerFundedCustomer(page);
    const accounts = await addSecondAccount(page, setup.accountsPage, setup.source);
    const source = accounts.find(account => account.number === setup.source.number);
    const destination = accounts.find(account => account.number !== setup.source.number);
    test.skip(!source || !destination, 'Two distinct accounts are required for a transfer.');
    return { ...setup, accountsPage: setup.accountsPage, accounts, source, destination };
}

test('Transfer page displays amount and source and destination account fields', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);
    await loginPage.openLoginPage();
    await loginPage.openRegistration();
    await registerPage.register(createUser());
    await expect(registerPage.resultPanel).toContainText('Your account was created successfully.');

    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    await expect(transferPage.amount).toBeVisible();
    await expect(transferPage.fromAccount).toBeVisible();
    await expect(transferPage.toAccount).toBeVisible();
});

test('Transfer a controlled amount and verify both account balances change', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run fund-transfer tests.');
    test.setTimeout(60000);
    const { accountsPage, accounts: before, source: sourceAccount, destination: destinationAccount } = await prepareTransfer(page);
    const rows = accountsPage.accountRows;
    test.skip(toCents(sourceAccount.balance) < 100, 'The source account must have at least $1 available.');

    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    const sourceOptions = await transferPage.getAccountOptions(transferPage.fromAccount);
    const destinationOptions = await transferPage.getAccountOptions(transferPage.toAccount);
    const source = sourceOptions.find(value => value === sourceAccount.number);
    const destination = destinationOptions.find(value => value === destinationAccount.number);
    test.skip(!source || !destination || source === destination, 'Two distinct accounts are required.');
    const { responses } = await captureBankResponse(page, () => transferPage.transferFunds('1.00', source, destination), '/transfer');
    expect(responses.some(response => response.status >= 200 && response.status < 300)).toBe(true);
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
    await attachFinancialEvidence({ accounts: before }, responses, { accounts: after }, [transactionDetails]);
});

test('Transfer accepts $0.50 and updates both balances exactly', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run transfer boundary checks.');
    test.setTimeout(60000);
    const { accountsPage, accounts: before, source, destination } = await prepareTransfer(page);
    test.skip(toCents(source.balance) < 50, 'The source account must have at least $0.50 available.');

    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    const { responses } = await captureBankResponse(page, () => transferPage.transferFunds('0.50', source.number, destination.number), '/transfer');
    await expect(transferPage.resultPanel).toContainText('Transfer Complete');
    await accountsPage.openAccountsOverview();
    const after = await accountsPage.getOverviewAccounts();
    expect(toCents(after.find(account => account.number === source.number).balance))
        .toBe(toCents(source.balance) - 50);
    expect(toCents(after.find(account => account.number === destination.number).balance))
        .toBe(toCents(destination.balance) + 50);
    await attachFinancialEvidence({ accounts: before }, responses, { accounts: after });
});

test('Reloading transfer confirmation page does not duplicate the transfer', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run transfer boundary checks.');
    test.setTimeout(60000);
    const { accountsPage, accounts: before, source, destination } = await prepareTransfer(page);
    test.skip(toCents(source.balance) < 100, 'The source account must have at least $1 available.');

    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    const { responses } = await captureBankResponse(page, () => transferPage.transferFunds('1.00', source.number, destination.number), '/transfer');
    await expect(transferPage.resultPanel).toContainText('Transfer Complete');

    await page.reload();
    await expect(transferPage.amount).toBeVisible();

    await accountsPage.openAccountsOverview();
    const after = await accountsPage.getOverviewAccounts();
    expect(toCents(after.find(account => account.number === source.number).balance))
        .toBe(toCents(source.balance) - 100);
    expect(toCents(after.find(account => account.number === destination.number).balance))
        .toBe(toCents(destination.balance) + 100);
    await attachFinancialEvidence({ accounts: before }, responses, { accounts: after });
});

for (const scenario of [
    ['empty amount', ''],
    ['non-numeric amount', 'abc'],
    ['zero amount', '0'],
    ['negative amount', '-1'],
    ['amount above available balance', 'above-balance'],
    ['very large amount', '999999999999']
]) {
    test(`Transfer rejects ${scenario[0]}`, async ({ page }) => {
        test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run transfer boundary checks.');
        test.setTimeout(60000);
        const { accountsPage, accounts: before, source, destination } = await prepareTransfer(page);
        const transactionPage = new TransactionPage(page);
        await transactionPage.openAccountActivity(source.number);
        const transactionsBefore = await transactionPage.getTransactionRows();
        const transferPage = new TransferPage(page);
        await transferPage.openTransfer();
        const amount = scenario[1] === 'above-balance'
            ? ((toCents(source.balance) + 100) / 100).toFixed(2)
            : scenario[1];
        const { responses } = await captureBankResponse(page, () => transferPage.transferFunds(amount, source.number, destination.number), '/transfer');
        await accountsPage.openAccountsOverview();
        const after = await accountsPage.getOverviewAccounts();
        await transactionPage.openAccountActivity(source.number);
        const transactionsAfter = await transactionPage.getTransactionRows();
        await attachFinancialEvidence({ accounts: before }, responses, { accounts: after },
            { before: transactionsBefore, after: transactionsAfter });
        expect(toCents(after.find(account => account.number === source.number).balance))
            .toBe(toCents(source.balance));
        expect(toCents(after.find(account => account.number === destination.number).balance))
            .toBe(toCents(destination.balance));
        expect(transactionsAfter).toEqual(transactionsBefore);
    });
}

test('Transfer validation handles selecting the same account twice', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run transfer boundary checks.');
    test.setTimeout(60000);
    const { accountsPage, accounts: before, source: account } = await registerFundedCustomer(page);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openAccountActivity(account.number);
    const transactionsBefore = await transactionPage.getTransactionRows();
    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    const { responses } = await captureBankResponse(page, () => transferPage.transferFunds('1.00', account.number, account.number), '/transfer');
    await accountsPage.openAccountsOverview();
    const after = await accountsPage.getOverviewAccounts();
    await transactionPage.openAccountActivity(account.number);
    const transactionsAfter = await transactionPage.getTransactionRows();
    await attachFinancialEvidence({ accounts: before }, responses, { accounts: after },
        { before: transactionsBefore, after: transactionsAfter });
    expect(toCents(after.find(item => item.number === account.number).balance)).toBe(toCents(account.balance));
    expect(transactionsAfter).toEqual(transactionsBefore);
});
