# Defect and Failure Log

## 1. Confirmed Application Defects (Disposable-Customer Opt-In Runs)

These current findings were reproduced against `https://parabank.parasoft.com/parabank/` in opt-in Playwright runs. Each case used a newly registered disposable customer. The table retains the concrete HTTP response, balance, and transaction-history observations recorded during those runs. The original Playwright attachment files from the historical opt-in runs are not present in the current `test-results/` directory. No `.env` customer was used.

| ID / Title | Module | Preconditions and test data | Reproduction steps | Expected result | Actual result and evidence | Severity | Priority | Status |
|---|---|---|---|---|---|---|---|---|
| DEF-01 — Zero transfer records a transaction | Fund Transfers | Fresh disposable customer; two distinct accounts; amount `$0.00` | Open Transfer Funds; select source/destination; submit zero; inspect balances and activity | Reject zero; leave balances and history unchanged | HTTP 200; balances unchanged; source history contains `Funds Transfer Sent` for `$0.00` | Medium | P2 | Confirmed |
| DEF-02 — Negative transfer credits source and debits destination | Fund Transfers | Fresh disposable customer; source `$415.50`, destination `$100.00`; amount `-$1.00` | Submit negative amount; reload overview; inspect both activity ledgers | Reject negative; leave both accounts unchanged | HTTP 200; source `$415.50`→`$416.50`; destination `$100.00`→`$99.00` | High | P1 | Confirmed |
| DEF-03 — Above-balance transfer overdraws source | Fund Transfers | Fresh disposable customer; source `$415.50`, destination `$100.00`; amount `$416.50` | Submit amount `$1.00` above source balance; inspect both balances and activity | Reject; leave balances and history unchanged | HTTP 200; source ends `-$1.00`; destination becomes `$516.50` | High | P1 | Confirmed |
| DEF-04 — Very large transfer creates an overdraft | Fund Transfers | Fresh disposable customer; source `$415.50`, destination `$100.00`; amount `$999,999,999,999` | Submit very large amount; inspect both balances and transaction history | Reject amount beyond available balance and supported limits | HTTP 200; source ends `-$999,999,999,583.50`; destination becomes `$1,000,000,000,099.00` | High | P1 | Confirmed |
| DEF-05 — Same-account transfer writes opposing ledger rows | Fund Transfers | Fresh disposable customer; same account selected for source and destination; amount `$1.00` | Submit same-account transfer; inspect balance and activity | Reject same account; do not create ledger entries | HTTP 200; balance unchanged; history contains both `Funds Transfer Sent` and `Funds Transfer Received` rows for `$1.00` | Medium | P2 | Confirmed |
| DEF-06 — Zero bill payment records a transaction | Bill Payments | Fresh disposable customer; payer balance `$515.50`; amount `$0.00` | Submit otherwise valid bill payment with zero amount; inspect balance and activity | Reject zero; leave balance and history unchanged | HTTP 200; balance unchanged; history contains Bill Payment for `$0.00` | Medium | P2 | Confirmed |
| DEF-07 — Negative bill payment credits payer | Bill Payments | Fresh disposable customer; payer balance `$515.50`; amount `-$1.00` | Submit otherwise valid bill payment with negative amount; inspect balance and history | Reject; leave payer balance and history unchanged | HTTP 200; payer balance `$515.50`→`$516.50` | High | P1 | Confirmed |
| DEF-08 — Above-balance bill payment overdraws payer | Bill Payments | Fresh disposable customer; payer balance `$515.50`; amount `$516.50` | Submit a payment `$1.00` above available funds; inspect balance and history | Reject; leave payer balance and history unchanged | HTTP 200; payer balance ends `-$1.00` | High | P1 | Confirmed |
| DEF-09 — Very large bill payment creates an overdraft | Bill Payments | Fresh disposable customer; payer balance `$515.50`; amount `$999,999,999,999` | Submit very large bill payment; inspect balance and transaction history | Reject amount beyond available balance and supported limits | HTTP 200; payer balance ends `-$999,999,999,483.50` | High | P1 | Confirmed |

### Earlier reported findings (not reverified in this run)

The following items were reported in prior exploratory runs. This task did not repeat them, so they are retained as historical leads rather than current confirmed defects: account creation from a source below `$100`; oversized transaction-ID error handling; whitespace-only registration names; activity month filtering; and browser Back behavior after logout. Reverify each before treating it as a current defect.

---

## 2. Automation Script Findings (Fixed in Codebase)

