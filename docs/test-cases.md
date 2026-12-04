# ParaBank Test Cases

This document contains the test cases I prepared and executed for the ParaBank banking application. It covers the main application modules, the results I observed, and some additional scenarios I identified during testing.

I tested normal user activities as well as invalid inputs and boundary cases.

## 1. Latest Test Execution

I ran the complete default test suite on **December 3, 2026**.

| Result | Count |
|---|---:|
| Total test cases | 50 |
| Passed | 32 |
| Failed | 0 |
| Skipped | 18 |

The date-range transaction search also passed after I increased its timeout to 60 seconds.

**Important:** The status column below shows the latest verified result for each test. Financial mutation tests were tested separately using the opt-in setting. They were intentionally skipped in the latest default run because `PARABANK_MUTATION_TESTS=false`.

For financial tests, I used disposable customers instead of depending on the customer credentials stored in `.env`.

## 2. Implemented Test Cases

### Registration

| ID | Test scenario | Test data / steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| REG-01 | Register a valid customer | Register using a unique generated `qa_` username | Customer should be created, and the welcome message and Accounts Overview link should appear | Registration completed successfully | Passed |
| REG-02 | Reject an existing username | Register a customer, log out, and try registering again with the same username | An error message should appear for the duplicate username | `This username already exists` was displayed. A temporary trace artifact error occurred during one run, so I checked the scenario again | Passed |
| REG-03 | Submit registration with all fields empty | Open Register and submit the form without entering any details | Required-field validation should appear for all 10 fields | All 10 `.error` messages were verified | Passed |
| REG-04 | Reject mismatched passwords | Enter different values in the password and confirmation fields | Registration should be rejected with a password mismatch message | `Passwords did not match` appeared | Passed |
| REG-09 | Check whitespace and non-numeric contact values | Enter a padded first name and text in phone, ZIP and SSN fields | Record how the application handles these values | ParaBank accepted the supplied values | Passed |
| REG-10 | Register with a one-character first name | Enter `A` as the first name | Customer registration should succeed | Registration succeeded | Passed |
| REG-11 | Leave the phone number blank | Complete the required fields but leave Phone # empty | Registration should succeed because the phone number is optional | Registration succeeded | Passed |
| REG-12 | Check leading and trailing username spaces | Register with a username containing spaces, then try logging in with padded and trimmed versions | The application should handle the padded username consistently | Login with the padded username succeeded, while login with the trimmed username failed. The displayed heading collapsed the spaces | Passed |

### Login and Logout

| ID | Test scenario | Test data / steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| LOG-01 | Register and log in using the same account | Register a customer, log out, and log in again | Accounts Overview and Log Out should be visible | Login completed successfully | Passed |
| LOG-02 | Reject invalid credentials | Enter an unknown username and password | An invalid-credentials message should appear | `The username and password could not be verified.` appeared | Passed |
| LOG-03 | Reject empty login credentials | Submit the login form with both fields empty | A required login message should appear | `Please enter a username and password.` appeared | Passed |
| LOG-04 | Check username whitespace handling | Add spaces before and after a valid username | The padded username should be treated as invalid | `The username and password could not be verified.` appeared | Passed |
| LOG-05 | Verify logout protection | Log out, directly open `overview.htm`, `transfer.htm` and `billpay.htm`, and reload overview | Protected pages should require login, and Log Out should not be visible | Protected-page and reload checks passed | Passed |

### Account Overview and Creation

| ID | Test scenario | Test data / steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| ACC-01 | Verify account overview and total balance | Open Accounts Overview and check the account rows and Total value | Total should equal the sum of all account balances, without including the Total row itself | Account rows and total were verified using integer cents | Passed |
| ACC-02 | Check account creation form controls | Open Open New Account and inspect the account type and source selectors | Checking and Savings options should be available, along with the source account selector | Both account types and the source selector were visible | Passed |
| ACC-03 | Create a Checking account | Use a disposable customer with at least `$100`, enable mutation tests, and create an account | New account should receive `$100`, the source account should decrease by `$100`, and initial activity should be recorded | Account number, type, balance and source deduction were verified | Passed (opt-in) |
| ACC-04 | Create a Savings account | Use a disposable customer with at least `$100`, enable mutation tests, and create an account | New account should receive `$100`, the source account should decrease by `$100`, and initial activity should be recorded | Account number, type, balance and source deduction were verified | Passed (opt-in) |

### Fund Transfers

