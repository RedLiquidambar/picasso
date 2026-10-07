# 08: Rewrite the format document to the shipped shape

**What to build:** The format documentation stops describing a model that no
longer exists. It currently shows Tracks nested inside Days, a date and a
label on every Day, a numbered Category whose id is its prefix, and no header
fields, teams or view block — every one of those is now wrong, and the rule in
this repo is that the code wins, so the document must catch up rather than the
reverse.

Rewrite it against what the implementation actually produces: the document
skeleton with `days` and `tracks` at the root, derived dates, the three field
lists, the Category numbering strategies, participant teams, the reshaped
responsibles, and the view block. Keep the parts that are still true — the
invariants, the escaping rule, ids as identity, the additive promise — and
keep it honest about what is draft versus shipped.

Also check the glossary and the platform invariants still agree with the code
after seven tickets of reshaping, and correct them if they drifted.

**Blocked by:** 02, 03, 04, 05, 06, 07.

**Status:** done

- [x] The format document's skeleton matches a document the implementation
      actually produces — verified by generating one, not by reading the code.
- [x] Every concept shipped in tickets 02–07 is described: camp-level Tracks
      with per-Day hiding, derived dates, common activities, the three field
      lists, numbering strategies with anchor and scope, teams, the reshaped
      responsibles, the view block.
- [x] Nothing in it still describes Tracks inside Days, a Day date or label, a
      Category id used as a prefix, or an Activity number field.
- [x] The invariants section still holds and says which parts are frozen.
- [x] The glossary and the platform invariants are consistent with the code.
