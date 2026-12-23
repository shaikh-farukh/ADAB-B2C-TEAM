# ADAB Customer Frontend — Production UI/UX Redesign Plan (Phase 0)

> **Status:** Phase 0 complete — **no application source code modified.** Awaiting approval before starting Phase 1.
>
> **Companion Document:** [docs/ui-research.md](./ui-research.md) (competitor pattern synthesis from Amazon.in, Zepto, JioMart, Flipkart).

---

## 1. Baseline Verification Results

Recorded on `2026-12-20` in `ADAB-Customer-Portal/Customer-Frontend`:

| Command | Result | Notes |
| --- | --- | --- |
| `node_modules` | Already installed | Matched existing `package-lock.json` (did not run network install) |
| `npm test` | **PASS** — 34 / 34 test files, **194 / 194 tests** | `9.14s` (note: spec cited 28 files; actual count is 34) |
| `npm run build` | **PASS** — `1.14s` | Vite 8.3.2 warning: main JS chunk exceeds 500 kB (`1,549.15 kB` raw / `408.70 kB` gzip) |
| `npm run lint` | **PASS** — 0 errors, 0 warnings | Baseline is completely clean |
| `npm run dev` | **RUNNING** at `http://localhost:5174/` | Port 5173 was already in use; `/api/v1/*` proxied to `http://localhost:5002` (all guest endpoints returned `200`) |

### Bundle Baseline (`dist/`)
- `dist/index.html` — `1.41 kB` (gzip `0.68 kB`)
- `dist/assets/index-BMSc3l3i.css` — `167.86 kB` (gzip `24.35 kB`)
- `dist/assets/index-k-q1EOkD.js` — `1,549.15 kB` (gzip `408.70 kB`) — *no `React.lazy` code splitting yet*
- `dist/assets/purify.es-DnXlX6VJ.js` — `30.06 kB` (gzip `11.98 kB`)
- `dist/assets/index.es-y4q3aYmS.js` — `151.39 kB` (gzip `48.89 kB`)
- `dist/assets/html2canvas-CqlZ6I_M.js` — `199.48 kB` (gzip `46.77 kB`)

### Codebase Metrics Baseline
- **Total UI source lines (`src/*.jsx`, `src/*.css`, `pages/`, `components/`):** `29,503` lines
- **Largest files:**
  - `src/pages/AccountPage.jsx` (`2,969` lines)
  - `src/components/CheckoutView.jsx` (`2,674` lines)
  - `src/App.jsx` (`2,325` lines)
  - `src/pages/LoginPage.jsx` (`1,985` lines)
  - `src/components/ReturnsView.jsx` (`1,938` lines)
  - `src/components/OrderStatusView.jsx` (`1,683` lines)
  - `src/pages/HomePage.jsx` (`1,627` lines)
  - `src/components/CartView.jsx` (`1,510` lines)
  - `src/index.css` (`1,165` lines)
- **Icons:** `624` Font Awesome (`fa-*`) occurrences across `30` files + CDN link in `index.html`; `lucide-react` used in only `10` files.
- **Colors (hard-coded hex audit):** **9 different greens** in `src/` — `#18753c` (`242`), `#156030` (`31`), `#15803d` (`16`), `#059669` (`16`), `#047857` (`16`), `#10b981` (`13`), `#064e3b` (`9`), `#135d30` (`8`), `#34d399` (`3`); plus `#8900ff` (`10`) purple and 3 oranges (`#f26e21` ×6, `#f97316` ×5, `#ea580c` ×4).
- **Inline styles (`style={{`):** `25` occurrences.
- **Unused dependency:** `zustand` (`^5.0.15`) has **0 usages** in `src/`.
- **Code splitting (`React.lazy`):** **0 usages** in `src/`.

