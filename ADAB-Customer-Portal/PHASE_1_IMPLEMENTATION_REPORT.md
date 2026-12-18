# ADAB Customer Portal — Phase 1 Security Hardening Report

## 1. Overview

Phase 1 focused on closing high-risk authentication, session management, and shopping cart security gaps in the ADAB Customer Portal (`Customer-Backend` and `Customer-Frontend`). No database tables, columns, or migrations were changed, and no unrelated features were modified.

Key security improvements completed:
- Prevented customer identity spoofing by trusting only verified sign-in tokens (JWTs) on the server and removing spoofable customer ID headers from the frontend.
- Blocked unauthorized access to other customers' and other guests' shopping carts across cart read, edit, delete, coupon, validation, stock, and delivery-estimate operations.
- Ensured expired, invalid, or logged-out tokens are always rejected instead of silently treated as guest requests.
- Removed the insecure plaintext password comparison fallback and made password-reset requests give an identical response whether or not an account exists.
- Tightened server-side logout so logging out revokes only the active session while keeping other devices signed in, and wired the frontend logout button to call the server before clearing local data.
- Restricted the development-only mock Google sign-in so it cannot be used in production builds.

## 2. Changes Implemented

### Backend (`Customer-Backend`)
- **Strict optional authentication (`middleware/auth.js`)**: Added `optionalAuth` middleware. Requests with no sign-in token continue as guests; requests with a valid active token identify the customer; requests with malformed, expired, invalid, or revoked tokens immediately receive HTTP `401` and are never downgraded to guest access. Existing middleware (`requireAuth`, `requireRole`, etc.) remains unchanged.
- **Cart ownership and anti-spoofing (`routes/cartRoutes.js`, `controllers/cartController.js`, `services/cartService.js`)**:
  - Mounted `optionalAuth` on all cart routes so invalid or revoked tokens are blocked before reaching any handler.
  - Derived authenticated identity strictly from the verified JWT, ignoring `x-user-id`, `x-customer-id`, query parameters, and request body customer IDs.
  - Added ownership verification (`verifyCartOwnership` / `assertCartOwnership`) across cart operations, including `updateItem`, `removeItem`, `getCartSummary`, `applyCoupon`, `removeCoupon`, `validateCart`, `validateStock`, `estimateDeliveryCharges`, `getCart`, `addItem`, `getAvailableCoupons`, `getGroupedItems`, `bulkAddItems`, and `clearCartItems`.
  - Required a verified JWT for cart merge routes (`POST /cart/merge` and `POST /cart/items/merge`) and ensured only unattached guest carts (`customer_id IS NULL`) can be accessed by guests or merged into an account.
  - Prevented guest carts from reusing a `session_token` already bound to a signed-in customer's cart, and prevented customer cart updates from overwriting a session token owned by another customer.
  - Fixed guest cart resolution when a brand-new guest has no token yet or receives a rotated token, returning the newly issued token via `X-Session-Token`.
- **Password verification hardening (`controllers/authController.js`)**: Checked the repository for dev/test accounts relying on plaintext passwords (none found in codebase seeds/tests). Removed the plaintext password fallback while keeping existing bcrypt and legacy SHA-256 verification (using timing-safe comparison and upgrading SHA-256 logins to bcrypt as before).
- **Consistent forgot-password responses (`controllers/authController.js`)**: Returned the same HTTP `200` response body — `"If an account exists for that email, a password reset code has been sent."` — whether or not the email exists, and dispatched the reset email asynchronously to reduce timing differences. The reset workflow itself remains intact.
- **Exact active-session revocation (`controllers/authController.js`)**: Verified that `login`, `verifyLoginOtp`, `register`, and `googleAuth` create session-bound JWTs stored in the existing `sessions` table. Tightened `POST /auth/logout` deletion to match `user_id`, session ID (`sid`), and token hash together so only the active session is revoked while other sessions for the same customer remain valid.

