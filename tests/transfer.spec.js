const { test, expect } = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { AccountsPage } = require('../pages/AccountsPage');
const { TransferPage } = require('../pages/TransferPage');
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

test('Transfer page displays amount and source and destination account fields', async ({ page }) => {
    await login(page);
    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    await expect(transferPage.amount).toBeVisible();
    await expect(transferPage.fromAccount).toBeVisible();
    await expect(transferPage.toAccount).toBeVisible();
});

test('Transfer a controlled amount and verify both account balances change', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run fund-transfer tests.');
    await login(page);
    const accountsPage = new AccountsPage(page);
    await accountsPage.openAccountsOverview();
    const rows = accountsPage.accountRows;
    const count = await rows.count();
    test.skip(count < 2, 'At least two accounts are required for a transfer.');
    const before = await rows.evaluateAll(items => items.slice(0, 2).map(row => ({
        balance: Number(row.cells[1].textContent.replace(/[$,]/g, '').trim())
    })));
    test.skip(before[0].balance < 1, 'The source account must have at least $1 available.');
    const accountIds = await rows.locator('a').evaluateAll(links => links.slice(0, 2).map(link => link.textContent.trim()));

    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    const source = await transferPage.fromAccount.locator('option').nth(0).getAttribute('value');
    const destination = await transferPage.toAccount.locator('option').nth(1).getAttribute('value');
    test.skip(!source || !destination || source === destination, 'Two distinct accounts are required.');
    await transferPage.transferFunds('1.00', source, destination);
    await expect(transferPage.resultPanel).toContainText('Transfer Complete');

    await accountsPage.openAccountsOverview();
    const after = await rows.evaluateAll(items => items.slice(0, 2).map(row =>
        Number(row.cells[1].textContent.replace(/[$,]/g, '').trim())
    ));
    expect(after[0]).toBe(before[0].balance - 1);
    expect(after[1]).toBe(before[1].balance + 1);
    expect(accountIds).toHaveLength(2);
    await rows.first().getByRole('link').click();
    await expect(page.locator('#transactionTable')).toContainText('Transfer');
});

for (const scenario of [
    ['zero amount', '0'],
    ['negative amount', '-1'],
    ['decimal amount', '0.50'],
    ['amount above available balance', '99999999']
]) {
    test(`Transfer rejects ${scenario[0]}`, async ({ page }) => {
        test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run transfer boundary checks.');
        await login(page);
        const transferPage = new TransferPage(page);
        await transferPage.openTransfer();
        const options = await transferPage.fromAccount.locator('option').evaluateAll(items => items.map(item => item.value).filter(Boolean));
        test.skip(options.length < 2, 'Two accounts are required to check transfer validation.');
        await transferPage.transferFunds(scenario[1], options[0], options[1]);
        await expect(transferPage.resultPanel).not.toContainText('Transfer Complete');
    });
}

test('Transfer validation handles selecting the same account twice', async ({ page }) => {
    test.skip(!mutationTestsEnabled(), 'Set PARABANK_MUTATION_TESTS=true to run transfer boundary checks.');
    await login(page);
    const transferPage = new TransferPage(page);
    await transferPage.openTransfer();
    const options = await transferPage.fromAccount.locator('option').evaluateAll(items => items.map(item => item.value).filter(Boolean));
    test.skip(options.length === 0, 'A source account is required.');
    await transferPage.transferFunds('1.00', options[0], options[0]);
    await expect(transferPage.resultPanel).not.toContainText('Transfer Complete');
});
