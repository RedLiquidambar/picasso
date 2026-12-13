# Changelog

All notable changes to Picasso are recorded here, most recent first. Follows
[Keep a Changelog](https://keepachangelog.com/) conventions loosely: group
entries under `Added` / `Changed` / `Fixed` / `Removed` for a release, and
lead each entry with what it means for someone using the app, not the name of
the commit.

## [0.10.0] - 2026-12-06

- « Nouveau picasso… » works. It asks for a title, a start date and a number
  of days, offers to bring over the parts of the planning you have open that
  are worth keeping — its categories, its responsibles, its teams, its field
  definitions, its tracks, each a checkbox and none ticked — always carries
  your paper, print and display settings, then asks where the file goes. This
  window becomes the new planning, in edit mode, saved. Unsaved work is never
  lost to a mis-click: you are asked first, and cancelling at any step leaves
  everything exactly as it was.
- Picasso has a site, and the Aide button opens it — it had been a dead button
  since the ruban. The site is deliberately plain: what Picasso is in three
  paragraphs, the download, these release notes, and a help page carrying the
  shortcut table (generated from the program itself, so it can never fall
  behind it) and the « navigateurs » chapter the « en savoir plus » of the
  Firefox message lands on. Every page that is only a beginning says so in a
  line. No JavaScript, no images, one stylesheet.
- « Éditer une copie… » turns last year's camp into this year's. It opens the
  copy's name already written (« Camp 2026 (copie) ») and the old start date
  filled in, so moving the camp by a few days is a decision and not an
  accident; one checkbox empties the activities if you want the frame without
  the programme. Then you choose the file, and this window is editing a
  complete duplicate — activities, annotations, notes and all — while the
  file you opened sits untouched on the disk, with its own history and its own
  identity. « Enregistrer sous… », which never worked, is gone: two files that
  share an identity share a history too, and that is what this door exists to
  avoid.
- Opening a picasso this computer has not edited lately now asks the question
  that matters: is this the same planning, or a new one? « Continuer ce
  planning » keeps its identity and its history; « C'est un nouveau planning »
  makes this file a planning of its own — which is what someone who duplicated
  the file in their file manager wants, and the button says that saving will
  replace this file; « En faire une copie » leaves this file untouched and asks
  for a new one at the next save. The original's own history is never touched.
- A picasso can grow up. « Mettre à jour… » in the Aide group, and a check when
  a file opens, say when a newer Picasso exists: « Picasso 1.1.0 est
  disponible », with Mettre à jour, Plus tard — remembered, so it does not greet
  you every morning of the camp — and Nouveautés. Updating writes a rollback
  copy beside your file, rewrites the file itself, and reloads into the new
  version with your planning, your history and your identity intact; your
  unsaved work goes in with it, and the dialog says so first. An update is
  refused unless it is strictly newer, signed for Picasso, and matches the
  fingerprint its manifest pins.
- And the other way round: an older Picasso opening a file written by a newer
  one now says so, in a notice that does not fade — nothing is lost and the
  file is intact, but that build may not draw everything, and printing from it
  would give an incomplete picasso with no hint why.

- The interface has a language. À propos now carries a Français · English
  picker: the file speaks French to a French leader without being asked —
  that is read from the browser — and anyone who was sent a picasso can put
  it into English in one click. The choice is remembered on that computer and
  written nowhere in the planning, so a file passed on carries nobody's
  preferences. Beside it sit the version the file actually is, a switch for
  « vérifier les mises à jour à l'ouverture », and a link to the Picasso site.
  A browser set to German or Italian reads English until someone writes those
  catalogues — which needs no new code.
- A picasso knows which Picasso it is. The file carries one version number,
  taken from the project itself, and the address it will one day ask for a
  newer version is now a real one. A build that cannot say what it is refuses
  an update rather than accepting anything offered to it. Nothing is fetched
  yet — that comes with « Mettre à jour… ».

- Saving a picasso keeps the accents in its name: « Camp d'été 2026 »
  is offered as `Camp_d_été_2026.picasso.html`, where it used to arrive
  as `Camp_d_t_2026` — every accented letter silently deleted, which for
  a tool whose titles are all French was most of them. Letters from any
  script are kept now, and what must never survive still doesn't: a
  title can't smuggle a slash, a colon or a `..` into the name, and an
  emoji leaves nothing invisible behind it.

- Meals, wake-ups, tasks and veillées — the activities of the whole
  camp — are drawn once across their day as a band, instead of being
  copied onto every timeline. A day that hides a timeline narrows its
  bands with it. When a patrol has something of its own at the same time
  (a test during lunch), it sits on top of the band, inset, so nothing
  is hidden underneath.
- The board no longer hides things silently. An activity that starts
  before the board's first hour or ends after its last is named in a note
  above the grid — its day, its hours, its name — and whatever part of it
  falls within the grid is still drawn. A day that shows none of its
  timelines is named there too, and a planning with no days says so
  instead of showing an empty frame.
- Activities that overlap on one timeline sit side by side instead of on
  top of each other: two share the column, three take a third each, and
  only the activities that actually overlap narrow — the rest of the day
  keeps its full width.
- The picasso fills in. Every activity on a timeline is drawn at its real
  time and length, in its category's colour, with its number before its
  name ("AC 6.2 Constructions"), who leads it and which team does it; long
  names wrap inside their box. Above the grid, each day is dated the way
  the document says (or "Jour 1", "Jour 2" for a planning without dates),
  the timelines are named, and every field you added — the Day leader, the
  Shabbat note — has its own row on every day. Around the grid, a legend
  of the categories actually used, the list of responsibles with their
  roles, and the camp's own details sit where the document places them:
  beside it as a list, or above or below it as a strip.
- Opening a picasso shows the timetable's frame instead of a summary:
  time runs down the left in the planning's own step, hours labelled and
  quarter-hours lighter, and every day of camp sits side by side, its
  timelines grouped as one block. A day that hides a timeline is simply
  narrower. The hours stay in view as you scroll across the camp, and the
  day and timeline names stay in view as you scroll down. Activities are
  not drawn yet — that is next. For development, `npm run build:sample`
  makes a separate file carrying a twelve-day, three-patrol camp to judge
  the board against; the released file never contains it.
- There is a file: `npm run build` produces one self-contained
  `picasso.html` that opens from a USB stick with no network — its
  runtime and styles inlined, an empty planning block inside, and not a
  single request off the file. It shows a loading line for now; reading
  the planning it carries and mounting it comes next. The build refuses
  to write a shell that could truncate itself or that reaches for
  anything external, and a gate checks the finished file against the
  rules a saved planning depends on — including that the file can carry a
  planning whose labels contain markup, quotes or an emoji without
  breaking.
- Opening a picasso now reads it: the file shows its planning's title and
  what it holds, in French, following your system's light or dark
  setting. A freshly downloaded file starts an empty planning rather than
  complaining, and one that was edited by hand says exactly what is wrong
  with it — naming each place — instead of opening onto broken data.
- A picasso saves itself. On Chrome, Edge and Vivaldi the button says
  « Enregistrer » and rewrites the very file you opened; on
  Firefox and Safari it says « Télécharger une copie », because those
  browsers cannot write back and pretending otherwise is how an
  afternoon's work disappears. ⌘S does the same thing. What comes back is your planning
  exactly as it was — accents, quotes and all — in a file whose editor is
  untouched: nothing about the screen you were looking at, your theme or
  your language ends up inside the document.
- The document model exists: `picasso/src/model.ts` defines the
  `picasso/planning` types, creates an empty planning (fresh `docId`,
  default 07:00–23:00 grid), adds Days, manages each Day's own Tracks
  (add/rename/remove, independent per Day), and places, moves and
  resizes Activities — overlaps on a Track are legal, and an activity
  always lies within one day, so a raid is entered as two: the evening
  half and the morning half, each on its own day's track. An activity
  must end after it starts — placing, moving or resizing one backwards
  is refused, and a file containing one says so when it opens.
  Categories
  color-code activities, and numbered ones (AC/VC/SC) get their "AC
  2.1" prefix computed live from day ordinal + start-time order — never
  stored, so it can never go stale. An embedded Library of presets
  ("SC Raid", "Déjeuner") prefills a dropped activity's label, duration
  and Category. A curated list of Responsibles can be maintained and
  assigned to activities — a new person can be added on the fly
  mid-assignment, and an activity only ever holds their id, so renaming
  someone once shows through everywhere. Removing someone takes their
  name off the activities they were leading, rather than refusing until
  you have unassigned each one by hand. And a loaded file can be
  checked before it is trusted: `validatePlanning` reports every
  structural problem and every dangling reference at once, each with the
  path to the offending value, while leaving fields it has never heard
  of — including those of a file saved by a newer version — untouched.
  All test-first; slices of
  `.scratch/picasso-document-model/spec.md`.
- The kernel now speaks Picasso: every internal `bento-*` identifier
  (document block, encrypted envelope, storage keys, `.picasso.html`
  suffix, …) was renamed before any saved file could freeze the old
  names — full list in [docs/DECISIONS.md](docs/DECISIONS.md)
  (2026-09-09). The Bento-only autosave-database migration was removed.
- Repository bootstrapped from [Bento](https://github.com/nyblnet/bento)'s
  architecture — single-file document app, self-save, self-update, optional
  E2EE live collaboration. No Picasso-specific code yet; see
  [CLAUDE.md](CLAUDE.md) for what was kept and why.
