# 09: Rename `kernel/`'s bento identifiers to picasso

**What to build:** The kernel's internal identifiers stop saying "bento" so
that the first planning file a user ever saves is born under Picasso's own
names — this must land before any real planning file exists, because every
one of these names becomes frozen compatibility surface the moment a file
is saved (docs/PLATFORM.md). No expand–contract needed: there are no
existing picasso files or users yet, so a direct, mechanical rename is safe
now and only now.

The inventory (from a sweep of the source): the `#bento-doc` data block id
and `application/bento+json` type; the `data-bento-transient` /
`data-bento-preview` attributes and `#bento-rt-css` payload id; the
`bento/enc` encryption envelope name; the `localStorage` keys (`bento-lang`,
`bento-theme`, `bento-offline`, `bento-auto-check`, `bento-update-url`,
`bento-sync-url`, `bento-member-*`); the IndexedDB names (`*-autosave`
legacy name, blob cache); `window.__bentoRuntime` and the `window.bento`
dev namespace; the app id / manifest `app` field convention; and the
`.bento.html` filename suffix baked into save/update messages.

**Blocked by:** None (can start immediately — mechanically independent of
tickets 01–08, but must be done before the first real file is saved or
shared).

**Status:** resolved

- [x] The chosen new names (block id, MIME type, envelope name, storage-key
      prefix, filename suffix) are logged in docs/DECISIONS.md before the
      rename is applied
- [x] No `bento` identifier remains in kernel source except deliberate
      historical comments and the license attribution
- [x] Comments that narrate Bento history are kept where they explain a
      decision, rewritten where they'd mislead a Picasso reader
- [x] Typecheck passes across `kernel/` after the rename (tsc 5.6.3)
- [x] The sync relay's deployment names (worker name, `sync.bento.page`
      host, bucket) are explicitly decided: renamed too, or logged in
      docs/DECISIONS.md as deferred until Picasso has its own deployment
- [x] Docs that cite the old identifiers (PLATFORM.md, architecture.md,
      security.md, collab-design.md) are updated in the same pass

## Comments

Done 2026-09-09. Names logged in docs/DECISIONS.md (entry 2026-09-09).
Beyond the mechanical rename: the Bento-only `bento-autosave` IndexedDB
migration was deleted (dead code for Picasso), the `BentoDoc` internal
type alias in crdt.ts became `PicassoDoc` (compile-time only, no wire
bytes), and two deliberate leftovers are flagged in code + DECISIONS.md —
`DEFAULT_SYNC_HOST` still points at Bento's relay (repoint at deployment),
and `update.ts` still embeds Bento's release-signing public key (generate
a Picasso keypair before any first release). Docs updated: PLATFORM.md §4,
kernel/README.md, CLAUDE.md, sync-worker comment; architecture.md,
security.md and collab-design.md cited no old identifiers.
