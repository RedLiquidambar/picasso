# 01: Prefactor — split the model into a small directory

**What to build:** Nothing, from a user's perspective: this is a pure move
that makes the next seven tickets readable. The model is today one module
holding the types, the mutation functions and the validator; the reshape adds
header fields, numbering strategies, teams and a view block to it. Split it
first into a small directory — types, mutations, validation — re-exported
behind exactly the same public API, so that every later ticket lands in a
focused module instead of a 1200-line file.

Nothing about the document format, the public function signatures or the
behaviour changes. The existing test suite must pass **untouched**: if a test
needed editing, something moved that shouldn't have.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] The model's public API is unchanged — every exported type and function
      is importable exactly as before, from the same import specifier.
- [x] The existing model test suite passes with **no edits to the tests**.
- [x] The runtime entry, the boot path and the save façade are unchanged.
- [x] Typecheck passes for all three projects; the model half still compiles
      without DOM libs, so the "no DOM, no storage, no kernel" guarantee
      stays compiler-enforced rather than asserted.
- [x] The single-file build still succeeds and the built file still opens.
