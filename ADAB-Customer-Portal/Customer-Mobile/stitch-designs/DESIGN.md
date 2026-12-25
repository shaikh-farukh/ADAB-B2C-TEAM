---
name: "ADAB Neighbourhood Grocery"
description: "Fresh, trustworthy, and fast hyperlocal Indian kirana and daily essentials design system built around emerald green, warm orange accents, and Plus Jakarta Sans."
---

## Overview

ADAB is a hyperlocal neighbourhood grocery and daily essentials delivery app in India, connecting households with trusted local kirana stores in 14–45 minutes. The design system balances everyday utility with warmth and freshness: a calm off-white canvas (`#F6F9F6`) lets colourful produce and packaged staples stand out on crisp white cards (`#FFFFFF`), while deep emerald green (`#15803D`) anchors trust, navigation, and primary add-to-cart actions. Energetic orange (`#EA580C`) highlights savings and the cart trigger without overwhelming the visual hierarchy.

The visual language is **Modern Everyday Utility**: clean rounded containers, subtle tonal layering, tabular INR (`₹`) pricing, and concise, scannable product cards tailored for one-handed mobile browsing.

## Colors

The palette pairs ADAB's signature emerald green with a warm, high-visibility orange accent against a calm mint-tinted off-white surface.

- **Brand & Surface Tokens:** Exact brand hexes requested for ADAB: `brand-surface` (`#F6F9F6`), `brand-card` (`#FFFFFF`), `brand-emerald` (`#15803D`), `brand-emerald-deep` (`#0D3F22`), `brand-emerald-mid` (`#166534`), and `brand-orange` (`#EA580C`).
- **Pastel Category Tiles:** Soft, low-saturation tints (`pastel-produce`, `pastel-dairy`, `pastel-staples`, `pastel-snacks`, `pastel-care`) give each category tile a distinct, friendly backdrop.
- **Semantic Roles:** Contrast-verified light and dark mode roles ensure all body text, labels, and interactive states meet WCAG AA.

```yaml
colors:
  brand-surface: "#F6F9F6"
  brand-card: "#FFFFFF"
  brand-emerald: "#15803D"
  brand-emerald-deep: "#0D3F22"
  brand-emerald-mid: "#166534"
  brand-orange: "#EA580C"
  brand-orange-dark: "#C2410C"
  pastel-produce: "#E6F4EA"
  pastel-dairy: "#E8F1FB"
  pastel-staples: "#FEF3E2"
  pastel-snacks: "#FCE8E6"
  pastel-care: "#F3E8FD"
  light:
    primary: "#15803D"
    on-primary: "#FFFFFF"
    primary-container: "#DCFCE7"
    on-primary-container: "#0D3F22"
    secondary: "#C2410C"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFEDD5"
    on-secondary-container: "#7C2D12"
    surface: "#F6F9F6"
    surface-dim: "#E3EAE3"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F1F5F1"
    surface-container: "#EBF0EB"
    surface-container-high: "#E2E8E2"
    surface-container-highest: "#D8E0D8"
    on-surface: "#141D16"
    on-surface-variant: "#445448"
    outline: "#6B7C6F"
    outline-variant: "#C8D4CA"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
  dark:
    primary: "#79DB8D"
    on-primary: "#003916"
    primary-container: "#15803D"
    on-primary-container: "#D3FFD5"
    secondary: "#FFB599"
    on-secondary: "#5A1C00"
    secondary-container: "#C2410C"
    on-secondary-container: "#FFEDD5"
    surface: "#101413"
    surface-dim: "#101413"
    surface-bright: "#2C342E"
    surface-container-lowest: "#0B0F0E"
    surface-container-low: "#181C1B"
    surface-container: "#1C201F"
    surface-container-high: "#272B29"
    surface-container-highest: "#323634"
    on-surface: "#E0E3E0"
    on-surface-variant: "#BECABC"
    outline: "#889487"
    outline-variant: "#3F493F"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
```

## Typography

**Plus Jakarta Sans** is used across all headline, body, and label roles for its friendly geometric proportions, crisp legibility at small mobile sizes, and clear numeric clarity for INR (`₹`) pricing and delivery ETAs.

```yaml
typography:
  display-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 800
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.3px
  headline-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 17px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: -0.1px
  title-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 12px
    letterSpacing: 0.2px
```

## Layout & Spacing

The mobile layout uses a **Fluid Grid** tailored to a 390px viewport with 16px horizontal page margins (`page-margin`) and a 12px–16px rhythm between cards and sections. Product listings use a 2-column equal-height CSS Grid (`gutter-sm` = 10px–12px), while category tiles scroll horizontally in a snap-friendly rail. Bottom content reserves clearance for the floating cart bar and 5-tab navigation dock.

```yaml
spacing:
  gutter-2xs: 4px
  gutter-xs: 8px
  gutter-sm: 12px
  gutter-md: 16px
  gutter-lg: 20px
  gutter-xl: 24px
  section: 24px
  page-margin: 16px
```

## Elevation & Depth

Hierarchy relies on clean **tonal contrast** between the `#F6F9F6` page surface and `#FFFFFF` cards, paired with subtle 1px `outline-variant` hairlines (`#C8D4CA` at low opacity) and soft ambient shadows on floating elements (the emerald cart bar and bottom navigation dock). On the emerald gradient header, translucent glass pills (`bg-white/15` with `backdrop-blur-md` and `border-white/25`) create lightweight separation without heavy borders.

## Shapes

Friendly, approachable rounded corners unify the interface: 16px (`lg`) for product cards and hero banners, 12px (`md`) for category tiles and product image stages, 8px (`DEFAULT`) for buttons and steppers, and `full` pills for delivery ETAs, search bars, and discount badges.

```yaml
rounded:
  xs: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel brisk and tactile, matching the speed of a 14–45 minute delivery promise. Button taps and stepper increments respond within 100ms, while floating bars and sheets enter with a smooth deceleration curve.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Warm, neighbourhood-friendly, and direct. Copy speaks like a helpful local storekeeper—clear about weight, price, and delivery time without marketing fluff.
- **Capitalisation:** Sentence case for greetings, banners, and search placeholders; Title Case for category names and brand/product titles; uppercase only for compact `ADD` / `% OFF` action tags.
- **Numbers & currency:** Always format Indian Rupees with the `₹` symbol and no unnecessary decimals for whole-rupee prices (`₹42`, `₹320`, `Save ₹45`). Delivery windows use en-dash (`14–45 min`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
- **Stepper** → `@components/stepper.html` — `stepper-standard`, `stepper-invalid`
