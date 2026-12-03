# personal-expense-app

My personal expense app: personal spending, my homeland house, my own money in the suits business (put in vs got back), and subscriptions.
Works on phone and PC. Plain HTML/CSS/JavaScript (no build step), data in Firebase, hosted on GitHub Pages.

- **App:** https://mtheonereal.github.io/personal-expense-app/
- **First-time setup:** see [SETUP.md](SETUP.md)
- **What we're building:** see [BUILD_BRIEF.md](BUILD_BRIEF.md)

## Files
- `index.html`: the page
- `css/app.css`: colours, light and dark theme
- `js/app.js`: the app
- `js/cats.js`: default categories, colours and icons
- `js/io.js`: Excel/CSV import and export
- `js/i18n.js`: Khmer translation (English is written in the app; this file turns it into Khmer)
- `fonts/`: Kantumruy Pro Khmer font (OFL), bundled so Khmer shows correctly everywhere
- `sw.js`, `manifest.webmanifest`, `icons/`: install on phone + open offline
- `vendor/xlsx-0.18.5.mini.min.js`: SheetJS (Apache-2.0, see vendor/xlsx-LICENSE.txt), loaded only for import/export
- `js/config.js`: Firebase settings (paste yours here)
- `firestore.rules`: database security rules (paste into Firebase)
- `vendor/firebase-13.4.0.js`: Firebase SDK, bundled locally so the app doesn't depend on a CDN

## Progress
- [x] Phase 1: setup, login, theme, tab bar, connection test
- [x] Phase 2: Personal expenses (add, edit, delete, Home totals, History) + desktop layout
- [x] Phase 3: House
- [x] Phase 4: Import / Export
- [x] Phase 5: Subscriptions
- [x] Phase 6: Settings editing, categories, dark-theme polish, install on phone
