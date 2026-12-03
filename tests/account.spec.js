const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { RegisterPage } = require('../pages/RegisterPage');
const { AccountsPage } = require('../pages/AccountsPage');
const { TransactionPage } = require('../pages/TransactionPage');
const { createUser, mutationTestsEnabled, toCents } = require('../test-data/userData');
const { registerFundedCustomer, captureBankResponse, attachFinancialEvidence } = require('./helpers/financialSetup');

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

test('Overview lists customer accounts, balances, and matching Total', async ({ page }) => {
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

test('Open account page offers Checking and Savings account types and source selector', async ({ page }) => {
    await registerCustomer(page);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openNewAccount();
    await expect(accountsPage.accountType.locator('option')).toHaveText(['CHECKING', 'SAVINGS']);
    await expect(accountsPage.fromAccount).toBeVisible();
});

for (const accountType of ['CHECKING', 'SAVINGS']) {
    test(`Create a ${accountType.toLowerCase()} account and verify overview balance and initial transaction`, async ({ page }) => {
        test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run account-creation tests.');
        const { accountsPage, accounts: beforeAccounts, source: sourceAccount } = await registerFundedCustomer(page);
        await accountsPage.openNewAccount();
        const sourceOptions = await accountsPage.getSourceAccountOptions();
        test.skip(!sourceOptions.includes(sourceAccount.number), 'The funded source account is not selectable.');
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
