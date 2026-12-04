# ParaBank Test Cases

This document contains the test cases I prepared and executed for the ParaBank banking application. It covers the main application modules, the results I observed, and some additional scenarios I identified during testing.

I tested normal user activities as well as invalid inputs and boundary cases.

## 1. Latest Test Execution & Suite Expansion

The earlier complete default run on **December 3, 2026** covered 50 test cases (32 passed, 0 failed, 18 skipped).

On **December 4, 2026**, the automated suite was expanded to **114 implemented test cases across 7 spec files** (`npx playwright test --list`). Most of the previously suggested exploratory scenarios (`SUG-01`–`SUG-10`) are now automated, including a dedicated Security & Server Error module (`tests/security.spec.js`).

| Result / Metric | Earlier Dec 3 Run (50-case suite) | Current Dec 4 Suite (114-case suite) |
|---|---:|---:|
| Total implemented cases | 60 (50 executed in Dec 3 run) | 114 across 7 files |
| Non-mutation cases (`PARABANK_MUTATION_TESTS=false`) | 32 | 73 |
| Mutation opt-in cases (`PARABANK_MUTATION_TESTS=true`) | 18 (skipped by default) | 41 (skipped by default) |

**Important:** The status column below shows the latest verified result for cases executed on December 3 or in focused December 4 reruns; newly added cases not yet run in a full 114-case opt-in pass are marked `Not run (new)`. Financial mutation tests are intentionally skipped in default mode because `PARABANK_MUTATION_TESTS=false`.

For financial tests, disposable customers are created per test instead of depending on credentials stored in `.env`.

## 2. Implemented Test Cases

### Registration (23 tests)

The Registration module (`tests/registration.spec.js`) contains 23 automated test cases (`REG-01`–`REG-04`, `REG-10`–`REG-28`).

| ID | Test scenario | Test data / steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| REG-01 | Register a valid customer | Register using a unique generated `qa_` username | Customer should be created, and the welcome message and Accounts Overview link should appear | Registration completed successfully | Passed |
| REG-02 | Reject an existing username | Register a customer, log out, and try registering again with the same username | An error message should appear for the duplicate username | `This username already exists` was displayed | Passed |
| REG-03 | Submit registration with all fields empty | Open Register and submit the form without entering any details | Required-field validation should appear for all 10 fields | All 10 `.error` messages were verified | Passed |
| REG-04 | Reject mismatched passwords | Enter different values in the password and confirmation fields | Registration should be rejected with a password mismatch message | `Passwords did not match` appeared | Passed |
| REG-10 | Register with a one-character first name | Enter `A` as the first name | Customer registration should succeed | Registration succeeded | Passed |
| REG-11 | Leave the phone number blank | Complete the required fields but leave Phone # empty | Registration should succeed because the phone number is optional | Registration succeeded | Passed |
| REG-12 | Username registered with surrounding spaces can log in without them | Register with `'  <username>  '`, log out, and log in with trimmed `<username>` | Trimmed username should log in to Accounts Overview | ParaBank saves spaces as part of the username, so trimmed login fails (`knownDefect('DEF-14')`) | Failed – known defect (`DEF-14`) |
| REG-13 | Registration validates mandatory field: firstName | Leave First name empty and submit the registration form | `First name is required.` should appear | `First name is required.` appeared | Passed |
| REG-14 | Registration validates mandatory field: lastName | Leave Last name empty and submit the registration form | `Last name is required.` should appear | `Last name is required.` appeared | Passed |
| REG-15 | Registration validates mandatory field: address | Leave Address empty and submit the registration form | `Address is required.` should appear | `Address is required.` appeared | Passed |
| REG-16 | Registration validates mandatory field: city | Leave City empty and submit the registration form | `City is required.` should appear | `City is required.` appeared | Passed |
| REG-17 | Registration validates mandatory field: state | Leave State empty and submit the registration form | `State is required.` should appear | `State is required.` appeared | Passed |
| REG-18 | Registration validates mandatory field: zipCode | Leave ZIP code empty and submit the registration form | `Zip Code is required.` should appear | `Zip Code is required.` appeared | Passed |
| REG-19 | Registration validates mandatory field: ssn | Leave SSN empty and submit the registration form | `Social Security Number is required.` should appear | `Social Security Number is required.` appeared | Passed |
| REG-20 | Registration validates mandatory field: username | Leave Username empty and submit the registration form | `Username is required.` should appear | `Username is required.` appeared | Passed |
| REG-21 | Registration validates mandatory field: password | Leave Password empty and submit the registration form | `Password is required.` should appear | `Password is required.` appeared | Passed |
| REG-22 | Registration validates mandatory field: confirmPassword | Leave Password confirmation empty and submit the registration form | `Password confirmation is required.` should appear | `Password confirmation is required.` appeared | Passed |
| REG-23 | Reject required fields containing only spaces | Set `firstName`, `lastName`, `address` to `'   '` and submit | Registration should be rejected | ParaBank accepts whitespace-only required fields (`knownDefect('DEF-15')`) | Failed – known defect (`DEF-15`) |
| REG-24 | Reject letters in `zipCode` | Submit `zipCode: 'ABCDE'` | Registration should be rejected | Registration accepted non-numeric `zipCode` (`knownDefect('DEF-12')`) | Failed – known defect (`DEF-12`) |
| REG-25 | Reject letters in `phone` | Submit `phone: 'phone-text'` | Registration should be rejected | Registration accepted non-numeric `phone` (`knownDefect('DEF-12')`) | Failed – known defect (`DEF-12`) |
| REG-26 | Reject letters in `ssn` | Submit `ssn: 'ssn-text'` | Registration should be rejected | Registration accepted non-numeric `ssn` (`knownDefect('DEF-12')`) | Failed – known defect (`DEF-12`) |
| REG-27 | Handle 256-character first name without internal error | Register with `'A'.repeat(256)` as `firstName` | Form should either save or show a validation message without an internal error | Not yet verified in full pass | Not run (new) |
| REG-28 | Display HTML in name as plain text | Register with `firstName: '<b>QA</b>'` and inspect welcome text | Tags should render as literal `'<b>QA</b>'` text, not bold `<b>` element | Observed `Welcome QA Tester` in `#leftPanel .smallText` (HTML rendered instead of escaped) | Failed – app defect |

