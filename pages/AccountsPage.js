const { BasePage } = require('./BasePage');

class AccountsPage extends BasePage {
    constructor(page) {
        super(page);

        this.openAccountLink = page.getByRole('link', {
            name: 'Open New Account',
            exact: true
        });
        this.accountType = page.locator('#type');
        this.fromAccount = page.locator('#fromAccountId');
        this.openButton = page.getByRole('button', { name: 'Open New Account' });
        this.resultPanel = page.locator('#rightPanel');
        this.newAccountNumber = page.locator('#newAccountId');

        this.overviewLink = page.getByRole('link', {
            name: 'Accounts Overview',
            exact: true
        });
        // Exclude the trailing summary "Total" row, which has no account link.
        this.accountRows = page.locator('#accountTable tbody tr:has(td a)');
        this.totalRow = page.locator('#accountTable tbody tr').filter({ hasText: 'Total' });
        this.accountNumber = page.locator('#accountId');
        this.accountTypeText = page.locator('#accountType');
        this.balance = page.locator('#balance');
        this.availableBalance = page.locator('#availableBalance');
        this.heading = page.getByRole('heading', { name: 'Accounts Overview' });
        this.overviewError = page.locator('#showError .error, #rightPanel .error');
    }

    async openNewAccount() {
        await Promise.all([
            this.page.waitForResponse(
                res => res.url().includes('/services_proxy/bank/customers/') && res.url().includes('/accounts'),
                { timeout: 10000 }
            ).catch(() => null),
            this.openAccountLink.click()
        ]);
        await this.accountType.waitFor({ state: 'visible' });
        await this.fromAccount.locator('option').first().waitFor({ state: 'attached', timeout: 3000 }).catch(() => null);
    }

    async selectSourceAccount(accountNumber) {
        await this.fromAccount.waitFor({ state: 'visible' });
        const values = await this.getSourceAccountOptions();
        if (values.length === 0) return false;
        const selectedAccount = accountNumber || values[0];
        if (!values.includes(String(selectedAccount))) return false;
        await this.fromAccount.selectOption(String(selectedAccount));
        return true;
    }

    async createAccount(type, sourceAccount) {
        await this.accountType.selectOption({ label: type });
        const selected = await this.selectSourceAccount(sourceAccount);
        if (!selected) return false;
        await this.openButton.click();
        return true;
    }


    async openAccountsOverview() {
        await this.overviewLink.click();

        const internalError = this.page.getByText(
            'An internal error has occurred and has been logged.',
            { exact: true }
        );

        await Promise.race([
            this.accountRows.first().waitFor({
                state: 'visible',
                timeout: 15000
            }),
            internalError.waitFor({
                state: 'visible',
                timeout: 15000
            }).then(() => {
                throw new Error(
                    'ParaBank returned an internal server error on Accounts Overview.'
                );
            })
        ]);
    }


    async getNewAccountNumber() {
        await this.newAccountNumber.waitFor({ state: 'visible' });
        await this.page.waitForFunction(
            () => /^\d+$/.test((document.querySelector('#newAccountId')?.textContent || '').trim()),
            { timeout: 5000 }
        ).catch(() => null);
        return (await this.newAccountNumber.textContent()).trim();
    }

    async getSourceAccountOptions() {
        return this.fromAccount.locator('option').evaluateAll(options =>
            options.map(option => option.value).filter(value => value && value !== '0' && value !== '-1')
        );
    }

    async getOverviewAccounts() {
        return this.accountRows.evaluateAll(rows => rows.map(row => ({
            number: row.cells[0].textContent.trim(),
            balance: row.cells[1].textContent.trim(),
            available: row.cells[2] ? row.cells[2].textContent.trim() : ''
        })));
    }

    async getOverviewTotalText() {
        return (await this.totalRow.locator('td').nth(1).textContent()).trim();
    }

    async getBalance(accountNumber) {
        const accounts = await this.getOverviewAccounts();
        const match = accounts.find(account => account.number === accountNumber);
        if (!match) throw new Error(`Account ${accountNumber} not found in overview`);
        return match.balance;
    }
}

module.exports = { AccountsPage };
