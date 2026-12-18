# Tasks

## 1. Follow the stack

- [x] 1.1 Make hover identification name the element each layer draws; a browser test stacks two revisions and hovers an element of each
- [x] 1.2 Make the measure tool snap to every applied layer's geometry; a browser test measures across two layers
- [x] 1.3 Make storey motion and the sun's casters include every applied layer; a browser test stacks two revisions and checks each still works
- [x] 1.4 Keep the constraint labels those of the last applied revision; a browser test shows them drawn when it has constraints and not when it has none (stair-edge lines are dropped: Fragments' tile materials are arrays, so the viewer adds none today)

## 2. No built base

- [x] 2.1 With Existing unbuilt, show one revision whole with radio rows and a status note; a component test covers it

## 3. Finish

- [ ] 3.1 Update `docs/rendering.md` where it lists what comes only from the last applied revision
- [x] 3.2 `npm run test:changed`, `npm run typecheck`, `npm run format`; open the pull request
