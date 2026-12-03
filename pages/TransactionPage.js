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
        this.resultPanel = page.locator('#rightPanel');
    }

    async openFindTransactions() {
        await this.findTransactionsLink.click();
    }

    async openAccountActivity(accountNumber) {
        await this.page.goto(`activity.htm?id=${encodeURIComponent(accountNumber)}`);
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