### Login and Logout (15 tests)

| ID | Test scenario | Test data / steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| LOG-01 | Register and log in using the same account | Register a customer, log out, and log in again | Accounts Overview and Log Out should be visible | Login completed successfully | Passed |
| LOG-02 | Reject invalid credentials | Enter an unknown username and password | An invalid-credentials message should appear | `The username and password could not be verified.` appeared | Passed |
| LOG-03 | Reject empty login credentials | Submit the login form with both fields empty | A required login message should appear | `Please enter a username and password.` appeared | Passed |
| LOG-04 | Check username whitespace handling | Add spaces before and after a valid username | The padded username should be treated as invalid | `The username and password could not be verified.` appeared | Passed |
| LOG-05 | Verify logout protection | Log out, directly open `overview.htm`, `transfer.htm` and `billpay.htm`, and reload overview | Protected pages should require login, and Log Out should not be visible | Protected-page and reload checks passed | Passed |
| LOG-06 | Reject wrong password for registered customer | Log in with valid username and `'WrongPass#1'` | `The username and password could not be verified.` and no Log Out link | Not yet verified in full pass | Not run (new) |
| LOG-07 | Reject empty password for registered customer | Log in with valid username and empty password | `Please enter a username and password.` and no Log Out link | Not yet verified in full pass | Not run (new) |
| LOG-08 | Reject empty username for registered customer | Log in with empty username and valid password | `Please enter a username and password.` and no Log Out link | Not yet verified in full pass | Not run (new) |
| LOG-09 | Reject username typed in upper case | Log in with `user.username.toUpperCase()` | `The username and password could not be verified.` and no Log Out link | Not yet verified in full pass | Not run (new) |
| LOG-10 | Reject SQL injection string without internal error | Log in with `' OR '1'='1` in username and password | No internal error; invalid-credentials message shown | Blocked on `parabank.parasoft.com` by Cloudflare security verification | Blocked externally |
| LOG-11 | Browser Back after logout does not show account data | Log out after viewing overview, click Back, check `accountRows` is `0`, reload, check `logoutLink` is `0` | Account rows should not appear on Back, and session should be gone after reload | Verified in focused Dec 4 rerun | Passed |
| LOG-12 | Forgot login info finds a registered customer | Open Forgot login info and submit registered customer details via `CustomerLookupPage` | Should locate and display customer's login info | Not yet verified in full pass | Not run (new) |
| LOG-13 | Forgot login info rejects non-matching details | Submit `CustomerLookupPage` with unregistered customer details | `The customer information provided could not be found.` and no Log Out link | Not yet verified in full pass | Not run (new) |
| LOG-14 | Forgot login info requires every field | Click `Find My Login Info` with all fields empty | Required validation errors should appear for all 7 fields | Not yet verified in full pass | Not run (new) |
| LOG-15 | Forgot login info rejects matching SSN with different name and address | Submit lookup with existing SSN and different name/address | Should not reveal username or log in | ParaBank matches on SSN alone and reveals username/password (`knownDefect('DEF-17')`) | Failed – known defect (`DEF-17`) |

