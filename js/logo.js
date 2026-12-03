// My Money logo (the M coin). The dot lines up with the M's left diagonal.
export function logoMark(size = 24, fg = '#0A0A0A') {
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="${fg}" stroke-width="7.5" stroke-linecap="round"><path d="M36.862 23.030A30 30 0 1 1 47.426 79.889"/><path d="M37.284 77.172A30 30 0 0 1 22.533 37.935"/><path d="M37 61.5V38.5L50 52.5L63 38.5V61.5" stroke-linejoin="round"/></g><g fill="${fg}"><circle cx="28.373" cy="29.209" r="3.75"/></g></svg>`;
}
