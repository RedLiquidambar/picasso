# 10: Relay hosting, and going live

**Parent:** `../spec.md`

**What to build:** nothing by an agent alone. Decide, with Julien, where and how Picasso's relay is hosted, then put it there. Julien expects to discuss the options with the agent first (a Cloudflare Worker and Durable Object as built, its cost and limits, other hosts, the address and its permanence, secrets and deployment, what Cloudflare still sees, the daily counters' storage); the decisions are logged, and only then is the relay deployed and the default host set to it. The slice is closed in the docs once it is live.

**Blocked by:** 06, 09

**Status:** done: Cloudflare, workers.dev address (custom domain to come); the two-machine trial, a drop and the 24-hour catch-up are Julien's

- [ ] The hosting options are laid out and one is chosen, with the reasons, in `DECISIONS.md`
- [ ] The relay is deployed with its secrets outside the repository, logging off, and the counters recording
- [ ] The default host in the app points to it and a real trial with two browsers on two machines succeeds, including a drop, a return and the 24-hour catch-up
- [ ] `RELEASING.md` has the deployment steps
- [ ] `CLAUDE.md` records the slice as built; the « Avant de brancher » section of `collab-design.md` is marked resolved with pointers to the entries that resolved each point
