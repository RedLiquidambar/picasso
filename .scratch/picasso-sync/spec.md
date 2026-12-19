# Live synchronisation

**Status:** built (tickets 01–10 in `issues/`, 2026-12-14 to 2026-12-19); decisions 423–540 in `docs/DECISIONS.md`

*The slice that wires the carried-over sync engine to Picasso. It was designed in a
grilling session on 2026-12-06 to 2026-12-13; the review of Bento's changes it builds on
is the « Avant de brancher » section of `docs/collab-design.md` (fifteen points, cited
below as « point N »). No `notes.md` exists yet: the decisions are numbered when they
are written into `docs/DECISIONS.md`, from 422 on. Where this spec and the older
`collab-design.md` disagree, this spec wins and the design document gets amended.*

## Problem Statement

Two leaders working on the same camp picasso cannot work on it at the same time. Today
each holds a copy of the file, edits it alone, and the copies drift apart; reconciling
them means reading both and retyping. Merging two diverged files is a hard problem that
has been postponed, so the only way left to avoid it is to avoid diverging: to see each
other's changes as they happen.

The technical base for that exists and is dormant. The kernel carries Bento's sync
engine (a per-property last-writer-wins CRDT with Lamport clocks), its session layer,
an encrypted transport and a blind relay. None of it has ever run on a Picasso document:
the engine mutates the document in place while Picasso's store holds immutable
snapshots; it understands one list of parent objects while a planning has seven lists of
objects with identifiers; undo restores whole snapshots, which would wipe out other
people's work; and the relay is Bento's, at Bento's address, built around a 30-day log
and signed rooms that a file with no identities does not need.

## Solution

Open a picasso and it is simply *there* for anyone else who opens the same picasso.

On opening, the file silently joins a room that only the file itself can name: the room
and its key are derived from the document's `docId`, so nobody creates anything and two
leaders opening the same file cannot end up in two rooms. At first the app only says
« I am here »; it applies nothing it hears.

When a second person is in the room, each of the two sees a blocking dialog: *another
user has opened the same file as you; do you want to synchronise your changes together?*
Accepting asks for a pseudonym (prefilled with the last one used on this computer) and
joins the room: from then on every change travels to everyone who accepted, and theirs
arrive in the picasso on screen. Declining turns this document into a copy of its own
(a new `docId`, its history kept), so that it can go on being edited, alone, without ever
writing into the room.

Others show on the board. An activity another person has selected carries a ring in their
colour, with their pseudonym in a bubble at its corner; a list shows who is present. If
the wifi drops, editing goes on and a mark in the first row says so; what was done
meanwhile goes out when the connection returns. Undo means *undo what I did*, never what
anyone else did.

A person who opens a picasso alone, within 24 hours of others having edited it in the
room, is told so in the same dialog and offered their changes; accepting replaces the
open document with the room's version, after putting the old one in the history.

The file stays what it always was: readable JSON, no key, no sync state. The relay is
Picasso's own, keeps nothing readable and nothing longer than 24 hours, and records only
daily counters.

## User Stories

*Connecting*

1. As a leader, I want a picasso to join its room by itself when I open it, so that I
   never have to create, name or share a room.
2. As a leader, I want two people opening the same file at the same moment to land in the
   same room, so that nobody ends up alone in a room of their own.
3. As a leader, I want the file to hold no key and no room name, so that the picasso I
   email or print carries nothing secret.
4. As a leader, I want my picasso to keep working fully when the relay is unreachable, so
   that a camp site with no signal never stops me editing.
5. As a leader, I want the app to apply nothing it receives before I have agreed, so that
   a stranger's file cannot rewrite mine by opening.
6. As the project's owner, I want the app to use my own relay and never Bento's, so that a
   camp's picasso does not pass through another project's infrastructure.
7. As a leader who reads a picasso (Lecture), I want the same connection and the same
   offer, so that I can follow a colleague's work live without switching to Édition.

*The offer*

8. As a leader, I want a blocking dialog when another user opens the same file, so that I
   cannot miss that a decision is being asked of me.
9. As a leader, I want that dialog to wait until my current gesture or open card ends, so
   that it does not steal a click or drop a drag.
