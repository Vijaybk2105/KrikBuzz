# KrikBuzz Live — Final Checklist (`docs/CHECKLIST.md`)

> Note: Problem statement scoring rubric table will be added here if `docs/PROBLEM_STATEMENT.md` is provided.

## Core Requirements
- [ ] All 11 contract routes match the statement/contract exactly, live
- [ ] One shared authoritative match (`demo`); a ball at least every 3 s, looping forever
- [ ] `seq` persisted, strictly increasing, never reset
- [ ] Replay with no gap or duplicate; 50 clients pass on live
- [ ] All delivery types and dismissals correct; invariants pass (1,000 seeded games)
- [ ] Commentary for every ball, never contradicting it, works with AI off
- [ ] One prediction per fan per over, locked correctly, scored once
- [ ] Ask answers from data and refuses the rest
- [ ] Abusive chat returns 422; rate limit returns 429
- [ ] Admin routes return 401 or 403 to others
- [ ] Both themes, mobile (360px), all UI states (loading, empty, error, offline, reconnecting)
- [ ] No secrets in repository or web bundle
- [ ] README: setup, env, architecture, decisions, limits, scaling

## Phase Gates
- [ ] Gate 1: Skeleton deployed; signup and login work on live URL
- [ ] Gate 2: Property test (1,000 games) + local & live 50-client load tests pass
- [ ] Gate 3: All mandatory endpoints pass contract & AI tests live
- [ ] Gate 4: Mobile & theme checks pass; scorecard matches balls
- [ ] Gate 5: Smoke & load pass on live; checklist has evidence in `docs/EVIDENCE.md`
