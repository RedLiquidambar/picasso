// SPDX-License-Identifier: MIT
// The icons' shapes, as path data (notes 277): hand-drawn on a 16×16 grid,
// stroked in `currentColor` so they follow the theme and the button's own
// state, and carrying no dependency — the file is the product. Plain data
// here, so a test can say that every glyph the command table names exists;
// `icons.ts` turns one into an SVG node.

import type { IconName } from '../commands.ts'

/** Every glyph the shell draws: the command table's, and row one's own. */
export type GlyphName = IconName | 'undo' | 'redo' | 'edit'

/** Each glyph's strokes, one path each. A `h.01` stroke is a dot. */
export const GLYPHS: Record<GlyphName, readonly string[]> = {
  new: ['M4 1.5h5l3 3V14.5H4z', 'M9 1.5V4.5h3', 'M8 8v4', 'M6 10h4'],
  save: ['M2.5 2.5h9l2 2v9h-11z', 'M5 2.5v3.5h5V2.5', 'M5 13.5V9.5h6v4'],
  // two sheets, one behind the other: the copy, and the planning it came from
  copy: ['M2.5 5.5h8v8h-8z', 'M5.5 5.5V2.5h8v8h-3'],
  history: ['M2.5 8a5.5 5.5 0 1 0 1.8-4.1', 'M2 2.5v3h3', 'M8 5v3.2l2 1.3'],
  planning: ['M3 2h10v12H3z', 'M5.5 5.5h5', 'M5.5 8h5', 'M5.5 10.5h3'],
  calendar: ['M2.5 3.5h11v10h-11z', 'M2.5 6.5h11', 'M5.5 2v3', 'M10.5 2v3'],
  clock: ['M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2z', 'M8 4.8V8l2.2 1.5'],
  days: ['M2.5 3h3v10h-3z', 'M6.5 3h3v10h-3z', 'M10.5 3h3v10h-3z'],
  add: ['M8 3v10', 'M3 8h10'],
  responsible: ['M8 2.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', 'M3 13.5c.5-3 2.5-4.5 5-4.5s4.5 1.5 5 4.5'],
  category: ['M2.5 2.5h5l6 6-5 5-6-6z', 'M5.2 5.2h.01'],
  team: ['M6 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', 'M2 13c.4-2.4 2-3.7 4-3.7s3.6 1.3 4 3.7', 'M11 4a1.8 1.8 0 1 1 0 3.6', 'M11.5 9.5c1.6.3 2.8 1.5 3 3.5'],
  tracks: ['M3 2.5v11', 'M8 2.5v11', 'M13 2.5v11', 'M1.5 5h3', 'M6.5 9h3', 'M11.5 6h3'],
  fields: ['M2.5 4h4', 'M8 4h5.5', 'M2.5 8h4', 'M8 8h5.5', 'M2.5 12h4', 'M8 12h5.5'],
  blocks: ['M2.5 2.5h5v5h-5z', 'M9.5 2.5h4v5h-4z', 'M2.5 9.5h4v4h-4z', 'M8.5 9.5h5v4h-5z'],
  scale: ['M5 2.5h6v11H5z', 'M5 5h2', 'M5 8h3', 'M5 11h2'],
  'row-height': ['M2.5 3h11', 'M2.5 13h11', 'M8 5v6', 'M6 7l2-2 2 2', 'M6 9l2 2 2-2'],
  'axis-width': ['M3 2.5v11', 'M13 2.5v11', 'M5 8h6', 'M7 6L5 8l2 2', 'M9 6l2 2-2 2'],
  'date-format': ['M2.5 3.5h11v10h-11z', 'M2.5 6.5h11', 'M5 9h2', 'M9 9h2', 'M5 11.5h2'],
  theme: ['M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2z', 'M8 2v12'],
  close: ['M3.5 3.5l9 9', 'M12.5 3.5l-9 9'],
  print: ['M4.5 6V2.5h7V6', 'M4.5 11.5h-2v-5h11v5h-2', 'M4.5 9.5h7v4h-7z'],
  header: ['M3 2.5h10v11H3z', 'M3 5.5h10', 'M5 4h3'],
  footer: ['M3 2.5h10v11H3z', 'M3 10.5h10', 'M5 12h3'],
  // a sheet with a small table on it that runs off its edge: past the bottom for
  // the hours, past the right for the days
  'fit-hours': ['M3.5 1.5h9v8h-9z', 'M5.5 5.5h5v8.5h-5z', 'M5.5 8.5h5', 'M5.5 11.3h5', 'M8 5.5v8.5'],
  'fit-days': ['M1.5 3.5v9h8', 'M1.5 3.5h8', 'M4.5 5.5h10v5H4.5z', 'M7.8 5.5v5', 'M11.1 5.5v5', 'M4.5 8h10'],
  // a sheet turned on its corner, and the arrow that turns it
  orientation: ['M6 4.2l6.2-1.6 2.3 8.6-6.2 1.6z', 'M1.8 5.2a5.2 5.2 0 0 0 .6 6.6', 'M.9 10.1l1.6 1.9 1.9-1.4'],
  help: ['M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2z', 'M6.3 6.2a1.8 1.8 0 1 1 2.5 1.7c-.5.3-.8.7-.8 1.3', 'M8 11.3h.01'],
  // an arrow coming down into the file it replaces: the update IS a write of
  // this file, not a visit to a website
  update: ['M8 1.8v7', 'M5.2 6.2L8 9l2.8-2.8', 'M2.5 11.2v2.3h11v-2.3'],
  // a globe and its meridians: the one sign for a language that is not a flag
  // — a flag names a country, and « Français » is spoken in several
  language: ['M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2z', 'M2.3 6h11.4', 'M2.3 10h11.4', 'M8 2c-1.7 1.8-2.5 3.8-2.5 6s.8 4.2 2.5 6', 'M8 2c1.7 1.8 2.5 3.8 2.5 6s-.8 4.2-2.5 6'],
  palette: ['M8 1.8a6.2 6.2 0 1 0 0 12.4c1 0 1.4-.7 1-1.5-.4-.8 0-1.6.9-1.6h1.3a2.6 2.6 0 0 0 2.6-2.6C13.8 4.2 11.2 1.8 8 1.8z', 'M4.7 8h.01', 'M6 5.2h.01', 'M9.2 4.8h.01'],
  keyboard: ['M1.5 4.5h13v7h-13z', 'M4 7h.01', 'M6.5 7h.01', 'M9 7h.01', 'M11.5 7h.01', 'M4.5 9.5h7'],
  info: ['M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2z', 'M8 7.2v4', 'M8 4.8h.01'],
  edit: ['M2.5 13.5l.6-3L11 2.6l2.4 2.4-7.9 7.9z', 'M9.5 4.2l2.4 2.4'],
  undo: ['M5.5 3l-3 3 3 3', 'M2.5 6h6a4 4 0 0 1 0 8H6'],
  redo: ['M10.5 3l3 3-3 3', 'M13.5 6h-6a4 4 0 0 0 0 8H10'],
}
