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
        this.successPanel = page.locator('#showResult');
        this.errorPanel = page.locator('#showError');
    }

    async openTransfer() {
        await Promise.all([
            this.page.waitForResponse(
                res => res.url().includes('/services_proxy/bank/customers/') && res.url().includes('/accounts'),
                { timeout: 10000 }
            ).catch(() => null),
            this.transferLink.click()
        ]);
        await this.amount.waitFor({ state: 'visible' });
        await this.fromAccount.locator('option').first().waitFor({ state: 'attached', timeout: 3000 }).catch(() => null);
    }

    async fillTransfer(amount, fromAccount, toAccount) {
        await this.amount.fill(String(amount));
        if (fromAccount) await this.fromAccount.selectOption(fromAccount);
        if (toAccount) await this.toAccount.selectOption(toAccount);
    }

    async transferFunds(amount, fromAccount, toAccount) {
        await this.fillTransfer(amount, fromAccount, toAccount);
        await this.transferButton.click();
    }

    async getAccountOptions(locator) {
        return locator.locator('option').evaluateAll(options =>
            options.map(option => option.value).filter(Boolean)
        );
    }
}

module.exports = { TransferPage };
