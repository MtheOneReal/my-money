// Category defaults, colours and icons.

// Colour keys -> [light fg, light tint, dark fg, dark tint]
// Fresh palette. Each colour: [light chart, light ink, light tint, dark chart, dark ink, dark tint]
// chart = bright colour for charts and dots; ink = deeper shade for icons and text; tint = soft background
export const COLORS = {
  indigo:  ['#FF7A2F', '#C2410C', '#FFEDE2', '#FF8B4A', '#FFC09A', '#3A2216'],
  brown:   ['#C98A4B', '#8A5A26', '#F7EDE2', '#D9A066', '#EBCBA8', '#30251B'],
  teal:    ['#29B6F6', '#0A6FA3', '#E2F4FE', '#4CC3F7', '#A3DFFB', '#122B38'],
  amber:   ['#FFB020', '#946000', '#FFF4DC', '#FFC046', '#FFDB8F', '#33290F'],
  pink:    ['#FF5D9E', '#C2185B', '#FFE8F2', '#FF77AE', '#FFB3D1', '#3A1828'],
  rose:    ['#F2496B', '#B5173A', '#FEE7EC', '#F76683', '#FAA9B9', '#3A1720'],
  green:   ['#3CCB5A', '#1E7A2E', '#E5F8E9', '#4ADE68', '#A6F0B5', '#15301B'],
  gray:    ['#A3AAB4', '#5B6470', '#EEF0F3', '#8D949E', '#C2C8D0', '#232528'],
  violet:  ['#8B5CF6', '#5B33C9', '#EEE9FF', '#A280FA', '#CDBBFD', '#261E3A'],
  blue:    ['#3B82F6', '#1D4ED8', '#E6EEFF', '#5B95F8', '#A9C6FC', '#16243A'],
  slate:   ['#3B6BF5', '#2346B8', '#E7EDFF', '#6A8EF8', '#B4C6FC', '#1A2340'],
  fuchsia: ['#1FC7A5', '#0B7A64', '#DDF7F1', '#3DD6B6', '#9EEBDB', '#11302A']
};