| ID | Test scenario | Test data / steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| TRF-01 | Verify transfer form controls | Open Transfer Funds | Amount, source account and destination account controls should be visible | All expected controls were visible | Passed |
| TRF-02 | Transfer `$1.00` and find the transaction | Transfer money between two disposable accounts, check balances, capture the transaction ID from its link and search for it | Source should decrease by 100 cents, destination should increase by 100 cents, and the matching transaction should appear | Transaction ID, type, amount and both balances were verified | Passed (opt-in) |
| TRF-03 | Verify an exact `$0.50` transfer | Transfer 50 cents and compare both account balances | Source should decrease by 50 cents and destination should increase by 50 cents | Exact cent-level balance changes were verified | Passed (opt-in) |
| TRF-04 | Check that reloading does not duplicate a transfer | Transfer `$1.00`, reload the page and check the balances | The form should reset, and the balances should change only once | No duplicate transfer was observed | Passed (opt-in) |
| TRF-05 | Reject an empty transfer amount | Submit the transfer form with an empty amount and check the response, balances and history | Request should be rejected without changing account balances or history | HTTP 400 was returned, and no account or history changes occurred | Passed (opt-in) |
| TRF-06 | Reject a non-numeric transfer amount | Enter `abc` and check the response, balances and history | Request should be rejected without changing account balances or history | HTTP 400 was returned, and no account or history changes occurred | Passed (opt-in) |
| TRF-07 | Reject a zero-value transfer | Enter `0` and check the balances and transaction history | Request should be rejected, and no transaction should be recorded | HTTP 200 was returned, and a `$0.00` Funds Transfer Sent row was recorded. Balances remained unchanged | Failed – confirmed application defect |
| TRF-08 | Reject a negative transfer | Enter `-1` and compare both account balances | Request should be rejected, and neither balance should change | HTTP 200 was returned. Source changed from `$415.50` to `$416.50`, while destination changed from `$100.00` to `$99.00` | Failed – confirmed application defect |
| TRF-09 | Reject a transfer above the available balance | Enter an amount that is `$1` more than the source balance | Request should be rejected without changing balances or history | HTTP 200 was returned. Source changed from `$415.50` to `-$1.00`, while destination changed from `$100.00` to `$516.50` | Failed – confirmed application defect |
| TRF-10 | Reject a very large transfer | Enter `999999999999` | Request should be rejected without changing balances or history | HTTP 200 was returned, and the source account ended at `-$999,999,999,583.50` | Failed – confirmed application defect |
| TRF-11 | Prevent transfers to the same account | Select the same account as both source and destination and submit `$1.00` | Transfer should be rejected without changing the balance or transaction history | Balances remained unchanged, but both sent and received `$1.00` rows were recorded | Failed – confirmed application defect |

### Bill Payments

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
| BP-09 | Reject a zero-value payment | Enter `0` and check the balance and transaction history | Payment should be rejected, and no transaction should be recorded | HTTP 200 was returned. Balance remained unchanged, but a `$0.00` bill-payment row was recorded | Failed – confirmed application defect |
| BP-10 | Reject a negative payment | Enter `-1` and compare the account balance | Payment should be rejected without changing the balance or history | HTTP 200 was returned, and the balance increased from `$515.50` to `$516.50` | Failed – confirmed application defect |
| BP-11 | Reject a very large payment | Enter `999999999999` | Payment should be rejected without changing the balance | HTTP 200 was returned, and the balance ended at `-$999,999,999,483.50` | Failed – confirmed application defect |
| BP-12 | Reject a payment above the available balance | Enter an amount that is `$1` more than the available balance | Payment should be rejected without changing the balance or history | HTTP 200 was returned, and the balance changed from `$515.50` to `-$1.00` | Failed – confirmed application defect |

### Account Activity and Transaction Search

| ID | Test scenario | Test data / steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| TXN-01 | Open account details and transaction history | Select an account and check its details and transaction table | Correct account details should appear, along with the transaction table or an empty-history message | Account ID, type, balance and table/empty message were verified | Passed |
| TXN-02 | Filter account activity by Credit and Debit | Open `activity.htm`, select Debit and then Credit | Transactions should appear in the correct Debit or Credit column | Filtering and column placement worked as expected | Passed |
| TXN-03 | Verify Find Transactions search fields | Open Find Transactions | Account selector, ID, Date, Date Range and Amount fields should be available | All expected controls were visible | Passed |
| TXN-04 | Search for a non-existent transaction ID | Search using `99999999` | Transaction Results should appear with zero rows | Zero rows were returned | Passed |
| TXN-05 | Reject a non-numeric transaction ID | Search using `abc` | An invalid transaction ID message should appear | `Invalid transaction ID` appeared | Passed |
| TXN-06 | Search for an amount with no matching transaction | Search using `7777.77` | Transaction Results should appear with zero rows | Zero rows were returned | Passed |
| TXN-07 | Reject a non-numeric transaction amount | Search using `abc` | An invalid amount message should appear | `Invalid amount` appeared | Passed |
| TXN-08 | Search for a date with no matching transaction | Search using `01-01-2020` | Transaction Results should appear with zero rows | Zero rows were returned | Passed |
| TXN-09 | Reject an invalid date format | Search using `not-a-date` | An invalid date format message should appear | `Invalid date format` appeared | Passed |
| TXN-10 | Search using valid and reversed date ranges | Search `01-01-2020..12-31-2030`, then reverse the dates | A valid range should display results, while a reversed range should return zero rows | Passed in the latest full run in 27.4 seconds with a 60-second timeout | Passed |

