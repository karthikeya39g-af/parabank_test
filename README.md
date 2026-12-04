# ParaBank QA Automation

Automated testing of the [ParaBank demo banking application](https://parabank.parasoft.com/parabank/) using **Playwright, JavaScript, and Page Object Model (POM)**.

## 1. Project Overview

This project tests the main banking features and checks whether the application behaves correctly.

**Modules tested:**
- User Registration and Login (including Forgot Login Info via `CustomerLookupPage`)
- Account Creation and Overview
- Fund Transfers
- Bill Payments
- Account Activity and Transaction History
- Security and Server Error Handling (`tests/security.spec.js`)

Tests include positive, negative, boundary, security, and error-handling scenarios.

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
├── pages/          # Page classes, selectors and actions (incl. CustomerLookupPage)
├── tests/          # Automated test cases (7 spec files, 114 tests total)
│   └── helpers/    # Reusable test setup, response capture, and defect helpers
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
npm run test:security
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

These tests use disposable customers. Some negative financial tests are designed to identify invalid operations accepted by the application (annotated with `knownDefect(...)`). Refer to `docs/bug-report.md` for the findings.

## 7. Suite Inventory and Latest Results

**Current automated suite (updated December 4, 2026):** `114 tests in 7 files` (verified via `npx playwright test --list`).

| Spec file | Area | Tests |
|---|---|---:|
| `tests/registration.spec.js` | Registration (`REG-01`–`REG-28`) | 23 |
| `tests/login.spec.js` | Login, Logout & Customer Lookup (`LOG-01`–`LOG-15`) | 15 |
| `tests/account.spec.js` | Account Overview & Creation (`ACC-01`–`ACC-08`) | 8 |
| `tests/transfer.spec.js` | Fund Transfers (`TRF-01`–`TRF-17`) | 17 |
| `tests/billpay.spec.js` | Bill Payments (`BP-01`–`BP-23`) | 23 |
| `tests/transactions.spec.js` | Account Activity & Transaction Search (`TXN-01`–`TXN-18`) | 21 |
| `tests/security.spec.js` | Security & Server Error Handling (`SEC-01`–`SEC-04`, `ERR-01`–`ERR-03`) | 7 |
| **Total** | | **114** |

- **Default mode (`PARABANK_MUTATION_TESTS=false`):** 73 non-mutation tests are enabled and **41 financial mutation tests** are skipped by design.
- **Latest historical complete default run (December 3, 2026, 50-test suite):** 32 passed, 0 failed, 18 skipped (6.8 minutes).
- **Latest focused verification runs (December 4, 2026, after expanding to 114 tests):**
  - `LOG-11`, `SEC-03`, `ERR-01`, `ERR-02`: 4 passed (`47.2s`).
  - `ACC-01`, `LOG-02`, `LOG-03`: 3 passed (`25.8s`).
  - `LOG-10` (`' OR '1'='1`): blocked on the public host by Cloudflare security verification.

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