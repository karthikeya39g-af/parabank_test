const base = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { AccountsPage } = require('../pages/AccountsPage');
const { getExistingAccountUser, toCents } = require('../test-data/userData');

const test = base.test.extend({
    customerStatus: [async ({ browser }, use) => {
        const page = await browser.newPage();
        const loginPage = new LoginPage(page);
        const credentials = getExistingAccountUser();

        await loginPage.openLoginPage();
        await loginPage.login(credentials.username, credentials.password);

        const authenticated = await loginPage.logoutLink.isVisible().catch(() => false);
        let accounts = [];
        if (authenticated) {
            const accountsPage = new AccountsPage(page);
            await accountsPage.openAccountsOverview();
            accounts = await accountsPage.getOverviewAccounts();
        }

        await use({
            authenticated,
            hasAccount: accounts.length > 0,
            hasFundingAccount: accounts.some(account => toCents(account.balance) >= 10000),
            hasBillPayFunds: accounts.some(account => toCents(account.balance) >= 100),
            hasTwoAccounts: new Set(accounts.map(account => account.number)).size >= 2
        });
        await page.close();
    }, { scope: 'worker' }]
});

module.exports = { test, expect: base.expect };