### Screenshot & Visual Audit Coverage Note
Live browser audit was performed as a **guest user** on `http://localhost:5174/` at **Desktop (`1440×900`)** and **Mobile (`390×844`)** across 12 screens (no test credentials were provided, so logged-in visual states were audited statically in code rather than logged in live; no mutations were performed). Local PNG export to `docs/screenshots/` was not possible via the sandboxed browser subagent (`evaluate_script` disabled and no local Chromium/Playwright binary). Every screen's live visual findings are recorded below.

---

## 2. Screen Inventory (Complete Route Map from `App.jsx`)

| Route / `activeTab` | Component File | Lines | Auth Behavior | Live Audit Status |
| --- | --- | ---: | --- | --- |
| `/` (`home`) | `src/pages/HomePage.jsx` | 1,627 | Public *(currently auto-redirects to `/login` after 1s!)* | Audited 1440px & 390px |
| `/browse` | `src/pages/BrowsePage.jsx` | 1,075 | Public | Audited 1440px & 390px |
| `/search` | `src/pages/SearchPage.jsx` | 737 | Public | Audited 1440px & 390px |
| `/product/:id` | `src/pages/ProductDetailPage.jsx` | 973 | Public | Audited 1440px & 390px |
| `/stores`, `/shops` | `src/pages/ShopsPage.jsx` | 330 | Public | Audited 1440px & 390px |
| `/brands`, `/brands/:slug` | `src/pages/BrandPage.jsx` | 484 | Public | Static audit |
| `/categories` | `src/pages/CategoriesPage.jsx` | 388 | Public | Audited 1440px & 390px |
| `/offers` | `src/pages/OffersPage.jsx` | 1,151 | Public | Audited 1440px & 390px |
| `/wishlist` | `src/pages/WishlistPage.jsx` | 322 | `GuestAuthGate` | Audited 1440px & 390px |
| `/login`, `/signup`, `/register` | `src/pages/LoginPage.jsx` | 1,985 | Public | Audited 1440px & 390px |
| `/account` (incl. `wallet`, `addresses`, `profile`, `payments`) | `src/pages/AccountPage.jsx` + `src/components/AccountSidebar.jsx` | 2,969 + 371 | Guest banner + fake profile card *(fix!)* | Audited 1440px & 390px |
| `/cart` | `src/components/CartView.jsx` | 1,510 | Public / Guest-aware | Audited 1440px & 390px (empty) |
| `/checkout` | `src/components/CheckoutView.jsx` | 2,674 | Auth required | Static audit |
| `/order-success`, `/ordersuccess` | `src/components/OrderSuccessView.jsx` | 418 | Post-order | Static audit |
| `/orders`, `/orderhistory` | `src/components/OrdersView.jsx` | 708 | `GuestAuthGate` | Audited 1440px & 390px |
| `/track` | `src/components/OrderStatusView.jsx` | 1,683 | Auth required | Static audit |
| `/notifications` | `src/components/NotificationsView.jsx` | 511 | Auth required | Static audit |
| `/returns` | `src/components/ReturnsView.jsx` | 1,938 | Auth required | Static audit |
| `/reviews` | `src/components/ReviewsView.jsx` | 1,135 | Auth required | Static audit |
| `/help`, `/messages`, `/support` | `src/components/HelpSupportView.jsx` | 1,065 | Public / Auth-aware | Static audit |
| `/points`, `/rewards` | `src/components/PointsView.jsx` | 549 | Auth required | Static audit |
| Global Address Modal | `src/components/AddressModal.jsx` | 791 | Auth-gated today *(make pincode-first guest flow!)* | Static audit |
| Global Auth Gate | `src/components/GuestAuthGate.jsx` | 90 | Reusable guest prompt | Audited via Wishlist/Orders |
| Floating Cart Bar | `src/components/FloatingCartBar.jsx` | 44 | Shown when cart has items | Static audit |
| Error Boundary | `src/components/ErrorBoundary.jsx` | 69 | Global fallback | Static audit |
| Print Invoice Utility | `src/utils/printInvoice.js` | — | PDF/print bill | Kept intact |

---

