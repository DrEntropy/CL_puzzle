const paths = {
  game: '<path d="M8 6h8c3 0 4 2 5 7l1 4c.5 3-2 4-4 2l-3-3H9l-3 3c-2 2-4.5 1-4-2l1-4c1-5 2-7 5-7Z"/><path d="M6 11h4m-2-2v4m7-1h.1m2.9-2h.1"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  pencil: '<path d="m4 15 12-12q1-1 2 0l3 3q1 1 0 2L9 20l-6 1Z M14 5l5 5M4 15l5 5"/>',
  book: '<path d="M12 6q-4-3-10-1v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/>',
  audio: '<path d="m3 9 4 0 5-5v16l-5-5H3Zm13-1q3 4 0 8m3-11q6 7 0 14"/>',
  silent: '<path d="M3 9h4l5-5v16l-5-5H3Zm13 1 5 5m0-5-5 5"/>',
  help: '<path d="M7.5 8a4.5 4.5 0 1 1 7.3 3.5Q12 13 12 15M12 20h.01" stroke-width="2.9"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
  undo: '<path d="m9 4-6 6 6 6M4 10h10q7 0 7 6v3"/>',
  reset: '<path d="M3 4v6h6M3.5 10a8.5 8.5 0 1 1 1.3 7"/>',
  bulb: '<path d="M9 17v-1q0-1-2-3A6.7 6.7 0 1 1 17 13q-2 2-2 3v1ZM10 21h4"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  shrink: '<path d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/>',
  moves: '<path d="M3 7h17l-4-4m5 14H4l4 4"/>',
  target:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r=".8"/>',
  flag: '<path d="M5 22V4q3-3 7-1t8 0v11q-4 2-8 0t-7 1" fill="currentColor"/>',
  x: '<path d="M5 5l14 14m0-14L5 19"/>',
  check: '<path d="m4 12 5 5 11-11" stroke-width="3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9h.01"/>',
  star: '<path d="m12 2 3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1Z" fill="#ffdb57"/>',
  plus: '<path d="M4 12h16M12 4v16"/>',
  remove: '<path d="M3 6h18m-16 0 1 15h12l1-15M9 6V3h6v3m-5 4v7m4-7v7"/>',
  save: '<path d="M3 3h14l4 4v14H3Zm5 0v6h8V3M7 21v-7h10v7"/>',
  layers: '<path d="M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  pointer: '<path d="m4 3 16 9-7 1-3 7Z"/>',
  play: '<path d="M6 4v16l14-8Z" fill="currentColor"/>',
  cap: '<path d="M2 9 12 4 22 9 12 14ZM6 11v5q6 5 12 0v-5m4-2v7"/>',
  trophy: '<path d="M6 3h12v5q0 7-6 7T6 8ZM6 5H2q0 7 6 7m10-7h4q0 7-6 7m-4 3v6m-4 0h8"/>',
}
export const icon = (name, size = 20) =>
  `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" aria-hidden="true">${paths[name]}</svg>`
export const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export const pad = (n) => String(n).padStart(2, '0')
