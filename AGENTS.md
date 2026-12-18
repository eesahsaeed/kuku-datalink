# Project Map & Low-Bandwidth Rules
- `kuku/`: Backend / web app (contains `planRouter.js`, `rewardRouter.js`, `server.js`, schemas).
- `kuku-mobile/`: React Native / Expo mobile app.
- NEVER read or search `node_modules`, `ios/Pods`, `android`, `.expo`, `dist`, `build`, `.git`, `.zip` files (`kuku-mobile-old.zip`), `doc.html`, `samp*.json`, lockfiles, or `.log`/`.map` files.
- NEVER run `npm install`, `yarn`, `pnpm`, `eas build`, `git log`, or full test suites unless explicitly told.
- When a subfolder (`kuku` or `kuku-mobile`) or filename is mentioned, search and read ONLY inside that subfolder.
- Keep explanations under 3 short bullet points. Output code edits only.

# Kuku Data — UI & Design Guidelines

When updating UI components, layouts, or styles in the **Kuku Data** application (Web Dashboard, Mobile Authenticated View, and Mobile Guest View), follow these rules by default:

## Visual Direction & Reference
- Treat `newWebHomePageForGuestsAndAuthUsersWithMobileResponseHandled.jpeg` (or `docs/newWebHomePageForGuestsAndAuthUsersWithMobileResponseHandled.jpeg` if stored in the repo) as the visual reference for layout hierarchy, spacing, typography, and component structure.
- Use royal/navy blue (`#1D4ED8` / `#2563EB`) for primary actions, active tabs, selected states, and brand accents on clean white cards (`#FFFFFF`) over a light cool-gray surface (`#F8FAFC` / `#F1F5F9`) with crisp `1px solid #E2E8F0` borders.
- Keep text, currency amounts (`₦151`, `₦12,450.00`), data sizes (`120MB`), badges, and labels clean, legible, and properly aligned with tabular numerals and no clipping or horizontal overflow.

## Exclusions (Do Not Add Unless Explicitly Requested)
- **No search bar** in the header or dashboard.
- **No light/dark theme selector** or theme toggle control.

## Screen-Specific Structure & Layout Guardrails
- **Web Application (Dashboard):**
  - Left sidebar with **KUKU DATA** branding, links (**Dashboard**, **Wallet**, **Transactions**, **Profile**, **Support**, **Settings**), a bottom **Wallet Balance** card (`₦12,450.00`) + **Fund Wallet** button, and the bottom-left support/copyright footer directly below it (`Need help? Contact Support`, `support@kuku.com.ng`, `© 2026 Kuku`).
  - Top bar with unclipped **Dashboard** title (`Home / Dashboard` breadcrumb) and right-side notification bell + profile avatar only (no search input, no theme switcher, and no duplicate `Hello, Kuku` / wallet / avatar row in the main desktop content area).
  - **Data** / **Airtime** segmented toggle.
  - 4-column equal-width network selector (**MTN Nigeria**, **Glo**, **Airtel**, **9mobile** / **T2**) with logos scaled cleanly inside rounded cards, network labels beneath each logo, and a royal-blue selected border + checkmark badge on the active network.
  - Validity filter pills (**Monthly**, **Weekly**, **Daily**, **Weekend**) with **only one** plan list/card section directly beneath them (no duplicate plan card above the pills). Each plan row displays bundle size (`120MB`), name (`Facebook Data Package`), metadata (`Validity: 30 Days • Social Data Plan`), price (`₦151`), and a single **Purchase Plan** button.
  - **Other Services** 4-column grid of equal-height, consistently padded `1px solid #E2E8F0` rounded white cards (no blank cards or misaligned text) for **Cable TV**, **Electricity Bills**, **Internet Bundles**, and **Airtime to Cash**.
- **Mobile App — Authenticated View:**
  - Header with menu button, **Dashboard**, notification bell, and avatar.
  - **Hello, Kuku** greeting with `Wallet: ₦12,450.00` badge, **Data** / **Airtime** toggle, network selector, **Monthly** pill, package card (`120MB • Facebook`, `30 Days Validity`, `₦151`, **Buy Now**), **Quick Services**, and bottom navigation (**Home**, **Wallet**, **History**, **Support**, **Account**).
- **Mobile App — Guest View:**
  - Header with menu button, **KUKU DATA**, **Sign In**, and **Create Account** buttons, sign-up promo card (*"Sign up to unlock special data discounts & 0% funding fees"*), **Data** / **Airtime** toggle, network selector, validity pill, package card (`120MB • Facebook`, `₦151`), **Sign In to Purchase** CTA, and **Quick Purchase**.

## Functional Integrity
- Preserve existing routing, query parameters (`purchaseView`, `purchaseNetwork`, `purchaseGroup`), and state behavior when refactoring UI or styling.