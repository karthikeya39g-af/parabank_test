# My ParaBank QA Investigation

## 1. How I Started

I chose the ParaBank public demo because it brings several related banking workflows into one application. I could follow a customer from registration and login into account overview, account creation, transfers, bill payment, and transaction history. That made it useful for an assessment where I needed to check both ordinary user journeys and how the application handles invalid financial input.

As I explored the workflows, I treated visible confirmation as only one part of the evidence. For financial operations, I also needed to compare balances and inspect the transaction ledger. This became important later when the application returned a success response for inputs that should have been rejected.

## 2. Understanding the Application and Preparing the Framework

I used Playwright Test with JavaScript in CommonJS format. I kept the project structure small: `pages/` holds page objects and reusable browser actions, `tests/` holds scenarios and assertions, `test-data/` creates unique customer data and converts displayed money to integer cents, and `docs/` records coverage, execution outcomes, and findings.

The page objects separate selectors and interactions from the test expectations. For example, `AccountsPage` opens account pages and reads account balances, while `TransactionPage` handles activity and transaction searches. The test files still own the assertions, so it is clear which behavior each scenario is checking.

I also made financial tests opt-in through `PARABANK_MUTATION_TESTS`. A default run can register disposable users and perform non-mutating checks, while account creation, transfers, and bill payments require an explicit setting. The shared demo can be unstable and these actions change account state, so that boundary is part of the test design.

## 3. My First Automation Scenarios

I started with registration and login, then expanded into account overview, account creation, transfers, bill payment, account activity, and transaction searches. Registration tests create unique usernames to avoid collisions with data left on the public service. Account-dependent tests use the newly registered customer rather than relying on the previously configured `.env` customer.

The suite covers positive, negative, boundary, and edge cases. Examples include successful registration and login, invalid login, missing registration fields, one-cent payments, a `$0.50` transfer, invalid search values, zero and negative financial amounts, same-account transfer, and amounts above the available balance. Exact transaction IDs, descriptions/types, amounts, and balance changes are checked where those results are available.

## 4. Problems I Encountered During Automation

One early test-data issue was that configured customer authentication failed in a preflight check. I did not replace those credentials or keep making attempts with them. The tests now create disposable customers, and the unused preflight fixture was removed. The suite no longer depends on the private configured customer.

Registration initially behaved inconsistently: some fields appeared empty after the form was submitted. The investigation recorded in the defect log found that the registration page's body `onload` handler could move focus back to the login username field while the form was being filled. I added page-load waits around registration navigation and form filling. The trace screencast supported that diagnosis, and the registration scenarios now pass in the latest full run.

I also encountered asynchronous behavior in account selectors and transaction history. The page could be visible before its dropdown options or activity rows had finished loading. The page objects now wait for the relevant response and resulting DOM state instead of relying on a fixed pause. In the latest run, the date-range search that had previously exceeded a 30-second timeout passed in 27.4 seconds after its test timeout was raised to 60 seconds.

There were environment and service constraints too. Chromium could not launch in a restricted sandbox (`Operation not permitted`), but the requested completed run used an environment where it could launch. Cloudflare rate limiting and trace artifact errors were recorded in earlier work; the latest full run completed without a trace teardown error. Rate limiting remains a possible limitation of depending on a shared public demo.

## 5. How I Debugged and Improved the Tests

I used focused test runs to isolate failures, inspected locators and page state, and then compared the focused result with the full-suite result. For transaction history, the test now accepts either the table or the application's explicit empty-history message. For searches, it checks result text, row counts, and specific validation messages rather than relying on the fact that the surrounding panel is visible.

For financial tests, I added evidence collection around the request and account state. A test captures relevant server responses, reads account balances before and after the operation, and compares transaction rows. Money comparisons use integer cents to avoid floating-point arithmetic. The transfer flow also reads the transaction ID from the transaction link, then verifies the ID, transaction description/type, and amount in the search result.

