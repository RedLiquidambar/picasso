# 08: Les tests qui gardent la fabrique honnête

**What to build:** the two properties a release must have, as tests in the
project's own runner — because a release pipeline's failures are exactly the kind
nobody notices until a file is already on someone's disk. `docs/RELEASING.md`
describes Bento's 470-line « shell-gate » script for the first of these; a test in
`npm test` is the version that actually gets run.

**The shell round-trip.** A document spliced into a built shell must come back
identical: same planning, every field, including fields this build has never heard
of. A shell with a literal `</script>` anywhere outside the document block, or
without the document block at the expected id, must be refused — that is
`PLATFORM.md` §2's contract, and breaking it does not break the build, it bricks
files already saved on someone's disk.

**The manifest.** With a throwaway keypair generated in the test: a correctly
signed payload verifies; a payload altered by one byte is refused; a version equal
to or lower than the running one is refused; a manifest signed for another app is
refused. The signature must be checked over the **exact bytes** of the payload, so
a test that re-serialises before verifying would pass while the real thing failed.

No new dependency, no jsdom — the project's standing arrangement. Prior art: the
format round-trip test and the kernel's save test.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] A planning spliced into a built shell and read back is identical, unknown fields included
- [ ] A shell carrying a literal `</script>` outside the document block is refused
- [ ] A shell with no document block, or the block at the wrong id, is refused
- [ ] A correctly signed manifest verifies against its own public key
- [ ] A payload altered by one byte is refused
- [ ] A version equal to or lower than the running one is refused
- [ ] A manifest signed for another app is refused
- [ ] The signature is verified over the payload's exact bytes
- [ ] The tests run in `npm test` with no new dependency, and `npm run typecheck` passes