### Account Overview and Creation (8 tests)

| ID | Test scenario | Test data / steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| ACC-01 | Verify account overview and total balance | Open Accounts Overview and check the account rows and Total value | Total should equal the sum of all account balances, without including the Total row itself | Account rows and total verified using integer cents (Dec 4 smoke check) | Passed |
| ACC-02 | Check account creation form controls | Open Open New Account and inspect the account type and source selectors | Checking and Savings options should be available, along with the source account selector | Both account types and the source selector were visible | Passed |
| ACC-03 | Create a Checking account | Use a disposable customer with at least `$100`, enable mutation tests, and create an account | New account should receive `$100`, the source account should decrease by `$100`, and initial activity should be recorded | Account number, type, balance and source deduction were verified | Passed (opt-in) |
| ACC-04 | Create a Savings account | Use a disposable customer with at least `$100`, enable mutation tests, and create an account | New account should receive `$100`, the source account should decrease by `$100`, and initial activity should be recorded | Account number, type, balance and source deduction were verified | Passed (opt-in) |
| ACC-05 | Reject opening account from source with `< $100` | Open `$100` savings, transfer `$50` out, attempt to open Checking from `$50` account | Account creation should be rejected and balance remain `$50.00` | Marked `knownDefect('DEF-11')` (opt-in) | Not run / Known Defect (`DEF-11`) |
| ACC-06 | Opening account from source with exactly `$100` empties source | Open `$100` savings, then open another savings from that `$100` account | Source balance should become `$0.00` and new account `$100.00` | Not yet verified in full opt-in pass | Not run (new, opt-in) |
| ACC-07 | Double-clicking Open New Account opens only one account | Double-click `Open New Account` button | Only one new account created and source reduced by `$100.00` | Not yet verified in full opt-in pass | Not run (new, opt-in) |
| ACC-08 | New account appears in Transfer and Bill Pay lists | Open a new savings account, then check `fromAccount`/`toAccount` on Transfer and `fromAccount` on Bill Pay | New account number should appear in all three selectors | Not yet verified in full opt-in pass | Not run (new, opt-in) |

### Fund Transfers (17 tests)