Some apparent findings were automation mistakes rather than ParaBank defects. For example, the transaction ID is encoded in the row link rather than in the visible row text, and a new account table has a summary row without an account link. The locators and assertions were adjusted to match the actual page structure. The unused custom fixture was also removed after it caused trace teardown errors and duplicated Playwright's normal context lifecycle.

## 6. Discovering Application-Level Defects

Once the positive financial workflows were working, I compared both ledgers and balances for invalid submissions. In disposable-customer opt-in runs, several operations returned HTTP 200 but changed data in ways the tests expected to be rejected. These are application findings because the recorded response, before-and-after balances, and transaction history show that the request reached and changed the application state; they are not failures caused only by a locator or timeout.

The confirmed findings include zero-value transfers and payments being recorded, negative transfers and payments reversing the expected direction of money, above-balance and very large operations overdrawing accounts, and a same-account transfer writing opposing ledger rows. The exact account values and observations are in [the defect report](bug-report.md). I have kept those cases as failed opt-in tests rather than weakening their expected results.

Other observations in the project, such as account creation below the `$100` threshold, are explicitly marked as historical or awaiting revalidation. I do not treat those as current confirmed defects.

## 7. Handling Test Data and Financial Safety

The financial tests register fresh disposable customers and first check that the expected account prerequisites exist. The initial account is used as the funding source, and the transfer scenarios create a second account when they need two distinct accounts. The earlier probes showed newly registered customers receiving a funded checking account, but the suite still checks the prerequisite rather than assuming it will always be present.

The default run keeps `PARABANK_MUTATION_TESTS=false`, so tests that submit account creation, transfers, or bill payments are skipped. The five bill-pay validation scenarios are separate: they verify client-side messages while intercepting the payment endpoint, so a validation bug cannot accidentally send a payment. This protects shared demo data and keeps routine verification away from financial mutations.

## 8. What I Achieved

The current project has Page Object Model classes for registration, login, accounts, transfers, bill pay, and transactions. It includes disposable user generation, opt-in mutation controls, currency comparison in cents, transaction-history checks, and request/balance evidence attachments for financial tests. The README explains installation, environment configuration, test execution, and how to open the HTML report.

The latest complete default run was `PARABANK_MUTATION_TESTS=false npm test` on 2026-12-03. Playwright reported **50 total, 32 passed, 0 failed, and 18 skipped**, with a suite duration of **6.8 minutes**. The skips are intentional financial mutations. The current run also passed the date-range search that had failed at the old timeout. Earlier focused and opt-in runs are documented separately in [the execution report](execution-report.md); they are not combined with these latest full-suite totals.

## 9. Challenges That Remain

The default run does not execute account creation, transfer, or bill-payment mutations, so those workflows are not re-proven by this latest run. Their earlier opt-in results remain useful evidence, including failures that reproduce confirmed defects, but they must not be described as part of the default run.

The public service can change, rate-limit requests, or return slowly. A focused test passing does not establish that every full run will pass, and the HTML report represents only the latest run that generated it. The execution report keeps the full run, focused rerun, and historical opt-in results distinct.

## 10. What I Would Debug and Improve Next

There are a few useful gaps I would investigate next. The suite checks direct navigation and reload after logout, but not browser Back behavior. It does not currently retest opening an account when the source balance is below `$100`, nor does it isolate an account with no transaction history as a dedicated scenario. Those cases need clear setup and current evidence before drawing conclusions.

I would also add mocked server/network failures to check whether the UI gives a useful response without falsely implying success. This can be done with intercepted requests rather than real financial operations. Any further zero, negative, same-account, or over-balance testing should stay behind the explicit mutation switch and use isolated disposable accounts.

## 11. My Overall Experience and Conclusion

This project taught me that a UI automation check needs to verify the state that matters to the user, not just the button click or confirmation message. Synchronization, realistic test data, and careful page-object boundaries made the tests more reliable. Comparing balances and transaction records also helped me tell an automation failure from a real application behavior problem.

I now have a safer default suite, a separate opt-in path for financial workflows, and evidence-backed defect notes. The work is not finished in the sense that every edge case has been explored, but the current results and remaining gaps are clearly recorded so a reviewer can see what was actually verified and what still needs investigation.