## 3. Comprehensive Problems Audit (Spec + Newly Found Live Issues)

### A. Critical Conversion & UX Blockers
1. **Forced 1-second guest redirect (`App.jsx:66-85`):** Automatically redirects every unauthenticated visitor from `/` to `/login` after 1 second. *Fix: remove completely; prompt login only when needed via redesigned `GuestAuthGate` modal/bottom sheet.*
2. **Guest `/account` shows fake logged-in state (`AccountPage.jsx`):** Shows `Customer | ✓ Verified Account | Edit Profile` and four zero-value stat tiles directly beneath the guest sign-in banner. *Fix: clean guest sign-in state only; no fake verified badge or zero stats.*
3. **Auth modal clipping & GSI error (`/login`):** `"Register here"` button is clipped below the visible modal bounds; Google Sign-In iframe returns HTTP `403` (`[GSI_LOGGER]: The given origin is not allowed for the given client ID` — *note: origin whitelisting is backend/Google Cloud config, outside UI scope; flag for owner*).
4. **Guest location selector blocked:** Header says `"Login to set address"`. *Fix: pincode-first selector using existing `src/utils/pincode.js` (`lookupPincode` / `getOfflinePincodeHint`) that works without login.*

### B. Critical Mobile Viewport Bugs (`390×844` — All Found Live)
1. **Global bottom nav clips 5th tab (`You`)** off the right viewport edge on **every** mobile screen.
2. **Home mobile header overflow:** Wishlist heart icon is half cut off and `★ 0` reward points pill is completely clipped off the right edge.
3. **Home green store banner collapse:** Inside "Live in Your Zone", `OPEN NOW` wraps to 2 lines and the address collapses into a 1-word-wide 6-line vertical column.
4. **Categories left-rail overflow:** `"Fruits & Vegetable"` overflows outside its rounded green border with a thick grey scrollbar.
5. **Stores card collision:** `"VERIFIED STORE"` pill overlaps the floating initials circle (`GU`, `MA`, `SH`) on all 3 mobile cards.
6. **Wishlist guest screen clipping:** `"Continue browsing as guest →"` is partially hidden behind the fixed bottom nav bar.
7. **PDP double sticky bar collision:** Sticky `TOTAL PRICE / Add / Buy Now` bar collides directly on top of the global bottom nav (~130px consumed, crushing `₹610`).
8. **Value-prop 2×2 grid truncation (Home mobile):** Every title and subtitle truncates mid-word (`14–45 Min ...`, `Kirana Stor...`, `Quality As...`, `Reward Co...`).
9. **Offers CTA wrap:** `"Go to Cart →"` wraps onto 3 stacked lines on mobile.

### C. Design System, Duplication & Icon Debt
1. **9 hard-coded greens** (242× `#18753c`, 31× `#156030`, 16× `#15803d`, 16× `#059669`, 16× `#047857`, 13× `#10b981`, etc.) plus ununified oranges and purple (`#8900ff`).
2. **Dual icon libraries:** `624` Font Awesome classes across `30` files vs `lucide-react` in `10` files. Also `4` Pro-only FA icon references in source (`fa-sparkles` ×3, `fa-shield-check` ×1) — migrate all icons to `lucide-react` and drop FA CDN.
3. **Duplicated cards:** `src/components/ProductCard.jsx` vs `HomeProductCard` in `HomePage.jsx`; `HomeStoreCard` in `HomePage.jsx` vs inline cards in `ShopsPage.jsx`.
4. **Hard-coded Unsplash fallbacks:**
   - `ProductCard.jsx:25,31` (vegetable aisle photo)
   - `ProductDetailPage.jsx:916` (vegetable aisle photo)
   - `AccountPage.jsx:11-15` (5 stock portrait avatars)
