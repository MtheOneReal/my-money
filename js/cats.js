// Category defaults, colours and icons.

// Colour keys -> [light fg, light tint, dark fg, dark tint]
export const COLORS = {
  indigo: ['#4338CA', '#EEEDFB', '#8B87F5', '#24233F'],
  brown:  ['#8B5E3C', '#F4EEE9', '#C49A6C', '#2C241D'],
  teal:   ['#0F9488', '#E6F4F2', '#2DD4BF', '#13302C'],
  amber:  ['#B45309', '#FDF1E3', '#F5A524', '#30260F'],
  pink:   ['#DB2777', '#FCE8F1', '#F472B6', '#35182A'],
  rose:   ['#BE123C', '#FDECEF', '#FB7185', '#36161E'],
  green:  ['#15803D', '#E8F6EC', '#4ADE80', '#15291C'],
  gray:   ['#5B6470', '#EEF0F3', '#9AA1AB', '#232528'],
  violet: ['#6D28D9', '#F1ECFB', '#A78BFA', '#261E3A'],
  blue:   ['#1D4ED8', '#E8F1FC', '#60A5FA', '#16243A'],
  slate:  ['#334155', '#E2E8F0', '#CBD5E1', '#262B33'],
  fuchsia: ['#A21CAF', '#FAE8FF', '#E879F9', '#33163A']
};

export function catColor(key, dark) {
  const c = COLORS[key] || COLORS.gray;
  return dark ? { fg: c[2], tint: c[3] } : { fg: c[0], tint: c[1] };
}

export const ICONS = {
  food: '<path d="M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2 0-3 2-3 6s1 4 3 4"/>',
  coffee: '<path d="M4 9h12v5a5 5 0 0 1-10 0zM16 10h2a2 2 0 0 1 0 4h-2M8 3v3M12 3v3"/>',
  transport: '<path d="M5 17V12l2-5h10l2 5v5zM3 12h18M7.5 17v2M16.5 17v2"/>',
  bills: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
  shopping: '<path d="M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  family: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  health: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>',
  other: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>',
  build: '<path d="M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6"/>',
  repair: '<path d="M14.5 6.5a4 4 0 0 0-5.6 5L3 17.4 6.6 21l5.9-5.9a4 4 0 0 0 5-5.6l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  utilities: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  supplies: '<path d="M4 9h16l-2 11H6zM8 9l4-6 4 6"/>',
  subs: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4"/>',
  coins: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.1 8.1L20 20M8.1 15.9L20 4"/>',
  income: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  caretaker: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'
};

export function catIcon(key, color, size = 20, strokeWidth = 1.8) {
  const p = ICONS[key] || ICONS.other;
  const sw = key === 'other' ? 2.6 : strokeWidth;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

// Seeded once into Firestore on first sign-in. Ids are fixed so they stay stable.
export const DEFAULT_CATEGORIES = [
  { id: 'p-food', book: 'personal', name: 'Food', color: 'indigo', icon: 'food', order: 1 },
  { id: 'p-coffee', book: 'personal', name: 'Coffee', color: 'brown', icon: 'coffee', order: 2 },
  { id: 'p-transport', book: 'personal', name: 'Transport', color: 'teal', icon: 'transport', order: 3 },
  { id: 'p-bills', book: 'personal', name: 'Bills', color: 'amber', icon: 'bills', order: 4 },
  { id: 'p-shopping', book: 'personal', name: 'Shopping', color: 'pink', icon: 'shopping', order: 5 },
  { id: 'p-family', book: 'personal', name: 'Family', color: 'rose', icon: 'family', order: 6 },
  { id: 'p-health', book: 'personal', name: 'Health', color: 'green', icon: 'health', order: 7 },
  { id: 'p-subs', book: 'personal', name: 'Subscriptions', color: 'violet', icon: 'subs', order: 7.5 },
  { id: 'p-other', book: 'personal', name: 'Other', color: 'gray', icon: 'other', order: 8 },
  { id: 'h-build', book: 'house', name: 'Build & renovation', color: 'indigo', icon: 'build', order: 1 },
  { id: 'h-repair', book: 'house', name: 'Repairs & maintenance', color: 'amber', icon: 'repair', order: 2 },
  { id: 'h-utilities', book: 'house', name: 'Utilities', color: 'teal', icon: 'utilities', order: 3 },
  { id: 'h-supplies', book: 'house', name: 'Daily supplies', color: 'pink', icon: 'supplies', order: 4 },
  { id: 'h-caretaker', book: 'house', name: 'Caretaker / help', color: 'brown', icon: 'caretaker', order: 5 },
  { id: 'h-other', book: 'house', name: 'Other', color: 'gray', icon: 'other', order: 6 },
  { id: 'b-profit', book: 'business', name: 'Profit share', color: 'green', icon: 'income', order: 1, kind: 'income' },
  { id: 'b-capital', book: 'business', name: 'Capital', color: 'indigo', icon: 'coins', order: 2 },
  { id: 'b-production', book: 'business', name: 'Production funding', color: 'fuchsia', icon: 'scissors', order: 3 },
  { id: 'b-other', book: 'business', name: 'Other costs', color: 'gray', icon: 'other', order: 4 }
];

export const BOOKS = [['personal', 'Personal'], ['house', 'House'], ['business', 'Business']];
export const bookLabel = (b) => ({ personal: 'Personal', house: 'House', business: 'Business' }[b] || 'Personal');