### Frontend (`Customer-Frontend`)
- **Removed spoofable headers (`src/api/api.js`, `src/services/api.js`)**: Removed `x-user-id` and `x-customer-id` from the Axios request interceptor and `getAuthHeaders()`. Logged-in requests send `Authorization: Bearer <JWT>` only; guest requests send `x-session-token` only (auto-creating and saving `adab_session_token` on cart requests for guest cart continuity). Unrelated location headers and caching/deduplication behavior were preserved.
- **Server-backed logout flow (`src/services/api.js`, `src/App.jsx`)**: Added `AuthAPI.logout()` calling `POST /auth/logout`. Updated `handleLogout` to call the backend first while the token is still present, always clear all local auth keys, rotate the guest session token, and clear caches inside a `finally` block, then update UI state and redirect to `home`. A `"You have been logged out successfully."` confirmation is shown only when server-side revocation succeeds.
- **Demo Google auth gating (`src/pages/LoginPage.jsx`)**: Restricted the mock Google sign-in fallback to `!isProductionBuild && import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_AUTH === 'true'`, both at the button/trigger level and inside `simulateDevGoogleAuth`. Verified that the production build contains no `mock_google_token_` string or spoofable headers. Real Google Sign-In handlers were left untouched.

## 3. Modified Files

| File Name | Changes Made |
| --- | --- |
| `Customer-Backend/middleware/auth.js` | Added and exported `optionalAuth` (guest allowed when no header; valid JWT identifies customer; expired, invalid, malformed, or revoked JWT returns 401). |
| `Customer-Backend/controllers/authController.js` | Removed plaintext password fallback (with timing-safe SHA-256 comparison); unified `forgotPassword` response and async email dispatch; tightened `logout` session deletion to match `user_id`, `sid`, and token hash. |
| `Customer-Backend/routes/cartRoutes.js` | Applied `optionalAuth` middleware to all cart routes. |
| `Customer-Backend/services/cartService.js` | Added `verifyCartOwnership` and `assertCartOwnership`; enforced optional ownership checks across cart read/write/coupon/stock/delivery methods; guarded guest cart claim/token collision cases. |
| `Customer-Backend/controllers/cartController.js` | Replaced spoofable identity lookup with `getAuthenticatedUserId`; enforced auth on merge routes and ownership checks on explicit `cart_id` and item-ID endpoints; used `effectiveOwnership` after `getOrCreateCart` for new/rotated guest tokens. |
| `Customer-Frontend/src/api/api.js` | Removed `x-user-id` and `x-customer-id`; sent `Authorization: Bearer <JWT>` for signed-in users and `x-session-token` for guests (auto-initializing token for guest cart requests). |
| `Customer-Frontend/src/services/api.js` | Removed `x-user-id` and `x-customer-id` from `getAuthHeaders()`; added `AuthAPI.logout()`. |
| `Customer-Frontend/src/App.jsx` | Wired `handleLogout` to call `AuthAPI.logout()` first, clear all local auth/session data in `finally`, reset React state, redirect to `home`, and avoid false success toast on failed server revocation. |
| `Customer-Frontend/src/pages/LoginPage.jsx` | Gated mock Google auth behind `import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_AUTH === 'true'` and `!isProductionBuild`. |
| `Customer-Backend/tests/phase1SecurityHardening.test.js` | Added offline Phase 1 backend security test suite (gitignored under `Customer-Backend/tests`). |
| `Customer-Frontend/src/__tests__/Phase1SecurityHardening.test.jsx` | Added Phase 1 frontend security Vitest suite. |

## 4. Testing Results

