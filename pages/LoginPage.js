
const { BasePage } = require('./BasePage');

class LoginPage extends BasePage {
    constructor(page) {
        super(page);

        this.usernameInput = page.locator(
            'input[name="username"]'
        );

        this.passwordInput = page.locator(
            'input[name="password"]'
        );

        this.loginButton = page.locator(
            'input[value="Log In"]'
        );

        this.registerLink = page.getByRole('link', {
            name: 'Register',
            exact: true
        });

        this.logoutLink = page.getByRole('link', {
            name: 'Log Out',
            exact: true
        });

        this.errorMessage = page.locator(
            '#rightPanel .error'
        );

        this.welcomeText = page.locator('#leftPanel .smallText');
        this.forgotLoginLink = page.getByRole('link', { name: 'Forgot login info?' });
    }

    async openLoginPage() {
        await this.open('index.htm');
    }

    async login(username, password) {
        await this.usernameInput.fill(username);
        await this.passwordInput.fill(password);
        await this.loginButton.click();
    }

    async openRegistration() {
        await this.registerLink.click();
        await this.page.waitForLoadState('load');
    }

    async openForgotLogin() {
        await this.forgotLoginLink.click();
        await this.page.waitForLoadState('load');
    }

    async logout() {
        await this.logoutLink.click();
    }
}

module.exports = { LoginPage };
