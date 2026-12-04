const { BasePage } = require('./BasePage');

class CustomerLookupPage extends BasePage {
    constructor(page) {
        super(page);

        this.firstName = page.locator('#firstName');
        this.lastName = page.locator('#lastName');
        this.address = page.locator('input[id="address.street"]');
        this.city = page.locator('input[id="address.city"]');
        this.state = page.locator('input[id="address.state"]');
        this.zipCode = page.locator('input[id="address.zipCode"]');
        this.ssn = page.locator('#ssn');
        this.findButton = page.locator('input[value="Find My Login Info"]');
        this.resultPanel = page.locator('#rightPanel');
        this.errors = page.locator('#rightPanel .error');
    }

    async lookup(user) {
        await this.firstName.fill(user.firstName);
        await this.lastName.fill(user.lastName);
        await this.address.fill(user.address);
        await this.city.fill(user.city);
        await this.state.fill(user.state);
        await this.zipCode.fill(user.zipCode);
        await this.ssn.fill(user.ssn);
        await this.findButton.click();
    }
}

module.exports = { CustomerLookupPage };
