# Third-party notices

Picasso is MIT-licensed (© 2026 The Picasso authors; see `LICENSE`).

## Adapted from Bento

[`kernel/`](kernel/) and [`server/sync-worker/`](server/sync-worker/) are
adapted, largely unmodified at this stage, from
[Bento](https://github.com/nyblnet/bento):

- License: MIT
- Copyright (c) 2026 The Bento authors
- Project: https://github.com/nyblnet/bento

This covers the document save/splice mechanism, autosave and version
history, signed self-update, the theme/i18n/storage helpers, and the
bento-sync CRDT engine + E2EE relay transport (`kernel/src/sync/`) and the
Cloudflare Worker relay (`server/sync-worker/`). These files still carry
their original Bento header comments and internal naming (`#bento-doc`,
`bento-*` localStorage keys, `bento/enc`, …) — renaming them to Picasso's own
identifiers is deferred to the implementation work that builds `picasso/` on
top of this kernel (see [CLAUDE.md](CLAUDE.md)).

Nothing from `slides/`, `spaces/`, `dash/`, `type/`, or `tray/` was kept —
those were the Bento apps' own document models, renderers and editor UX,
which are specific to slides/notes/spreadsheets/documents and not
transposable to a schedule grid. The bundled runtime libraries those apps
used (reveal.js, Moveable, Selecto) and their embedded fonts (Fraunces,
Instrument Sans) went with them.

**If Picasso's editor later adopts Moveable/Selecto** for the drag/resize
interaction described in [docs/architecture.md](docs/architecture.md), add
their notices back here at that point:

- reveal.js — MIT, © 2011-2024 Hakim El Hattab and contributors
- Moveable / Selecto — MIT, © 2019-2020 Daybrush (Younkue Choi)

## License text

Full MIT license text is in [`LICENSE`](LICENSE).
