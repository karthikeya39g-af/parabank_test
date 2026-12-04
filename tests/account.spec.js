const { test, expect } = require('@playwright/test');
const { AccountsPage } = require('../pages/AccountsPage');
const { TransferPage } = require('../pages/TransferPage');
const { BillPayPage } = require('../pages/BillPayPage');
const { TransactionPage } = require('../pages/TransactionPage');
const { mutationTestsEnabled, toCents } = require('../test-data/userData');
const {
    registerCustomer,
    registerFundedCustomer,
    captureBankResponse,
    attachFinancialEvidence,
    attachScreenshot,
    knownDefect
} = require('./helpers/financialSetup');

const SKIP_REASON = 'Financial tests are turned off (PARABANK_MUTATION_TESTS=false).';

test('ACC-01 Overview lists customer accounts, balances, and matching Total', async ({ page }) => {
    await registerCustomer(page);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();

    const accounts = await accountsPage.getOverviewAccounts();
    expect(accounts.length).toBeGreaterThan(0);
    for (const account of accounts) {
        expect(account.number).toMatch(/^\d+$/);
        expect(account.balance).toContain('$');
    }

    const totalCents = accounts.reduce((sum, account) => sum + toCents(account.balance), 0);
    const displayedTotalCents = toCents(await accountsPage.getOverviewTotalText());
    expect(displayedTotalCents).toBe(totalCents);
});

test('ACC-02 Open account page offers Checking and Savings account types and source selector', async ({ page }) => {
    await registerCustomer(page);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openNewAccount();
    await expect(accountsPage.accountType.locator('option')).toHaveText(['CHECKING', 'SAVINGS']);
    await expect(accountsPage.fromAccount).toBeVisible();
});

for (const [id, accountType] of [['ACC-03', 'CHECKING'], ['ACC-04', 'SAVINGS']]) {
    test(`${id} Create a ${accountType.toLowerCase()} account and verify overview balance and initial transaction`, async ({ page }) => {
        test.skip(!mutationTestsEnabled(), SKIP_REASON);
        const { accountsPage, accounts: beforeAccounts, source: sourceAccount } = await registerFundedCustomer(page);
        await accountsPage.openNewAccount();
        const sourceOptions = await accountsPage.getSourceAccountOptions();
        expect(sourceOptions).toContain(sourceAccount.number);
        const beforeSourceCents = toCents(sourceAccount.balance);

        const { result: created, responses } = await captureBankResponse(
            page,
            () => accountsPage.createAccount(accountType, sourceAccount.number),
            '/createAccount'
        );
        expect(responses.some(response => response.status >= 200 && response.status < 300)).toBe(true);
        expect(created).toBe(true);
        await expect(accountsPage.resultPanel).toContainText('Account Opened!');
        await expect(accountsPage.resultPanel).toContainText('Congratulations');

        const newAccountNumber = await accountsPage.getNewAccountNumber();
        expect(newAccountNumber).toMatch(/^\d+$/);

        await accountsPage.openAccountsOverview();
        const afterAccounts = await accountsPage.getOverviewAccounts();
        const createdAccount = afterAccounts.find(account => account.number === newAccountNumber);
        const updatedSource = afterAccounts.find(account => account.number === sourceAccount.number);

        expect(createdAccount).toBeDefined();
        expect(toCents(createdAccount.balance)).toBe(10000);
        expect(toCents(updatedSource.balance)).toBe(beforeSourceCents - 10000);

        const transactionPage = new TransactionPage(page);
        await transactionPage.openAccountActivity(newAccountNumber);
        await expect(transactionPage.accountIdText).toHaveText(newAccountNumber);
        await expect(transactionPage.accountTypeText).toHaveText(accountType);
        await expect(transactionPage.transactionTable).toContainText('$100.00');
        await attachFinancialEvidence(
            { sourceAccount: sourceAccount.number, sourceBalance: sourceAccount.balance, accounts: beforeAccounts },
            responses,
            { newAccountNumber, accounts: afterAccounts },
            await transactionPage.transactionRows.allTextContents()
        );
    });
}

// Opens a $100 savings account from the funded checking account.
async function openSavingsFrom(accountsPage, sourceNumber) {
    await accountsPage.openNewAccount();
    expect(await accountsPage.createAccount('SAVINGS', sourceNumber)).toBe(true);
    await expect(accountsPage.resultPanel).toContainText('Account Opened!');
    return accountsPage.getNewAccountNumber();
}

test('ACC-05 Opening an account from a source with less than $100 is rejected', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(90000);
    const { accountsPage, source } = await registerFundedCustomer(page);

    // Make a $100 savings account, then move $50 out so it holds $50.
    const lowAccount = await openSavingsFrom(accountsPage, source.number);
    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    await transferPage.transferFunds('50.00', lowAccount, source.number);
    await expect(transferPage.resultPanel).toContainText('Transfer Complete');

    await accountsPage.openNewAccount();
    await accountsPage.createAccount('CHECKING', lowAccount);
    await attachScreenshot(page);

    knownDefect('DEF-11', 'an account opens even when the source has less than the $100 minimum deposit');
    await expect(accountsPage.resultPanel).not.toContainText('Account Opened!');
    await accountsPage.openAccountsOverview();
    expect(toCents(await accountsPage.getBalance(lowAccount))).toBe(5000);
});

test('ACC-06 Opening an account from a source with exactly $100 empties the source', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(90000);
    const { accountsPage, source } = await registerFundedCustomer(page);
    const hundredAccount = await openSavingsFrom(accountsPage, source.number);

    const newAccount = await openSavingsFrom(accountsPage, hundredAccount);

    await accountsPage.openAccountsOverview();
    expect(toCents(await accountsPage.getBalance(hundredAccount))).toBe(0);
    expect(toCents(await accountsPage.getBalance(newAccount))).toBe(10000);
});

test('ACC-07 Double-clicking Open New Account opens only one account', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(90000);
    const { accountsPage, accounts: before, source } = await registerFundedCustomer(page);

    await accountsPage.openNewAccount();
    await accountsPage.accountType.selectOption({ label: 'SAVINGS' });
    await accountsPage.selectSourceAccount(source.number);
    await accountsPage.openButton.dblclick();
    await expect(accountsPage.resultPanel).toContainText('Account Opened!');

    await accountsPage.openAccountsOverview();
    const after = await accountsPage.getOverviewAccounts();
    expect(after.length).toBe(before.length + 1);
    expect(toCents(await accountsPage.getBalance(source.number))).toBe(toCents(source.balance) - 10000);
});

test('ACC-08 A new account appears in the Transfer and Bill Pay account lists', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(90000);
    const { accountsPage, source } = await registerFundedCustomer(page);
    const newAccount = await openSavingsFrom(accountsPage, source.number);

    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    expect(await transferPage.getAccountOptions(transferPage.fromAccount)).toContain(newAccount);
    expect(await transferPage.getAccountOptions(transferPage.toAccount)).toContain(newAccount);

    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    const billPayOptions = await billPayPage.fromAccount.locator('option').evaluateAll(
        options => options.map(option => option.value)
    );
    expect(billPayOptions).toContain(newAccount);
});
