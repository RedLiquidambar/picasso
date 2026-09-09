# Picasso kernel

*Adapted, largely unmodified, from [Bento](https://github.com/nyblnet/bento)
(MIT, © 2026 The Bento authors — see `../THIRD_PARTY_NOTICES.md`). Internal
naming (`#bento-doc`, `bento-*` localStorage keys, `bento/enc`) still says
"bento" — renaming is deferred to the session that builds `picasso/` on top
of this, see `../CLAUDE.md`.*

The app-agnostic machinery any app built on this kernel shares: document
lifecycle (save/splice, `bento/enc` encryption, autosave/version history),
signed self-update, the i18n engine, and the bento-sync CRDT engine
(`src/sync/crdt.ts`). The kernel/app boundary is defined in
`../docs/PLATFORM.md` §9 — the kernel never sees an app's content shape
(slides, planning grids, whatever an app built on it stores); it reads only
the `KernelDoc` envelope (`src/doc.ts`).

Trimmed from Bento's original kernel: `anim.ts` (tween engine) and
`charts.ts` (chart rendering) — a schedule grid needs neither — and
`returngate.ts` (logic specific to Bento's own hosted web demo). See
`../CLAUDE.md` for the full list of what was kept and dropped.

## How it's consumed

Plain TypeScript source, no build step, no package.json. Apps import with
relative paths and explicit `.ts` extensions:

```ts
import { save } from '../../kernel/src/save.ts'
```

— the one convention that works identically in vite, `tsc` (bundler
resolution), and Node's native type stripping. In app code, prefer the app's
facade modules (e.g. a future `picasso/src/save.ts`) over importing the
kernel directly; facades pin the app's configuration (and for i18n,
guarantee catalog registration order).

This is deliberately NOT an npm workspace: the kernel has zero dependencies,
so a workspace buys nothing yet (decision in `../docs/DECISIONS.md`). If a
shared dependency ever appears, convert then, in one mechanical sweep.

## Rules (see also ../AGENTS.md, ../docs/PARALLEL-WORK.md)

- **Kernel-zone changes are serialized** — one PR at a time, reviewed against
  the platform invariants. App work never edits kernel files in passing.
- Nothing here may import from an app directory. The dependency direction is
  app → kernel, only.
- New envelope fields on `KernelDoc` are platform decisions, not
  conveniences.
- Frozen contracts that live here: the `#bento-doc` splice (save.ts), the
  `bento/enc` envelope (save.ts), the update-manifest verification
  (update.ts), and **every byte the sync engine mints** (sync/crdt.ts) — ops,
  `SyncStateJSON`, fractional position keys, lamport ordering. Treat every byte
  as shipped-file compatibility surface.
- `sync/crdt.ts` takes its document shape as a `DocShape` at construction and
  knows nothing else about an app's content. An app binds it (Bento's
  `slides/src/sync/crdt.ts` → `SLIDES_SHAPE` is the pattern to follow —
  `picasso/src/sync/crdt.ts` → a `PICASSO_SHAPE` once the format exists), and
  the binding is what an app imports. Bento gated engine changes with
  `scripts/test-sync-equiv.ts` (byte-for-byte against a frozen copy of the
  shipped engine) — that script was not carried over (see
  `../docs/RELEASING.md`) and should exist again before this engine changes.

## Typecheck

No `node_modules` exists in this repo yet (no app has been scaffolded). Once
`picasso/` exists with its own `package.json` + TypeScript install:

```sh
picasso/node_modules/.bin/tsc -p kernel
```

(each app's own `tsc -b` also typechecks kernel files transitively through
its imports.)
