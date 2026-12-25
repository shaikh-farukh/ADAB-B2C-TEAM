# ADAB Unified Mobile App (React Native + Expo)

Single-login React Native mobile app combining **Seller Shop (B2C & Restock)**, **Distributor (Wholesale B2B)**, and **Manufacturer (Factory & Brand B2B)** portals in the exact ADAB Green & Orange web theme (`#15803D`, `#22C55E`, `#6BCF2D`, `#DCFCE7`, `#F97316`, `#F7931E`, `#F9FAFB`).

## Quick Start

```bash
npm install
npm start
```

- Press `a` for Android emulator
- Press `i` for iOS simulator
- Press `w` for Web preview
- Or scan the QR code with **Expo Go** on your phone

## Backend Configuration

Copy `.env.example` to `.env` to point at your running backends (or LAN IP for physical devices):

- `EXPO_PUBLIC_SELLER_API_URL=http://localhost:5003/api/v1`
- `EXPO_PUBLIC_B2B_API_URL=http://localhost:5000/api`

When local backends are unreachable, the app automatically falls back to **Demo Mode** (clearly badged `DEMO` in the header) with interactive state persisted via `AsyncStorage`.

## Type Check

```bash
npm run typecheck
```

## Included Portals & Modules
- **Auth & KYC:** Single Login (Password / OTP / Google), Sign Up, Role Switcher, 5-Step KYC Onboarding, Application Status Tracker
- **Seller Portal:** Home, Catalog/Buy Stock, Product Detail (tier slabs & credit), Cart & Checkout, Orders & Tracking, Quick POS, Products Manager (Add/Bulk Upload), Pricing Manager, Marketing & Offers, B2B Partner Orders, Delivery & Zones, Credit Apply, Credit Terms, Returns & Refunds, Master Search, Buy Nearby, Loyalty Points, Freight, Messages, AI Copilot, Reports & Analytics, Partner Brands
- **Distributor Portal:** Home, Orders & Live Tracking, Smart Reorder & Tier Pricing, Warehouse & Stock (`+/-`), Profile Setup, Manufacturers Directory & Detail, Request Status, Shop Orders, Territory Management
- **Manufacturer Portal:** Home, Products & Inventory, Dispatch & Logistics, Profile Setup, Order List & Detail, Distributor Requests, Distributors List, Aging Report, Reconciliation, Settlements, Campaigns
- **Shared:** Credit/Payments/Invoices, Ledger Statement, Audit Logs, Logistics Providers, Drivers, Vehicles Fleet, Notifications Center, Discovery (Shops Near Me / Area / Featured / Availability), Profile/KYC/Settings, Terms & Privacy Policy
