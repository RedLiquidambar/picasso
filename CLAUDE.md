# Picasso — project status and working guide

This file is the entry point for picking work back up on this repo,
for you (Claude Code) as much as for Julien. Read it before any
non-trivial change.

## What this repo is, today

Picasso is an editor for scout camp schedules — a « picasso », the
activity timetable that's normally done in Excel — in the form of a
single self-contained HTML file, in the spirit of the
[Bento](https://github.com/nyblnet/bento) project this repo comes from.

**This repo doesn't contain an application yet.** It contains:

- `kernel/` — the app-agnostic technical base carried over from Bento
  almost as-is (see *What was kept* below). TypeScript code, no
  dependencies, no build step.
- `server/sync-worker/` — the Cloudflare Worker relay for end-to-end
  encrypted live collaboration.
- `docs/` — the target architecture, the invariants to respect, and
  drafts of the document model. Some documents describe code that
  doesn't exist yet (`format.md`, `agents.md`) — that's intentional and
  flagged in each.

**The next step** is to create `picasso/`: the document model
(timetable grid, activities, library), the rendering, the drag-and-drop
editor, phone mode, PDF export. None of that was written in this
session — deliberately, at Julien's request, to keep this pass strictly
to cleanup and documentation.

## What was kept from Bento, and why

Bento solves, for a slides editor, exactly the problems a schedule
editor also needs to solve: a file that saves itself, that updates
itself, that allows multi-person editing without a trusted server.
These mechanisms know nothing about the *content* being edited — so
they were kept as-is in `kernel/`, and everything related to content
(slide model, rendering, editing panels, animations, charts,
presentation) was removed.

| Kept | Role |
|---|---|
| `kernel/src/save.ts` | The modernized TiddlyWiki trick: the file rewrites itself with the updated document (File System Access API, falling back to download). This is the core of the "single file" promise. |
| `kernel/src/autosave.ts` | Automatic save + version history in IndexedDB. |
| `kernel/src/update.ts` | Signed update (ECDSA P-256): the file fetches a new version of itself on request, never automatically without the user's knowledge. |
| `kernel/src/doc.ts` | The minimal envelope (`docId`, `title`) every document must carry. |
| `kernel/src/app.ts` | Per-application identity (`configureApp`) — useful if Picasso ever has several separately packaged modes/variants. |
| `kernel/src/theme.ts` | Light/dark theme — a reader preference, never document data. |
| `kernel/src/i18n.ts` | Minimal `t()` engine, key = English string, silent fallback. |
| `kernel/src/storage.ts`, `net.ts` | `localStorage` and network access that can't crash the app, and a single choke point for all network access (useful for a future strict offline mode). |
| `kernel/src/sync/*` | The `bento-sync` CRDT engine (per-property LWW + fractional index), the bridge to the store, and the encrypted relay transport. See [docs/collab-design.md](docs/collab-design.md). |
| `server/sync-worker/` | The blind relay (sees only ciphertext) for live sync beyond a single device. |

### What was removed, and why

- **`slides/`, `spaces/`, `dash/`, `type/`** — the Bento applications
  themselves (document model, rendering, editor, panels). Specific to
  their content (slides, notes, spreadsheets, text), none of it is
  transposable as-is — only the *techniques* were extracted into docs
  (see [docs/architecture.md](docs/architecture.md)).
- **`tray/`, `site-src/`, `plugins/`, `.claude-plugin/`** — native
  applications (iOS/Android/browser extension), marketing website,
  Claude Code skill packaged for Bento. Out of scope for a local tool.
- **`server/guestbook-daemon/`** — a feature of Bento's website.
- **`scripts/`** — the entire build/release/i18n/gallery pipeline was
  wired to Bento's multi-app structure (`slides`, `spaces`, `dash`,
  `type`, the `bento.page` site, the guestbook, the browser extension).
  Nothing was reusable as-is without substantial rewriting. The
  *techniques* (document block split compliance, signed manifest, shell
  compression) are documented in
  [docs/architecture.md](docs/architecture.md) and
  [docs/RELEASING.md](docs/RELEASING.md) to be re-implemented once
  `picasso/` exists.
- **`kernel/src/anim.ts`, `charts.ts`** — animation engine and charting
  engine. A schedule doesn't animate morph transitions or display
  charts; dead weight.