10. As a leader, I want the dialog to name the other person when they have already
    accepted (« Léa, ouvert à 14 h 02 »), so that I do not accept a stranger by reflex.
11. As a leader, I want the dialog to say only « un autre utilisateur » when the other has
    not yet chosen a pseudonym, so that nothing is invented.
12. As a leader, I want the dialog to close by itself if the other person leaves before I
    answer, so that I am never asked about someone who is gone.
13. As a leader, I want to type a pseudonym when I accept, prefilled with the last one I
    used on this computer, so that it is one keystroke on a normal day and changeable on
    any other.
14. As a leader, I want my pseudonym kept on this computer and never written into the
    file, so that it does not travel with a picasso I pass on.
15. As a leader, I want accepting to make me adopt the state of the room, so that there
    is no merge of two diverged files to reason about.
16. As a leader, I want my version put in the local history before I adopt the room's, so
    that I can get it back and nothing is lost by saying yes.
17. As a leader, I want a message that says « Votre version est dans l'historique » after
    I adopt, so that I know where it went.
18. As a leader, I want nothing to happen when our two documents are identical, so that a
    clean file does not ask me anything for nothing.
19. As a leader, I want declining to make my document a copy with its own identity, so
    that I can keep editing, on my own side, without disturbing the others.
20. As a leader, I want a copy made by declining to keep the history of the file it came
    from, so that I do not lose the timeline of work I am continuing.
21. As a leader, I want a message that says « Ce document devient une copie » when I
    decline, so that the change of identity is not a surprise.
22. As a leader, I want to be asked once per arrival of a person, not at every heartbeat,
    so that the dialog does not nag.
23. As a leader, I want three people in a room to synchronise as the ones who accepted,
    so that one person's refusal does not break the other two.
24. As a leader, I want two tabs of mine on the same file to be treated like two people,
    so that nothing special has to be understood about my own machine.

*Catching up*

25. As a leader, I want to be told when the room holds changes from the last 24 hours
    that my file does not have, so that I do not start from a stale picasso without
    knowing.
26. As a leader, I want that to be the same dialog as the live offer with a different
    text, so that I learn one thing, not two.
27. As a leader, I want the dialog to say that a picasso with the same identity was edited
    by others in the last 24 hours and that my version does not match, and to offer to
    download their changes, so that I know what accepting means.
28. As a leader, I want no dialog when the room's version and mine hold the same content,
    so that being up to date is silent.
29. As a leader, I want the comparison to ignore the « modified » stamp, so that two
    identical plannings saved at different times are not reported as different.
30. As a leader, I want what the relay keeps to disappear 24 hours after the last person
    left, so that nothing of mine lingers on a server.
31. As a leader, I want a room in daily use to stay alive, with its journal bounded, so
    that regular use never loses its history to the clock.

*Editing together*

32. As a leader, I want the changes my colleague makes to appear on my board as they are
    made, so that we are never working on different pictures.
33. As a leader, I want my own changes to reach my colleague without any action, so that
    there is nothing to send.
34. As a leader, I want two simultaneous edits of *different* things to both survive, so
    that working in parallel costs nothing.
35. As a leader, I want two simultaneous edits of the *same* property to resolve the same
    way on every screen, so that we never look at two different plannings.
36. As a leader, I want moving an activity and resizing it at the same time to give one
    of the two whole gestures, never half of each, so that nobody ends up with an
    activity that no one made.
37. As a leader, I want two people ticking different Responsibles on one activity at the
    same moment to cost one of the two ticks at worst, so that the rule is simple and
    known.
38. As a leader, I want two people adding a Category, a Responsible, a Team, a Track or a
    Day at the same moment to keep both, so that parallel work on the lists is safe.
39. As a leader, I want an activity added on a Track or Day that someone deletes at the
    same moment to disappear with it, so that no orphan is left on the board.
40. As a leader, I want that disappearance to be silent, so that the board does not fill
    with messages about other people's decisions.
41. As a leader, I want a Category deleted by someone while an activity of mine references
    it to behave exactly as it does when I delete one myself, so that there is one rule.
42. As a leader, I want the board to stay valid after any remote change, so that the
    picasso I save is always one the app can open.
