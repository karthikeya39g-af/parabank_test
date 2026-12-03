# ParaBank QA Automation Assessment

## Project Overview

This project tests the public ParaBank demo using Playwright Test, JavaScript (CommonJS), and the Page Object Model (POM). It covers registration, login/logout, account creation and overview, transfers, bill payments, and account activity/transaction search.

**Application:** https://parabank.parasoft.com/parabank/

## Assessment Objectives

- Exercise positive, negative, boundary, edge, and end-to-end scenarios.
- Keep page selectors and reusable browser actions in `pages/`; keep scenarios and assertions in `tests/`.
- Compare money as integer cents with `toCents()`.
- Use freshly registered disposable customers for account-dependent tests.
- Require the explicit `PARABANK_MUTATION_TESTS=true` opt-in before tests submit account creation, transfer, or bill payment operations.
- Keep execution outcomes and known application findings evidence-based in `docs/`.

## Tools and Prerequisites

- Node.js and npm
- Playwright Test (`@playwright/test` 1.65.2 from the lockfile)
- `dotenv` for loading local environment settings used by `test-data/userData.js`
- Playwright-managed Chromium
- Internet access to the public ParaBank demo

## Project Structure

```text
pages/          Page Object Model classes and UI actions
tests/          Registration, login, account, transfer, bill-pay, and transaction specs
tests/helpers/  Disposable-customer and financial evidence helpers
test-data/      User generation, mutation switch, and currency conversion
docs/           Test cases, execution report, defect report, and QA investigation report
playwright.config.js
```

## Installation

From the repository root:

```bash
npm ci
npx playwright install chromium
```

No preconfigured customer credentials are required. Tests generate credentials for unique disposable customers as needed. The public demo can be rate-limited or temporarily unavailable, so test results depend on that external service.

## Environment Configuration

Financial mutations are disabled by default. To keep the setting in a local `.env`, copy `.env.example` to `.env` and set `PARABANK_MUTATION_TESTS=true` only when deliberately running the financial workflows. `.env` is ignored by Git. The same setting can be supplied for a single command as shown below. No preconfigured customer username or password is required; the tests generate credentials for disposable customers.

## Running Tests

```bash
npm test
npm run test:registration
npm run test:login
npm run test:accounts
npm run test:transfers
npm run test:billpay
npm run test:transactions
```

Financial mutation tests remain skipped unless enabled explicitly:

```bash
PARABANK_MUTATION_TESTS=true npm test
```

The opt-in run uses disposable customers and can create accounts, transfers, and bill-payment records on the shared demo. Some negative financial tests are expected to fail because the application accepts invalid values; see the evidence and outcomes in `docs/execution-report.md` and `docs/bug-report.md`.

For a visible browser or interactive debugging:

```bash
npm run test:headed
npm run test:debug
```

## Reports and Artifacts

Playwright writes its HTML report to `playwright-report/` and failure screenshots/traces to `test-results/`:

```bash
npm run report
npx playwright show-trace test-results/<failed-test>/trace.zip
```

These generated directories are ignored by Git. The HTML report is local to the latest run unless separately shared as an artifact.

## Page Object Model

Each page class in `pages/` owns the locators and reusable actions for that page. Specs in `tests/` arrange those actions into scenarios and make assertions about visible results, balances, and transaction history. `tests/helpers/financialSetup.js` registers disposable customers and attaches request/balance/activity evidence for financial scenarios.

## Coverage Summary

The automated suite covers registration and login/logout; account creation and account overview; fund transfer; bill payment; account activity filters; and transaction searches by ID, amount, date, and date range. Financial workflows include positive amounts, cent boundaries, invalid input, zero, negative, same-account, and above-balance cases. Remaining coverage gaps include browser Back after logout, a source account below the $100 account-opening threshold, and an explicit empty-history scenario. Current test-by-test status is in [docs/test-cases.md](docs/test-cases.md).

## Current Execution Summary

Latest completed default full-suite run (2026-12-03): **50 total, 32 passed, 0 failed, 18 skipped**. Playwright reported a suite duration of **6.8 minutes**. The 18 skips are intentional financial mutations with opt-in disabled. The combined date-range search passed in 27.4 seconds during this full run with its 60-second timeout. See [docs/execution-report.md](docs/execution-report.md) for focused reruns and historical/opt-in executions.

## Known Application Defects and Limitations

Disposable-customer opt-in runs confirmed that ParaBank records zero-value operations and accepts negative and above-balance transfers/payments. It also records same-account transfer ledger rows. Exact observations are in the [defect report](docs/bug-report.md). The public demo is shared, its customer data may reset, and browser execution can be restricted by some sandbox environments.

## Documentation

- [QA investigation journey](docs/QA-investigation-report.md)
- [Test cases and coverage](docs/test-cases.md)
- [Execution history](docs/execution-report.md)
- [Confirmed defects and automation findings](docs/bug-report.md)

## Repository Notes

Keep `.env`, `node_modules/`, `test-results/`, and `playwright-report/` out of commits. Review local changes before committing; do not commit customer credentials, tokens, or private account data. No contribution process is defined for this assessment repository.
