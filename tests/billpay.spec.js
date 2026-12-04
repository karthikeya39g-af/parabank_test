const { test, expect } = require('@playwright/test');
const { AccountsPage } = require('../pages/AccountsPage');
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
const BILL_PAY_REQUEST = '**/services_proxy/bank/billpay**';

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

// Registers a customer, notes the first account and its balance, and blocks the
// payment request so a validation bug can never send a real payment.
async function prepareValidationCheck(page) {
    await registerCustomer(page);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    const accounts = await accountsPage.getOverviewAccounts();
    expect(accounts.length).toBeGreaterThan(0);
    await page.route(BILL_PAY_REQUEST, route => route.abort());
    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    return { accountsPage, billPayPage, sourceNumber: accounts[0].number, before: toCents(accounts[0].balance) };
}

async function expectBalanceUnchanged(accountsPage, sourceNumber, before) {
    await accountsPage.openAccountsOverview();
    expect(toCents(await accountsPage.getBalance(sourceNumber))).toBe(before);
}

test('BP-01 Bill Pay form shows payee, account and payment fields', async ({ page }) => {
    await registerCustomer(page);
    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    for (const field of [
        billPayPage.payeeName, billPayPage.address, billPayPage.city, billPayPage.state,
        billPayPage.zipCode, billPayPage.phone, billPayPage.accountNumber, billPayPage.verifyAccount,
        billPayPage.amount, billPayPage.fromAccount, billPayPage.payButton
    ]) {
        await expect(field).toBeVisible();
    }
});

for (const [id, label, amount, account, verifyAccount, expectedError] of [
    ['BP-04', 'empty payee details', '1.00', '000000000', '000000000', 'Payee name is required.'],
    ['BP-05', 'empty payment amount', '', '000000000', '000000000', 'The amount cannot be empty.'],
    ['BP-06', 'invalid account data', '1.00', 'invalid', 'invalid', 'Please enter a valid number.'],
    ['BP-07', 'mismatched account numbers', '1.00', '000000000', '111111111', 'The account numbers do not match.'],
    ['BP-08', 'non-numeric payment', 'abc', '000000000', '000000000', 'Please enter a valid amount.']
]) {
    test(`${id} Bill Pay client validation rejects ${label}`, async ({ page }) => {
        test.setTimeout(60000);
        const { accountsPage, billPayPage, sourceNumber, before } = await prepareValidationCheck(page);
        const emptyPayee = label === 'empty payee details';
        await billPayPage.payBill({
            name: emptyPayee ? '' : 'Test Payee',
            address: emptyPayee ? '' : '1 Sample Road',
            city: emptyPayee ? '' : 'Test City',
            state: emptyPayee ? '' : 'CA',
            zipCode: emptyPayee ? '' : '90210',
            phone: emptyPayee ? '' : '5551234567',
            accountNumber: account,
            verifyAccount,
            amount,
            fromAccount: sourceNumber
        });
        await expect(billPayPage.visibleErrors).toContainText([expectedError]);
        await expectBalanceUnchanged(accountsPage, sourceNumber, before);
    });
}

// BP-13 to BP-19: each payee field on its own (messages from the ParaBank bill pay page).
for (const [id, field, message] of [
    ['BP-13', 'address', 'Address is required.'],
    ['BP-14', 'city', 'City is required.'],
    ['BP-15', 'state', 'State is required.'],
    ['BP-16', 'zipCode', 'Zip Code is required.'],
    ['BP-17', 'phone', 'Phone number is required.'],
    ['BP-18', 'accountNumber', 'Account number is required.'],
    ['BP-19', 'verifyAccount', 'Account number is required.']
]) {
    test(`${id} Bill Pay requires payee ${field} on its own`, async ({ page }) => {
        test.setTimeout(60000);
        const { accountsPage, billPayPage, sourceNumber, before } = await prepareValidationCheck(page);
        const details = { accountNumber: '12345', verifyAccount: '12345', amount: '1.00', fromAccount: sourceNumber };
        details[field] = '';

        await billPayPage.payBill(details);

        await expect(billPayPage.validationErrors.filter({ hasText: message })).toHaveCount(1);
        await expect(billPayPage.successPanel).toBeHidden();
        await expectBalanceUnchanged(accountsPage, sourceNumber, before);
    });
}

test('BP-21 Bill Pay rejects letters in the payee ZIP code and phone number', async ({ page }) => {
    test.setTimeout(60000);
    const { billPayPage, sourceNumber } = await prepareValidationCheck(page);

    await billPayPage.payBill({
        zipCode: 'ABCDE',
        phone: 'phone-text',
        accountNumber: '12345',
        amount: '1.00',
        fromAccount: sourceNumber
    });
    await attachScreenshot(page);

    // The bill pay form only checks that these fields are not empty.
    knownDefect('DEF-16', 'Bill Pay accepts letters in the payee ZIP code and phone number');
    await expect(billPayPage.validationErrors).not.toHaveCount(0);
});

test('BP-02 Pay a dummy bill and verify the funding balance changes and activity is recorded', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(60000);
    const { accountsPage, accounts, source: account } = await registerFundedCustomer(page);
    const before = toCents(account.balance);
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
    const afterText = await accountsPage.getBalance(fromAccount);
    expect(toCents(afterText)).toBe(before - 100);

    await transactionPage.openAccountActivity(fromAccount);
    const transactionsAfter = await transactionPage.getTransactionRows();
    await expect(transactionPage.transactionTable).toContainText('Bill Payment to Test Payee');
    await expect(transactionPage.transactionTable).toContainText('$1.00');
    const transactionEvidence = await verifyBillPaymentTransaction(page, transactionPage, '$1.00');
    await attachFinancialEvidence({ accounts }, responses, { account: { number: fromAccount, balance: afterText } },
        { before: transactionsBefore, after: transactionsAfter, verified: transactionEvidence });
});

