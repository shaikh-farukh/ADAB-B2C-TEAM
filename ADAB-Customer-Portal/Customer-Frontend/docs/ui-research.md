# Competitor UI/UX Pattern Research

> **Purpose:** Capture reusable consumer-commerce UX *patterns* from leading Indian marketplaces and quick-commerce platforms to inform ADAB's original redesign. **No layouts, colors, logos, assets, or copy are copied.**
>
> **Scope & Read-Only Note:** Research was performed read-only on already-open browser tabs without performing clicks, form submissions, cart additions, or checkout actions after the read-only instruction. None of the four sites were blocked on the inspected views.
> - **Inspected live:** Home on `amazon.in`, `zepto.com`, `jiomart.com`, and `flipkart.com`; Search / Listing on `amazon.in`.
> - **Not navigated (read-only constraint):** Product Detail and Cart / Checkout on all four sites; Search / Listing on Zepto, JioMart, and Flipkart. Proposed ADAB patterns for those screens are clearly labeled as ADAB design proposals.

---

## 1. Amazon.in (Marketplace)

**Inspected:** Home, Search / Listing

- **Header structure:** Two-row navigation. Primary bar pairs brand logo, pincode-level location selector (`Delivering to [city] [pincode]`), department-scoped search bar (category `<select>` + input + submit), language, account, orders, and cart count. Secondary row surfaces quick department links, deals, coupons, and an "All" drawer trigger.
- **Location / ETA:** Delivery location sits directly beside the logo so delivery expectations are set before a user searches.
- **Promo carousel:** Multi-card peeking row (~5.2 vertical story-style cards on desktop) with concise hook/price headline, product visual, explicit "Sponsored" tag, bank/cashback strip, and pause/play control.
- **Home merchandising:** 4-column grouped deal containers with clean image tiles and clear "explore all" links.
- **Search / Listing:**
  - Persistent left refinement sidebar (delivery speed, free delivery, rating threshold `& Up`, expandable brand checkboxes) on desktop; collapses to filter button on narrow viewports.
  - Result count + compact sort dropdown (`Featured`, `Price`, `Avg. Customer Review`, `Newest Arrivals`).
  - Listing cards show title, star rating + review count, social proof (`X+ bought in past month`), deal badge, effective price, strikethrough MRP, `% off`, unit price, coupon/bank savings, delivery window, variant count, and **inline `Add to cart` button**.
- **Accessibility:** Top keyboard-shortcut skip menu (`Search`, `Cart`, `Home`, `Orders`, `Filters`).

---

## 2. Zepto (`zepto.com` — Quick-Commerce)

**Inspected:** Home

- **Header structure:** Single airy primary bar: brand mark → bold ETA promise (`Delivery in minutes*`) stacked over `Select Location` dropdown → wide rounded search bar with rotating query prompts → compact `Login` and `Cart` actions.
- **Category rail:** Lightweight horizontal tab strip with icon + short 1-word labels and active underline. Below the hero banner sits a dense visual tile grid (`10 × 2` on desktop) using isolated product imagery on neutral rounded tiles + `See All`.
- **Promo carousel:** Single full-width rounded banner with strong headline, 1-line value prop, high-contrast pill CTA, and right-aligned product visual.
- **Product shelves:** Horizontal scannable shelves per category with `See All`. Cards feature square photo, high-contrast corner `ADD` button, selling price + strikethrough MRP, concise title, and pack size (`1 kg`, `500 ml`).
- **Why it works:** Minimal text chrome, immediate speed communication in the header, fast category scanning, low friction to first add.

---

## 3. JioMart (Hybrid Quick-Commerce + Marketplace)

**Inspected:** Home

- **Header structure:** Compact bar embedding a **mode toggle** (`Quick` vs. `Shop all`), bold ETA badge (`Delivery in 12 mins`) paired with truncated city/state location picker, pill search input, and 4 compact utility icons (offers, orders, cart, profile).
- **Category rail:** Horizontal pill-chip bar directly under the header (`Low Price` highlighted, followed by icon + label pills).
- **Above-the-fold merchandising:** **Product-first** layout — no giant hero blocking inventory. Horizontal shelves (`Top Picks For Fruits`, `Vegetables`, `Milk`) immediately peek above the fold with `View all` and a peeking 6th card + circular next arrow.
- **Product card pattern:** Large rounded photo with top-right wishlist heart, bottom-right veg indicator, and a **split bottom strip** pairing pack size (left) with outlined `Add` button (right). Below: bold price, strikethrough MRP, 2–3 line title, and per-card ETA micro-label.
- **Why it works:** Highest actionable SKU density above the fold; users see real prices and can add staples on the very first screen.

