# AGENTS.md

Instructions for coding agents working in this repo.

elmstead is an LLM-editable building model: TypeScript in `models/` → zod-validated JSON → IFC4
→ plan drawings, 3D snapshots and a browser viewer. Start with [docs/](docs/README.md).

## Skills

This repo's skills live in `.agents/skills/<name>/SKILL.md`, whatever agent or harness you are.
Your harness may not load them itself, so before starting a task, list `.agents/skills/` and read
the front matter of each `SKILL.md`. When a skill's description fits the task, read the whole file
and follow it. When the user names a skill (for example `/openspec-propose`), use that one.

Skills for working on a model and its output (the OpenSpec skills are under
[Changes](#changes-openspec)):

| Skill                                                                                            | Use it to                                                                                     |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| [`start-a-new-building-model`](.agents/skills/start-a-new-building-model/SKILL.md)               | start a model of a building that has none: what to ask, from material or from memory          |
| [`edit-an-existing-building-model`](.agents/skills/edit-an-existing-building-model/SKILL.md)     | change the base model, the building as it is: the check, build, render loop and its traps     |
| [`record-model-constraints`](.agents/skills/record-model-constraints/SKILL.md)                   | record a measurement the user gave, or handle a failing constraint                            |
| [`propose-a-model-revision`](.agents/skills/propose-a-model-revision/SKILL.md)                   | write, build and review a proposed alternative (a revision), leaving the base model untouched |
| [`add-support-for-new-element-types`](.agents/skills/add-support-for-new-element-types/SKILL.md) | add an element type or geometry variant, correct in the IFC, plan and viewer                  |
| [`diagnose-a-failing-check`](.agents/skills/diagnose-a-failing-check/SKILL.md)                   | decide whether a failure is the model, a constraint, the pipeline or the environment          |
| [`inspect-the-rendered-output`](.agents/skills/inspect-the-rendered-output/SKILL.md)             | look at the plan, 3D and Diff pictures and any viewer URL state                               |

## Commands

```sh
npm test                           # vitest; needs uv (IfcOpenShell) and the bundled Chromium
npm run test:unit                  # the unit tests: no uv, Chromium or CLI subprocess
npm run test:changed               # unit, plus only the heavy groups the branch's diff can affect
npm run typecheck
npm run format                     # prettier --write
npm run format:check               # prettier --check (CI)
npm run build  models/<model>.ts   # model → JSON → IFC, with round-trip and IfcOpenShell checks
npm run check  models/<model>.ts   # model checks only; writes nothing
npm run render models/<model>.ts   # plan SVG/PNG and 3D PNGs
npm run all    models/<model>.ts   # build, then render if the build passed
npm run watch  models/<model>      # rebuild on save, beside npm run view
npm run view                       # local viewer
npm run mcp:viewer                 # MCP server for the running viewer (docs/mcp.md)
npm run schema                     # regenerate schema/building.schema.json after a schema change
```

When you are developing and `npm run view` is running, prefer the viewer MCP tools
([docs/mcp.md](docs/mcp.md)) for reading viewer state, querying the model, driving the view and
taking canvas pictures, rather than launching headless Chromium; the `inspect-the-rendered-output`
skill covers both.

Run `npm run test:changed`, `npm run typecheck` and `npm run format` before every commit.
`test:changed` runs the unit tests plus only the heavy groups your diff can affect, and every group
when it cannot tell, so read its summary. CI runs every group on every code PR, so a miss is caught
there. `npm run test:unit` is the quick feedback loop while iterating. `npm test` is the full
suite, for when you want it: it spins up a lot of processes in parallel, so ask the user before
running it
([docs/development.md](docs/development.md#running-the-tests-that-a-change-can-affect)).

## Rules

- **Edit models in `models/`.** Change `src/` only when asked to change the pipeline itself.
- **Never edit generated files by hand.** That means `out/` (git-ignored),
  `schema/building.schema.json`, SVG snapshots and IFC. Regenerate them instead. See
  [docs/development.md](docs/development.md#generated-files).
- **When a constraint fails, fix the model, not the constraint.** A constraint is an immovable,
  real measurement, such as the distance from a corner to a window, that edits to other dimensions
  (a room made wider, a wall thickened) must not break. A model's constraints file
  (`constraints.ts` or `<name>.constraints.ts`) holds them.
- **Ask the user before you change, loosen, replace or remove an existing constraint**, in a model
  or in a revision, and say which one and why. That includes a new measurement from the user that
  disagrees with one already recorded: confirm which is right. Add a constraint only when the user
  gives a measurement, with a `note` saying where it came from. See
  [docs/modelling.md](docs/modelling.md#constraints).
- **Keep the schema small.** If a model needs something the schema can't express, propose a
  new element type and agree its shape before adding it. Don't invent one.
- **Ask before running the full test suite.** The test suite spins up a lot of processes in
  parallel and is heavy on the system. Prompt the user for permission before running it; use
  `npm run test:unit` or `npm run test:changed` during development instead.
- **Pin dependency versions exactly.** Check the current release before adding or upgrading one.
- **Format with Prettier.** Run `npm run format` before committing; `npm run format:check` runs in
  CI.
- **Commit at milestones**, in small runnable steps. Push or open PRs only when asked.
- **Show what a pull request changed.** When a PR changes what a model, a revision, the plan
  drawing, the 3D output or the viewer looks like, put a screenshot of it in the PR description:
  the plan PNG, a 3D view, or for a revision its Diff picture, plus a close-up (`camera=`) when
  the change is small. Take it with the `inspect-the-rendered-output` skill, and say which view
  each picture is. Show before and after when that makes the change clearer. Skip it for a PR
  that changes nothing anyone can see, such as docs, tests or types. Don't commit the pictures to
  the branch (`out/` is git-ignored). If you can't attach an image, say so in the description and
  say what you looked at instead.
  - Take viewer pictures with the `inspect-the-rendered-output` skill's recipe, which drives the
    real viewer in headless Chromium and writes the PNG to a scratch directory. Put the query in
    the description, for example `model=example-cottage%40furnished&view=sw&style=ifc&labels=0`;
    for before and after, change only the switch under test, such as `&furnishings=0`.
  - `gh` cannot upload images. Publish them on an orphan evidence branch such as `pr-evidence`,
    outside the PR's history: in a scratch worktree, `git checkout --orphan pr-evidence` (or fetch
    the branch if `origin` has it), `git rm -rf .`, add only `pr-<number>/*.png`, then commit and
    push both with `--no-verify` (the repo hooks fail in an orphan worktree). Remove the worktree
    afterwards.
  - Embed each picture in the description or a comment as
    `![<name>](https://github.com/<org>/<repo>/raw/pr-evidence/pr-<number>/<file>.png)`.

## Changes: OpenSpec

Changes are tracked with [OpenSpec](https://github.com/Fission-AI/OpenSpec), in `openspec/`:

- `openspec/specs/` holds the current behaviour, grouped by capability.
- `openspec/changes/<name>/` holds a change in progress: proposal, delta specs, design and tasks.
- `openspec/changes/archive/` holds completed changes, so the history lives here.

Every change is numbered like a ticket: `elm-<N>-<name>`, for example `elm-2-add-model-constraints`.
To propose one, take N as one more than the highest number already taken, counting:

- the changes on `main`, in `openspec/changes/` and `openspec/changes/archive/`;
- every open pull request, whose title starts `ELM-<N>: ` (`gh pr list --state open`).

Open the pull request, as a draft if it isn't ready, as soon as you take a number, so the next
change sees it. Never reuse or renumber a change. If two changes still end up with the same
number, the one merged second takes the next free number and renames its change. `npm test` fails
on an unnumbered change or a reused number.

Name a branch that works on a change after the change, `elm-<N>-<name>`, so the remote branch
says which spec it is for. Add a suffix when one change needs several branches, for example
`elm-2-add-model-constraints-archive`.

Start the title of a pull request that proposes or implements a change with its number in upper
case, `ELM-<N>: `, for example `ELM-2: Add model constraints`. Start the title of a pull request
with no OpenSpec change with `ELM-X: `, for example `ELM-X: Fix a typo in the docs`.

For anything beyond a small fix or a model tweak, use the skills in `.agents/skills/`:

| Skill                     | Use it to                                           |
| ------------------------- | --------------------------------------------------- |
| `openspec-explore`        | think a problem through before proposing anything   |
| `openspec-propose`        | write a change's proposal, specs, design and tasks  |
| `openspec-update-change`  | revise a change's artifacts                         |
| `openspec-apply-change`   | implement a change's tasks                          |
| `openspec-sync-specs`     | merge a change's delta specs into `openspec/specs/` |
| `openspec-archive-change` | archive a finished change                           |

The CLI is a pinned dev dependency. Where a skill runs `openspec …`, use `npx openspec …`.
`npx openspec validate --all` checks every spec and change.