| ID | Test scenario | Test data / steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| TRF-01 | Verify transfer form controls | Open Transfer Funds | Amount, source account and destination account controls should be visible | All expected controls were visible | Passed |
| TRF-02 | Transfer `$1.00` and find the transaction | Transfer money between two disposable accounts, check balances, capture the transaction ID from its link and search for it | Source should decrease by 100 cents, destination should increase by 100 cents, and the matching transaction should appear | Transaction ID, type, amount and both balances were verified | Passed (opt-in) |
| TRF-03 | Verify an exact `$0.50` transfer | Transfer 50 cents and compare both account balances | Source should decrease by 50 cents and destination should increase by 50 cents | Exact cent-level balance changes were verified | Passed (opt-in) |
| TRF-04 | Check that reloading does not duplicate a transfer | Transfer `$1.00`, reload the page and check the balances | The form should reset, and the balances should change only once | No duplicate transfer was observed | Passed (opt-in) |
| TRF-05 | Reject an empty transfer amount | Submit the transfer form with an empty amount and check the response, balances and history | Request should be rejected without changing account balances or history | HTTP 400 was returned, and no account or history changes occurred | Passed (opt-in) |
| TRF-06 | Reject a non-numeric transfer amount | Enter `abc` and check the response, balances and history | Request should be rejected without changing account balances or history | HTTP 400 was returned, and no account or history changes occurred | Passed (opt-in) |
| TRF-07 | Reject a zero-value transfer | Enter `0` and check the balances and transaction history | Request should be rejected, and no transaction should be recorded | HTTP 200 was returned, and a `$0.00` Funds Transfer Sent row was recorded (`knownDefect('DEF-01')`) | Failed – confirmed defect (`DEF-01`) |
| TRF-08 | Reject a negative transfer | Enter `-1` and compare both account balances | Request should be rejected, and neither balance should change | HTTP 200 was returned; source credited and destination debited (`knownDefect('DEF-02')`) | Failed – confirmed defect (`DEF-02`) |
| TRF-09 | Reject a transfer above the available balance | Enter an amount that is `$1` more than the source balance | Request should be rejected without changing balances or history | HTTP 200 was returned; source overdrawn to `-$1.00` (`knownDefect('DEF-03')`) | Failed – confirmed defect (`DEF-03`) |
| TRF-10 | Reject a very large transfer | Enter `999999999999` | Request should be rejected without changing balances or history | HTTP 200 was returned; source overdrawn (`knownDefect('DEF-04')`) | Failed – confirmed defect (`DEF-04`) |
| TRF-11 | Prevent transfers to the same account | Select the same account as both source and destination and submit `$1.00` | Transfer should be rejected without changing the balance or transaction history | Both sent and received `$1.00` rows were recorded (`knownDefect('DEF-05')`) | Failed – confirmed defect (`DEF-05`) |
| TRF-12 | Reject amount with three decimal places | Enter `0.125` and check overview and balances | Transfer should be rejected without breaking the account | Accounts Overview returned internal server error (`knownDefect('DEF-10')`) | Failed – confirmed defect (`DEF-10`) |
| TRF-13 | Transfer accepts `$0.01` and updates both balances | Transfer `0.01` between two disposable accounts | Source decreases by 1 cent and destination increases by 1 cent | Not yet verified in full opt-in pass | Not run (new, opt-in) |
| TRF-14 | Double-clicking Transfer sends only one transfer | Fill `$1.00` transfer and `dblclick()` Transfer | Only `$1.00` (100 cents) should be transferred | Observed double deduction (`200` cents) in partial run | Failed – app defect |
| TRF-15 | Reject transfer for customer with only one account | Submit `$1.00` transfer with a single-account customer | Transfer should be rejected without changing balance or history | Defaults both selectors to the same account and records opposing rows (`knownDefect('DEF-05')`) | Failed – confirmed defect (`DEF-05`) |
| TRF-16 | Reject amount with thousands comma | Enter `1,000` and verify balances and history | Request should be rejected without changing balances or history | Not yet verified in full opt-in pass | Not run (new, opt-in) |
| TRF-17 | Transfer amount with surrounding spaces | Enter `' 1.00 '` and verify displayed outcome matches balance change | Either moves `$1.00` with `#showResult` visible, or rejects with `#showError` visible | Not yet verified after strict-mode fix | Not run (new, opt-in) |

### Bill Payments (23 tests)