// Custom colours ("#RRGGBB"): work out a deeper ink and a soft tint for light and dark mode
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (h, w, t) => { const a = hexRgb(h), b = hexRgb(w); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const isHex = (k) => typeof k === 'string' && /^#[0-9a-fA-F]{6}$/.test(k);
export function catColor(key, dark) {
  if (isHex(key)) return dark ? { fg: mix(key, '#FFFFFF', 0.08), ink: mix(key, '#FFFFFF', 0.45), tint: mix(key, '#0A0A0A', 0.78) } : { fg: key, ink: mix(key, '#000000', 0.38), tint: mix(key, '#FFFFFF', 0.86) };
  const c = COLORS[key] || COLORS.gray;
  return dark ? { fg: c[3], ink: c[4], tint: c[5] } : { fg: c[0], ink: c[1], tint: c[2] };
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
  sprout: '<path d="M12 21v-9"/><path d="M12 12C12 8 9 5 4 5c0 4 3 7 8 7z"/><path d="M12 14c0-3.5 2.5-6 7-6 0 3.5-2.5 6-7 6z"/>',
  tree: '<path d="M12 22v-5M9 22h6"/><path d="M12 2a5 5 0 0 0-4.8 6.4A4.5 4.5 0 0 0 8.5 17h7a4.5 4.5 0 0 0 1.3-8.6A5 5 0 0 0 12 2z"/>',
  flower: '<circle cx="12" cy="7" r="3"/><path d="M12 10v11M12 17c-3 0-5-2-5-4 3 0 5 2 5 4zM12 19c3 0 5-2 5-4-3 0-5 2-5 4z"/>',
  cow: '<path d="M6 6C4 6 3 5 3 3M18 6c2 0 3-1 3-3"/><path d="M6 6h12v5a6 6 0 0 1-12 0z"/><rect x="8.5" y="13" width="7" height="5" rx="2.5"/><path d="M9.5 9h.01M14.5 9h.01"/>',
  pig: '<circle cx="12" cy="13" r="7"/><ellipse cx="12" cy="15" rx="3" ry="2"/><path d="M11 15h.01M13 15h.01M9 10.5h.01M15 10.5h.01M7.5 7.5L5 3l4.5 2.5M16.5 7.5L19 3l-4.5 2.5"/>',
  egg: '<path d="M12 3c-3.5 0-6 5.5-6 10a6 6 0 0 0 12 0c0-4.5-2.5-10-6-10z"/>',
  fish: '<path d="M2 12c3-5 9-6 13-3l5-3v12l-5-3c-4 3-10 2-13-3z"/><path d="M7.5 11h.01"/>',
  water: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9 14a3 3 0 0 0 3 3"/>',
  feed: '<path d="M9 3h6l-1 4h-4z"/><path d="M10 7c-4 2-5 6-5 9a4 4 0 0 0 4 4h6a4 4 0 0 0 4-4c0-3-1-7-5-9"/><path d="M10 14h4"/>',
  shovel: '<path d="M15 3l6 6M18 6l-8 8"/><path d="M10 14l-3-3-3.5 3.5c-1.2 2.3-.4 5.2 2.3 6.2 2 .7 4-.3 5.2-1.9L12 17z"/>',
  seed: '<path d="M12 3c4 3 6 7 6 10a6 6 0 0 1-12 0c0-3 2-7 6-10z"/><path d="M12 9v10"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  caretaker: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  // Entertainment and going out
  beer: '<path d="M6 8h9v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM15 11h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2M6 8a2.5 2.5 0 0 1 2-4 3 3 0 0 1 5 0 2.5 2.5 0 0 1 2 4M9.5 12v5M12 12v5"/>',
  wine: '<path d="M8 3h8l-.5 5a3.5 3.5 0 0 1-7 0zM12 12v8M8.5 21h7M8.3 6.5h7.4"/>',
  cocktail: '<path d="M4 4h16l-8 9zM12 13v7M8 21h8M15 4l3-2"/>',
  game: '<path d="M7 8h10a4 4 0 0 1 4 4.5l-.6 3.6a2.2 2.2 0 0 1-3.9 1L15 15H9l-1.5 2.1a2.2 2.2 0 0 1-3.9-1L3 12.5A4 4 0 0 1 7 8zM8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01"/>',
  soccer: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l3.3 2.4-1.3 3.9h-4l-1.3-3.9zM12 3v4.5M15.3 9.9l4.6-1.4M14 13.8l2.8 3.8M10 13.8l-2.8 3.8M8.7 9.9L4.1 8.5"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/>',
  music: '<path d="M9 18V6l11-2v12M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z"/>',
  mic: '<path d="M14.5 4.5a4 4 0 1 1 5 5zM14.5 4.5l5 5M15 9.5L5.5 19a1.5 1.5 0 0 1-2-2L13 7.5M8 16l-2-2"/>',
  billiards: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="4.6"/><circle cx="12" cy="8.6" r="1.1"/><circle cx="12" cy="11.3" r="1.4"/>',
  gym: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  party: '<path d="M4 20l4-11 7 7zM8 9l7 7M13 3.5c.5 1.5-.5 2.5 1 3.5M18 6c1.5-1 3-.5 3-.5M17 11c1.5 0 2 1 3 1M10 4l.5 1.5"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" stroke-width="2.6"/>',
  ticket: '<path d="M3 8a2 2 0 0 0 0 4 2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 0 0-4V6H3zM14 6v12" stroke-dasharray="0"/>',
  smoke: '<path d="M3 15h14v3H3zM19 15v3M21 15v3M17 11c0-2-2-2-2-4s1.5-2 1.5-3M20 11c0-2-2-2-2-4s1.5-2 1.5-3"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  more: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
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
  { id: 'p-rent', book: 'personal', name: 'Rent', color: 'amber', icon: 'build', order: 7.6 },
  { id: 'p-loan', book: 'personal', name: 'Loan', color: 'rose', icon: 'coins', order: 7.7 },
  { id: 'p-other', book: 'personal', name: 'Other', color: 'gray', icon: 'other', order: 8 },
  { id: 'p-salary', book: 'personal', name: 'Salary', color: 'green', icon: 'income', order: 20, kind: 'income' },
  { id: 'p-bonus', book: 'personal', name: 'Bonus', color: 'teal', icon: 'sun', order: 21, kind: 'income' },
  { id: 'p-otherin', book: 'personal', name: 'Other income', color: 'violet', icon: 'coins', order: 22, kind: 'income' },
  { id: 'h-build', book: 'house', name: 'Build & renovation', color: 'indigo', icon: 'build', order: 1 },
  { id: 'h-repair', book: 'house', name: 'Repairs & maintenance', color: 'amber', icon: 'repair', order: 2 },
  { id: 'h-utilities', book: 'house', name: 'Utilities', color: 'teal', icon: 'utilities', order: 3 },
  { id: 'h-supplies', book: 'house', name: 'Daily supplies', color: 'pink', icon: 'supplies', order: 4 },
  { id: 'h-caretaker', book: 'house', name: 'Caretaker / help', color: 'brown', icon: 'caretaker', order: 5 },
  { id: 'h-plants', book: 'house', name: 'Plants', color: 'green', icon: 'sprout', order: 5.5 },
  { id: 'h-livestock', book: 'house', name: 'Livestock', color: 'brown', icon: 'cow', order: 5.6 },
  { id: 'h-water', book: 'house', name: 'Water storage', color: 'blue', icon: 'water', order: 5.7 },
  { id: 'h-other', book: 'house', name: 'Other', color: 'gray', icon: 'other', order: 6 },
  { id: 'b-profit', book: 'business', name: 'Profit share', color: 'green', icon: 'income', order: 1, kind: 'income' },
  { id: 'b-capital', book: 'business', name: 'Capital', color: 'indigo', icon: 'coins', order: 2 },
  { id: 'b-production', book: 'business', name: 'Production funding', color: 'fuchsia', icon: 'scissors', order: 3 },
  { id: 'b-other', book: 'business', name: 'Other costs', color: 'gray', icon: 'other', order: 4 }
];

export const BOOKS = [['personal', 'Personal'], ['house', 'House'], ['business', 'Business']];
export const bookLabel = (b) => ({ personal: 'Personal', house: 'House', business: 'Business' }[b] || 'Personal');