- **`kernel/src/returngate.ts`** — logic specific to Bento's hosted web
  demo ("you've already saved from this site, install the
  extension/mobile app"). Picasso doesn't (yet) have that public web
  distribution story.
- **`docs/relay-design.md`, `docs/blob-offload.md`** — designs *proposed,
  never built* at Bento (a generic "vault"-style relay, offloading large
  media outside the CRDT). Out of scope for a schedule, whose data is
  tiny compared to decks with videos.
- **`docs/i18n-packs.md`** — infrastructure for signed, separately
  distributed language packs. Way too much for a likely mono/bilingual
  need; the base `i18n.ts` engine (embedded catalog) is more than enough
  to start.
- **`docs/dash-collab.md`, `docs/spaces-agents.md`, `docs/DECISIONS.md`
  (content)** — specific to other Bento apps, or Bento product
  decisions unrelated to Picasso. `DECISIONS.md` was emptied and kept as
  a blank template (a log to fill in as this project goes).

### What's left to do before coding `picasso/`

- ~~**Rename `kernel/`'s internal identifiers**~~ — **done 2026-09-09**
  (`#picasso-doc`, `picasso-*` storage keys, `picasso/enc`, …): the full
  name list is in `docs/DECISIONS.md`. Two leftovers logged there: the
  relay host stays `sync.bento.page` until Picasso deploys its own, and
  the update-signing key in `kernel/src/update.ts` is still Bento's — a
  Picasso keypair must be generated before any first release.
- **Define the real document model** — `docs/format.md` is just a
  starting draft, to be challenged before implementing it.

## Product philosophy (don't deviate without noting it in DECISIONS.md)

- **One file, forever.** No backend, no account, works from `file://`.
- **Readable data.** The schedule is plain JSON in the file.
- **Local first.** Nothing goes over the network except by explicit
  action (update, sharing). Collaboration is an option alongside the
  file, never a dependency.
- **The file updates itself**, on request, via a signed channel — never
  a silent automatic update.
- **Phone mode is a consultation mode first.** Editing there is
  deliberately limited (see docs/format.md — not yet detailed).

## How to work here

- **Read `docs/PLATFORM.md`** before any change touching saving, the
  document format, or collaboration — these are the invariants that
  must never break a file a user has already saved.
- **Log non-trivial decisions** in `docs/DECISIONS.md` — especially ones
  that could surprise a later resumption of work (format naming
  choices, phone-mode UX tradeoffs, etc.).
- **`kernel/` is a shared zone**: if `picasso/` one day exists alongside
  another variant (e.g. a separately packaged "phone mode" version),
  changes in `kernel/` must stay backward-compatible with everything
  that imports it. See [docs/PARALLEL-WORK.md](docs/PARALLEL-WORK.md).
- **Verify before saying it's done**: once `picasso/` exists, the bar
  is: the typecheck passes, the single-file build succeeds, the feature
  was tried in a real browser (not just read in the code), and — for
  any change in `kernel/src/sync/` — the CRDT convergence sieve still
  runs green (to be reintroduced, see `docs/RELEASING.md`).
- **Invent every name in example data** — sample camps, tests, docs,
  screenshots: people, initials, places, coaches. The Excel picassos at
  the repo root belong to real camps with real leaders; shape examples on
  their structure, and make up whoever fills them.
- **Don't invent features that weren't asked for.** Julien has listed a
  precise scope (program editor, activity library, drag-and-drop,
  edge-resizing, phone mode, PDF export, simultaneous editing). Stay
  within that scope until he asks for more.

## Agent skills

### Issue tracker

Local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Where to read next

1. [docs/PLATFORM.md](docs/PLATFORM.md) — the file format invariants.
2. [docs/architecture.md](docs/architecture.md) — how the file will be
   built, and the techniques carried over from Bento (saving, PDF/print
   export, drag-and-drop/resize editor).
3. [docs/format.md](docs/format.md) — draft of the schedule's JSON
   model.
4. [docs/collab-design.md](docs/collab-design.md) — the design of live
   collaboration (already implemented in `kernel/src/sync/`).
5. [docs/security.md](docs/security.md) — the security posture
   inherited from the collaboration engine and password-based
   encryption.
6. [AGENTS.md](AGENTS.md) — a short, tool-agnostic contract for any AI
   agent working here.
