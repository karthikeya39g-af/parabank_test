const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { AccountsPage } = require('../pages/AccountsPage');
const { TransferPage } = require('../pages/TransferPage');
const { BillPayPage } = require('../pages/BillPayPage');
const { TransactionPage } = require('../pages/TransactionPage');
const { mutationTestsEnabled, toCents } = require('../test-data/userData');
const {
    registerCustomer,
    registerFundedCustomer,
    addSecondAccount,
    attachScreenshot,
    knownDefect
} = require('./helpers/financialSetup');

const SKIP_REASON = 'Financial tests are turned off (PARABANK_MUTATION_TESTS=false).';
const ACCOUNTS_PATH = /customers\/(\d+)\/accounts/;

// Registers a customer and returns their customer ID and first account number.
async function registerAndRead(page) {
    const user = await registerCustomer(page);
    const accountsPage = new AccountsPage(page);
    const [response] = await Promise.all([
        page.waitForResponse(res => ACCOUNTS_PATH.test(res.url())),
        accountsPage.openAccountsOverview()
    ]);
    const [account] = await accountsPage.getOverviewAccounts();
    return { user, customerId: response.url().match(ACCOUNTS_PATH)[1], account };
}

test('SEC-01 A customer cannot read another customer\'s accounts through the API', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const customerA = await registerAndRead(page);
    await loginPage.logout();

    await registerCustomer(page);
    // Same session cookies as the page, so this is customer B asking for A's data.
    const apiUrl = new URL(`services/bank/customers/${customerA.customerId}/accounts`, page.url()).toString();
    const result = await page.request.get(apiUrl, {
        headers: { Accept: 'application/json' }
    });
    await test.info().attach('api-response.txt', {
        body: `HTTP ${result.status()}\n${await result.text()}`,
        contentType: 'text/plain'
    });

    knownDefect('DEF-13', 'the REST API returns another customer\'s accounts');
    expect([401, 403]).toContain(result.status());
});

test('SEC-02 A customer cannot open another customer\'s account activity page', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const customerA = await registerAndRead(page);
    await loginPage.logout();

    await registerCustomer(page);
    await page.goto(`activity.htm?id=${customerA.account.number}`);
    await attachScreenshot(page);

    const transactionPage = new TransactionPage(page);
    await expect(transactionPage.accountIdText).not.toHaveText(customerA.account.number);
    await expect(transactionPage.balanceText).not.toHaveText(customerA.account.balance);
});

test('SEC-03 Account activity needs a login', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const customer = await registerAndRead(page);
    await loginPage.logout();

    await page.goto(`activity.htm?id=${customer.account.number}`);

    await expect(loginPage.usernameInput).toBeVisible();
    await expect(new TransactionPage(page).balanceText).toBeHidden();
});

test('SEC-04 A transfer sent after the session is lost does not move money', async ({ page, context }) => {
    test.skip(!mutationTestsEnabled(), SKIP_REASON);
    test.setTimeout(90000);
    const { user, accountsPage, source } = await registerFundedCustomer(page);
    const accounts = await addSecondAccount(page, accountsPage, source);
    const sourceBefore = accounts.find(account => account.number === source.number);
    const destination = accounts.find(account => account.number !== source.number);

    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    await context.clearCookies();
    await transferPage.transferFunds('1.00', source.number, destination.number);
    await expect(transferPage.successPanel).toBeHidden();

    const loginPage = new LoginPage(page);
    await loginPage.openLoginPage();
    await loginPage.login(user.username, user.password);
    await accountsPage.openAccountsOverview();
    expect(toCents(await accountsPage.getBalance(source.number))).toBe(toCents(sourceBefore.balance));
    expect(toCents(await accountsPage.getBalance(destination.number))).toBe(toCents(destination.balance));
});

test('ERR-01 Transfer page shows an error when the server fails', async ({ page }) => {
    await registerCustomer(page);
    // The route answers instead of ParaBank, so nothing is transferred.
    await page.route('**/services_proxy/bank/transfer**', route =>
        route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Internal Server Error"}' }));

    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    await transferPage.transferFunds('1.00');

    await expect(transferPage.errorPanel).toBeVisible();
    await expect(transferPage.successPanel).toBeHidden();
});

test('ERR-02 Bill Pay shows an error when the server fails', async ({ page }) => {
    await registerCustomer(page);
    await page.route('**/services_proxy/bank/billpay**', route =>
        route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Internal Server Error"}' }));

    const billPayPage = new BillPayPage(page);
    await billPayPage.openBillPay();
    await billPayPage.payBill({ accountNumber: '12345', amount: '1.00' });

    await expect(billPayPage.errorPanel).toBeVisible();
    await expect(billPayPage.successPanel).toBeHidden();
});

test('ERR-03 Accounts Overview shows an error when the account list fails to load', async ({ page }) => {
    await registerCustomer(page);
    await page.route(/services_proxy\/bank\/customers\/\d+\/accounts/, route =>
        route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Internal Server Error"}' }));

    const accountsPage = new AccountsPage(page);
    await accountsPage.overviewLink.click();

    await expect(accountsPage.overviewError).toBeVisible();
    await expect(accountsPage.accountRows).toHaveCount(0);
});
