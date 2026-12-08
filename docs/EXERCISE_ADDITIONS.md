# Equipment-specific exercise additions

Three additive exercise identities are ready for the pending release:

| Exercise | Group | Required equipment | Logging |
| --- | --- | --- | --- |
| High-to-Low Cable Wood Chop | Core | Cable station and single handle | Stack load once; repetitions per side |
| Cross-Body Cable Triceps Extension | Triceps | High cable pulley and single handle | Stack load once; repetitions per arm |
| Chest-Supported EZ-Bar Row | Back | EZ bar, plates and adjustable incline bench | Total bar load once; matching plates on two sides |

The cross-body extension is the high-pulley triceps variation, distinct from an overhead extension. Each entry includes its own setup, cues, mistakes, aliases and equipment requirements. All 242 prior exercise definitions remain byte-equivalent. Existing routines, entered sets, historical identities and photographs are not rewritten. The additions can be selected from the library/picker and considered by future automatic plans when the saved equipment and training options allow them. No unrelated photo is assigned; dedicated photos remain a separate approval process.

## Verification

Seven focused cases pass: identities/aliases; preservation of all prior definitions; cable plus handle requirements; all EZ-bar-row components and two-sided loading; independent guides and no borrowed images; equipment eligibility/exclusions and muscle-overlap pairing; progression without rewriting entries. The catalog now contains 245 exercises. Static checks pass for 48 browser JavaScript files, 70 shell resources and the existing image hashes.

The available packaged test suite is not fully green: 9 of 13 test files pass on this candidate, including the new exercise file. The unchanged base (`439ebf7d43965759e1ab4fb89e72c06c362de10f`) passes 8 of 12, with the same four files failing: supersets, training, UI and updates. These pre-existing failures were retained; this addition does not claim to resolve them or rerun the separate historical 108-file development suite. No physical phone check is claimed.

This change extends the unmerged pending gym-equipment/history update in draft PR #16. Live publication requires an explicit owner instruction. No paid AI call, credential change, database mutation or user-data migration is involved.