5. **No code splitting / unused dependency:** Zero `React.lazy`, `1.55 MB` main JS bundle, `zustand` unused, Razorpay SDK loaded globally on every page (leave `<script>` tag untouched per Hard Rule 1, but note in follow-ups).
6. **Footer polish:** Stark white rounded box around ADAB logo on dark green footer; footer links rendered as `<a>` without `href`/button semantics (show as plain text in accessibility tree); footer hidden on mobile.

### D. Content, Internal Jargon & Data-Honesty Bugs
1. **Internal/admin text exposed to customers:**
   - `HomePage.jsx:908` fallback badge: **`ADMIN SPOTLIGHT`** (replace with neutral `"Featured"` or omit).
   - `HomePage.jsx:919`: **`Direct to {banner.target_screen}`** (e.g., `Direct To Home`).
   - `BrowsePage.jsx`: **`"5 approved listings with express delivery"`**.
   - `ProductCard.jsx` / `BrowsePage`: **`Source: mayank mart store`** wholesale/reseller badge leaks supplier name and truncates (flag to owner whether wholesale source attribution is required by `ResellerAttribution.test.jsx` before changing text).
   - `ProductDetailPage.jsx`: raw **`SKU-LIVE`** and generic placeholder description.
2. **Fake/default ratings:** `ProductCard.jsx:101` and `HomeProductCard:324` default missing rating to **`4.5`**; live API items/stores show **`5.0 (0)`** with 5 filled gold stars! *Fix: hide rating badge when review count is 0 (and show honest `"No reviews yet"` on PDP).*
3. **Repeated & conflicting delivery ETA:** `"14–45 min"` appears 4–5× above the fold on Home, while `HomeStoreCard` and `ShopsPage` say `"15–30 min"` / `"15-30m Express"`. *Fix: single constant/source of truth (`DELIVERY_ETA = '14–45 min'`), displayed once in the header (and store/PDP specs where relevant).*
4. **Conflicting policy & terminology:**
   - Return window: PDP says **`7 Days Returnable`** vs `/orders` says **`24-hr item returns`**. *(Flag for owner confirmation before standardizing policy copy!)*
   - Spelling: UK **`neighbourhood`** (Home, Footer, Wishlist, Orders) vs US **`neighborhood`** (Stores, Offers). *Standardize to `neighbourhood`.*
   - Rewards: `rewards` / `Reward Points` vs `Reward Coins` / `0 COINS`. *Standardize to `Reward Points`.*
   - Cart: `Cart` vs `"Your basket is empty"`. *Standardize to `Cart`.*
   - Category copy: search placeholder & `/cart` mention `"fashion"` and `"electronics"` for a kirana catalog.
   - Store initials mismatch: `Gujarat Mega Wholesale Hub` renders `GM` on Home vs `GU` on `/stores` & Live Zone strip.
5. **Offers page defects (UI vs backend data flag):**
   - Hardcoded expired promo date (`Valid till 31 Oct 2026`).
   - Synthetic codes (`SAVE11`, `SAVE8`, `SAVE5`, `SPECIALDEAL`) and full-price non-discounted items shown under Deals. *(Flag backend deal filtering to owner; UI will hide synthetic badges and never show past expiry dates.)*
   - Filter bar clipping + duplicate `Vyom Garam Masala` in flash deals + grid below.
6. **Product imagery & DB data (backend/data notes — do NOT fake in UI):**
   - Live catalog has placeholder clipart images, a broken local path (`/product_images/bihari%20mommo.jpeg` returning SPA HTML), a watermarked category thumbnail (`DRoz`), raw lowercase store names (`mayank mart store`), and unformatted decimals (`₹674.5`, `Save ₹35.5`). UI fixes: format currency cleanly, apply neutral branded placeholder on error/missing image, capitalize display titles where safe, hide Brand section when `<4` brands.