---

## 4. Flipkart (Marketplace)

**Inspected:** Home

- **Header structure:** Two-tier header with vertical switcher pill bar (core marketplace vs. travel) + location selector (`Select delivery location`), followed by wide crisp search bar and compact `Login`, `More`, `Cart`.
- **Category rail:** Single-row horizontal line-icon + short label rail with active bottom-border underline. *(Watchout observed: several labels truncate with ellipsis around 1366px — keep labels short or allow clean scrolling.)*
- **Promo carousel:** Peeking multi-banner strip (`2 full + 1 peeking` rounded landscape banners) with centered pagination dots.
- **Home merchandising:** Framed deal container with 4 clean cards (centered cutout, tiny category label, bold value hook like `Under ₹249` / `Min. 80% Off`), plus quick-service strip below.
- **Footer trust pattern:** Dedicated regulatory & compliance links (FSSAI, grievance redressal, consumer protection disclosures).

---

## 5. Cross-Site Pattern Synthesis

| Pattern Area | What Works Best | Observed Leader(s) |
| --- | --- | --- |
| **Header & ETA** | Single clear ETA promise right beside location selector; wide persistent search bar; ≤5 utility actions | Zepto, JioMart |
| **Category Navigation** | Clean single-row icon + short-label rail without awkward truncation; secondary row separate from primary actions | Zepto, JioMart, Flipkart |
| **First-Fold Priority** | Real promos + categories + live addable products above the fold instead of a tall wall-of-text hero | JioMart, Zepto |
| **Product Card Anatomy** | Fixed-aspect image → corner wishlist → clear price + MRP + saving → concise title → single-tap `ADD` (morphs to `- qty +`) → honest rating (hide when 0) | JioMart, Zepto, Amazon |
| **Listing & Filtering** | Persistent left filter rail on desktop / bottom sheet on mobile, removable filter chips, result count + sort dropdown | Amazon |
| **Transparency & Trust** | Explicit saving callouts (`You save ₹X`), no fake ratings, clear seller attribution, FSSAI/returns/support disclosures in footer | Amazon, Flipkart |

---

## 6. ADAB's Own Original Direction

ADAB is **hyperlocal neighbourhood kirana commerce** — distinct from dark-store-only quick commerce and warehouse marketplaces. Our design blends the best patterns into one calm, original green-and-white visual system:

1. **Header (Desktop & Mobile):** ADAB logo, guest-friendly **pincode/location + single ETA source of truth (`14–45 min`)**, wide persistent search bar with autocomplete, Wishlist, Account/Login, and Cart (with count & total). Secondary clean category strip below (Categories, Shops, Brands, Offers + top departments) — zero clutter, zero truncation.
2. **Home (Product-First, Calm):** No wall-of-text green hero. Compact header → peeking promo carousel (neutral `"Featured"` fallback instead of `"ADMIN SPOTLIGHT"`) → clean category icon rail → Offers/Deals row → "Order again" (logged-in only when data exists) → Trending products (shared `ProductCard`) → Nearby Verified Stores (shared `StoreCard` with single verified tick, distance + consistent ETA) → Brands (hidden if <4 real brands) → single concise trust strip near the bottom.
3. **Discovery & Listing (Proposed):** Breadcrumb, result count, sort dropdown, left filter rail (desktop) / bottom sheet (mobile), removable active filter chips, responsive grid (2 cols mobile, 4–5 cols desktop), skeletons, helpful empty state.
4. **Product Detail (Proposed):** Clean image gallery, title, verified seller link, honest rating summary (hidden/empty when 0 reviews), price/MRP/saving buy box, pincode delivery estimate, quantity stepper + Add to Cart + Buy Now, mobile sticky bar, specs & reviews below the fold.
5. **Cart & Checkout (Proposed):** Clear item rows with inline steppers, free-delivery progress bar, transparent savings summary (`You save ₹X`), coupon field, itemized bill breakdown, sticky CTA. Checkout uses a 4-step indicator (`Address → Delivery → Payment → Review`) with a sticky order summary on desktop.
6. **Account & Auth:** Calm grouped list for logged-in users (≤1 meaningful badge per item), simple sign-in prompt for guests (no fake `"Verified Account"` or zero-value stat tiles), and **no 1-second auto-redirect** from Home to Login.

