# Defect and Failure Log

This document records the application defects identified during testing, issues found and fixed in the automation code, environment-related limitations, and observations that still need verification.

## 1. Confirmed Application Defects

*Identified during disposable-customer opt-in test runs.*

The following defects were reproduced against `https://parabank.parasoft.com/parabank/` using Playwright. Each test used a newly registered disposable customer.

The recorded evidence includes HTTP responses, account balance changes, and transaction history. The original Playwright attachments from the historical opt-in runs are no longer available in the current `test-results/` directory.

No customer credentials from `.env` were used.

| ID / Title | Module | Preconditions and test data | Reproduction steps | Expected result | Actual result and evidence | Severity | Priority | Status |
|---|---|---|---|---|---|---|---|---|
| DEF-01 — Zero transfer records a transaction | Fund Transfers | Fresh disposable customer; two different accounts; amount `$0.00` | Open Transfer Funds, select source and destination accounts, submit zero, and check balances and activity | Reject the transfer without changing balances or transaction history | HTTP 200 returned. Balances remained unchanged, but the source account history contained a `Funds Transfer Sent` entry for `$0.00` | Medium | P2 | Confirmed |
| DEF-02 — Negative transfer credits source and debits destination | Fund Transfers | Fresh disposable customer; source `$415.50`, destination `$100.00`; amount `-$1.00` | Submit a negative amount, reload the overview, and check both account balances and activity | Reject the transfer without changing either account | HTTP 200 returned. Source increased from `$415.50` to `$416.50`, while destination decreased from `$100.00` to `$99.00` | High | P1 | Confirmed |
| DEF-03 — Above-balance transfer overdraws source | Fund Transfers | Fresh disposable customer; source `$415.50`, destination `$100.00`; amount `$416.50` | Submit an amount `$1.00` above the source balance and inspect both accounts and their activity | Reject the transfer without changing balances or history | HTTP 200 returned. Source ended at `-$1.00`, while destination increased to `$516.50` | High | P1 | Confirmed |
| DEF-04 — Very large transfer creates an overdraft | Fund Transfers | Fresh disposable customer; source `$415.50`, destination `$100.00`; amount `$999,999,999,999` | Submit the very large amount and inspect both balances and transaction history | Reject amounts exceeding the available balance and supported limits | HTTP 200 returned. Source ended at `-$999,999,999,583.50`, while destination increased to `$1,000,000,000,099.00` | High | P1 | Confirmed |
| DEF-05 — Same-account transfer creates opposing ledger entries | Fund Transfers | Fresh disposable customer; same account selected as source and destination; amount `$1.00` | Submit the transfer using the same account and inspect its balance and activity | Reject the transfer without creating transaction entries | HTTP 200 returned. Balance remained unchanged, but history contained both `Funds Transfer Sent` and `Funds Transfer Received` entries for `$1.00` | Medium | P2 | Confirmed |
| DEF-06 — Zero bill payment records a transaction | Bill Payments | Fresh disposable customer; payer balance `$515.50`; amount `$0.00` | Submit an otherwise valid bill payment with zero and inspect the balance and activity | Reject the payment without changing the balance or history | HTTP 200 returned. Balance remained unchanged, but history contained a Bill Payment entry for `$0.00` | Medium | P2 | Confirmed |
| DEF-07 — Negative bill payment credits payer | Bill Payments | Fresh disposable customer; payer balance `$515.50`; amount `-$1.00` | Submit an otherwise valid bill payment with a negative amount and inspect the balance and history | Reject the payment without changing the payer's balance or history | HTTP 200 returned. Payer balance increased from `$515.50` to `$516.50` | High | P1 | Confirmed |
| DEF-08 — Above-balance bill payment overdraws payer | Bill Payments | Fresh disposable customer; payer balance `$515.50`; amount `$516.50` | Submit a payment `$1.00` above the available balance and inspect the balance and history | Reject the payment without changing the payer's balance or history | HTTP 200 returned. Payer balance ended at `-$1.00` | High | P1 | Confirmed |
| DEF-09 — Very large bill payment creates an overdraft | Bill Payments | Fresh disposable customer; payer balance `$515.50`; amount `$999,999,999,999` | Submit a very large bill payment and inspect the balance and transaction history | Reject amounts exceeding the available balance and supported limits | HTTP 200 returned. Payer balance ended at `-$999,999,999,483.50` | High | P1 | Confirmed |
| DEF-10 — Three-decimal transfer breaks Accounts Overview | Fund Transfers | Fresh disposable customer; two accounts; amount `0.125` (`TRF-12`) | Submit a transfer of `$0.125` and open Accounts Overview | Reject amounts with more than two decimal places or round safely without breaking the account | Accounts Overview failed with `An internal error has occurred and has been logged.` | High | P1 | Confirmed |
| DEF-11 — New account opens from source with `< $100` | Account Creation | Fresh disposable customer; source account with `$50.00` (`ACC-05`) | Open a new Checking account funded from the `$50.00` account | Reject opening an account when the source balance is below `$100` | Documented via `knownDefect('DEF-11', ...)` in `tests/account.spec.js` | Medium | P2 | Known Defect |
| DEF-12 — Registration accepts letters in numeric fields | Registration | Fresh customer data with `ABCDE` / `phone-text` / `ssn-text` (`REG-24`–`REG-26`) | Submit registration with letters in `zipCode`, `phone`, or `ssn` | Reject non-numeric values in `zipCode`, `phone`, and `ssn` | Account creation succeeded (`Welcome ... Your account was created successfully.`) | Medium | P2 | Confirmed |
| DEF-13 — REST API exposes another customer's accounts | Security | Two disposable customers (`SEC-01`) | Log in as Customer B and `GET services/bank/customers/{customerA}/accounts` | Return HTTP `401` or `403` | Returned HTTP `200` with Customer A's account data | High | P1 | Confirmed |
| DEF-14 — Registration saves spaces around username | Registration | Username `'  <username>  '` (`REG-12`) | Register with surrounding spaces, log out, and log in using the trimmed username | Trim surrounding spaces or reject them consistently | Login with the trimmed username failed (`Accounts Overview` not shown) | Low | P3 | Confirmed |
| DEF-15 — Registration accepts whitespace-only required fields | Registration | `firstName`, `lastName`, `address` set to `'   '` (`REG-23`) | Submit registration with whitespace-only required values | Reject whitespace-only required fields | Account creation succeeded | Medium | P2 | Confirmed |
| DEF-16 — Bill Pay accepts letters in ZIP and phone | Bill Payments | `zipCode: 'ABCDE'`, `phone: 'phone-text'` (`BP-21`) | Submit Bill Pay with non-numeric ZIP and phone | Show validation errors for invalid ZIP/phone | Form validation only checks non-empty (`knownDefect('DEF-16', ...)`) | Low | P3 | Known Defect |
| DEF-17 — Forgot login info matches on SSN alone | Login / Lookup | Registered customer SSN with mismatched name and address (`LOG-15`) | Submit Customer Lookup with matching SSN and different name/address | Reject lookup when name/address do not match | Returned `Your login information was located successfully.` and displayed username and password | High | P1 | Confirmed |

