const { BasePage } = require('./BasePage');

class TransferPage extends BasePage {
    constructor(page) {
        super(page);
        this.transferLink = page.getByRole('link', { name: 'Transfer Funds', exact: true });
        this.amount = page.locator('#amount');
        this.fromAccount = page.locator('#fromAccountId');
        this.toAccount = page.locator('#toAccountId');
        this.transferButton = page.getByRole('button', { name: 'Transfer' });
        this.resultPanel = page.locator('#rightPanel');
    }

    async openTransfer() {
        await this.transferLink.click();
    }

    async transferFunds(amount, fromAccount, toAccount) {
        await this.amount.fill(String(amount));
        if (fromAccount) await this.fromAccount.selectOption(fromAccount);
        if (toAccount) await this.toAccount.selectOption(toAccount);
        await this.transferButton.click();
    }

    async getAccountOptions(locator) {
        return locator.locator('option').evaluateAll(options =>
            options.map(option => option.value).filter(Boolean)
        );
    }
}

module.exports = { TransferPage };
