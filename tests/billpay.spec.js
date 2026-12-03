const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { RegisterPage } = require('../pages/RegisterPage');
const { AccountsPage } = require('../pages/AccountsPage');
const { BillPayPage } = require('../pages/BillPayPage');
const { TransactionPage } = require('../pages/TransactionPage');
const { createUser, mutationTestsEnabled, toCents } = require('../test-data/userData');
const { registerFundedCustomer, captureBankResponse, attachFinancialEvidence } = require('./helpers/financialSetup');

async function registerValidationCustomer(page) {
    const loginPage = new LoginPage(page);
    const registerPage = new RegisterPage(page);
    await loginPage.openLoginPage();
    await loginPage.openRegistration();
    await registerPage.register(createUser());
    await expect(registerPage.resultPanel).toContainText('Your account was created successfully.');
}

async function verifyBillPaymentTransaction(page, transactionPage, amount) {
    const row = transactionPage.transactionRows.filter({ hasText: 'Bill Payment to Test Payee' }).last();
    await expect(row).toBeVisible();
    const href = await row.locator('a').getAttribute('href');
    const transactionId = new URL(href, page.url()).searchParams.get('id');
    expect(transactionId).not.toBeNull();

    await transactionPage.openFindTransactions();
    await transactionPage.findByTransactionId(transactionId);
    await expect(transactionPage.transactionRows).toHaveCount(1);
    const details = (await transactionPage.getTransactionRows())[0].join(' ');
    expect((await transactionPage.getTransactionHrefs())[0]).toContain(`id=${transactionId}`);
    expect(details).toContain('Bill Payment to Test Payee');
    expect(details).toContain(amount);
    return { transactionId, details };
}

test('Bill Pay form shows payee, account and payment fields', async ({ page }) => {
    await registerValidationCustomer(page);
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

for (const [label, amount, account, verifyAccount, expectedError] of [
    ['empty payee details', '1.00', '000000000', '000000000', 'Payee name is required.'],
    ['empty payment amount', '', '000000000', '000000000', 'The amount cannot be empty.'],
    ['invalid account data', '1.00', 'invalid', 'invalid', 'Please enter a valid number.'],
    ['mismatched account numbers', '1.00', '000000000', '111111111', 'The account numbers do not match.'],
    ['non-numeric payment', 'abc', '000000000', '000000000', 'Please enter a valid amount.']
]) {
    test(`Bill Pay client validation rejects ${label}`, async ({ page }) => {
        test.setTimeout(60000);
        await registerValidationCustomer(page);
        const accountsPage = new AccountsPage(page);
        await accountsPage.openAccountsOverview();
        const accounts = await accountsPage.getOverviewAccounts();
        expect(accounts.length).toBeGreaterThan(0);
        const sourceNumber = accounts[0].number;
        const before = toCents(accounts[0].balance);

        // These cases check form validation only. Block the financial endpoint
        // so even an application validation bug cannot submit a payment.
        await page.route('**/services_proxy/bank/billpay**', route => route.abort());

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
            amount,
            fromAccount: sourceNumber
        });
        await expect(billPayPage.visibleErrors).toContainText([expectedError]);

        await accountsPage.openAccountsOverview();
        const updatedRow = accountsPage.accountRows.filter({ hasText: sourceNumber });
        expect(toCents(await updatedRow.locator('td').nth(1).textContent())).toBe(before);
    });
}