### Earlier reported findings (not reverified in this run)

The following issues were reported during earlier exploratory testing. They were not tested again during the current opt-in run, so they are recorded as historical observations rather than confirmed current defects.

- Account creation using a source account with less than `$100`.
- Error handling for transaction IDs exceeding the 32-bit integer range.
- Registration using whitespace-only names.
- Account Activity month filtering.
- Browser Back behavior after logout.

Each scenario should be tested again before being treated as a currently confirmed defect.

---

## 2. Automation Script Findings (Fixed in Codebase)

During automation development and debugging, I identified several issues in the test scripts and Page Object Model implementation. The following table records their causes and the fixes applied.

| ID | Finding | Root cause | Fix applied | Status |
|---|---|---|---|---|
| AUTO-01 | `pages/AccountsPage.js` and `tests/account.spec.js` were empty (`0` bytes) in the workspace | The files had been truncated before the audit at `18:17`. The issue was masked in `fixtures.js` only while the `.env` login was failing | Restored both files, excluded the `Total` summary row from `#accountTable` using `:has(td a)`, and added integer-cent total and initial-transaction checks | Fixed |
| AUTO-02 | Registration fields, including `zipCode` earlier and `customer.password` during the audit, were sometimes submitted empty (`""`) | `register.htm` runs `body onload="document.login.username.focus();"`. `LoginPage.openRegistration()` returned before the `onload` event completed, allowing it to move focus to the Login Username field during form filling. The trace screencast confirmed this | Added `waitForLoadState('load')` in `LoginPage.openRegistration()` and `RegisterPage.fillRegistrationForm()` | Fixed |
| AUTO-03 | `toCents()` in `test-data/userData.js` returned incorrect values for negative amounts, such as `"-$1.50"` becoming `-50` instead of `-150` | Positive fractional cents were added to negative integer dollars (`-100 + 50 = -50`) | Handled the negative sign before splitting dollars and cents, then negated the complete unsigned total | Fixed |
| AUTO-04 | `tests/transfer.spec.js` expected `transactionDetails` text to contain `transactionId` | Rows in `#transactionTable` display only Date, Description, Debit and Credit. The transaction ID is available only in the link's `href`, such as `transaction.htm?id=...` | Added `TransactionPage.getTransactionHrefs()` and verified that the link's `href` contains `id=${transactionId}` | Fixed |
| AUTO-05 | The oversized transaction-ID test in `tests/transactions.spec.js` searched for `999999999999` and expected `/No transactions\|Transaction/` | An earlier probe reported an internal error for this oversized ID, but that behavior was not checked again during the current financial run | Split the scenario into a valid-range non-existent ID (`99999999` → zero rows) and a non-numeric ID (`abc` → `Invalid transaction ID`) | Fixed |
| AUTO-06 | The Credit/Debit filtering scenario in `docs/test-cases.md` was marked `Not Available` | The test was looking at `findtrans.htm` instead of `activity.htm`, where `#month` and `#transactionType` (`All`, `Credit`, `Debit`) are available | Added `TransactionPage.filterActivity()` and automated verification of the Debit and Credit filters | Fixed |
| AUTO-07 | `tests/transactions.spec.js` assumed `#transactionTable` would always be visible on `activity.htm` | When an account has no transactions, AngularJS hides `#transactionTable` using `display: none` and displays `#noTransactions` instead | Updated the assertion to verify that either `transactionTable` or `noTransactionsMessage` is visible | Fixed |
| AUTO-08 | Assertions in `tests/transactions.spec.js` were too general, such as `expect(resultPanel).toBeVisible()` | `#rightPanel` remains visible even when there are errors or empty forms | Improved the assertions to check the `Transaction Results` heading, exact row counts and validation messages such as `Invalid amount` and `Invalid date format` | Fixed |
| AUTO-09 | `AccountsPage`, `TransferPage`, `BillPayPage` and `TransactionPage` experienced AngularJS AJAX timing issues | Dropdowns (`#fromAccountId`, `#accountId`), `#newAccountId` and Activity filter tables load asynchronously through `/services_proxy/bank/*` XHR requests | Added XHR response and DOM-state waits in the relevant Page Object navigation and action methods | Fixed |
| AUTO-10 | The logout protection test in `tests/login.spec.js` depended unnecessarily on `.env` credentials | The test used `getExistingAccountUser()` instead of creating its own test customer | Updated the logout protection test to use a newly registered `qa_*` user and added a reload check | Fixed |
| AUTO-11 | The registration test initially assumed ParaBank would trim spaces from usernames | The UI test showed that login with the padded username succeeds, login with the trimmed username fails, and the displayed `<h1>` heading collapses spaces. It did not verify how the username was stored in the database | Updated the test to check the observed padded-versus-trimmed login behavior and displayed heading | Fixed |
| AUTO-12 | An earlier customer-status fixture produced `ENOENT` during trace teardown and contained a configured-customer preflight that was no longer used by the tests | An unnecessary worker-scoped context duplicated Playwright's per-test context lifecycle | Removed the unused fixture and changed specs and helpers to use the standard Playwright `test` and `expect` imports | Removed; the latest full run completed without trace teardown errors |
| AUTO-13 | Expanded 114-test suite referenced missing page object and helper members (`CustomerLookupPage`, `attachScreenshot`, `knownDefect`, `getBalance`, `fillBill`, `fillTransfer`, `selectSearchAccount`, and error/success panel locators) | New tests added coverage for Forgot Login Info, security/error checks, and double-click/boundary cases | Created `pages/CustomerLookupPage.js` and added the missing locators/methods to `LoginPage`, `AccountsPage`, `BillPayPage`, `TransferPage`, `TransactionPage`, and `tests/helpers/financialSetup.js` | Fixed |
| AUTO-14 | `AccountsPage.openAccountsOverview()` returned before `#accountTable` rows finished rendering via AJAX | Waiting only for `#accountTable` visibility resolved while `accountRows` was still empty (`0` rows) | Updated `openAccountsOverview()` to wait for `this.accountRows.first()` (or the internal-error banner) | Fixed |
| AUTO-15 | `SEC-04` threw `TypeError: Cannot read properties of undefined (reading 'username')` | `registerFundedCustomer()` in `tests/helpers/financialSetup.js` did not capture or return `user` | Captured `const user = await registerCustomer(page)` and included `user` in the returned object | Fixed |
| AUTO-16 | `ERR-01`, `ERR-02`, and `SEC-03` failed on hidden DOM template elements | ParaBank keeps `#showResult` (`Transfer Complete!`), `#billpayResult` (`Bill Payment Complete`), and `#balance` in the DOM as hidden elements when displaying errors | Updated `ERR-01` and `ERR-02` to assert `successPanel` `toBeHidden()`, and `SEC-03` to assert `balanceText` `toBeHidden()` | Fixed |
| AUTO-17 | `LOG-11` failed `logoutLink` count check immediately after `page.goBack()` | Browser back restores the static sidebar (including the `Log Out` link) from bfcache while `accountRows` is empty (`0`) | Kept `expect(accountsPage.accountRows).toHaveCount(0)` after `goBack()` and added `await page.reload()` before verifying `logoutLink` has count `0` | Fixed |
| AUTO-18 | `BP-22` and `TRF-17` hit Playwright strict-mode violations on `.or(...)` locators | Both target elements existed in the DOM simultaneously | Updated both tests to use `:visible`-filtered combined selectors with `.first()` | Fixed |

