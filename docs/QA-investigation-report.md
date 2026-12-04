# My ParaBank QA Investigation

## 1. Understanding the Assignment

I received an assignment to test the ParaBank banking application using Playwright and JavaScript. At first, I was not fully familiar with how all the banking workflows worked. So, I started by exploring the application and understanding each module before writing the test cases.

## 2. Building the Automation

I started with registration and login, then moved to account creation, fund transfers, bill payments, transaction history, and security/server-error checks (`tests/security.spec.js`, `pages/CustomerLookupPage.js`). I used the Page Object Model to keep the code organized.

Initially, I found it a little difficult to manage page elements and understand how the application loaded data. Gradually, I became more comfortable with Playwright, locators, assertions, and reusable page methods.

## 3. Problems I Faced

I faced several issues during development. Some customer credentials did not work, registration fields behaved unexpectedly, and account details sometimes took time to load.

There were moments when a test failed even though the application was working correctly. This was frustrating because I had to investigate whether the issue was in my code or in the application.

I learned to debug these problems by running tests individually, checking browser traces, and waiting for the actual page state instead of using fixed delays.

## 4. Something I Did Not Expect

One of the most interesting parts was testing invalid financial amounts.

I expected the application to reject zero and negative amounts. But during the separate financial test runs, I found that some invalid operations were accepted and even changed account balances.

I was surprised by these results. I checked the server responses, balances before and after the operations, and transaction history to make sure the problems were real.

This taught me that a success message does not always mean an operation is correct.

## 5. Test Results

The earlier complete default execution on December 3, 2026 had:

- Total tests: 50
- Passed: 32
- Failed: 0
- Skipped: 18
- Execution time: 6.8 minutes

On December 4, 2026, the automated suite was expanded to **114 tests across 7 files** (73 non-mutation tests enabled by default and 41 financial mutation tests disabled by default via `PARABANK_MUTATION_TESTS=false`), adding boundary, lookup, security, and simulated HTTP 500 error-handling scenarios.

## 6. What I Learned

This assessment gave me practical experience with Playwright, JavaScript, Page Object Model, debugging, test data management, and writing test cases.

More than anything, I learned to be patient when a test fails and to find the actual reason instead of simply changing the code until it passes.

There were challenging moments, but completing the automation and finding real application issues made the experience satisfying. I now have a better understanding of how automation testing works in a real application.