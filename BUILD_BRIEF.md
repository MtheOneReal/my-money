# Personal Expense App — Build Brief (for Claude Code)

**Design reference:** https://claude.ai/artifact/8qiycneLfrTar2ZYVatzeA (9 phone screens + total-card options)

## 1. Goal
A simple, modern personal expense app I can open and update from my office PC (Google Sheets is blocked there) and my phone. One user (me). It keeps track of three things:
1. **Personal** expenses (daily spending, monthly budget)
2. **House**: my homeland house (building, repairs, daily upkeep), including past years
3. **Subscriptions**: recurring payments that turn into expenses automatically

## 2. Tech stack
- **Frontend:** a single-page web app (Vite + React or plain JS, whichever is simpler to maintain), mobile-first, installable as a PWA (add to home screen).
- **Backend:** Firebase, in a **new, separate Firebase project** from the Angkor Formal POS. Keep it on the free Spark plan.
  - Firebase Authentication: **email + password** (don't rely on the Google sign-in popup in case the office blocks it).
  - Cloud Firestore with **offline persistence on**, so adding an expense works with a weak connection and syncs later.
  - Firebase Hosting.
- No Cloud Functions are needed (see subscriptions logic below).
- Before building, test that the Hosting URL and Firestore work on the office PC. The Angkor Formal POS on Firebase already opens there.

## 3. Design system
| Token | Light | Dark |
|---|---|---|
| Background | `#F5F6F8` | `#0A0A0A` |
| Card | `#FFFFFF` | `#161718` |
| Text | `#111418` | `#F2F4F5` |
| Secondary text | `#5B6470` | `#9AA1AB` |
| Divider | `#F0F1F4` | `#232528` |
| Brand green (buttons, bars, badges) | `#44D62C` with **black** `#0A0A0A` text/icons on it | same |
| Green text/links | `#16760F` | `#44D62C` |

- Font: Inter. Radius: 24px cards, 14px inputs, 18px main buttons. Touch targets ≥ 44px.
- **Light theme: amounts are always black.** Green is only for actions and highlights (+ button, Save, budget bar, "in 2 days" badge, selected states).
- Theme setting: **Light / Dark / Auto** (Auto follows the device). Save it per device.
- Category colours: Food `#4338CA`, Bills `#D97706`/icon `#B45309`, Transport `#0F9488`, Shopping `#DB2777`, Coffee `#8B5E3C`, Family `#BE123C`, Health `#15803D`, Other `#5B6470`. In dark mode use the lighter variants from the HomeDark screen.

## 4. Screens (match the design)
Bottom tab bar: **Home · History · House · Subscriptions · Settings**

1. **Home (Personal)**: month switcher; "Spent this month" total in USD with the riel equivalent; budget bar ("60% of $800", "$X left"); next subscription renewal line; spending by category (stacked bar + list); 3 most recent expenses; floating green **+** button.
2. **Add expense**: Personal / House switch at the top; big amount; USD / Riel switch; category grid (categories depend on the book); optional note; date chip (defaults to Today, can pick **any past date**); number keypad; Save. Aim for 3 taps for a normal entry.
3. **History**: search notes; filter by month and category; grouped by day with day totals; tap a row to edit or delete.
4. **House**: all-time total (USD + riel), entry count, date of first entry, this month's total; filter All time / this year / this month; spending by year (bar chart); spending by category; "Import past house expenses" button.
5. **Import past expenses**: choose the book (Personal / House); download an Excel template; upload `.xlsx` or `.csv`; preview with row count; flag rows with missing or unknown categories (let me pick one, or default to Other); flag invalid dates or amounts; then "Import N expenses". Import in Firestore batches of up to 500.
6. **Subscriptions**: per-month total (yearly plans counted as amount ÷ 12), per-year total, active count; "Due soon" (renewing within 7 days) with an "in N days" badge; full list sorted by next renewal; + opens Add subscription.
7. **Add / edit subscription**: name; amount + currency; Monthly / Yearly; next billing date; book; category; "Remind me 1 day before" toggle; Save. Allow pause/cancel (keep history, stop new renewals).
8. **Settings**: theme; main currency (USD); riel rate (default 4,100); monthly budget; manage categories per book (add / rename / hide); import; export to Excel (all books or one book).

## 4b. Desktop layout (office PC, 1024px and wider)
Side menu instead of the bottom tabs; Home shows stat cards, a Recent expenses table, Quick add (Enter to save) and By category; History is a table grouped by day with hover edit/delete. Press **N** to add an expense. Mockups: DeskHome and DeskHistory on the design canvas.

## 5. Data model (Firestore)
All data lives under `users/{uid}/…`.

```
users/{uid}
  settings: { theme, mainCurrency: "USD", rielRate: 4100, monthlyBudget: 800 }

users/{uid}/categories/{id}
  { book: "personal" | "house", name, color, icon, order, hidden: false }

users/{uid}/expenses/{id}
  { book, date (Timestamp), amount (number, original currency),
    currency: "USD" | "KHR", rateUsed, amountUSD (number),
    categoryId, note, source: "manual" | "import" | "subscription",
    subscriptionId?, createdAt, updatedAt }

users/{uid}/subscriptions/{id}
  { name, amount, currency, cycle: "monthly" | "yearly",
    nextBillingDate, book, categoryId, remind: true,
    status: "active" | "paused" | "cancelled", createdAt }
```

- Always store `amountUSD` at the time of entry (using the current riel rate) so totals don't change when the rate changes. Show "paid 155,800 ៛" under riel entries.
- Default House categories: Build & renovation, Repairs & maintenance, Utilities (water, power), Daily supplies, Caretaker / help, Other.
- Default Personal categories: Food, Coffee, Transport, Bills, Shopping, Family, Health, Other.

## 6. Subscription renewals (no server needed)
Each time the app opens, for every active subscription where `nextBillingDate <= today`:
1. Create an expense (`source: "subscription"`, date = that billing date).
2. Move `nextBillingDate` forward by 1 month or 1 year.
3. Repeat until `nextBillingDate > today` (catches up if I didn't open the app for a while).

Do this in a Firestore transaction so a renewal is never added twice (for example, with the app open on phone and PC at once). Reminders: show the "Due soon" badge, and also a browser notification 1 day before if notification permission is granted.

## 7. Security rules
Only the signed-in owner can read and write their own data:
```
match /users/{uid}/{document=**} {
  allow read, write: if request.auth != null && request.auth.uid == uid;
}
```

## 8. Build phases
1. **Setup:** Firebase project, auth, hosting, theme tokens, tab bar. Test on the office PC.
2. **Personal:** Add expense, Home, History (edit / delete).
3. **House:** book switch, House dashboard, past dates.
4. **Import / Export:** Excel template, preview + validation, export.
5. **Subscriptions:** list, add/edit, auto-renewal, due-soon badge.
6. **Settings + dark theme**, then PWA install and final polish.

After each phase, test on phone and office PC before moving on.

## 9. Rules for Claude Code
- Keep it simple: fewest taps, no extra features beyond this brief.
- Never delete features, buttons, tabs or data unless I ask.
- Ask before changing the data model once real data exists.
