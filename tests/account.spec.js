const { test, expect } = require('./fixtures');
const { LoginPage } = require('../pages/LoginPage');
const { AccountsPage } = require('../pages/AccountsPage');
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

test('Overview lists existing customer accounts, balances, and matching Total', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    test.skip(!customerStatus.hasAccount, 'The configured customer has no existing account.');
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

test('Open account page offers Checking and Savings account types and source selector', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openNewAccount();
    await expect(accountsPage.accountType.locator('option')).toHaveText(['CHECKING', 'SAVINGS']);
    await expect(accountsPage.fromAccount).toBeVisible();
});

for (const accountType of ['CHECKING', 'SAVINGS']) {
    test(`Create a ${accountType.toLowerCase()} account and verify overview balance and initial transaction`, async ({ page, customerStatus }) => {
        test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run account-creation tests.');
        await login(page, customerStatus);
        test.skip(!customerStatus.hasFundingAccount, 'A funded source account with at least $100 is required.');

        const accountsPage = new AccountsPage(page);
        await accountsPage.openAccountsOverview();
        const beforeAccounts = await accountsPage.getOverviewAccounts();
        const fundedAccounts = beforeAccounts.filter(account => toCents(account.balance) >= 10000);

        await accountsPage.openNewAccount();
        const sourceOptions = await accountsPage.getSourceAccountOptions();
        test.skip(sourceOptions.length === 0 || fundedAccounts.length === 0,
            'A source account with at least $100 is required to open a new account.');

        const sourceAccount = fundedAccounts.find(account => sourceOptions.includes(account.number));
        test.skip(!sourceAccount, 'No selectable source account has at least $100 available.');
        const beforeSourceCents = toCents(sourceAccount.balance);

        const created = await accountsPage.createAccount(accountType, sourceAccount.number);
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
    });
}