43. As a leader, I want repairs of invalid states to give the same result on every screen,
    so that two repairs do not create two of the same thing.
44. As a leader, I want a gesture of mine to be cancelled if the activity I hold is
    deleted by someone else, so that I never write into something that no longer exists.
45. As a leader, I want an open card to stay open with a warning if its activity changed
    or went away under it, so that I do not lose what I was typing.
46. As a leader, I want my selection and my cursor to follow things by identity when
    others edit around them, so that they never jump.
47. As a leader, I want adding a Day at the front or changing the start date to stay
    allowed while others are present, so that nothing is blocked; and if dates end up
    shifted, I want to fix it by undoing or by resetting the start date.
48. As a leader, I want the layout of my blocs on screen to stay mine, so that
    rearranging my panels does not move my colleague's.
49. As a leader, I want the camp's content and the paper settings to be shared, so that
    we print the same thing.
50. As a leader, I want my zoom, my theme and my mode to stay on my computer, as they
    already do, so that nothing about how I look at the board is imposed on anyone.

*Undo*

51. As a leader, I want Ctrl+Z to undo what I did and nothing anyone else did, so that I
    can rely on it with others present.
52. As a leader, I want Ctrl+Z, when someone has since changed the same property, to leave
    that property as theirs and say so in the message area, so that I understand why
    nothing moved.
53. As a leader, I want undoing the creation of an activity that others have edited since
    to delete it, so that undo stays what it says.
54. As a leader, I want Ctrl+Y to follow the same rule, so that redo is no surprise.
55. As a leader, I want undo to behave exactly as it does today when I am alone, so that
    nothing I know changes.
56. As a leader, I want two people pressing Ctrl+Z at about the same time not to undo each
    other's work, so that undo is safe to use while others are working.

*Seeing each other*

57. As a leader, I want an activity another person has selected to show a ring in their
    colour, so that I see what they are touching.
58. As a leader, I want their pseudonym in a bubble at a corner of the ring, so that I
    know who it is.
59. As a leader, I want a many-activity selection of theirs to carry its bubble on the
    first activity only, in reading order, so that a lasso does not cover the board.
60. As a leader, I want bubbles of two people on the same activity to stack, so that both
    stay readable.
61. As a leader, I want no blinking, so that a remote change is visible as itself and not
    as noise.
62. As a leader, I want a list of who is present with their colours, so that I know who
    is in the room.
63. As a leader, I want a person whose tab is in the background to be shown dimmed, not
    gone, so that a colleague reading another window does not seem to have left.
64. As a leader, I want nothing of a colleague's drag in progress to move on my board
    until they drop, so that the board never shows a half-gesture.

*Saving*

65. As a leader, I want any participant to be able to save, so that the file on my disk
    is mine to keep up to date.
66. As a leader, I want a change from someone else to mark my file as unsaved, so that I
    am warned before closing a picasso whose disk copy is behind.
67. As a leader, I want an edit made while my file is being written to stay unsaved
    afterwards, even when remote changes arrive at the same time, so that nothing is
    reported saved that is not.
68. As a leader, I want the « file changed on disk » dialog not to appear when the file
    that changed holds exactly what is on my screen, so that a colleague saving on a
    shared drive does not alarm me.
69. As a leader, I want that dialog to keep working as before when the file changed to
    something else, so that I still never overwrite another program's work.

*Connection and versions*

70. As a leader, I want a mark in the first row saying « Déconnecté — vos modifications
    partiront au retour » when the connection drops, so that I know what is happening.
71. As a leader, I want editing to continue during a drop, so that a bad connection never
    freezes me.
72. As a leader, I want what I did during a drop to go out and merge by the same rules
    when the connection returns, so that there is nothing to redo.
73. As a leader, I want what has not gone out to still be in my saved file and my local
    history if I close the page first, so that a drop never costs work.
74. As a leader, I want two people whose picasso files are in different formats not to
    synchronise, with a message to update, so that two versions never write into one room.
75. As a leader, I want that refusal decided before anything is exchanged, so that nothing
    of a newer format reaches an older app.

*Privacy and operation*

76. As the owner of the relay, I want it to see only a hashed room name and ciphertext, so
    that what it holds is of no use to me or to anyone who takes it.
