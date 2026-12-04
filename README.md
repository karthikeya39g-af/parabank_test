# ParaBank QA Automation

Automated testing of the [ParaBank demo banking application](https://parabank.parasoft.com/parabank/) using **Playwright, JavaScript, and Page Object Model (POM)**.

## 1. Project Overview

This project tests the main banking features and checks whether the application behaves correctly.

**Modules tested:**
- User Registration and Login
- Account Creation and Overview
- Fund Transfers
- Bill Payments
- Account Activity and Transaction History

Tests include positive, negative, boundary, and edge-case scenarios.

## 2. Technologies Used

| Technology | Purpose |
|---|---|
| JavaScript (Node.js) | Writing test scripts |
| Playwright Test | Running browser automation |
| Chromium | Browser used for testing |
| Page Object Model | Organizing page actions and selectors |
| dotenv | Loading local environment settings |

## 3. Project Structure

```text
parabank-qa-assessment/
├── pages/          # Page classes, selectors and actions
├── tests/          # Automated test cases
│   └── helpers/    # Reusable test setup
├── test-data/      # Test data and utility functions
├── docs/           # Test cases and reports
├── playwright.config.js
├── package.json
└── .env.example
```

## 4. Installation and Setup

Follow these steps from your terminal.

**Step 1: Clone the repository**

Download the project to your computer.

```bash
git clone https://github.com/karthikeya39g-af/parabank_test.git
cd parabank_test
```

**Step 2: Install dependencies**

Install the packages required by the project.

```bash
npm ci
```

**Step 3: Install Chromium**

Download the browser used by Playwright.

```bash
npx playwright install chromium
```

**Step 4: Configure environment (if required)**

Copy `.env.example` to `.env` and configure any local settings needed by the tests.

The tests generate unique disposable customer credentials when required. No preconfigured customer account is needed.

## 5. Running Tests

**Run all test cases:**

```bash
npm test
```

**Run a specific module:**

```bash
npm run test:registration
npm run test:login
npm run test:accounts
npm run test:transfers
npm run test:billpay
npm run test:transactions
```

**Open the browser while tests run:**

```bash
npm run test:headed
```

**Run tests in debug mode:**

```bash
npm run test:debug
```

**View the HTML test report:**

```bash
npm run report
```

## 6. Financial Test Safety

Account creation, fund transfers, and bill payments can change data in the public demo application.

For this reason, financial mutation tests are **disabled by default**.

To enable them deliberately, run:

```bash
PARABANK_MUTATION_TESTS=true npm test
```

These tests use disposable customers. Some negative financial tests are designed to identify invalid operations accepted by the application. Refer to `docs/bug-report.md` for the findings.

## 7. Latest Test Results

Latest complete default run: **December 3, 2026**

| Result | Count |
|---|---:|
| Total tests | 50 |
| Passed | 32 |
| Failed | 0 |
| Skipped | 18 |

**Execution time:** 6.8 minutes.

The 18 skipped tests are financial mutation tests disabled by the default safety setting.

## 8. Test Design

The project follows the **Page Object Model**:

- `pages/` contains page selectors and reusable browser actions.
- `tests/` contains test scenarios and assertions.
- `tests/helpers/` contains reusable setup for financial tests.

Money values are compared using integer cents to avoid floating-point calculation errors.

## 9. Documentation

The `docs/` folder contains:

| File | Description |
|---|---|
| `test-cases.md` | Test scenarios, steps and expected results |
| `execution-report.md` | Execution results and test history |
| `bug-report.md` | Application defects and reproduction evidence |
| `QA-investigation-report.md` | QA investigation and findings |

## 10. Important Notes

- ParaBank is a public demo application, so it may be temporarily unavailable or rate-limited.
- Financial tests should only be enabled when you intend to modify demo banking data.
- Do not commit `.env`, `node_modules/`, `test-results/`, or `playwright-report/`.
- Never commit credentials or private account information.