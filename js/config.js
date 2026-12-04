// ============================================================
//  PASTE YOUR FIREBASE SETTINGS HERE (see SETUP.md, step 4)
//  Replace this whole object with the one Firebase shows you.
//  These values are safe to be public: your data is protected
//  by the login and the Firestore security rules.
// ============================================================
export const firebaseConfig = {
  apiKey: "AIzaSyA1QjWHbwnboJQWejOrLAYwDyDdxLOXn2c",
  authDomain: "personal-expense-app-c64f7.firebaseapp.com",
  projectId: "personal-expense-app-c64f7",
  storageBucket: "personal-expense-app-c64f7.firebasestorage.app",
  messagingSenderId: "963022216565",
  appId: "1:963022216565:web:b11ab893ea7f2b8dc6073c"
};

// New accounts: true = anyone with the link can sign up.
// Set to false once your family has joined (and switch off "Enable create (sign-up)"
// in Firebase → Authentication → Settings → User actions). You can still add people
// yourself in Firebase → Authentication → Users → Add user.
export const SIGNUPS_OPEN = true;
