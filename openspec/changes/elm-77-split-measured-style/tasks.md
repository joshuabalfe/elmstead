# Tasks

## 1. Palettes

- [x] 1.1 Give the measured palette a `DrawingPalette` (id, fills, covering strength, pigment richness) with `WASH_PALETTE` and `SHADE_PALETTE`; verify `tests/style-effects.test.ts` shows each palette fills every class, keeps fills between the paper and the ink, that Shade keeps to one warm hue and is quieter than Wash

## 2. Effect and pass

- [x] 2.1 Build the effect from a palette, with the palette id in every shader-program key, and make the pigment's richness a uniform; verify Wash and Shade render in their own colours when switched between

## 3. Styles

- [x] 3.1 Rename the id to `drawing-wash`, add `drawing-shade`, accept `?style=measured`, and treat both as one family where the ground line and coverings are decided; verify `tests/view-style.test.ts` and the viewer tests
- [x] 3.2 Update `docs/rendering.md`, `docs/modelling.md` and `docs/architecture.md`

## 4. Check

- [x] 4.1 `npm run typecheck`, `npm run format`, `npm run test:changed`
- [ ] 4.2 Open the pull request with before and after pictures
