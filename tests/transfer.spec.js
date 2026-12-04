const { test, expect } = require('@playwright/test');
const { TransferPage } = require('../pages/TransferPage');
const { TransactionPage } = require('../pages/TransactionPage');
const { mutationTestsEnabled, toCents } = require('../test-data/userData');
const {
    registerCustomer,
    registerFundedCustomer,
    addSecondAccount,
    captureBankResponse,
    attachFinancialEvidence,
    attachScreenshot,
    knownDefect
} = require('./helpers/financialSetup');

const SKIP_REASON = 'Financial tests are turned off (PARABANK_MUTATION_TESTS=false).';

async function prepareTransfer(page) {
    const setup = await registerFundedCustomer(page);
    const accounts = await addSecondAccount(page, setup.accountsPage, setup.source);
    const source = accounts.find(account => account.number === setup.source.number);
    const destination = accounts.find(account => account.number !== setup.source.number);
    expect(source, 'The funded source account should still be listed').toBeDefined();
    expect(destination, 'A second account should exist for the transfer').toBeDefined();
    return { ...setup, accounts, source, destination };
}

test('TRF-01 Transfer page displays amount and source and destination account fields', async ({ page }) => {
    await registerCustomer(page);

    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    await expect(transferPage.amount).toBeVisible();
    await expect(transferPage.fromAccount).toBeVisible();
    await expect(transferPage.toAccount).toBeVisible();
});

