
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
        this.accountRows = page.locator('#accountTable tbody tr');
        this.accountNumber = page.locator('#accountId');
        this.accountTypeText = page.locator('#accountType');
        this.balance = page.locator('#balance');
    }

    async openNewAccount() {
        await this.openAccountLink.click();
    }


    async selectSourceAccount(accountNumber) {
        await this.fromAccount.waitFor({ state: 'visible' });
        const values = await this.fromAccount.locator('option').evaluateAll(options =>
            options.map(option => option.value).filter(value => value && value !== '0' && value !== '-1')
        );
        if (values.length === 0) return false;
        const selectedAccount = accountNumber || values[0];
        if (!values.includes(String(selectedAccount))) return false;
        await this.fromAccount.selectOption(String(selectedAccount));
        return true;
    }


    async createAccount(type, sourceAccount) {
        await this.accountType.selectOption({
            label: type
        });

        const selected = await this.selectSourceAccount(sourceAccount);
        if (!selected) return false;

        await this.openButton.click();
        return true;
    }

    async openAccountsOverview() {
        await this.overviewLink.click();
    }

    async getNewAccountNumber() {
        return (await this.newAccountNumber.textContent()).trim();
    }

    async getSourceAccountOptions() {
        return this.fromAccount.locator('option').evaluateAll(options =>
            options.map(option => option.value).filter(Boolean)
        );
    }

    async getOverviewAccounts() {
        return this.accountRows.evaluateAll(rows => rows.filter(row => row.querySelector('a')).map(row => ({
            number: row.cells[0].textContent.trim(),
            balance: row.cells[1].textContent.trim()
        })));
    }
}

module.exports = { AccountsPage };