test('BP-03 Bill Pay accepts a one-cent payment and records its amount', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(60000);
    const { accountsPage, accounts, source: account } = await registerFundedCustomer(page);
    const accountNumber = account.number;
    const before = toCents(account.balance);
    const transactionPage = new TransactionPage(page);
    await transactionPage.openAccountActivity(accountNumber);
    const transactionsBefore = await transactionPage.getTransactionRows();

    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    const { responses } = await captureBankResponse(page, () => billPayPage.payBill({ accountNumber: '000000000', amount: '0.01', fromAccount: accountNumber }), '/billpay');
    await expect(billPayPage.resultPanel).toContainText('Bill Payment Complete');
    await expect(billPayPage.resultPanel).toContainText('Test Payee');

    await accountsPage.openAccountsOverview();
    const afterBalance = await accountsPage.getBalance(accountNumber);
    expect(toCents(afterBalance)).toBe(before - 1);
    await transactionPage.openAccountActivity(accountNumber);
    const transactionsAfter = await transactionPage.getTransactionRows();
    await expect(transactionPage.transactionTable).toContainText('$0.01');
    const transactionEvidence = await verifyBillPaymentTransaction(page, transactionPage, '$0.01');
    await attachFinancialEvidence({ accounts }, responses, { account: { number: accountNumber, balance: afterBalance } },
        { before: transactionsBefore, after: transactionsAfter, verified: transactionEvidence });
});

for (const [id, label, amount, defect] of [
    ['BP-09', 'zero payment', '0', 'DEF-06'],
    ['BP-10', 'negative payment', '-1', 'DEF-07'],
    ['BP-11', 'very large payment', '999999999999', 'DEF-09'],
    ['BP-12', 'payment above available balance', 'above-balance', 'DEF-08']
]) {
    test(`${id} Bill Pay rejects a ${label}`, async ({ page }) => {
        test.skip(!mutationTestsEnabled(), SKIP_REASON);
        test.setTimeout(60000);
        const { accountsPage, accounts, source } = await registerFundedCustomer(page);
        const sourceNumber = source.number;
        const before = toCents(source.balance);
        const transactionPage = new TransactionPage(page);
        await transactionPage.openAccountActivity(sourceNumber);
        const transactionsBefore = await transactionPage.getTransactionRows();

        const billPayPage = new BillPayPage(page);
        await billPayPage.openBillPay();
        knownDefect(defect, `ParaBank accepts a ${label}`);
        const { responses } = await captureBankResponse(page, () => billPayPage.payBill({
            accountNumber: '000000000',
            verifyAccount: '000000000',
            amount: amount === 'above-balance'
                ? ((before + 100) / 100).toFixed(2)
                : amount,
            fromAccount: sourceNumber
        }), '/billpay');
        await attachScreenshot(page, 'after-submit.png');
        await accountsPage.openAccountsOverview();
        const afterBalance = await accountsPage.getBalance(sourceNumber);
        const after = await accountsPage.getOverviewAccounts();
        await transactionPage.openAccountActivity(sourceNumber);
        const transactionsAfter = await transactionPage.getTransactionRows();
        await attachFinancialEvidence({ accounts }, responses,
            { accounts: after }, { before: transactionsBefore, after: transactionsAfter });
        expect(toCents(afterBalance)).toBe(before);
        expect(transactionsAfter).toEqual(transactionsBefore);
    });
}

test('BP-20 Bill Pay with three decimal places is rejected or rounded, and the account still opens', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(60000);
    const { accountsPage, source } = await registerFundedCustomer(page);
    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    await billPayPage.payBill({ accountNumber: '000000000', amount: '0.125', fromAccount: source.number });
    await attachScreenshot(page, 'after-submit.png');

    // A transfer of $0.125 left both accounts unreadable (DEF-10); check bill pay does not do the same.
    await accountsPage.openAccountsOverview();
    const charged = toCents(source.balance) - toCents(await accountsPage.getBalance(source.number));
    expect([0, 12, 13]).toContain(charged);
});

test('BP-22 Bill Pay handles a 256-character payee name without an internal error', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(60000);
    const { accountsPage, source } = await registerFundedCustomer(page);
    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    await billPayPage.payBill({ name: 'P'.repeat(256), accountNumber: '000000000', amount: '1.00', fromAccount: source.number });

    await expect(page.locator('#billpayResult:visible, #rightPanel .error:visible').first()).toBeVisible();
    await expect(billPayPage.errorPanel).toBeHidden();
    const paid = await billPayPage.successPanel.isVisible();

    await accountsPage.openAccountsOverview();
    expect(toCents(await accountsPage.getBalance(source.number))).toBe(toCents(source.balance) - (paid ? 100 : 0));
});

test('BP-23 Double-clicking Send Payment pays only once', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(60000);
    const { accountsPage, source } = await registerFundedCustomer(page);
    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    await billPayPage.fillBill({ accountNumber: '000000000', amount: '1.00', fromAccount: source.number });

    await billPayPage.payButton.dblclick();
    await expect(billPayPage.resultPanel).toContainText('Bill Payment Complete');

    await accountsPage.openAccountsOverview();
    expect(toCents(await accountsPage.getBalance(source.number))).toBe(toCents(source.balance) - 100);
});