| ID | Test scenario | Test data / steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| BP-01 | Verify Bill Pay form fields | Open Bill Pay | Payee details, account and confirmation fields, amount, source account and Send Payment button should be visible | All expected fields were visible | Passed |
| BP-02 | Pay a `$1.00` bill | Use a funded disposable account and dummy payee, then check confirmation, balance and activity | Confirmation should appear, the balance should decrease by 100 cents, and the payment should appear in activity | Transaction ID, description, amount and deduction were verified | Passed (opt-in) |
| BP-03 | Pay a one-cent bill | Submit a `$0.01` payment and check the balance and activity | Balance should decrease by one cent, and activity should show `$0.01` | Transaction ID, description, amount and deduction were verified | Passed (opt-in) |
| BP-04 | Validate empty payee details | Submit the form with empty payee fields and `$1.00`; block the payment endpoint | Required payee validation should appear, and the balance should remain unchanged | `Payee name is required.` appeared, and the endpoint was blocked | Passed |
| BP-05 | Validate an empty payment amount | Submit an empty amount and block the payment endpoint | Empty amount should be rejected, and the balance should remain unchanged | `The amount cannot be empty.` appeared, and the endpoint was blocked | Passed |
| BP-06 | Reject a non-numeric payee account | Enter `invalid` as the account number and block the endpoint | Invalid account number should be rejected | `Please enter a valid number.` appeared, and the endpoint was blocked | Passed |
| BP-07 | Reject mismatched account numbers | Enter `000000000` and `111111111` in the account and confirmation fields | Mismatched account numbers should be rejected | `The account numbers do not match.` appeared, and the endpoint was blocked | Passed |
| BP-08 | Reject a non-numeric payment amount | Enter `abc` as the payment amount and block the endpoint | Invalid amount should be rejected, and the balance should remain unchanged | `Please enter a valid amount.` appeared, and the endpoint was blocked | Passed |
| BP-09 | Reject a zero-value payment | Enter `0` and check the balance and transaction history | Payment should be rejected, and no transaction should be recorded | Balance unchanged, but `$0.00` bill-payment row recorded (`knownDefect('DEF-06')`) | Failed – confirmed defect (`DEF-06`) |
| BP-10 | Reject a negative payment | Enter `-1` and compare the account balance | Payment should be rejected without changing the balance or history | Payer balance increased (`knownDefect('DEF-07')`) | Failed – confirmed defect (`DEF-07`) |
| BP-11 | Reject a very large payment | Enter `999999999999` | Payment should be rejected without changing the balance | Payer balance overdrawn (`knownDefect('DEF-09')`) | Failed – confirmed defect (`DEF-09`) |
| BP-12 | Reject a payment above the available balance | Enter an amount that is `$1` more than the available balance | Payment should be rejected without changing the balance or history | Payer balance overdrawn to `-$1.00` (`knownDefect('DEF-08')`) | Failed – confirmed defect (`DEF-08`) |
| BP-13 | Require payee `address` on its own | Submit Bill Pay with `address: ''` (endpoint blocked) | `Address is required.` visible, success hidden, balance unchanged | Verified in Dec 4 partial run | Passed |
| BP-14 | Require payee `city` on its own | Submit Bill Pay with `city: ''` (endpoint blocked) | `City is required.` visible, success hidden, balance unchanged | Verified in Dec 4 partial run | Passed |
| BP-15 | Require payee `state` on its own | Submit Bill Pay with `state: ''` (endpoint blocked) | `State is required.` visible, success hidden, balance unchanged | Verified in Dec 4 partial run | Passed |
| BP-16 | Require payee `zipCode` on its own | Submit Bill Pay with `zipCode: ''` (endpoint blocked) | `Zip Code is required.` visible, success hidden, balance unchanged | Verified in Dec 4 partial run | Passed |
| BP-17 | Require payee `phone` on its own | Submit Bill Pay with `phone: ''` (endpoint blocked) | `Phone number is required.` visible, success hidden, balance unchanged | Not yet verified in full pass | Not run (new) |
| BP-18 | Require payee `accountNumber` on its own | Submit Bill Pay with `accountNumber: ''` (endpoint blocked) | `Account number is required.` visible, success hidden, balance unchanged | Not yet verified in full pass | Not run (new) |
| BP-19 | Require `verifyAccount` on its own | Submit Bill Pay with `verifyAccount: ''` (endpoint blocked) | `Account number is required.` visible, success hidden, balance unchanged | Not yet verified in full pass | Not run (new) |
| BP-20 | Three-decimal payment (`0.125`) rejected or rounded safely | Pay `$0.125` and open Accounts Overview | Overview still opens and charged cents are in `[0, 12, 13]` | Accounts Overview returned internal server error in partial run | Failed – app defect |
| BP-21 | Reject letters in payee ZIP code and phone number | Submit `zipCode: 'ABCDE'`, `phone: 'phone-text'` (endpoint blocked) | Validation errors should appear | Bill Pay only checks non-empty (`knownDefect('DEF-16')`) | Not run / Known Defect (`DEF-16`) |
| BP-22 | Handle 256-character payee name without internal error | Pay `$1.00` with `'P'.repeat(256)` as payee name | Either `#billpayResult` or `.error` visible, `#billpayError` hidden, balance matches outcome | Not yet verified after strict-mode fix | Not run (new, opt-in) |
| BP-23 | Double-clicking Send Payment pays only once | Fill `$1.00` payment and `dblclick()` Send Payment | Balance decreases by only `$1.00` (`100` cents) | Observed double deduction (`200` cents) in partial run | Failed – app defect |

