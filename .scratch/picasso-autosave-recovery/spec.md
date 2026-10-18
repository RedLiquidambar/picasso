Status: ready-for-agent

# Autosave and recovery: a crash no longer costs an afternoon

Design source: the grilling session of 2026-10-18 (questions 1–20). Continues
note 65 of `.scratch/picasso-editing-foundation/notes.md`, which made this
slice the one immediately after the editor's foundation. Vocabulary follows
`CONTEXT.md`.

## Problem Statement

A leader building a picasso in Picasso can now create, move, resize and delete
activities — hours of work on a board — but none of it exists anywhere until
they press Save. A crash, a closed tab, a dead battery or a reflexive ⌘W
loses the afternoon. The `beforeunload` guard only asks; it cannot bring
anything back. The kernel already carries the machinery for a local safety
net (`kernel/src/autosave.ts`), but nothing in the app uses it.

There is a second, quieter problem. Camps are planned on shared folders: the
same file is saved by several leaders over a week. When somebody has made a
mistake three saves ago, or a colleague has overwritten a Tuesday that was
right, nothing short of the Excel original lets the leader go back. And any
safety net that restores the wrong thing is worse than none: restoring a
stale local copy over a file a colleague saved in the meantime would silently
erase their work.

## Solution

Picasso keeps, in this browser on this computer, a short history of the
planning being edited, and uses that same history as its crash safety net.

While you edit, the newest entry in the history is a *live head*, rewritten
about two seconds after your last change. After ten minutes of editing, or
on Save, the head is frozen into an ordinary version and the next change
starts a new head. Versions are thinned automatically: the five most recent,
then the last state of each day you edited over twelve days, then one per
week for three weeks — twenty at most, about five weeks of reach.

Each version remembers which file content it started from. When a file is
opened, Picasso compares the file with its history:

- if the newest version started from exactly this file content and differs
  from it, there is unsaved work from a previous session: a banner offers
  **Restore** or **Discard**;
- if the file has changed since (a colleague saved it), Picasso offers
  nothing destructive — the stale work is kept in History, and a one-line
  notice says so.

A **History** panel on the left lists the versions, newest first, each with
its date and time and a Restore button. Restoring anything — from the banner
or from History — is one undoable step on top of the current document, so a
mistaken restore is one Ctrl+Z. A button erases the history from this
computer, with a warning, because the history holds the names of real people.

Nothing here ever writes the file: the file changes only when you Save.

## User Stories

1. As a leader editing a picasso, I want my work to be kept on this computer a couple of seconds after each change, so that a crash never costs me more than a few seconds.
2. As a leader whose browser crashed, I want a banner on reopening the file offering my unsaved work, so that I can get back to where I was.
3. As a leader who sees the banner, I want to be told when the recovered work was made, so that I can judge whether it is the work I am thinking of.
4. As a leader who sees the banner, I want the file's own content left on screen until I choose, so that I can compare before deciding.
5. As a leader who sees the banner, I want editing blocked until I choose Restore or Discard, so that I cannot overwrite the offer without meaning to.
6. As a leader choosing Restore, I want the recovered work to arrive as an unsaved change I must still Save, so that the file on disk only changes when I say so.
7. As a leader who restored by mistake, I want Ctrl+Z to put back what was on screen before, so that a restore is never a one-way door.
8. As a leader choosing Discard, I want the rejected work to stay reachable in History, so that discarding is not destroying.
9. As a leader who discarded, I want the banner not to come back on the next opening, so that I am not asked the same question twice.
10. As a leader who saved and closed, I want no banner the next time I open the file, so that a banner always means real lost work.
11. As a leader who edited and then undid everything back to the saved state, I want no banner either, so that a clean document never looks like a crash.
12. As a leader opening a file read-only, I want the recovery banner to appear there too, so that unsaved work is not hidden by the mode I happened to leave the file in.
13. As a leader choosing Restore in read-only mode, I want to land in edit mode, so that the restored work is visibly an edit I can save.
14. As a leader, I want nothing to be written while the document is clean, so that merely reading a planning leaves no trace.
15. As a leader, I want my work flushed immediately when I switch tab or close the page, so that the last two seconds are not lost to the debounce.
16. As a leader, I want the bar to say "backed up in this browser" next to the unsaved indicator only when the backup really was stored, so that Picasso never claims a net that is not there.
17. As a leader on a browser without usable local storage (private browsing, some `file://` contexts), I want Picasso to say nothing about backups, so that I am not given false confidence.
18. As a leader whose colleague saved the shared file after my last session, I want Picasso not to offer my older work over it, so that their changes are never silently erased.
19. As that leader, I want a one-line notice that the file was changed elsewhere and my earlier work is in History, so that I know why there is no banner and where my work went.
20. As that leader, I want my earlier work and the colleague's file both to appear in History, so that I can compare or recover either.
21. As a leader, I want a History button in the bar, so that the safety net is discoverable.
22. As a leader, I want the History panel on the left side, so that it does not cover the board.
23. As a leader, I want versions listed newest first with date and time, so that I can find "Tuesday evening" quickly.
24. As a leader, I want a Restore button on each version, so that going back is one click.
25. As a leader restoring an old version, I want it to arrive as an undoable, unsaved change, so that I can step back out of it.
26. As a leader, I want a version recorded on every successful Save, so that each deliberate checkpoint is kept.
27. As a leader, I want a version recorded at most every ten minutes of continuous editing, so that the history has depth without an entry per keystroke.
28. As a leader, I want identical content never to be recorded twice in a row, so that the list is not padded with copies.
29. As a leader, I want recent history to be fine-grained and old history to be coarse — the last five versions, then one per edited day for twelve days, then one per week for three weeks — so that a day-old state is more valuable than the tenth ten-minute state of this afternoon.
30. As a leader, I want at most twenty versions and nothing older than about five weeks, so that the history stays small and does not accumulate people's names for ever.
31. As a leader, I want days to be counted in my local time, so that "Tuesday's last state" means Tuesday where I am.
32. As a leader, I want a Cancelled save to leave the history untouched, so that nothing is recorded as saved that was not.
33. As a leader, I want one button that erases this planning's history and any backup from this computer, so that I can leave no names behind on a shared machine.
34. As a leader pressing that button, I want a tooltip and a warning popup naming what will be erased, that it is on this computer only, and that the planning file is not touched, so that I cannot press it by accident or misunderstand it.
35. As a leader, I want the button's label to say three things — history, this computer, personal data — so that its effect is clear without opening the popup.
36. As a leader working on two copies of one file that share an identity, I want them to share one history, so that copies stay in step.
37. As a leader on another computer or browser, I want to understand that history is local, so that I am not surprised by an empty list there.
38. As a leader, I want the history never to be written into the planning file, so that the file does not grow with every save and does not carry old names when it is shared.
39. As a maintainer, I want recovery to read the dirty state the store already keeps, so that "is there unsaved work" has one definition in the app.
40. As a maintainer, I want the decision logic free of the DOM and of the clock, so that it can be tested by describing a session.