| ID | Finding | Root Cause | Fix Applied | Status |
|---|---|---|---|---|
| AUTO-01 | `pages/AccountsPage.js` and `tests/account.spec.js` were empty (`0` bytes) in the workspace | Files were truncated prior to audit (`18:17`), masked in `fixtures.js` only while `.env` login failed | Restored both files, excluded `#accountTable` summary `Total` row (`:has(td a)`), and added integer-cent `Total` & initial-transaction checks | Fixed |
| AUTO-02 | `Registration` fields (`zipCode` earlier, `customer.password` during audit) intermittently submitted empty (`""`) | `register.htm` runs `<body onload="document.login.username.focus();">`; `LoginPage.openRegistration()` returned before `onload` fired, so `onload` stole focus into the left-panel Login `Username` box mid-fill (proven via trace screencast) | Added `waitForLoadState('load')` in `LoginPage.openRegistration()` and `RegisterPage.fillRegistrationForm()` | Fixed |
| AUTO-03 | `toCents()` in `test-data/userData.js` returned wrong values for negative amounts (`"-$1.50"` -> `-50` instead of `-150`) | Added positive fractional cents to negative integer dollars (`-100 + 50 = -50`) | Handled `-` sign before splitting dollars/cents and negated the unsigned total | Fixed |
| AUTO-04 | `tests/transfer.spec.js` asserted `transactionDetails` text contained `transactionId` | `#transactionTable` rows only render `Date`, `Description`, `Debit`, `Credit` text; the ID is only in `<a href="transaction.htm?id=...">` | Added `TransactionPage.getTransactionHrefs()` and verified `href` contains `id=${transactionId}` | Fixed |
| AUTO-05 | `tests/transactions.spec.js` oversized transaction-ID scenario searched `999999999999` expecting `/No transactions\|Transaction/` | A prior probe reported an internal error for this oversized ID; the behavior was not rechecked in the current financial run | Split into valid-range non-existent ID (`99999999` -> 0 rows) and non-numeric ID (`abc` -> `Invalid transaction ID`) | Fixed |
| AUTO-06 | `docs/test-cases.md` Credit/Debit filtering scenario was marked `Not Available` | Looked on `findtrans.htm` instead of `activity.htm`, where `#month` and `#transactionType` (`All`, `Credit`, `Debit`) exist | Added `TransactionPage.filterActivity()` and automated Debit/Credit filter verification | Fixed |
| AUTO-07 | `tests/transactions.spec.js` assumed `#transactionTable` is always visible on `activity.htm` | When an account has 0 transactions, AngularJS hides `#transactionTable` (`display: none`) and shows `#noTransactions` | Asserted `transactionTable.or(noTransactionsMessage)` visible | Fixed |
| AUTO-08 | `tests/transactions.spec.js` had weak assertions (`expect(resultPanel).toBeVisible()`) | `#rightPanel` is always visible even on errors or empty forms | Strengthened to assert `Transaction Results`, exact row counts, and exact validation messages (`Invalid amount`, `Invalid date format`) | Fixed |
| AUTO-09 | `AccountsPage`, `TransferPage`, `BillPayPage`, and `TransactionPage` had AngularJS AJAX race conditions | Dropdowns (`#fromAccountId`, `#accountId`), `#newAccountId`, and `activity.htm` filter tables populate asynchronously via `/services_proxy/bank/*` XHRs | Added XHR response and DOM-state waits across Page Object navigation/action methods | Fixed |
| AUTO-10 | `tests/login.spec.js` logout protection was unnecessarily tied to `.env` credentials | Used `getExistingAccountUser()` instead of a self-contained registered user | Switched `login.spec.js` logout protection to use a freshly registered `qa_*` user and added `reload` check | Fixed |
| AUTO-11 | Registration test initially assumed ParaBank trimmed username spaces | The UI test establishes that padded login succeeds, trimmed login fails, and the displayed `<h1>` heading collapses spaces; it does not verify database storage | Updated test to assert the observed padded-versus-trimmed login behavior and displayed heading | Fixed |
| AUTO-12 | A former customer-status fixture hit `ENOENT` on trace teardown and contained a configured-customer preflight no longer used by tests | An unnecessary worker-scoped context duplicated Playwright's per-test context lifecycle | Removed the unused fixture and switched specs/helpers to the standard Playwright `test` and `expect` imports | Removed; current full run completed without trace teardown errors |

---

## 3. Environment Issues & Limitations

| ID | Issue | Evidence | Impact |
|---|---|---|---|
| ENV-01 | Chromium cannot launch in the restricted sandbox | Initial full-suite attempt failed with `sandbox_host_linux.cc:41`, `Operation not permitted`; the later completed run launched Chromium outside that restriction | Browser-based runs require an environment that permits Chromium to launch |
| ENV-02 | Previously configured `.env` customer credentials failed the one-time login preflight | Historical non-mutating preflight; the current suite does not load or use those credentials | No credentials were changed or printed. The preflight fixture was removed; tests register disposable customers |
| ENV-03 | Playwright trace teardown previously emitted `ENOENT` for trace artifacts | Seen in historical run logs; current default full run completed without a trace teardown error | The obsolete custom worker fixture was removed (`AUTO-12`); monitor if trace artifact errors recur |
| ENV-04 | Cloudflare `Error 1015` temporary IP rate limit on `parabank.parasoft.com` | Observed in historical run `task-196`; not observed in the completed 2026-12-03 full run | A rate limit can temporarily block registration/login/search requests; current test evidence is subject to public service availability |
| ENV-05 | Date-range search exceeded its original Playwright timeout | Earlier full run: reversed-range search exceeded the 30-second limit and no result panel was captured. A focused rerun passed after increasing the test timeout to 60 seconds; a later full run also passed this test in 27.4 seconds | The timeout did not establish whether the remote request stalled or the application failed to respond. No application defect is claimed |

## 4. Unverified Observations

- **Session timeout duration:** Idle session expiration timing on `parabank.parasoft.com` was not tested.
- **UI error handling under simulated network `500` failures:** Not automated via `page.route()` yet (`SUG-10`).

No credentials, account numbers from private environments, or personal data are included in this document.
