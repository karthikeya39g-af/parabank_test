const { test, expect } = require('./fixtures');
const { LoginPage } = require('../pages/LoginPage');
const { AccountsPage } = require('../pages/AccountsPage');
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

test('Overview lists the existing customer accounts and balances', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    test.skip(!customerStatus.hasAccount, 'The configured customer has no existing accounts.');
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    await expect(accountsPage.accountRows.first()).toBeVisible();
    await expect(page.locator('#rightPanel')).toContainText('Account');
});

for (const accountType of ['CHECKING', 'SAVINGS']) {
    test(`Create a ${accountType.toLowerCase()} account and verify its number`, async ({ page, customerStatus }) => {
        test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run account-creation tests.');
        await login(page, customerStatus);
        test.skip(!customerStatus.hasFundingAccount, 'The configured customer has no account with at least $100.');
        const accountsPage = new AccountsPage(page);
        await accountsPage.openAccountsOverview();
        const fundedAccounts = (await accountsPage.getOverviewAccounts())
            .map(account => ({ ...account, balanceCents: toCents(account.balance) }))
            .filter(account => account.balanceCents >= 10000);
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
        const newAccountRow = accountsPage.accountRows.filter({ hasText: accountNumber });
        await expect(newAccountRow).toHaveCount(1);
        expect(toCents(await newAccountRow.locator('td').nth(1).textContent())).toBe(10000);
        const sourceRow = accountsPage.accountRows.filter({ hasText: sourceAccount.number });
        expect(toCents(await sourceRow.locator('td').nth(1).textContent()))
            .toBe(sourceAccount.balanceCents - 10000);
        await newAccountRow.getByRole('link').click();
        await expect(accountsPage.accountNumber).toHaveText(accountNumber);
        await expect(accountsPage.accountTypeText).toHaveText(accountType);
        await expect(accountsPage.balance).toContainText('$100.00');
    });
}

test('Open account page offers Checking and Savings account types', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openNewAccount();
    await expect(accountsPage.accountType.locator('option')).toHaveText(['CHECKING', 'SAVINGS']);
    await expect(accountsPage.fromAccount).toBeVisible();
});