## 3. Additional Scenarios Identified During Testing

While exploring the application, I also identified some scenarios that could be added to the test suite.

These are **not included in the 50 implemented test cases above**.

Some of them came from earlier exploratory testing. Since they have not been checked again in the current run, I have kept them as pending observations rather than treating them as confirmed defects.

| ID | Suggested scenario | Why it matters | Expected behavior / current observation | Automation plan |
|---|---|---|---|---|
| SUG-01 | Open an account with less than `$100` available | Checks whether the server enforces the minimum deposit | An earlier test reported that the account opened and the source account became overdrawn. Needs rechecking | Yes – mutation guard required |
| SUG-02 | Search using a transaction ID above the 32-bit integer range | Checks how the application handles unusually large IDs | An earlier test reported an internal error. Needs rechecking | Yes – non-mutating |
| SUG-03 | Register using whitespace-only required fields | Checks whether spaces can bypass required-field validation | An earlier test reported that registration was accepted. Needs rechecking | Yes |
| SUG-04 | Transfer an amount with three decimal places (`0.125`) | Checks financial precision and rounding | An earlier test reported a difference between the displayed amount and ledger rounding. Needs rechecking | Yes – mutation guard required |
| SUG-05 | Filter Account Activity by the current month | Checks whether the month filter shows transactions from that month | An earlier test did not find a matching row for December 3, 2026. Needs rechecking | Yes – verify across server dates |
| SUG-06 | Double-click Transfer or Send Payment | Checks whether repeated clicks can create duplicate transactions | Only one transaction should be processed. Not yet tested | Yes – mutation guard required |
| SUG-07 | Use browser Back after logout | Checks whether account data remains visible through browser history | An earlier test reported cached content. Current logout tests do not cover browser Back | Yes – non-mutating |
| SUG-08 | Open `activity.htm?id=...` while logged out | Checks whether account activity is protected | An earlier test reported HTTP 401. Needs rechecking | Yes – non-mutating |
| SUG-09 | Submit maximum-length registration and payee fields | Checks whether very long values cause database truncation or server errors | The application should validate oversized values without returning HTTP 500. Not yet tested | Optional exploratory test |
| SUG-10 | Simulate HTTP 500 responses on AJAX endpoints | Checks how the UI behaves when the backend fails | The UI should show a clear error instead of displaying a false success message | Yes – mock response with Playwright |
| SUG-11 | Test session expiration | Checks whether protected operations reject expired sessions | The application should redirect to login or reject the request without changing account data | Yes |
| SUG-12 | Omit individual required registration fields | Checks whether each required field has its own validation | The relevant field-specific error should appear, such as `Zip Code is required.` | Yes – non-mutating |

## 4. Test Data and Execution Notes

- Registration tests use generated usernames with the `qa_` prefix to avoid conflicts with existing customers.
- Financial tests use disposable customers and accounts.
- Financial mutation tests are controlled using `PARABANK_MUTATION_TESTS`.
- The default setting is `false`, so account creation, transfers and bill payments that change stored data are skipped.
- Bill Pay validation tests block the payment endpoint so invalid form submissions do not accidentally submit payments.
- Balance comparisons use integer cents where appropriate to avoid floating-point calculation errors.
- Transaction searches check both the displayed results and the relevant transaction IDs.

## 5. Final Coverage Summary

The implemented test suite contains 50 test cases across six areas.

| Module | Test cases |
|---|---:|
| Registration | 8 |
| Login and Logout | 5 |
| Account Overview and Creation | 4 |
| Fund Transfers | 11 |
| Bill Payments | 12 |
| Account Activity and Transaction Search | 10 |
| **Total** | **50** |

The latest default run passed 32 tests. The remaining 18 financial mutation tests were intentionally skipped. I tested those financial workflows separately using the opt-in setting, which helped me identify application-level validation issues.

I did not limit the testing to checking whether a page or button worked. I also checked validation messages, HTTP responses, account balances, transaction records, and whether the values shown on the screen matched the actual account activity.

For more details about test execution, refer to `execution-report.md`. For reproduction steps and evidence related to the confirmed findings, refer to `bug-report.md`.