# Setup — Phase 1 (about 15 minutes)

You'll do 6 short steps: 4 in Firebase, 1 on GitHub, then a test.
Your app link will be: **https://mtheonereal.github.io/personal-expense-app/**

---

## Step 1 — Create a new Firebase project
1. Go to **console.firebase.google.com** and sign in.
2. Click **Create a project** (or **Add project**).
3. Name: `personal-expense-app` → Continue.
4. Google Analytics: **turn it off** (not needed) → **Create project**.
5. Stay on the free **Spark** plan. Don't upgrade.

## Step 2 — Turn on email login
1. Left menu: **Build → Authentication** → **Get started**.
2. Tab **Sign-in method** → click **Email/Password** → switch on the first toggle (**Enable**) → **Save**.
3. Tab **Settings** → **Authorized domains** → **Add domain** → type `mtheonereal.github.io` → **Add**.

## Step 3 — Create the database and lock it to you
1. Left menu: **Build → Firestore Database** → **Create database**.
2. Location: **asia-southeast1 (Singapore)**, closest to Cambodia. This can't be changed later.
3. Choose **Start in production mode** → **Create**.
4. Open the **Rules** tab, delete everything there, and paste the contents of `firestore.rules` from this repo → **Publish**.

## Step 4 — Copy the Firebase settings into the app
1. Click the **gear icon** (top left) → **Project settings**.
2. Scroll to **Your apps** → click the **web icon `</>`**.
3. Nickname: `web` → don't tick "Firebase Hosting" → **Register app**.
4. Firebase shows a block of code with `const firebaseConfig = { apiKey: ..., ... }`. Keep this page open.
5. In GitHub, open this repo → `js` folder → **config.js** → click the **pencil icon** (Edit).
6. Replace each `PASTE_HERE` with the matching value from Firebase (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId). Keep the quotes.
7. Click **Commit changes** → **Commit changes**.

These values are safe to be public. Your data is protected by your login and the rules from step 3.

## Step 5 — Turn on GitHub Pages
1. In this repo: **Settings** → **Pages** (left menu).
2. Source: **Deploy from a branch**. Branch: **main** and **/ (root)** → **Save**.
3. Wait 1–2 minutes, then refresh the page. It will show "Your site is live at https://mtheonereal.github.io/personal-expense-app/".

## Step 6 — Test it
1. Open the link on your **Mac or phone** → tap **First time? Create account** → enter your email and a password → **Create account**.
2. Go to **Settings**. The connection line should be green: **"Connected · saved to Firebase at …"**.
3. Now open the same link on your **office PC**, sign in, and check Settings again.
   - Green **Connected**: everything works. Tell Claude to start Phase 2.
   - Red **"Can't reach Firebase"**: the office network blocks Firebase. Tell Claude, and we'll find another way.
4. Try the theme switch in Settings (Light / Dark / Auto).

## Optional, after you've made your account
In Firebase: **Authentication → Settings → User actions** → untick **Enable create (sign-up)** → Save.
Then nobody else can create an account on your app. You can still sign in.