### Account Activity and Transaction Search (21 tests)

| ID | Test scenario | Test data / steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| TXN-01 | Open account details and transaction history | Select checking account and inspect details and transaction table | Account ID, type `CHECKING`, balance, and 2 transaction rows visible | Verified (`opt-in`) | Passed (opt-in) |
| TXN-02 | Filter account activity by Credit and Debit | Open `activity.htm`, select Debit and then Credit | Transactions appear in the correct Debit or Credit column | Verified (`opt-in`) | Passed (opt-in) |
| TXN-03 | Verify Find Transactions search fields | Open Find Transactions | Account selector, ID, Date, Date Range, Amount fields and buttons should be visible | All expected controls were visible | Passed |
| TXN-04 | Search for a non-existent transaction ID | Search using `99999999` | Transaction Results should appear with zero rows | Zero rows were returned | Passed |
| TXN-05 | Reject a non-numeric transaction ID | Search using `abc` | An invalid transaction ID message should appear | `Invalid transaction ID` appeared | Passed |
| TXN-06 | Search for an amount with no matching transaction | Search using `7777.77` | Transaction Results should appear with zero rows | Zero rows were returned | Passed |
| TXN-07 | Reject a non-numeric transaction amount | Search using `abc` | An invalid amount message should appear | `Invalid amount` appeared | Passed |
| TXN-08 | Search for a date with no matching transaction | Search using `01-01-2020` | Transaction Results should appear with zero rows | Zero rows were returned | Passed |
| TXN-09 | Reject an invalid date format | Search using `not-a-date` | An invalid date format message should appear | `Invalid date format` appeared | Passed |
| TXN-10 | Search using valid and reversed date ranges | Search `01-01-2020..12-31-2030`, then reverse the dates | Valid range displays 2 rows; reversed range returns 0 rows | Passed (`opt-in`) | Passed (opt-in) |
| TXN-11 | Find by amount returns matching transaction | Search `10.00` on checking | 1 row showing `Funds Transfer Received` and `$10.00` | Not yet verified in full opt-in pass | Not run (new, opt-in) |
| TXN-12 | Find by date returns that day's transactions | Search checking activity date | 2 rows matching that date | Not yet verified in full opt-in pass | Not run (new, opt-in) |
| TXN-13 | One-day date range matches single-date search | Search `date..date` on checking | 2 rows returned | Not yet verified in full opt-in pass | Not run (new, opt-in) |
| TXN-14 | Find by ID returns exact transaction | Capture ID from activity link and search by ID | 1 row with matching `id=...` href | Not yet verified in full opt-in pass | Not run (new, opt-in) |
| TXN-15 | Activity filtered to current month lists transactions | Filter `activity.htm` by current month name and `All` | 2 rows listed | Not yet verified in full opt-in pass | Not run (new, opt-in) |
| TXN-16 | Transaction ID above 32-bit range handled cleanly | Search `99999999999` | Transaction Results shown, `#errorContainer` hidden, 0 rows | Not yet verified in full pass | Not run (new) |
| TXN-17a | Find Transactions rejects empty transaction ID | Submit empty ID | `#transactionIdError` non-empty and table hidden | Not yet verified in full pass | Not run (new) |
| TXN-17b | Find Transactions rejects empty transaction date | Submit empty date | `#transactionDateError` non-empty and table hidden | Not yet verified in full pass | Not run (new) |
| TXN-17c | Find Transactions rejects empty date range | Submit empty from/to dates | `#dateRangeError` non-empty and table hidden | Not yet verified in full pass | Not run (new) |
| TXN-17d | Find Transactions rejects empty amount | Submit empty amount | `#amountError` non-empty and table hidden | Not yet verified in full pass | Not run (new) |
| TXN-18 | Searching another account isolates its transactions | Search `10.00` on savings account | 1 row showing `Funds Transfer Sent` | Not yet verified in full opt-in pass | Not run (new, opt-in) |

### Security and Server Error Handling (7 tests)