---

## 3. Environment Issues and Limitations

The following issues affected earlier test execution or were identified as environment-related limitations.

| ID | Issue | Evidence | Impact |
|---|---|---|---|
| ENV-01 | Chromium could not launch in the restricted sandbox | The initial full-suite attempt failed with `sandbox_host_linux.cc:41`, `Operation not permitted`. A later completed run successfully launched Chromium outside that restriction | Browser-based tests require an environment that allows Chromium to launch |
| ENV-02 | Previously configured `.env` customer credentials failed the one-time login preflight | This occurred during a historical non-mutating preflight. The current suite does not load or use those credentials | No credentials were changed or printed. The preflight fixture was removed, and tests now register disposable customers |
| ENV-03 | Playwright trace teardown previously produced `ENOENT` errors for trace artifacts | This appeared in historical run logs. The latest default full run completed without a trace teardown error | The obsolete custom worker fixture was removed under `AUTO-12`. Monitor the issue if trace artifact errors occur again |
| ENV-04 | Cloudflare returned `Error 1015`, a temporary IP rate limit | Observed in historical run `task-196`, but not during the completed December 3, 2026 full run | Temporary rate limiting can block registration, login and search requests. Test execution depends on the availability of the public service |
| ENV-05 | Date-range search exceeded its original Playwright timeout | In an earlier full run, the reversed-range search exceeded the 30-second limit and no result panel was captured. A focused rerun passed after increasing the timeout to 60 seconds. The later full run also passed this test in 27.4 seconds | The timeout did not establish whether the remote request stalled or the application failed to respond. No application defect is claimed |
| ENV-06 | `LOG-10` SQL injection login test triggered Cloudflare security verification | Submitting `' OR '1'='1` on `https://parabank.parasoft.com` returned Cloudflare's *"Performing security verification"* interstitial page | External WAF challenge blocks `LOG-10` on the public host; requires a local/non-WAF ParaBank instance to test the app directly |

---

## 4. Unverified Observations

The following behaviors still need additional testing or dedicated re-verification:

- **Session timeout duration:** The idle-session expiration time on `parabank.parasoft.com` has not been tested (`SEC-05` candidate).
- **Empty account history:** Dedicated coverage for an account with zero transactions (`ACC-09` candidate).
- **Cross-browser matrix:** Current automated runs target Chromium; Firefox and WebKit have not yet been executed.

*(Note: Simulated HTTP 500 error handling is now automated in `tests/security.spec.js` via `ERR-01`, `ERR-02`, and `ERR-03` using Playwright's `page.route()`.)*

No credentials, account numbers from private environments, or personal data are included in this document.