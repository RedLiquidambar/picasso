# 02: The command table, and the ruban's arithmetic

**Status:** done

**Blocked by:** 01 (the commands it lists must exist)

**What to build:** the slice's spine, and no interface at all. Two pure
modules — or one module with two exports — tested black-box, the way `menu.ts`
is.

**The table** projects *document + editor state* into **groups of commands**,
exactly as `menu.ts` projects the document into menu items: label, icon name,
enabled, the action the shell will run, and the binding that triggers it.
Data, never markup. It is the single source for the ruban, for the context
menus' overlapping entries and for the shortcut sheet (notes 278) — the same
discipline notes 40–53 imposed on the bindings, for the same reason: a sheet
generated from the thing itself cannot drift from it.

The six groups and their contents are the table in the spec. Three entries in
Activité and both in Impression are **dead** here — present, disabled, with a
reason in the tooltip, as the context menu's `Aide` already is. Général and
Activité are **absent** in Lecture, not greyed.

**The arithmetic** decides which groups fold: available width and each group's
natural width in, a fold set out (notes 275, 276). At opening, the fixed
priority — Aide, Impression, Affichage, Activité, Général, Fichier, folding
from the right. Within a session, the group whose buttons were used longest ago
gives way. The row's order never changes; only widths do. Nothing of this is
remembered across a reload.

This is the part of the accordion that can be wrong in a way reading cannot
catch, which is why it is arithmetic in a pure module and not a layout effect.

**Tests**: what each group holds; what is disabled with an empty selection;
what is absent in Lecture; **every binding in the table appears in the
shortcut sheet's projection** — the assertion that makes notes 278 true rather
than aspirational; six groups at a width that fits all, four, and none; the use
order changing which gives way; the order never changing. Prior art:
`menu.test.ts`, `sizes.test.ts`.

## Done when

- [ ] the six groups are emitted as data — label, icon name, enabled, action, binding — with no markup anywhere in the module
- [ ] Général and Activité are **absent** in Lecture (not greyed); the dead entries are present, disabled, with a reason
- [ ] **every binding in the table appears in the shortcut sheet's projection**, asserted by a test
- [ ] the fold set is right at a width fitting all six, four, and none; the opening priority runs Aide → Fichier, folding from the right
- [ ] the within-session use order changes which group gives way; the row's **order never changes**; nothing is persisted across a reload
- [ ] the module compiles under the no-DOM project
- [ ] four typecheck projects, `npm test`, `npm run build` green
