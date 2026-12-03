const { test, expect } = require('./fixtures');
const { LoginPage } = require('../pages/LoginPage');
const { AccountsPage } = require('../pages/AccountsPage');
const { BillPayPage } = require('../pages/BillPayPage');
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

test('Bill Pay form shows payee, account and payment fields', async ({ page, customerStatus }) => {
    await login(page, customerStatus);
    test.skip(!customerStatus.hasAccount, 'The configured customer has no existing source account.');
    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    await expect(billPayPage.payeeName).toBeVisible();
    await expect(billPayPage.address).toBeVisible();
    await expect(billPayPage.city).toBeVisible();
    await expect(billPayPage.state).toBeVisible();
    await expect(billPayPage.zipCode).toBeVisible();
    await expect(billPayPage.phone).toBeVisible();
    await expect(billPayPage.accountNumber).toBeVisible();
    await expect(billPayPage.verifyAccount).toBeVisible();
    await expect(billPayPage.amount).toBeVisible();
    await expect(billPayPage.fromAccount).toBeVisible();
    await expect(billPayPage.payButton).toBeVisible();
});

test('Pay a dummy bill and verify the funding balance changes and activity is recorded', async ({ page, customerStatus }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run bill-payment tests.');
    await login(page, customerStatus);
    test.skip(!customerStatus.hasBillPayFunds, 'A source account with at least $1 is required.');
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    const accounts = await accountsPage.getOverviewAccounts();
    test.skip(accounts.length === 0, 'A source account is required for bill payment.');
    const account = accounts[0];
    const before = toCents(account.balance);
    test.skip(before < 100, 'The first account must have at least $1 available.');
    const fromAccount = account.number;

    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    await billPayPage.payBill({ accountNumber: '000000000', amount: '1.00', fromAccount });
    await expect(billPayPage.resultPanel).toContainText('Bill Payment Complete');
    await expect(billPayPage.resultPanel).toContainText('Test Payee');

    await accountsPage.openAccountsOverview();
    const updatedRow = accountsPage.accountRows.filter({ hasText: account.number });
    const afterText = await updatedRow.locator('td').nth(1).textContent();
    const after = toCents(afterText);
    expect(after).toBe(before - 100);

    await updatedRow.getByRole('link').click();
    await expect(page.locator('#transactionTable')).toContainText('Bill Payment to Test Payee');
    await expect(page.locator('#transactionTable')).toContainText('$1.00');
});

test('Bill Pay accepts a one-cent payment and records its amount', async ({ page, customerStatus }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run bill-payment tests.');
    await login(page, customerStatus);
    test.skip(!customerStatus.hasBillPayFunds, 'A source account with at least $1 is required.');
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    const accounts = await accountsPage.getOverviewAccounts();
    test.skip(accounts.length === 0, 'A source account is required for bill payment.');
    const account = accounts[0];
    const accountNumber = account.number;
    const before = toCents(account.balance);
    test.skip(before < 1, 'The source account must have at least $0.01 available.');

    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    await billPayPage.payBill({ accountNumber: '000000000', amount: '0.01', fromAccount: accountNumber });
    await expect(billPayPage.resultPanel).toContainText('Bill Payment Complete');
    await expect(billPayPage.resultPanel).toContainText('Test Payee');

    await accountsPage.openAccountsOverview();
    const updatedRow = accountsPage.accountRows.filter({ hasText: accountNumber });
    expect(toCents(await updatedRow.locator('td').nth(1).textContent())).toBe(before - 1);
    await updatedRow.getByRole('link').click();
    await expect(page.locator('#transactionTable')).toContainText('$0.01');
});

for (const [label, amount, account, verifyAccount, expectedError] of [
    ['empty payee details', '1.00', '000000000', '000000000', 'Payee name is required.'],
    ['empty payment amount', '', '000000000', '000000000', 'The amount cannot be empty.'],
    ['invalid account data', '1.00', 'invalid', 'invalid', 'Please enter a valid number.'],
    ['mismatched account numbers', '1.00', '000000000', '111111111', 'The account numbers do not match.'],
    ['non-numeric payment', 'abc', '000000000', '000000000', 'Please enter a valid amount.'],
    ['zero payment', '0', '000000000', '000000000', null],
    ['negative payment', '-1', '000000000', '000000000', null],
    ['very large payment', '999999999999', '000000000', '000000000', null],
    ['payment above available balance', 'above-balance', '000000000', '000000000', null]
]) {
    test(`Bill Pay validates ${label}`, async ({ page, customerStatus }) => {
        test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run bill-payment validation tests.');
        await login(page, customerStatus);
        test.skip(!customerStatus.hasAccount, 'The configured customer has no source account.');
        const accountsPage = new AccountsPage(page);
        await accountsPage.openAccountsOverview();
        const accounts = await accountsPage.getOverviewAccounts();
        test.skip(accounts.length === 0, 'A source account is required for bill-payment validation.');
        const source = accounts[0];
        const sourceNumber = source.number;
        const before = toCents(source.balance);

        const billPayPage = new BillPayPage(page);
        await billPayPage.openBillPay();
        await billPayPage.payBill({
            name: label === 'empty payee details' ? '' : 'Test Payee',
            address: label === 'empty payee details' ? '' : '1 Sample Road',
            city: label === 'empty payee details' ? '' : 'Test City',
            state: label === 'empty payee details' ? '' : 'CA',
            zipCode: label === 'empty payee details' ? '' : '90210',
            phone: label === 'empty payee details' ? '' : '5551234567',
            accountNumber: account,
            verifyAccount,
            amount: amount === 'above-balance'
                ? ((before + 100) / 100).toFixed(2)
                : amount,
            fromAccount: sourceNumber
        });
        await expect(billPayPage.resultPanel).not.toContainText('Bill Payment Complete');
        if (expectedError) {
            await expect(billPayPage.visibleErrors).toContainText([expectedError]);
        }

        await accountsPage.openAccountsOverview();
        const updatedRow = accountsPage.accountRows.filter({ hasText: sourceNumber });
        expect(toCents(await updatedRow.locator('td').nth(1).textContent())).toBe(before);
    });
}
