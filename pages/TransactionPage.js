const { BasePage } = require('./BasePage');

class TransactionPage extends BasePage {
    constructor(page) {
        super(page);
        this.findTransactionsLink = page.getByRole('link', { name: 'Find Transactions', exact: true });
        this.accountNumber = page.locator('#accountId, select[name="accountId"]');
        this.transactionId = page.locator('#transactionId, input[name="transactionId"]');
        this.amount = page.locator('#amount, input[name="amount"]');
        this.transactionDate = page.locator('#transactionDate, input[name="transactionDate"]');
        this.fromDate = page.locator('#fromDate, input[name="fromDate"]');
        this.toDate = page.locator('#toDate, input[name="toDate"]');
        this.findByIdButton = page.locator('#findById');
        this.findByDateButton = page.locator('#findByDate');
        this.findByDateRangeButton = page.locator('#findByDateRange');
        this.findByAmountButton = page.locator('#findByAmount');
        this.transactionRows = page.locator('#transactionTable tbody tr');
        this.transactionLinks = page.locator('#transactionTable tbody tr a');
        this.transactionTable = page.locator('#transactionTable');
        this.noTransactionsMessage = page.locator('#noTransactions');
        this.accountIdText = page.locator('#accountId');
        this.accountTypeText = page.locator('#accountType');
        this.balanceText = page.locator('#balance');
        this.availableBalanceText = page.locator('#availableBalance');
        this.activityPeriod = page.locator('#month');
        this.transactionTypeFilter = page.locator('#transactionType');
        this.activityGoButton = page.locator('input[value="Go"]');
        this.resultPanel = page.locator('#rightPanel');
        this.visibleErrors = page.locator('#rightPanel .error:visible');
    }

    async openFindTransactions() {
        await Promise.all([
            this.page.waitForResponse(
                res => res.url().includes('/services_proxy/bank/customers/') && res.url().includes('/accounts'),
                { timeout: 10000 }
            ).catch(() => null),
            this.findTransactionsLink.click()
        ]);
        await this.accountNumber.waitFor({ state: 'visible' });
        await this.accountNumber.locator('option').first().waitFor({ state: 'attached', timeout: 3000 }).catch(() => null);
    }

    async openAccountActivity(accountNumber) {
        await this.page.goto(`activity.htm?id=${encodeURIComponent(accountNumber)}`);
        await this.accountIdText.waitFor({ state: 'visible' });
    }

    async filterActivity(period = 'All', type = 'All') {
        await this.activityPeriod.selectOption(period);
        await this.transactionTypeFilter.selectOption(type);
        await Promise.all([
            this.page.waitForResponse(
                res => res.url().includes('/transactions/month/'),
                { timeout: 10000 }
            ).catch(() => null),
            this.activityGoButton.click()
        ]);
    }

    async findByTransactionId(id) {
        await this.transactionId.fill(String(id));
        await this.findByIdButton.click();
    }

    async getTransactionRows() {
        return this.transactionRows.evaluateAll(rows => rows.map(row =>
            Array.from(row.cells).map(cell => cell.textContent.trim())
        ));
    }

    async getTransactionHrefs() {
        return this.transactionLinks.evaluateAll(links =>
            links.map(link => link.getAttribute('href') || '')
        );
    }

    async findByAmount(amount) {
        await this.amount.fill(String(amount));
        await this.findByAmountButton.click();
    }

    async findByDate(date) {
        await this.transactionDate.fill(date);
        await this.findByDateButton.click();
    }

    async findByDateRange(startDate, endDate) {
        await this.fromDate.fill(startDate);
        await this.toDate.fill(endDate);
        await this.findByDateRangeButton.click();
    }
}

module.exports = { TransactionPage };
