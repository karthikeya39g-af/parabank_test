const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { AccountsPage } = require('../pages/AccountsPage');
const { BillPayPage } = require('../pages/BillPayPage');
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

test('Bill Pay form shows payee, account and payment fields', async ({ page }) => {
    await login(page);
    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    await expect(billPayPage.payeeName).toBeVisible();
    await expect(billPayPage.accountNumber).toBeVisible();
    await expect(billPayPage.verifyAccount).toBeVisible();
    await expect(billPayPage.amount).toBeVisible();
    await expect(billPayPage.fromAccount).toBeVisible();
});

test('Pay a dummy bill and verify the funding balance changes', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run bill-payment tests.');
    await login(page);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    const row = accountsPage.accountRows.first();
    const beforeText = await row.locator('td').nth(1).textContent();
    const before = Number(beforeText.replace(/[$,]/g, '').trim());
    test.skip(before < 1, 'The first account must have at least $1 available.');
    const fromAccount = await row.locator('a').textContent();

    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    await billPayPage.payBill({ accountNumber: '000000000', amount: '1.00', fromAccount: fromAccount.trim() });
    await expect(billPayPage.resultPanel).toContainText('Bill Payment Complete');
    await expect(billPayPage.resultPanel).toContainText('Test Payee');

    await accountsPage.openAccountsOverview();
    const afterText = await row.locator('td').nth(1).textContent();
    const after = Number(afterText.replace(/[$,]/g, '').trim());
    expect(after).toBe(before - 1);
});

for (const [label, amount, account, verifyAccount] of [
    ['empty payee details', '1.00', '000000000', '000000000'],
    ['invalid account data', '1.00', 'invalid', 'invalid'],
    ['mismatched account numbers', '1.00', '000000000', '111111111'],
    ['zero payment', '0', '000000000', '000000000'],
    ['negative payment', '-1', '000000000', '000000000'],
    ['payment above available balance', '99999999', '000000000', '000000000']
]) {
    test(`Bill Pay validates ${label}`, async ({ page }) => {
        test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run bill-payment validation tests.');
        await login(page);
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
            amount
        });
        await expect(billPayPage.resultPanel).not.toContainText('Bill Payment Complete');
    });
}
