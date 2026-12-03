# Defect and Failure Log

## Confirmed application defects

None confirmed during this assessment run. A failing assertion or unavailable test environment is not recorded as an application defect without reproducible evidence.

## Automation script findings

| ID | Finding | Evidence | Status |
|---|---|---|---|
| AUTO-01 | The original account test registered a new customer and then expected it to have an existing funding account. ParaBank's open-account form had an empty source selector, so account creation could not proceed. | Existing `test-results/account-Create-a-Checking-account/error-context.md` and its trace | Fixed in source: account scenarios use the configured customer, check the $100 minimum balance and validate source availability. |
| AUTO-02 | `test-data/userData.js` defined the existing-customer helper but exported only `createUser`. | Original source inspection | Fixed: both helpers and the mutation opt-in are exported. |
| AUTO-03 | A registration run submitted an empty postal-code value after the field had been filled earlier in the same form action. The request trace showed the postal-code parameter was empty and ParaBank returned “Zip Code is required.” | Failed full-suite trace on 2026-12-03; the postal code is now filled and checked immediately before submit | Mitigated in source; targeted registration spec passed 4/4 and the final full-suite run passed registration checks. |
| AUTO-04 | A new dashboard assertion expected a “Welcome” label, but the observed dashboard uses an Accounts Overview heading. | First full-suite run on 2026-12-03; the test failed on this assertion while the dashboard heading, account row and logout link were present | Fixed: assert the observed Accounts Overview heading; the final full-suite run passed. |

## Environment issues

| ID | Finding | Evidence | Status |
|---|---|---|---|
| ENV-01 | The first assessment run in this workspace could not start Chromium. Chromium exited with `sandbox_host_linux.cc` and `Operation not permitted` before the tests executed. | Initial `npm test` output on 2026-12-03 | Environment limitation; test outcomes are not application results. |
| ENV-02 | The configured customer authentication was rejected by ParaBank. | Single read-only worker preflight during the final full-suite run on 2026-12-03; credentials were not printed | Account-dependent tests skip without retrying. A valid funded customer is needed to run them. |
| ENV-03 | The dashboard displayed “An internal error has occurred and has been logged” during the first valid-registration/login run even though Accounts Overview and an account row loaded. | Error context from the first full-suite run on 2026-12-03; no HTTP status was captured; subsequent full run passed the login test | Unconfirmed demo-server observation. Reproduce and capture response status before classifying it as an application defect; severity and priority are undetermined. |

## Unverified observations

- Whether ParaBank rejects zero/negative amounts, mismatched bill-payee account numbers, same-account transfers and insufficient funds must be confirmed by running the guarded tests with a valid funded customer.
- Credit/debit history filters are not asserted unless present in the live interface; the demo page should be inspected during execution before claiming that feature is supported.

No credentials, account numbers or personal data are included in this document.