## Implementation Decisions

**One store, one concept.** The kernel's separate *recovery* store and its API
are removed: a backup and a version are the same thing. The newest entry of
the history is the *live head*; it doubles as the crash backup. The kernel is
not yet shipped in any saved file, so its parameter values and stores are
changed directly — no injected policy, no backward-compatibility layer, no
migration. This is a deliberate exception to the kernel's compatibility rule
and is to be logged in `docs/DECISIONS.md`.

**Kernel retention values.** Maximum twenty versions per document; entries
older than about five weeks (35 days) are pruned at boot. The separate
seven-day backup prune does not exist.

**An entry** carries: the document identity, a timestamp, the title, the
serialized planning, a hash of its own content, and a hash of the file
content it started from (its *base*). Hashes are computed over the planning
with its `modified` stamp left out, because saving re-stamps it.

**The live head.** While the document is dirty, a change rewrites the head
after a debounce of about two seconds. A page-hidden or page-leaving event
flushes it immediately. The head freezes into an ordinary version on Save, or
once ten minutes have passed since the head was started; the next change
after that starts a new head. Nothing is written while the document is clean.

**Recording.** A version is added on every successful Save (not on a
cancelled one) and at most once per ten minutes of continuous editing.
Content identical to the newest entry is not added again.

**Retention** is one pure function applied after each insertion over all
entries for the document: keep the five newest; among older entries keep the
newest of each local calendar day, for twelve days; among older still keep the
newest of each week (Monday to Sunday), for three weeks; delete the rest. At
most 5 + 12 + 3 = 20 entries.

**The boot rule.** On opening a file, compute its content hash and look at the
newest entry for its identity.
- If the entry's base equals the file's hash and its own hash differs: offer
  the banner (Restore / Discard).
- If the entry's own hash equals the file's: nothing to offer.
- If the entry's base differs from the file's (the file changed elsewhere):
  offer nothing destructive. Freeze the stale head as an ordinary version,
  record the file's content as the newest version so both appear in History,
  and show a one-line notice that the file was changed elsewhere and the
  earlier work is in History — only when unsaved work was actually shadowed.
A content hash, not a machine identifier and not a timestamp, decides this:
a machine identifier cannot say whether the file is still the one the edits
began from, and timestamps disagree across machines and are re-stamped on
save.

**Restore and Discard.** Restore (banner or History) loads the chosen entry as
a single undoable step on top of the current document, leaving the store
dirty and, if the document was read-only, switching it to edit mode. The undo
stack is not discarded. Discard records the file's current content as the
newest version, so the newest entry's hash equals the file's and no banner
appears at the next opening; the rejected work stays in History as the
previous entry. Nothing is ever deleted by either choice.