| ID | Test scenario | Test data / steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| SEC-01 | Customer cannot read another customer's accounts via API | Log in as Customer B and `GET services/bank/customers/{customerA}/accounts` | HTTP `401` or `403` returned | Returned HTTP `200` with Customer A's accounts (`knownDefect('DEF-13')`) | Failed – confirmed defect (`DEF-13`) |
| SEC-02 | Customer cannot open another customer's activity page | Log in as Customer B and navigate to `activity.htm?id={customerA_account}` | Account ID and balance of Customer A should not appear | Passed in Dec 4 partial run | Passed |
| SEC-03 | Account activity requires login | Log out and navigate to `activity.htm?id={account}` | Login username input visible and `#balance` hidden | Verified in Dec 4 rerun | Passed |
| SEC-04 | Transfer sent after session is lost does not move money | Clear cookies on Transfer page, submit `$1.00`, log back in and check balances | `#showResult` hidden and both balances unchanged | Not yet verified after `registerFundedCustomer()` `user` fix | Not run (new, opt-in) |
| ERR-01 | Transfer page shows error on HTTP 500 | Intercept `**/services_proxy/bank/transfer**` with HTTP `500` and submit transfer | `#showError` visible and `#showResult` hidden | Verified in Dec 4 rerun | Passed |
| ERR-02 | Bill Pay shows error on HTTP 500 | Intercept `**/services_proxy/bank/billpay**` with HTTP `500` and submit payment | `#billpayError` visible and `#billpayResult` hidden | Verified in Dec 4 rerun | Passed |
| ERR-03 | Accounts Overview shows error when account list fails | Intercept `services_proxy/bank/customers/\d+/accounts` with HTTP `500` | Overview error visible and 0 account rows | Not yet verified in full pass | Not run (new) |

## 3. Additional Scenarios Status & Remaining Gaps

Previously suggested scenarios `SUG-01` through `SUG-10` have now been automated inside the 114-test suite (`ACC-05`, `TXN-16`, `REG-23`, `TRF-12`/`BP-20`, `TXN-15`, `TRF-14`/`BP-23`, `LOG-11`, `SEC-03`, `REG-27`/`BP-22`, and `ERR-01`–`ERR-03`).

Remaining gaps not yet automated:

| Candidate ID | Scenario | Why it matters | Notes |
|---|---|---|---|
| `SEC-05` (was `SUG-11`) | Idle-session timeout | Verifies reauthentication and protection after session expiry | Requires documented/measured timeout duration |
| `ACC-09` | Account with zero transactions | Checks empty-state rendering and filters on `activity.htm` | Requires a fixture or account guaranteed to have 0 transactions |
| Cross-browser matrix | Firefox & WebKit runs | Detects browser-specific form/session differences | Current suite targets Chromium |

## 4. Test Data and Execution Notes

- Registration tests use generated usernames with the `qa_` prefix to avoid conflicts with existing customers.
- Financial tests use disposable customers and accounts.
- Financial mutation tests are controlled using `PARABANK_MUTATION_TESTS`.
- The default setting is `false`, so the 41 account creation, transfer, bill payment, session-transfer, and transaction-history tests that mutate data are skipped.
- Bill Pay validation tests block the payment endpoint so invalid form submissions do not accidentally submit payments.
- Balance comparisons use integer cents where appropriate to avoid floating-point calculation errors.
- Transaction searches check both the displayed results and the relevant transaction IDs.

## 5. Final Coverage Summary

The implemented test suite now contains **114 test cases across 7 files**:

| Module | Spec file | Test cases |
|---|---|---:|
| Registration | `tests/registration.spec.js` | 23 |
| Login and Logout | `tests/login.spec.js` | 15 |
| Account Overview and Creation | `tests/account.spec.js` | 8 |
| Fund Transfers | `tests/transfer.spec.js` | 17 |
| Bill Payments | `tests/billpay.spec.js` | 23 |
| Account Activity and Transaction Search | `tests/transactions.spec.js` | 21 |
| Security and Server Errors | `tests/security.spec.js` | 7 |
| **Total** | | **114** |

For execution summaries, refer to `execution-report.md`. For defect evidence and automation fixes (`DEF-01`–`DEF-17`, `AUTO-01`–`AUTO-18`), refer to `bug-report.md`.