test('Pay a dummy bill and verify the funding balance changes and activity is recorded', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run bill-payment tests.');
    test.setTimeout(60000);
    const { accountsPage, accounts, source: account } = await registerFundedCustomer(page);
    const before = toCents(account.balance);
    test.skip(before < 100, 'The first account must have at least $1 available.');
    const fromAccount = account.number;
    const transactionPage = new TransactionPage(page);
    await transactionPage.openAccountActivity(fromAccount);
    const transactionsBefore = await transactionPage.getTransactionRows();

    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    const { responses } = await captureBankResponse(page, () => billPayPage.payBill({ accountNumber: '000000000', amount: '1.00', fromAccount }), '/billpay');
    expect(responses.some(response => response.status >= 200 && response.status < 300)).toBe(true);
    await expect(billPayPage.resultPanel).toContainText('Bill Payment Complete');
    await expect(billPayPage.resultPanel).toContainText('Test Payee');

    await accountsPage.openAccountsOverview();
    const updatedRow = accountsPage.accountRows.filter({ hasText: account.number });
    const afterText = await updatedRow.locator('td').nth(1).textContent();
    const after = toCents(afterText);
    expect(after).toBe(before - 100);

    await transactionPage.openAccountActivity(fromAccount);
    const transactionsAfter = await transactionPage.getTransactionRows();
    await expect(transactionPage.transactionTable).toContainText('Bill Payment to Test Payee');
    await expect(transactionPage.transactionTable).toContainText('$1.00');
    const transactionEvidence = await verifyBillPaymentTransaction(page, transactionPage, '$1.00');
    await attachFinancialEvidence({ accounts }, responses, { account: { number: fromAccount, balance: afterText } },
        { before: transactionsBefore, after: transactionsAfter, verified: transactionEvidence });
});

test('Bill Pay accepts a one-cent payment and records its amount', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run bill-payment tests.');
    test.setTimeout(60000);
    const { accountsPage, accounts, source: account } = await registerFundedCustomer(page);
    const accountNumber = account.number;
    const before = toCents(account.balance);
    test.skip(before < 1, 'The source account must have at least $0.01 available.');
    const transactionPage = new TransactionPage(page);
    await transactionPage.openAccountActivity(accountNumber);
    const transactionsBefore = await transactionPage.getTransactionRows();

    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    const { responses } = await captureBankResponse(page, () => billPayPage.payBill({ accountNumber: '000000000', amount: '0.01', fromAccount: accountNumber }), '/billpay');
    await expect(billPayPage.resultPanel).toContainText('Bill Payment Complete');
    await expect(billPayPage.resultPanel).toContainText('Test Payee');

    await accountsPage.openAccountsOverview();
    const updatedRow = accountsPage.accountRows.filter({ hasText: accountNumber });
    const afterBalance = await updatedRow.locator('td').nth(1).textContent();
    expect(toCents(afterBalance)).toBe(before - 1);
    await transactionPage.openAccountActivity(accountNumber);
    const transactionsAfter = await transactionPage.getTransactionRows();
    await expect(transactionPage.transactionTable).toContainText('$0.01');
    const transactionEvidence = await verifyBillPaymentTransaction(page, transactionPage, '$0.01');
    await attachFinancialEvidence({ accounts }, responses, { account: { number: accountNumber, balance: afterBalance } },
        { before: transactionsBefore, after: transactionsAfter, verified: transactionEvidence });
});

for (const [label, amount] of [
    ['zero payment', '0'],
    ['negative payment', '-1'],
    ['very large payment', '999999999999'],
    ['payment above available balance', 'above-balance']
]) {
    test(`Bill Pay validates ${label}`, async ({ page }) => {
        test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run bill-payment validation tests.');
        test.setTimeout(60000);
        const { accountsPage, accounts, source } = await registerFundedCustomer(page);
        const sourceNumber = source.number;
        const before = toCents(source.balance);
        const transactionPage = new TransactionPage(page);
        await transactionPage.openAccountActivity(sourceNumber);
        const transactionsBefore = await transactionPage.getTransactionRows();

        const billPayPage = new BillPayPage(page);
        await billPayPage.openBillPay();
        const { responses } = await captureBankResponse(page, () => billPayPage.payBill({
            accountNumber: '000000000',
            verifyAccount: '000000000',
            amount: amount === 'above-balance'
                ? ((before + 100) / 100).toFixed(2)
                : amount,
            fromAccount: sourceNumber
        }), '/billpay');
        await accountsPage.openAccountsOverview();
        const updatedRow = accountsPage.accountRows.filter({ hasText: sourceNumber });
        const afterBalance = await updatedRow.locator('td').nth(1).textContent();
        const after = await accountsPage.getOverviewAccounts();
        await transactionPage.openAccountActivity(sourceNumber);
        const transactionsAfter = await transactionPage.getTransactionRows();
        await attachFinancialEvidence({ accounts }, responses,
            { accounts: after }, { before: transactionsBefore, after: transactionsAfter });
        expect(toCents(afterBalance)).toBe(before);
        expect(transactionsAfter).toEqual(transactionsBefore);
    });
}