7. **Layout/hierarchy clutter:**
   - Duplicate `<h1>` headings on `/browse`, `/categories`, `/stores`, `/offers`, `/product/:id` (sub-bar title + oversized green hero H1).
   - Sparse grids leaving huge whitespace on desktop (1 coupon, 3 brands, 10 categories in 6 cols, 5 trending items).
   - `HomePage` lazy images didn't trigger in full-page initial capture — ensure fixed aspect ratios and eager loading for above-the-fold images.
   - `/search` shows `"Did you find what you were looking for?"` feedback bar **before** any query is typed.
   - `/account` truncates subtitles on all 12 tiles even at 1440px, and wraps noisy badges (`PHOTO & PW`, `CARDS & UPI`, `LIVE DEALS`, `24/7 ACTIVE`, `MERCHANT PORTAL`).
   - `/product/:id` has triple navigation stack (navbar + sub-bar + breadcrumb), giant 700px clipart stage, redundant `"Compare Seller Offers (1 Seller Available)"`, and awkward `"Add Both / All to Cart"` copy.
   - DevTools issues: 5 unlabeled form fields on `/browse`; `Unrecognized feature: 'web-share'` warning.

---

## 4. Proposed Information Architecture (Original ADAB Design)

### Desktop Header (`≥ 900px`)
```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Row 1 (Primary):  [ADAB Logo]  [📍 Pincode / Area · 14–45 min ▾]            │
│                   [ Wide Persistent Search Bar (autocomplete)     🔍 ]      │
│                   [♡ Wishlist]  [👤 Account / Login]  [🛒 Cart · count · ₹] │
├──────────────────────────────────────────────────────────────────────────────┤
│ Row 2 (Secondary): [All Categories] [Shops] [Brands] [Offers] | Top Depts... │
└──────────────────────────────────────────────────────────────────────────────┘
```
- Single-line primary bar, no competing 7-link text nav + 5 icon buttons.
- Clicking location opens a **guest-friendly pincode bottom sheet / modal** powered by existing `src/utils/pincode.js` (saved addresses still work when logged in).
- Notifications & Reward Points live cleanly in the Account menu / dropdown (plus a quiet bell icon inside Account) so the header stays calm.

### Mobile Header & Bottom Navigation (`< 900px`)
- **Top bar (compact, zero overflow at 360px/390px):** Logo + Location/ETA pill + Cart/Account icon, followed by persistent search bar directly below.
- **Bottom navigation (5 tabs, evenly spaced with `grid-cols-5`, zero clipping at 360px):**
  1. `Home` (`/`)
  2. `Categories` (`/categories`)
  3. `Shops` (`/stores`) *(or `Offers`)*
  4. `Orders` (`/orders`)
  5. `Account` (`/account`)
- **Floating cart bar:** sits cleanly above bottom nav; on PDP, **replaces** the bottom nav or stacks with proper CSS offset so zero collision occurs.

### Home Page Flow (Product-First, Calm)
1. **Promo Carousel** (peeking banner cards on desktop, single full-width on mobile; neutral `"Featured"` label only if badge provided, no `"ADMIN SPOTLIGHT"` or `"Direct to..."`)
2. **Category Icon Rail** (horizontal scrollable clean tiles with real thumbnails or crisp lucide/themed icons)
3. **Offers / Deals Row** (only shown if active real deals/coupons exist; adapts grid cleanly when 1–2 items)
4. **Order Again** (logged-in users only, hidden when empty)
5. **Trending Products** (shared `ProductCard` with instant `ADD` / `- qty +` stepper, neutral branded placeholder, hidden rating when 0 reviews)
6. **Nearby Verified Stores** (shared `StoreCard` — distance + single consistent ETA + one verified tick)
7. **Brands** (hidden if `< 4` real brands)
8. **Single Trust Strip** (placed **once**, near the bottom: Secure Payments, Easy Returns, Reward Points)
9. **Clean Footer** (accessible `<button>`/`<Link>` items, proper logo treatment without white pasted rectangle, responsive on mobile too)

---

## 5. Planned Components & Design System Architecture