test('TRF-02 Transfer a controlled amount and verify both account balances change', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(60000);
    const { accountsPage, accounts: before, source: sourceAccount, destination: destinationAccount } = await prepareTransfer(page);
    const rows = accountsPage.accountRows;
    expect(toCents(sourceAccount.balance)).toBeGreaterThanOrEqual(100);

    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    const sourceOptions = await transferPage.getAccountOptions(transferPage.fromAccount);
    const destinationOptions = await transferPage.getAccountOptions(transferPage.toAccount);
    expect(sourceOptions).toContain(sourceAccount.number);
    expect(destinationOptions).toContain(destinationAccount.number);
    const source = sourceAccount.number;
    const destination = destinationAccount.number;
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

for (const [id, amount, cents] of [
    ['TRF-03', '0.50', 50],
    ['TRF-13', '0.01', 1]
]) {
    test(`${id} Transfer accepts $${amount} and updates both balances exactly`, async ({ page }) => {
        test.skip(!mutationTestsEnabled(), SKIP_REASON);
        test.setTimeout(60000);
        const { accountsPage, accounts: before, source, destination } = await prepareTransfer(page);

        const transferPage = new TransferPage(page);
        await transferPage.openTransfer();
        const { responses } = await captureBankResponse(page, () => transferPage.transferFunds(amount, source.number, destination.number), '/transfer');
        await expect(transferPage.resultPanel).toContainText('Transfer Complete');
        await accountsPage.openAccountsOverview();
        const after = await accountsPage.getOverviewAccounts();
        expect(toCents(after.find(account => account.number === source.number).balance))
            .toBe(toCents(source.balance) - cents);
        expect(toCents(after.find(account => account.number === destination.number).balance))
            .toBe(toCents(destination.balance) + cents);
        await attachFinancialEvidence({ accounts: before }, responses, { accounts: after });
    });
}

test('TRF-04 Reloading transfer confirmation page does not duplicate the transfer', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(60000);
    const { accountsPage, accounts: before, source, destination } = await prepareTransfer(page);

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

// Each amount here should be rejected without changing balances or history.
// The fourth value is the known defect the case exposes, if any.
for (const [id, label, amountValue, defect] of [
    ['TRF-05', 'empty amount', '', null],
    ['TRF-06', 'non-numeric amount', 'abc', null],
    ['TRF-07', 'zero amount', '0', 'DEF-01'],
    ['TRF-08', 'negative amount', '-1', 'DEF-02'],
    ['TRF-09', 'amount above available balance', 'above-balance', 'DEF-03'],
    ['TRF-10', 'very large amount', '999999999999', 'DEF-04'],
    ['TRF-12', 'amount with three decimal places', '0.125', 'DEF-10'],
    ['TRF-16', 'amount with a thousands comma', '1,000', null]
]) {
    test(`${id} Transfer rejects ${label}`, async ({ page }) => {
        test.skip(!mutationTestsEnabled(), SKIP_REASON);
        test.setTimeout(60000);
        const { accountsPage, accounts: before, source, destination } = await prepareTransfer(page);
        const transactionPage = new TransactionPage(page);
        await transactionPage.openAccountActivity(source.number);
        const transactionsBefore = await transactionPage.getTransactionRows();
        const transferPage = new TransferPage(page);
        await transferPage.openTransfer();
        const amount = amountValue === 'above-balance'
            ? ((toCents(source.balance) + 100) / 100).toFixed(2)
            : amountValue;
        // Marked only after setup, so a broken setup still shows as a real failure.
        if (defect) knownDefect(defect, `ParaBank accepts a transfer with ${label}`);
        const { responses } = await captureBankResponse(page, () => transferPage.transferFunds(amount, source.number, destination.number), '/transfer');
        await attachScreenshot(page, 'after-submit.png');

        // With DEF-10 the overview itself fails to load, which also fails this test.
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

// Shared by TRF-11 and TRF-15: a transfer whose source and destination are the same account.
async function expectSameAccountTransferRejected(page, account, accountsPage, before, pickAccounts) {
    const transactionPage = new TransactionPage(page);
    await transactionPage.openAccountActivity(account.number);
    const transactionsBefore = await transactionPage.getTransactionRows();
    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    const { responses } = await captureBankResponse(page, () => pickAccounts
        ? transferPage.transferFunds('1.00', account.number, account.number)
        : transferPage.transferFunds('1.00'), '/transfer');
    await attachScreenshot(page, 'after-submit.png');

    await accountsPage.openAccountsOverview();
    const after = await accountsPage.getOverviewAccounts();
    await transactionPage.openAccountActivity(account.number);
    const transactionsAfter = await transactionPage.getTransactionRows();
    await attachFinancialEvidence({ accounts: before }, responses, { accounts: after },
        { before: transactionsBefore, after: transactionsAfter });
    expect(toCents(after.find(item => item.number === account.number).balance)).toBe(toCents(account.balance));
    expect(transactionsAfter).toEqual(transactionsBefore);
}

test('TRF-11 Transfer rejects selecting the same account twice', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(60000);
    const { accountsPage, accounts: before, source } = await registerFundedCustomer(page);
    knownDefect('DEF-05', 'a transfer to the same account is accepted and recorded twice');
    await expectSameAccountTransferRejected(page, source, accountsPage, before, true);
});

test('TRF-15 Transfer is rejected for a customer who has only one account', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(60000);
    const { accountsPage, accounts: before, source } = await registerFundedCustomer(page);
    expect(before.length).toBe(1);
    knownDefect('DEF-05', 'with one account, both lists default to it and the transfer is accepted');
    await expectSameAccountTransferRejected(page, source, accountsPage, before, false);
});

test('TRF-14 Double-clicking Transfer sends only one transfer', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(90000);
    const { accountsPage, source, destination } = await prepareTransfer(page);
    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    await transferPage.fillTransfer('1.00', source.number, destination.number);

    await transferPage.transferButton.dblclick();
    await expect(transferPage.resultPanel).toContainText('Transfer Complete');

    await accountsPage.openAccountsOverview();
    expect(toCents(await accountsPage.getBalance(source.number))).toBe(toCents(source.balance) - 100);
    expect(toCents(await accountsPage.getBalance(destination.number))).toBe(toCents(destination.balance) + 100);
});

test('TRF-17 Transfer amount with surrounding spaces is either moved as $1.00 or rejected', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(60000);
    const { accountsPage, source, destination } = await prepareTransfer(page);
    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    await transferPage.transferFunds(' 1.00 ', source.number, destination.number);
    await expect(page.locator('#showResult:visible, #showError:visible').first()).toBeVisible();
    const completed = await transferPage.successPanel.isVisible();

    // Whatever the page says must match what happened to the balances.
    await accountsPage.openAccountsOverview();
    const moved = completed ? 100 : 0;
    expect(toCents(await accountsPage.getBalance(source.number))).toBe(toCents(source.balance) - moved);
    expect(toCents(await accountsPage.getBalance(destination.number))).toBe(toCents(destination.balance) + moved);
});