| Test Scenario | Result | Status |
| --- | --- | --- |
| Backend existing unit & security suite (`npm test` — 7 files: Razorpay, profile photo, Google auth, auth/IDOR, Step 2 data/security, Step 3/4, wishlist lazy creation) | All 7 test files exited cleanly with all assertions passing | Passed |
| Backend `optionalAuth`: no JWT (guest) | Continued as guest with no user identity set | Passed |
| Backend `optionalAuth`: valid JWT with active session | Identified customer (`req.userId`, `req.customerId`) | Passed |
| Backend `optionalAuth`: expired JWT | Returned HTTP `401` (`TOKEN_EXPIRED`), not downgraded to guest | Passed |
| Backend `optionalAuth`: invalid, malformed, or non-Bearer header | Returned HTTP `401` (`TOKEN_INVALID`) | Passed |
| Backend `optionalAuth`: revoked JWT (session removed) | Returned HTTP `401` (`TOKEN_REVOKED`) | Passed |
| Backend password verification (bcrypt, SHA-256 upgrade, plaintext rejected, sentinel rejected) | Plaintext and `otp_verified_guest` rejected with `401`; bcrypt accepted; SHA-256 accepted and upgraded to bcrypt | Passed |
| Backend forgot-password response consistency | Existing and non-existing emails returned identical HTTP `200` and exact message; OTP created only for existing email | Passed |
| Backend cart routes with expired, invalid, or revoked JWT | Rejected with HTTP `401` (never downgraded to guest) | Passed |
| Backend Customer A vs. Customer B cart isolation & header/query/body spoofing | Spoofed IDs ignored; cross-customer access blocked with HTTP `403` across `updateItem`, `removeItem`, `getCartSummary`, `applyCoupon`, `removeCoupon`, `validateCart`, `validateStock`, `estimateDeliveryCharges` | Passed |
| Backend Guest A vs. Guest B isolation & guest spoofing of customer cart | Cross-guest access blocked with `403`; guest spoofing customer token/ID received fresh empty guest cart without accessing customer cart; unauthenticated merge returned `401` | Passed |
| Backend guest-to-customer cart merge | Summed duplicate listing quantities, preserved unique items, deleted merged guest cart | Passed |
| Backend multi-device logout | Device 1 session revoked and rejected with `401` on `/auth/me` and `/cart`; Device 2 session remained valid (`200`) | Passed |
| Frontend existing Vitest suite (34 files, 194 tests) | 194/194 passed (covering existing cart, checkout, login, navigation, API optimization, and UI flows) | Passed |
| Frontend Phase 1 security tests (`Phase1SecurityHardening.test.jsx` — 6 tests) | 6/6 passed: Bearer JWT without spoofable headers; guest `x-session-token` auto-init; `getAuthHeaders()` cleanup; logout API success + cleanup; logout API failure + local cleanup without false success toast; demo Google auth gating | Passed |
| Frontend ESLint (`npm run lint`) | 0 errors, 0 warnings | Passed |
| Frontend production build (`npm run build`) | Built cleanly (`dist/`) with no `mock_google_token_`, `x-user-id`, or `x-customer-id` strings in output | Passed |
| Backend DB integration tests (`npm run test:integration`) | Skipped because `TEST_DATABASE_URL` / `.env.test` is not configured in this environment | Not Executed |
| Live end-to-end browser checkout, real Google OAuth login, and live DB cart merge verification | Requires live database, SMTP/network access, and real Google OAuth client credentials | Not Executed |

## 5. Known Issues

- **Legacy pre-`sid` JWTs cannot be individually revoked**: Tokens issued before session tracking was added do not carry a `sid` claim or `sessions` row. They remain accepted until normal expiry for backward compatibility. Revoking individual legacy tokens would require a database schema change or invalidating all legacy tokens globally.
- **Uninspected live database passwords**: The live shared database was not queried or modified. Any legacy customer account still stored with a plaintext password can no longer sign in via password and will need to use the password-reset flow.
- **Checkout `cart_id` ownership outside Phase 1 scope**: `Customer-Backend/controllers/checkoutController.js` was outside this phase's file scope and still accepts an optional `cart_id` without an explicit cart ownership assertion. This should be hardened in the next phase.
- **Google auth fallback token expression in `LoginPage.jsx`**: Handlers for Google auth still contain `res.token || 'auth_token_' + Date.now()`, left unchanged to keep the diff strictly minimal. Recommend removing this fallback in a follow-up cleanup.
- **OTP logging to server console**: `Customer-Backend/controllers/authController.js` logs generated OTP codes to stdout (pre-existing behavior); recommend removing or gating behind a non-production flag before production deployment.
- **Live DB and real Google OAuth E2E tests not run**: Automated verification ran offline with mocked database/HTTP adapters; full integration and browser testing against a dedicated test database and real Google OAuth credentials should be completed before release.

## 6. Final Status

**Status: Completed** (for Phase 1 scope).

All requested Phase 1 authentication, session revocation, cart ownership, and frontend hardening changes have been implemented and verified with offline automated tests, linting, and a production build. However, the **ADAB Customer Portal as a whole should not be considered production-ready** until the follow-up items listed in Known Issues (especially checkout `cart_id` ownership checks, OTP console logging cleanup, and live test-database / real Google OAuth end-to-end verification) are completed.