### Design Tokens (`src/index.css` `@theme`)
- **One Primary Green scale** (`--color-brand-50` through `--color-brand-900`, anchored on `#15803D` — replacing all 9 ad-hoc greens).
- **One Accent Orange** (`--color-accent-500: #EA580C` / tint scale — strictly for discounts, offers, and highlights).
- **Semantic colors:** `success`, `warning`, `danger`, `info` (WCAG AA contrast).
- **Neutral slate/gray scale**, radii (`sm`, `md`, `lg`, `xl`, `2xl`, `full`), elevation shadows, spacing & z-index scale.
- **Typography:** Plus Jakarta Sans, 14–16px readable body on mobile, clear display/title/meta hierarchy.
- **Single source of truth constant:** `src/constants/branding.js` (e.g., `DELIVERY_ETA = '14–45 min'`, `formatPrice(n)`).

### `src/components/ui/` Primitives (Phase 1)
1. `Button.jsx` (variants: `primary`, `secondary`, `ghost`, `danger`; sizes: `sm`, `md`, `lg`; loading state; `min-h-[44px]` option)
2. `IconButton.jsx` (accessible `aria-label` required, ≥44px tap area on mobile)
3. `Input.jsx` (label, error, helper text, proper `id`/`name` associations)
4. `SearchInput.jsx` (icon, clear button, keyboard-operable suggestion slot)
5. `Badge.jsx` (semantic tones: neutral, brand, accent, warning, danger, info)
6. `Chip.jsx` (filter/category chips, removable state, active state)
7. `Card.jsx` (consistent border, radius, elevation tokens)
8. `Skeleton.jsx` (card, row, banner, list skeletons)
9. `EmptyState.jsx` (icon, concise title, description, optional CTA — honest empty states)
10. `Modal.jsx` & `BottomSheet.jsx` (focus trap, Escape close, keyboard accessible, scroll lock)
11. `Toast.jsx` (unified notification toast)
12. `QuantityStepper.jsx` (morphs from `ADD` button into `- qty +`)
13. `PriceTag.jsx` (bold price, strikethrough MRP, `% off` / `Save ₹X`, clean rounding)
14. `RatingStars.jsx` (**hides automatically when `count === 0`** — zero fake ratings!)
15. `Tabs.jsx` (accessible `role="tablist"` with active indicator)
16. `Breadcrumb.jsx` (single clean trail — no triple headers)
17. `Pagination.jsx` (restyled wrapper preserving `PaginationBar.jsx` contract)
18. `ProductPlaceholder.jsx` (single neutral branded placeholder — zero Unsplash photos)

### Shared Commerce Cards (Phase 1 — Replacing Duplicates)
- `src/components/ProductCard.jsx` — single shared card used by Home, Browse, Search, Wishlist, Brand, Offers. Deletes `HomeProductCard` from `HomePage.jsx`.
- `src/components/StoreCard.jsx` — single shared card used by Home and Shops. Deletes `HomeStoreCard` from `HomePage.jsx`.

### Layout Shell Components (Phase 2 — Extracted from `App.jsx` with ZERO logic changes)
- `src/components/layout/SiteHeader.jsx` (logo, location/ETA selector, persistent search, Wishlist, Account/Login, Cart)
- `src/components/layout/CategoryBar.jsx` (secondary nav: Categories, Shops, Brands, Offers)
- `src/components/layout/BottomNav.jsx` (5-tab `grid-cols-5` mobile nav — fixes `You` clipping!)
- `src/components/layout/SiteFooter.jsx` (semantic links, clean logo, mobile-friendly)
- `src/components/layout/LocationModal.jsx` (guest-friendly pincode check using `src/utils/pincode.js` + saved addresses when logged in)
- Reuses and restyles `src/components/FloatingCartBar.jsx` and `src/components/GuestAuthGate.jsx`.

---

## 6. Test Impact Watchlist (34 Existing Test Files)

