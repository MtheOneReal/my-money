# personal-expense-app

My personal expense app: personal spending, my homeland house, and subscriptions.
Works on phone and PC. Plain HTML/CSS/JavaScript (no build step), data in Firebase, hosted on GitHub Pages.

- **App:** https://mtheonereal.github.io/personal-expense-app/
- **First-time setup:** see [SETUP.md](SETUP.md)
- **What we're building:** see [BUILD_BRIEF.md](BUILD_BRIEF.md)

## Files
- `index.html`: the page
- `css/app.css`: colours, light and dark theme
- `js/app.js`: the app
- `js/cats.js`: default categories, colours and icons
- `js/config.js`: Firebase settings (paste yours here)
- `firestore.rules`: database security rules (paste into Firebase)
- `vendor/firebase-13.4.0.js`: Firebase SDK, bundled locally so the app doesn't depend on a CDN

## Progress
- [x] Phase 1: setup, login, theme, tab bar, connection test
- [x] Phase 2: Personal expenses (add, edit, delete, Home totals, History) + desktop layout
- [ ] Phase 3: House
- [ ] Phase 4: Import / Export
- [ ] Phase 5: Subscriptions
- [ ] Phase 6: Settings editing, dark-theme polish, install on phone