77. As the owner of the relay, I want daily counters of rooms opened, simultaneous people
    at the peak and the number of people per room, so that I can tell whether
    collaboration is used.
78. As the owner of the relay, I want those counters to hold no file identifier, no
    address and no pseudonym, so that statistics are not a surveillance tool.
79. As the owner of the relay, I want logging switched off on my Worker, so that I keep
    nothing beyond the counters.
80. As a leader, I want the About box to say that Picasso contacts an encrypted relay, so
    that nothing is hidden.
81. As a leader, I want an unreachable relay to be a mark in the first row and never an
    error dialog, so that it never gets in the way.
82. As the project's maintainer, I want a convergence test that runs several replicas
    through random concurrent edits, undos, drops and reconnections, so that a
    regression in the merge shows up before a camp does.
83. As the project's maintainer, I want that test to check that every snapshot of every
    undo stack is a valid planning, so that no remote change can poison undo.
84. As the project's maintainer, I want a test that fails if a `docId` ever leaves the
    machine other than as a hash, so that the room's secrecy cannot erode quietly.

## Implementation Decisions

**Rooms and keys.**
- The room name is a one-way hash of the `docId` under one domain label; the encryption
  key is a hash of the `docId` under another. The relay sees the first and never the
  second. The `docId` is a random UUID (122 bits); guessing one is out of reach, so the
  file *is* the capability, as it has been for the file-as-invitation model all along.
- Derived rooms use the relay's unsigned path. There are no owner keys, no writer
  signatures and no roles: anyone who holds the file can read and write.
- There is no room creation step, no « Share » command and no consent screen. The
  connection is automatic on every open, and there is no off switch. This **reverses**
  the PLATFORM §5 line that sync stays dormant until sharing is enabled, and the
  principle « nothing over the network without explicit action »; both go into
  `DECISIONS.md` with the reason (transparency for the leaders, usage statistics for the
  owner).
- What the file does not carry: no `collab` section, no keys, no engine state (the
  current stamping of sync state into the saved document stops). A document that still
  has a legacy `collab` section is left alone. The history already never writes it.
- Forgetting a person (renewing keys with a random room recorded in the file) is
  **not** in this slice. Anyone who has ever held the file or a copy of it can join its
  room; the documentation says so.

**The offer, and who is in sync.**
- Presence runs from the moment of opening; documents are applied only after the person
  has accepted. The group that is synchronised is the set of people who accepted.
- One blocking dialog, two texts: *someone else is present* and *the room holds the last
  24 hours of others' changes your file does not have*. It is raised when the current
  gesture or open card ends, closes if the other leaves, and is asked once per arrival.
- Accept: ask for a pseudonym (prefilled, kept per computer, never in the file); put the
  open document in the local history; adopt the room's state; say where the old version
  went. If the two contents are equal (the « modified » stamp ignored), nothing is
  asked or done.
- Decline: the document becomes a copy — a new `docId`, leaves the room, the history
  entries are **copied** (not moved: two tabs of the same machine may share the old
  identity) to the new identity. The existing « Éditer une copie » flow is reused where
  it fits. A message says what happened.
- Format versions are carried in presence; a mismatch refuses synchronisation before any
  document moves, with a message to update. Where a format upgrade changes identifiers
  or lists, the room is not a place to find that out (point 15 is moot with no stored
  engine state, and this check is its replacement).
- Catch-up is decided by replaying the room's journal onto a copy and comparing content
  with the open document.

**The adapter between the engine and the store.**
- The engine mutates in place; the store never lets an instantiated snapshot change.
  The adapter copies before applying and puts the result in the store as a new current
  state that is not an undo entry. The store's own contract and its tests are kept (point
  1).
- The planning's seven lists of objects with identifiers (activities, annotations, Days,
  Tracks, Categories, Responsibles, Teams) and the lists of field definitions are
  declared to the engine as tables keyed by identifier, **on the wire only**: the file
  and the memory keep their arrays (point 3). Nothing may depend on the order of an array
  (to be audited, notably the tie-break of two activities at the same time and the
  reading order of Ctrl+Enter).
- An activity's geometry (Day, Track, start, end) travels as one value, so a move and a
  resize cannot be half merged (point 4). The lists of Responsibles and Teams on an
  activity stay whole values: concurrent ticks may cost one; this is documented.