Several existing tests assert on **legacy CSS classes, copy, or FA icon class names**. When those approved UI changes happen, those tests will need targeted updates (never deleted or weakened) and every single test change will be listed in the final changelog:
- `src/__tests__/DesignParity.test.jsx` — asserts `#siteNav`, `.site-nav`, `.hero-copy`, `.hero-stats`, `48 trusted local stores`, `14–45 min delivery`, `fa-bag-shopping`, `navPoints`, `navAuth`.
- `src/__tests__/ResponsiveLayout.test.jsx` — asserts `.site-nav-inner`, `.site-links`, `#appHeader`, `hidden min-[1440px]:inline">Search</span>`, `overflow-x: clip`, `.float-cart--above-pdp`.
- `src/__tests__/Step3NoDummyAndNav.test.jsx` — asserts `ADAB Wallet`, `Coupons & Offers`, `No reviews yet`, `bg-brand-coral rounded-full`.
- `src/__tests__/PaginationAndCards.test.jsx` — check assertions when migrating `ProductCard` and `PaginationBar`.
- `src/__tests__/Day3Fixes.test.jsx`, `Day4Task1.test.jsx`, `Day4Task3.test.jsx`, `CartView.test.jsx` — assert specific placeholders and ETA phrasing (`Express Delivery (14–45 mins)`).

---

## 7. Items Flagged for Owner Input (No Code Changes Without Confirmation)

1. **Return window copy:** PDP says `7 Days Returnable`, while `/orders` says `24-hr item returns and refunds`. Which policy is correct?
2. **Wholesale `Source:` badge:** `ProductCard` shows `Source: <originalSellerName>` (tested in `ResellerAttribution.test.jsx`). Should this stay subtle for transparency or be hidden on cards and shown only on PDP?
3. **Offers page synthetic codes & expired dates:** Backend/component creates `SAVE11`, `SPECIALDEAL`, and `Valid till 31 Oct 2026`. Confirm we should hide expired dates and show only real discounted items/coupons without altering API shapes.
4. **Google Sign-In `403` (`GSI_LOGGER`):** Localhost origin (`http://localhost:5174`) is not authorized in Google Cloud OAuth client ID settings — requires console config update (cannot be fixed in frontend UI).
5. **Unused `zustand` dependency:** Confirm whether to leave it in `package.json` or remove it in Phase 9 (not used anywhere today).
6. **Test credentials:** If you want logged-in live screenshots during Phases 3–8, please provide a dedicated non-production test account.
7. **Backend/DB test data:** Placeholder product clipart, broken `/product_images/bihari%20mommo.jpeg`, watermarked `DRoz` category image, and raw lowercase names (`mayank mart store`) live in backend/Cloudinary data.

---

## 8. Execution Phases (Stop & Verify After Each)

- **Phase 0:** Audit & plan *(Complete — awaiting approval)*
- **Phase 1:** Design system (`@theme` tokens, hex migration, `lucide-react` icon migration + remove FA CDN, `src/components/ui/*` primitives, shared `ProductCard` & `StoreCard`)
- **Phase 2:** App shell (`src/components/layout/*`, guest pincode-first location selector, remove 1-second login redirect)
- **Phase 3:** Home (calm, product-first layout; remove `"ADMIN SPOTLIGHT"`, duplicate claims, sparse brand row)
- **Phase 4:** Discovery (Categories, Browse, Search, Shops, Brand, Offers, Wishlist — unified listing template + mobile filter sheet)
- **Phase 5:** Product Detail Page (clean buy box, pincode ETA, honest ratings, mobile sticky bar collision fix)
- **Phase 6:** Cart, Checkout, Order Success (savings summary, free-delivery bar, 4-step checkout indicator)
- **Phase 7:** Account Area (guest vs logged-in redesign, grouped cards, ≤1 badge, Orders/Track/Returns/Reviews/Wallet/Points/Notifications/Help)
- **Phase 8:** Login / Sign Up (minimal single-column, fix clipped `"Register here"` link)
- **Phase 9:** Polish & Verify (motion/reduced-motion, a11y pass, `React.lazy` code splitting, final audit & changelog)

