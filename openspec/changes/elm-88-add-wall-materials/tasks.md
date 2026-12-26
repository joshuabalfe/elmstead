# Tasks

Starting point: the approved look spike's working tree on this branch (schema field, STYLES entries,
writer mapping, helper, plan hatch, viewer patches and palettes, garden model edit). The tasks below
clean it into the real change, fix the one bug it exposed (pattern fills in the wall-top overlay),
give brick its own regular pattern, and land the tests each group owes.

## 1. Schema and palette

- [x] 1.1 Keep the wall `material` enum (`stone | brick | timber`, optional, presentation-only), remove SPIKE markers, regenerate `schema/building.schema.json` with `npm run schema`; unit tests: each material accepted, unknown rejected, omitted unchanged, material beside covering accepted
- [x] 1.2 Keep the three `STYLES` entries appended last with provisional colours; unit tests: each ≥ 0.02 RGB from every other entry, and every pre-existing entry keeps its index

## 2. Writer and helper

- [x] 2.1 `WALL_STYLES` + `wallStyle(w)` in the writer, used by both the flat and pitched wall bodies, SPIKE markers removed; writer tests: stone/timber walls carry their own surface style, a pitched material wall keeps it, an unmarked model's IFC is unchanged
- [x] 2.2 `wall()` accepts `material` and passes it through; helper test: given → set, not given → no field

## 3. Plan rendering

- [x] 3.1 Hatch only on the plan path: `wallFill`/`HATCH_DEFS` used by `renderPlan` (`doors: "swing"`), plain `C.wall` in `renderWallTops` (`doors: "gap"`), no `<defs>` in the overlay; tests: plan SVG references the three patterns, every wall-top overlay fill is a plain colour (no `url(`)
- [x] 3.2 The plan-versus-3D comparison passes with hatched poché: run the existing comparison tests on a model with material walls (hatch strokes skip, charcoal base classifies as wall)

## 4. Viewer

- [x] 4.1 Clean the stone and timber shader patches (SPIKE markers out) and give brick the same rubble shader with warp off and regular running-bond dimensions; verify with headless `style=ifc` screenshots of a stone wall, the timber fence and a brick wall (scratch dir, inspect-the-rendered-output recipe)
- [x] 4.2 Clean the Drawing palettes and the `rubble`/`pales` fill hatches; verify with `style=drawing-wash` and `style=drawing-shade` screenshots (stone rubble, timber upright pales) and a unit assertion that both palettes hatch and poché the three materials
- [x] 4.3 Blueprint flat blue steps for the three materials; verify with a `style=blueprint` screenshot (distinct steps, no pattern)

## 5. Model content

- [x] 5.1 Elmstead garden walls keep their materials and names (stone ×2, timber fence); `npm run all models/elmstead/index.ts` passes: constraints, IFC checks, plans and snapshots regenerated

## 6. Integration

- [x] 6.1 `npm run test:changed` (every group here: 113 files, 2222 tests), `npm run typecheck`, `npm run format` and `npx openspec validate --all` pass
- [x] 6.2 PR evidence: plan PNG, ifc stone close-up, fence in ifc/wash/shade, published on the `pr-evidence` orphan branch and embedded in the PR description with the viewer queries

## 7. Review follow-up: a covering's base on a material wall

- [x] 7.1 `setCoveringColours` records each covering colour's hosts' shared material; `coveringFill` bases on it (generic wall tint when hosts disagree or name none); failing test first, then green, in `tests/wall-material.test.ts`
- [x] 7.2 Before/after evidence in Wash and Shade on a throwaway covered-stone cottage clone (built, pictured, deleted), published on `pr-evidence/pr-271/` and in the PR description

## 8. Review follow-up: the two nits

- [x] 8.1 Blueprint material steps are colours no other class's fill uses (lightness gaps around the wall's blue); unit assertion against every other entry; blueprint screenshot refreshed on `pr-evidence`
- [x] 8.2 `wallsAndOpenings` takes an explicit `hatched` flag (default false, the overlay's safe side); `renderPlan` passes true; behaviour unchanged, existing plan tests green

## Workflow follow-up

- After merge: `openspec-sync-specs` to fold the deltas into `openspec/specs/`, then `openspec-archive-change`.