- Deletion beats a concurrent edit, as the engine does. After every remote batch the
  planning is validated and repaired (point 5): an activity left on a deleted Track or
  Day is removed, silently; a deleted Category follows the local deletion rule. Repairs
  are deterministic: any identifier a repair creates is derived from content, never
  random.
- Start date and Days at the front: nothing is blocked; the user can undo or reset the
  start date (point 7).
- What is synced is everything at the top level of the document except the layout of the
  blocs; the paper and printing settings are synced (point 8). The mode, the zoom and the
  theme are already outside the file.
- A remote batch while a gesture, a card, a cell or a note is open is applied anyway; a
  gesture whose subject vanished is cancelled, a card stays open with a warning, nothing
  is ever written into an object that no longer exists; selection and cursor re-attach by
  identifier (point 9).
- `markSaved` stops searching the undo stack by identity. A monotonic revision counter,
  advanced by every local mutation and every remote application, decides whether the
  document that was sent is still the current one. A remote change marks the document
  unsaved in every mode (point 6).

**Undo by rebasing the stacks.**
- Each person's stack of snapshots is local and never sent. When a remote batch is
  applied to the current document, the values that the current document *actually
  adopted* are written into every snapshot of the past and future stacks, where the node
  exists; remote creations are added to all of them, remote deletions removed from all.
  No conflict rule is replayed on a snapshot; the result is copied.
- An undo is then an ordinary edit: the adapter diffs the restored snapshot against the
  current document and sends the result like any other change. A property someone else
  has since changed is, by construction, already equal in the snapshot, so the undo
  leaves it alone, and a message says so. The creation of an activity others have edited
  since is undone by deleting it, with their work.
- Alone, nothing is rebased, the snapshots are the same objects as today and the
  existing undo tests pass unchanged.

