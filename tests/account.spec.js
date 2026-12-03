const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { AccountsPage } = require('../pages/AccountsPage');
const { getExistingAccountUser, mutationTestsEnabled } = require('../test-data/userData');

async function login(page) {
    const loginPage = new LoginPage(page);
    const credentials = getExistingAccountUser();
    await loginPage.openLoginPage();
    await loginPage.login(credentials.username, credentials.password);
    if (!(await loginPage.logoutLink.isVisible().catch(() => false))) {
        test.skip(true, 'Configured demo customer credentials could not authenticate.');
    }
}

test('Overview lists the existing customer accounts and balances', async ({ page }) => {
    await login(page);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    await expect(accountsPage.accountRows.first()).toBeVisible();
    await expect(page.locator('#rightPanel')).toContainText('Account');
});

for (const accountType of ['CHECKING', 'SAVINGS']) {
    test(`Create a ${accountType.toLowerCase()} account and verify its number`, async ({ page }) => {
        test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run account-creation tests.');
        await login(page);
        const accountsPage = new AccountsPage(page);
        await accountsPage.openAccountsOverview();
        const fundedAccounts = (await accountsPage.getOverviewAccounts())
            .filter(account => account.balance >= 100);
        await accountsPage.openNewAccount();
        const sourceAccounts = await accountsPage.getSourceAccountOptions();
        test.skip(sourceAccounts.length === 0 || fundedAccounts.length === 0,
            'A source account with at least $100 is required to open a new account.');
        const sourceAccount = fundedAccounts.find(account => sourceAccounts.includes(account.number));
        test.skip(!sourceAccount, 'No account has the required $100 available funding balance.');

        const created = await accountsPage.createAccount(accountType, sourceAccount.number);
        expect(created).toBe(true);
        await expect(accountsPage.resultPanel).toContainText('Congratulations');
        const accountNumber = await accountsPage.getNewAccountNumber();
        expect(accountNumber).not.toBe('');
        await accountsPage.openAccountsOverview();
        await expect(accountsPage.accountRows).toContainText(accountNumber);
    });
}

test('Open account page offers Checking and Savings account types', async ({ page }) => {
    await login(page);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openNewAccount();
    await expect(accountsPage.accountType.locator('option')).toHaveText(['CHECKING', 'SAVINGS']);
    await expect(accountsPage.fromAccount).toBeVisible();
});