**Banner.** Non-modal, at the top of the board: the time of the recovered
work, Restore, Discard. Editing is unavailable until a choice is made, so the
next autosave cannot overwrite the offer. Shown in read-only mode too.

**"Backed up" indicator.** The bar's unsaved indicator gains "— backed up in
this browser" only when the head write reported that it really stored. When
storage is unavailable, nothing extra is shown.

**History panel.** A button in the bar opens a panel on the left listing
versions newest first with date, time and a Restore button; no preview or diff
in this slice. It also holds the erase button.

**Erase button.** Deletes all versions and any backup of this document's
identity from this computer, after a warning popup. The label says history,
this computer and personal data; the working text is "Erase history and
personal data from this computer" (it may not fit — shorten later, the
meaning stays). It has a tooltip. The popup names what is erased (the history
on this computer, including names of people in past versions), says the
planning file is not touched, and offers Cancel and Erase. All new strings go
through the i18n catalogue.

**Shared identity.** Copies of one file share one history, by design (the
purpose is to keep copies in step). A fresh identity on "save as copy" is
deferred to when a save-as flow exists.

**Encrypted documents** are never snapshotted in plaintext (inherited kernel
rule); history for them is out of scope here.

**Modules.**
- A new pure *history controller* in the app, no DOM, with storage and clock
  injected. It receives events (file opened, document changed, saved,
  discarded, restored, page hidden, time passing) and returns what to write,
  what to delete, whether to offer the banner and what notice to show. It
  owns the debounce and freeze policy, dedupe, the retention function, the
  hash comparisons and the boot rule. It reads dirty state from the store; it
  does not duplicate it.
- The store gains one operation to apply a restored document as a single
  undoable, dirty step.
- The kernel's autosave module is simplified to the single versions store with
  the new retention constants.
- The app shell adapts: banner, History panel, erase button and popup,
  timers, visibility and page-leaving listeners, and the "backed up"
  indicator. It stays a thin translation of the controller's decisions into
  nodes, like the board's DOM adapter.

## Testing Decisions

**One seam: the history controller.** A good test describes a session — a
file is opened, edits happen, time passes, a save happens, the file is opened
again — against a fake storage and a fake clock, and asserts only external
behaviour: which entries exist, whether a banner is offered, what a restore
yields, what the notice says. Retention, the hashes, dedupe, the debounce and
the boot rule are exercised through it, not as separate units, so tests do not
couple to internal helpers.

Cases to cover, at least: crash after edits then reopen offers the banner;
save then reopen offers nothing; undo back to the saved state offers nothing;
file changed elsewhere offers nothing destructive and keeps both states in
History with the notice; Discard then reopen offers nothing and the rejected
work is in History; Restore yields one undoable step; read-only restore enters
edit mode; a clean document writes nothing; page-hidden flushes immediately;
cancelled save records nothing; identical content is not recorded twice;
retention over a long fake timeline yields exactly 5 newest + one per edited
day for 12 days + one per week for 3 weeks, never more than 20, across local
day and week boundaries; storage failure leaves the "backed up" claim off;
erase removes everything for that identity and only that identity.

**Not automatically tested, by decision:** the kernel's IndexedDB code and the
DOM adapter (banner, panel, button, popup, listeners). There is no jsdom in
the runner. They are checked in a browser with `npm run dev`, by hand, as the
previous slices' adapters were — crash by killing the tab, a "colleague's
save" by editing the file between sessions.

**Prior art:** the store and gesture tests (`editing.test.ts`,
`mode.test.ts`, `delete.test.ts`) — black-box over pure modules with fixtures;
the boot test (`boot.test.ts`).

## Out of Scope

- Writing the file in the background (the file changes only on Save).
- A diff or preview of versions; comparing two versions.
- Naming, pinning or annotating versions.
- History for encrypted documents.
- A fresh identity for a copy ("save as"), and any change to how copies share
  a history.
- Syncing history between computers or putting any of it in the file.
- Live collaboration and the clipboard, context menus, inline editor and the
  rest of the editing scope list.
- Warning dialogs about plaintext names beyond the erase button's popup.

## Further Notes

- The kernel's compatibility rule is deliberately set aside for this slice,
  because no Picasso file has yet been saved by a shipped build. Log it in
  `docs/DECISIONS.md` as a dated entry, together with: one store instead of
  two, the live head, the content-hash boot rule (and why not a machine hash or
  timestamp), the retention tiers, and Discard-as-a-version.
- Review `docs/PLATFORM.md` §4 before the change — it describes autosave as
  "latest snapshot + a capped history" and must be updated to the single
  stream.
- The erase button's label may be too long for the bar; shorten when tried in
  the browser. The three ideas — history, this computer, personal data — must
  survive in label, tooltip or popup.
- Work on a new branch from the current one; plain commit messages with no
  trailers (project memory).