**Saving and the disk guard.**
- Any participant may save. A saved file holds the document and nothing of the sync.
- The « file changed on disk » guard treats a changed file whose content equals the
  document on screen (the « modified » stamp ignored) as the new baseline, with no
  dialog; in every other case the existing dialog applies unchanged. (This replaces
  point 10's « superset of our sync state », which presumed state stored in the file.)

**Presence on the board.**
- The presence payload already carries a name, a colour, the selected identifiers, the
  one being edited and an « away » flag; the new work is the rendering and the choice of
  the colour (a hash of the session's identifier, with a shift on collision). A ring in
  the person's colour on each selected box, the pseudonym in a bubble on one corner of
  the first box of the selection in reading order, stacked when several people are on
  one box; a list of the people present; a dimmed mark for « away »; nothing blinks.
- Only committed changes travel. A gesture in progress is not seen by others before the
  drop.
- A mark in the first row for « Déconnecté — vos modifications partiront au retour ».

**The relay.**
- Picasso's own, at its own address, set as the default host; Bento's is never a
  default. The developer override stays readable only from a real origin.
- It keeps the encrypted journal and the latest encrypted snapshot for **24 hours after
  the last connection**; every connection pushes the expiry back; a per-room byte
  ceiling bounds the journal, snapshots superseding the operations they cover.
- Daily aggregate counters: rooms opened, peak simultaneous people, the number of people
  per room (to see whether collaboration is used), and volume. No file identifier, no
  address, no pseudonym. Logging is switched off on the Worker; Cloudflare itself still
  sees addresses at its edge, which is a limit of the platform and is documented.
- It is built and tried locally (`wrangler dev`) first and deployed last.

**Documents to write or amend.** `DECISIONS.md` (the two reversals above, the pure file,
the ephemeral relay, the undo rebasing, the single dialog); `PLATFORM.md` §5; `security.md`
(the file as capability, who can read a room, what the relay and Cloudflare see);
`collab-design.md` (points 2, 3, 8, 10, 12, 13, 15 resolved or moot; the « Avant de
brancher » section gets a pointer here); the About box text; `CLAUDE.md` status.

## Testing Decisions

A good test here drives behaviour from outside and checks what a person would see: the
document, the undo result, the dialog that is offered, the counters. It does not look at
the engine's registers, the order of frames or the shape of the wire.

**Seam 1 — a room of replicas.** The one main seam. N replicas in memory, each with a
real store, the real session and the real adapter, connected by a fake transport that
can delay, reorder, duplicate and cut frames. They are driven by the same mutations as
the editor (move, resize, create, delete, tick a Responsible, edit a list), by undo and
redo, by drops and returns of the connection, and by the arrival of another replica. It
checks:
- convergence of every replica, whatever the interleaving;
- `validatePlanning` true at every replica and in every snapshot of every undo stack;
- undo undoes only its author's work, and does nothing to a property changed since;
- a document saved from a replica has no sync state and no key;
- `markSaved` stays right under remote edits (the revision counter);
- two format versions do not synchronise, and nothing is exchanged;
- for the dialog: given presence, accepted or not, equal or different content, 24-hour
  journal or none, the right offer (or none) is produced; accepting puts the old version
  in the history; declining yields a copy with a new identity and the history copied;
- the disk guard accepts a changed file equal to the document on screen and refuses any
  other as before;
- the `docId` appears nowhere in what leaves the machine but as a hash.
Randomised sequences run with a fixed seed so a failure replays.

**Seam 2 — the relay with an in-memory store.** One module, no network: the 24-hour
retention and its renewal on each connection, the byte ceiling and the superseding
snapshots, the unsigned room path, and the counters (including that they hold nothing
identifying).

**Not tested automatically:** the rings, the bubbles, the dialog, the presence list and
the disconnection mark (they live in the DOM adapter), and the deployed relay. They get a
browser pass by hand — two tabs, then two browsers — which is Julien's, as for every
adapter slice.

**Prior art.** The store, history and editing tests (fake storage, clocks, a store driven
black-box); the kernel's disk-change tests (a faked file handle and clock); the
`npm test` runner that already reaches the kernel's tests; and Bento's convergence sieve
(not in this repository, to be written on a `PlanningDoc`). The existing undo tests that
assert the document is the same object after Ctrl+Z are the guard for « alone, nothing
changes ».

## Out of Scope

- **Merging two diverged files.** Postponed, not abandoned. Nothing here may make it
  impossible; its machinery (the fork snapshot exchange) stays dormant.
- **Identity, accounts, roles, read-only copies, verified names.** A pseudonym is a
  declaration, not a proof.
- **Renewing keys and removing a person from a room.** A known limit, documented.
- **Offline asynchronous work beyond the 24-hour journal.**
- **An off switch for the connection**, a per-machine consent, a « Share » command.
- **Seeing a colleague's gesture in progress.**
- **Images and the blob transport** (the document holds none).
- **Phone mode** and the **activity library**.
- **Persisting sync state in the file.**
- **Writing the tickets.** They are cut in a separate step from this spec.

## Further Notes

- **Where the relay's code lives.** The relay is Bento's code, MIT-licensed and already
  public (the Bento repository is readable anonymously and holds it); this repository is
  public too, and the relay sits in it. Its design does not rely on its code being secret
  — it is blind by construction, and being auditable is part of the argument to the
  people whose plannings pass through it. What must stay private is the deployment: the
  Cloudflare account, tokens and routes, kept as Worker secrets and out of the repository.
  A public repository has no private branches; if Julien still wants the relay's source
  private, the way is a **separate private repository** for it, and Seam 2 moves there.
  *This is the one decision of the session left open.*
- **Derived in writing this spec, not asked:** the disk guard's replacement rule
  (changed-file-equals-screen); the engine state no longer living in the file, which
  retires several points of the review (12, 13 and 15 as stated); the dialog being shown
  in Lecture too; the first-box-only bubble.
- The two open consequences of the pure file worth remembering: a person who opens a file
  alone within 24 hours of a colleague leaving *will* be offered their changes, and
  afterwards the room is empty and the file on disk is the only memory.
- Order of work suggested by the review, still right: the document-shape and undo
  decisions before anything else; the convergence test before the first line that changes
  the engine; two tabs with no server before the relay; the relay last.
- Julien's own browser pass: the dialog, both texts; the rings and bubbles with two
  browsers; a drop and a return of the connection; undo with a colleague working; the
  disk dialog after a colleague saves.
