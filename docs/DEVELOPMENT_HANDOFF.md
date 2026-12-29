# ZFT Action HUD V14 dev.4 handoff

2026-12-29. Local candidate 14.0.0-dev.4; intended branch develop-v14, parent 722d26defd02cd687c35f26308a514f2d74371d7. V13 0.2.0-dev.5 accepted by owner; exact accepted ZIP SHA256 76fad5f37f01004624197fa690d93dcff845a7f1700414ae9bd074634e640088.

Ported scoped changes by three-way merge against stable V13 0.1.1 and existing V14 dev.3, not wholesale replacement. Verified D&D5e 6.1.1 and 6.1.2 source uses numeric 0/1/2 preparation states and native eligibility/class summaries. Preserved V14 identity, effect classification, hidden source casting and native use protections. Hidden items cannot be edited, even through stale or fabricated controls. No migration or new world/actor storage. V14 native acceptance remains pending.

The build recipe checks both immutable pre-port baselines, original settings, scoped CSS, imports and extracted tests. Archives of prior dev.3 documentation are retained under docs/history. The paired report records the complete archive and source-file inventory. See BUILD-NOTES.md for live tests. No GitHub source write assumed by this local artifact.
