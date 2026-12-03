
const { BasePage } = require('./BasePage');

class RegisterPage extends BasePage {
    constructor(page) {
        super(page);

        this.firstName = page.locator(
            'input[name="customer.firstName"]'
        );

        this.lastName = page.locator(
            'input[name="customer.lastName"]'
        );

        this.address = page.locator(
            'input[name="customer.address.street"]'
        );

        this.city = page.locator(
            'input[name="customer.address.city"]'
        );

        this.state = page.locator(
            'input[name="customer.address.state"]'
        );

        this.zipCode = page.locator(
            'input[name="customer.address.zipCode"]'
        );

        this.phone = page.locator(
            'input[name="customer.phoneNumber"]'
        );

        this.ssn = page.locator(
            'input[name="customer.ssn"]'
        );

        this.username = page.locator(
            'input[name="customer.username"]'
        );

        this.password = page.locator(
            'input[name="customer.password"]'
        );

        this.confirmPassword = page.locator(
            'input[name="repeatedPassword"]'
        );

        this.registerButton = page.locator(
            'input[value="Register"]'
        );

        this.resultPanel = page.locator('#rightPanel');
        this.validationMessage = page.locator('#rightPanel .error');
    }

    async register(user) {
        await this.fillRegistrationForm(user);
    }

    async fillRegistrationForm(user, password = user.password, confirmation = password) {
        await this.page.waitForLoadState('load');
        await this.firstName.fill(user.firstName || '');
        await this.lastName.fill(user.lastName || '');
        await this.address.fill(user.address || '');
        await this.city.fill(user.city || '');
        await this.state.fill(user.state || '');
        await this.phone.fill(user.phone || '');
        await this.ssn.fill(user.ssn || '');
        await this.username.fill(user.username || '');
        await this.password.fill(password || '');
        await this.confirmPassword.fill(confirmation || '');
        // Fill the postal code last so later field interactions cannot clear it.
        await this.zipCode.fill(user.zipCode || '');
        if (await this.zipCode.inputValue() !== String(user.zipCode || '')) {
            throw new Error('Postal code was not retained before registration submit.');
        }
        await this.registerButton.click();
    }
}

module.exports = { RegisterPage };
