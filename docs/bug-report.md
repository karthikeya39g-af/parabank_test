# Defect and Failure Log

## Confirmed application defects

None confirmed during this assessment run. A failing assertion or unavailable test environment is not recorded as an application defect without reproducible evidence.

## Automation script findings

| ID | Finding | Evidence | Status |
|---|---|---|---|
| AUTO-01 | The original account test registered a new customer and then expected it to have an existing funding account. ParaBank's open-account form had an empty source selector, so account creation could not proceed. | Existing `test-results/account-Create-a-Checking-account/error-context.md` and its trace | Fixed in source: account scenarios use the configured customer, check the $100 minimum balance and validate source availability. |
| AUTO-02 | `test-data/userData.js` defined the existing-customer helper but exported only `createUser`. | Original source inspection | Fixed: both helpers and the mutation opt-in are exported. |

| AUTO-03 | A registration run submitted an empty postal-code value after the field had been filled earlier in the same form action. The request trace showed the postal-code parameter was empty and ParaBank returned “Zip Code is required.” | Failed full-suite trace on 2026-12-03; the postal code is now filled and checked immediately before submit | Mitigated in source; targeted registration spec passed 4/4 and the final full-suite run passed the registration checks. |

## Environment issues

| ID | Finding | Evidence | Status |
|---|---|---|---|
| ENV-01 | The first assessment run in this workspace could not start Chromium. Chromium exited with `sandbox_host_linux.cc` and `Operation not permitted` before the tests executed. | Initial `npm test` output on 2026-12-03 | Environment limitation; test outcomes are not application results. |

| ENV-02 | The existing customer values configured in `.env` were rejected by ParaBank with “The username and password could not be verified.” | Full-suite login page snapshot on 2026-12-03 | Authenticated account workflows skip with a clear precondition message. Replace the demo credentials with a valid funded test customer to run them. |

## Unverified observations

- Whether ParaBank rejects zero/negative amounts, mismatched bill-payee account numbers, same-account transfers and insufficient funds must be confirmed by running the guarded tests against the live demo.
- Credit/debit history filters are not asserted unless present in the live interface; the demo page should be inspected during execution before claiming that feature is supported.

No credentials, account numbers or personal data are included in this document.
