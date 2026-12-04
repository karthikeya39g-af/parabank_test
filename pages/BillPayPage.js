const { BasePage } = require('./BasePage');

class BillPayPage extends BasePage {
    constructor(page) {
        super(page);
        this.billPayLink = page.getByRole('link', { name: 'Bill Pay', exact: true });
        this.payeeName = page.locator('input[name="payee.name"]');
        this.address = page.locator('input[name="payee.address.street"]');
        this.city = page.locator('input[name="payee.address.city"]');
        this.state = page.locator('input[name="payee.address.state"]');
        this.zipCode = page.locator('input[name="payee.address.zipCode"]');
        this.phone = page.locator('input[name="payee.phoneNumber"]');
        this.accountNumber = page.locator('input[name="payee.accountNumber"]');
        this.verifyAccount = page.locator('input[name="verifyAccount"]');
        this.amount = page.locator('input[name="amount"]');
        this.fromAccount = page.locator('select[name="fromAccountId"]');
        this.payButton = page.getByRole('button', { name: 'Send Payment' });
        this.resultPanel = page.locator('#rightPanel');
        this.visibleErrors = page.locator('#rightPanel .error:visible');
        this.validationErrors = this.visibleErrors;
        this.successPanel = page.locator('#billpayResult');
        this.errorPanel = page.locator('#billpayError');
    }

    async openBillPay() {
        await Promise.all([
            this.page.waitForResponse(
                res => res.url().includes('/services_proxy/bank/customers/') && res.url().includes('/accounts'),
                { timeout: 10000 }
            ).catch(() => null),
            this.billPayLink.click()
        ]);
        await this.payeeName.waitFor({ state: 'visible' });
        await this.fromAccount.locator('option').first().waitFor({ state: 'attached', timeout: 3000 }).catch(() => null);
    }

    async fillBill({ name = 'Test Payee', address = '1 Sample Road', city = 'Test City',
        state = 'CA', zipCode = '90210', phone = '5551234567', accountNumber,
        verifyAccount = accountNumber, amount, fromAccount }) {
        await this.payeeName.fill(name);
        await this.address.fill(address);
        await this.city.fill(city);
        await this.state.fill(state);
        await this.zipCode.fill(zipCode);
        await this.phone.fill(phone);
        await this.accountNumber.fill(accountNumber || '');
        await this.verifyAccount.fill(verifyAccount || '');
        await this.amount.fill(String(amount ?? ''));
        if (fromAccount) await this.fromAccount.selectOption(fromAccount);
    }

    async payBill(details) {
        await this.fillBill(details);
        await this.payButton.click();
    }
}

module.exports = { BillPayPage };
