# Hosted chat MVP: design

Date: 2026-12-01. Status: draft, from a brainstorming session.

> **Scope: this is the design for the MVP** (phase 1): a password-protected demo, on one server,
> to prove the chat-plus-viewer UX. Several choices below (a prompt-led guardrail, a shared
> password, best-effort limits on what the agent may edit) are deliberate MVP shortcuts, each marked, and are
> revisited in later phases (see [Phases](#phases)). It is not the design for a production
> service.

## Intent

Today elmstead is driven from a laptop: the owner talks to a coding agent (Claude Code, Qwen or
another LLM) running locally, the agent edits the TypeScript in `models/` on a git branch, and the
owner looks at the result with the CLI and `npm run view`.

We want the same thing hosted: a **homeowner** opens a browser, gives a chat bot a link to their
house (an estate agent listing, a floor plan, photos), watches a model of it appear, and then
sketches an extension or remodel by talking ("what if the kitchen went 3 m into the yard?").

The aim of the first phase is to **build and demo the UX**, not to scale it. It must prove that a
non-technical person can go from a listing to a viewable idea for their home through chat alone.

The thing that makes elmstead work for an LLM today is that it writes structured TypeScript and
every edit is checked: zod parsing, `npm run check` (ids, opening fit, outlines, constraints) and
`build` (IFC round-trip, IfcOpenShell). The hosted version must keep that loop, and the LLM's
control over the model, intact.

## MVP goals

- A homeowner can start a session in the browser, paste links or upload images of their house, and
  get a base model built through chat, with progress visible while the agent works.
- They can then ask for changes, which become a **revision** of that model
  (`models/<home>/revisions/<idea>`), and see the house as it is, their idea, and the Diff between
  them in the existing viewer beside the chat.
- The LLM still writes TypeScript in a git clone of the repo and runs the same `check` / `build` / `render`
  loop, with the same `AGENTS.md`, skills and constraint rules.
- Each session works on its own **new branch of the repo**, which outlives the session.
- The LLM provider is configuration, not code: the owner's choice of backend now (Claude, Qwen,
  others), and a path to a user supplying their own API key (BYOK) later.

## Non-goals for the MVP

- Accounts, sign-up, billing, or long-term storage and retrieval of a homeowner's projects beyond
  the branch existing on the server.
- Scaling beyond a handful of concurrent sessions on one server.
- BYOK in the UI. The design must not block it, but the MVP does not build it.
- Our own agent loop (that is phase 2, below).
- Automatic merging or pushing of session branches.

## Anti-goals

- **Turning the LLM into a form-filler.** Domain-verb tools over the JSON (`add_wall`,
  `move_window`) would validate but lose derivation: a room made wider would not move its door, and
  models would decay into hard-coded numbers. The LLM keeps writing TypeScript.
- **Running homeowner-steered code on the host.** Anything the agent runs, fetches or writes
  happens inside the session's sandbox.
- **Showing a homeowner TypeScript, stack traces, check output or git.** They see chat, the plan,
  the 3D view and plain-language questions.
- **Quietly changing a measurement the homeowner gave.** The "ask before you change a
  constraint" rule holds, as it does in `AGENTS.md`.

## Constraints

- The pipeline needs Node ≥ 22, `uv` (IfcOpenShell validation) and the bundled Chromium (3D
  snapshots). The sandbox image must carry all three.
- `npm run check` on `models/elmstead` takes about 5 s, so it fits in an agent turn.
- The viewer already serves whatever is in `ELMSTEAD_OUT_DIR`, takes `?model=` and `?diff=1`, and
  in dev mode (`npm run view`) pushes a reload when an IFC is rebuilt (`src/frontend/vite/plugin.ts`).
- Repo rules apply to the agent unchanged: edit only `models/`, never generated files, never
  change `src/` in a session, pin dependency versions exactly.
- A listing's images are not the homeowner's to redistribute: they are never committed (as the
  `start-a-new-building-model` skill already says).
- Session branches may hold a homeowner's address and room sizes, so they stay on the server by
  default.

## Approaches considered

**A. An existing coding agent in the sandbox (chosen for the MVP).** Each session is a container
with its own clone of the repo and the pipeline toolchain, running OpenCode, an open-source,
provider-agnostic CLI coding agent, in headless mode (`opencode serve`: an HTTP server with an
OpenAPI spec, a generated JS SDK, and basic auth via `OPENCODE_SERVER_PASSWORD`). Our web app drives
it through the SDK and streams its events into the chat. The agent reads `AGENTS.md` and the
skills and writes TypeScript exactly as locally. Fastest to a demo; provider and BYOK are
configuration. Trade-off: we don't own the agent loop, so friendly progress and guardrails are
built by interpreting its event stream and permission prompts, and we depend on a third-party
agent's behaviour and API (pinned to an exact version).

**B. Our own agent loop with the pipeline as tools (phase 2).** A thin loop on a
provider-agnostic library, with generic file tools (read, edit, write in the clone) plus the
pipeline as structured tools (`check`, `build`, `render` returning issues by element id and the
plan PNG), executed in the sandbox. The LLM still writes TypeScript with full control; guardrails
(constraint edits need confirmation) are enforced in code; we own the UX and BYOK. These tools
could be exposed as an MCP server, which is a wiring detail: control is lost only with domain-verb
tools, not with MCP. Costs more up front, and the skills' prompts must be carried over.

**Ruled out: domain-verb edits over the JSON.** Checkable, but see the first anti-goal.

**Chosen:** A for the MVP, then B once we know which guardrails and progress messages matter.
The sandbox image, session/branch/clone lifecycle and viewer wiring carry over from A to B
unchanged; only the thing inside the container that talks to the LLM is replaced.

## The MVP design

### Pieces

```
browser ──► web app (chat UI + viewer frame) ──► session manager (host)
                                                    │ creates / stops
                                                    ▼
                                       session container (one per session)
                                         ├─ its own git clone, on session/<id>-<home>
                                         ├─ opencode serve  (agent, talks to the LLM provider)
                                         ├─ vite viewer     (--host, live reload, clone's out/)
                                         ├─ /uploads        (homeowner's files, never committed)
                                         └─ node_modules, uv cache, Chromium: baked into the image
```

- **Web app.** A chat pane and the existing viewer side by side, with a toggle for _As it is_ /
  _Your idea_ / _Diff_ that sets the viewer's `?model=` and `?diff=1`. A status line under the
  viewer shows "checks pass · N measurements kept" from the latest build.
- **Session manager (host).** Starts a container per session, creates the clone and branch,
  proxies the browser to that container's agent API and viewer, and stops the container when the
  session ends. It never runs model code itself.
- **Session container.** One image with the repo's toolchain and OpenCode. Outbound network is
  limited to the configured LLM provider and plain HTTP(S) fetches of the public web (for
  listings); no route to the host or internal network.
- **The image carries the dependencies.** A session's clone has no `node_modules` of its own
  (`node_modules/` is git-ignored; local worktrees only work today because Node finds the main
  checkout's copy in a parent folder). The image runs `npm ci` on Linux at build time (native
  packages such as resvg are per-platform, so a macOS copy will not run), pre-fetches the uv cache
  for `validator/validate.py` (the container's network is restricted), and includes Chromium's
  system libraries. Each session's clone sits inside the folder that holds the image's
  `node_modules`, or links to it, so it resolves the same way local worktrees do. The image is
  rebuilt when `package.json`, `package-lock.json` or the validator's lockfile change on `main`.
- **The viewer in the container** runs the Vite dev server (live reload exists only there, not
  in preview), bound to `0.0.0.0`, without `--open`, with `ELMSTEAD_OUT_DIR` set to the clone's
  `out/`, and with the proxy's host name allowed (Vite rejects unknown `Host` headers). The proxy
  must pass websockets through for the reload. Allowing the host needs a small change to
  `src/frontend/vite/vite.config.ts` (see Changes to `src/`).

### Sessions and branches

- A new session gets **its own clone** of the host repo (`git clone --local`, which takes about a
  second and hard-links the object store, so it costs almost no disk), on a new branch
  `session/<short-id>-<home-slug>` from `main`. The clone, its `.git` included, belongs to the
  container; the host's `.git` is never mounted into it. _(Decided by the owner, after review.)_
- **Why not worktrees:** a worktree's `.git` is an absolute-path pointer into the host's `.git`,
  so it only works if the container mounts the host repo writable at the same paths. Then the
  agent can write the host's git config and hooks (`core.fsmonitor`, `post-checkout`, …), which
  run on the host the next time the host runs git, and every session can read every other
  session's branches. A clone removes all three problems.
- Branching from `main` means every session includes the repo's **existing models**
  (`elmstead`, `williamson-street`, `examples/`). They stay in, for the MVP: the agent can use them
  as references and they double as sample houses in the viewer's model list. _(Decided by the
  owner. Revisit before strangers use it, since they are real houses.)_
- The agent commits at milestones, as `AGENTS.md` already says, so each meaningful step is a
  commit. "Undo that" is a revert; the Diff view can compare the base model with the revision.
- **Keeping the branch.** After each agent turn and when the session ends, the host fetches the
  session branch from the clone into its own repo
  (`git fetch <clone> session/<id>-<home>:session/<id>-<home>`). Fetching runs none of the
  clone's hooks or config, so nothing the agent wrote executes on the host. The branch is then a
  new branch of the main repo, as it is locally today.
- Ending a session removes the container and its clone, **not the branch**. Reopening a session
  clones again, checks that branch out and starts a new container.
- OpenCode's own data directory (chat history and session state) is kept per session outside the
  container, so reopening resumes the chat where it left off. Session ids are unguessable and act
  as the link to the session. _(Agreed with the owner.)_
- Nothing is pushed automatically. An admin action, "push this session", pushes a branch to the
  remote. Nothing merges to `main` automatically.

### The homeowner's flow

1. **Start.** "Paste a link to your house's listing, or upload a floor plan or photos."
2. **Intake.** The agent follows `start-a-new-building-model`: fetches the link and its floorplan
   from inside the container, says what it got and didn't, marks traced numbers provisional, and
   asks only about the gaps (wall thickness, floor levels, window sizes, which source wins).
   Uploads land in a per-session folder on the host, mounted into the container at `/uploads`
   (outside the clone), so the agent can read them and they are never committed.
3. **Progress.** While the agent works, the chat shows short plain-language steps derived from the
   agent's events ("Read the floorplan", "Drawing the ground floor", "Checking it fits"), and the
   viewer reloads after every build the agent runs. A build writes the whole model; the house
   appears storey by storey only because the skill has the agent build after each step.
4. **Measurements.** When the homeowner gives a measured dimension, it is recorded as a constraint
   (`record-model-constraints`). If a later change would break one, the agent asks in plain words.
5. **Ideas.** "What if…" requests become a revision (`propose-a-model-revision`); the viewer
   toggle switches to _Your idea_ and _Diff_. The web app finds the revision's name in the
   viewer's `/models.json`, where revisions appear as `<model>@<revision>`; `?diff=1` only has
   an effect on a revision.

### Keeping the homeowner away from the machinery

- The agent's system prompt (an addition for hosted sessions, beside `AGENTS.md`) says the user
  is a homeowner: never show code, file paths, check output or git; translate a failing check into
  a fix or a plain question; never ask the user to run a command.
- The chat shows the agent's messages and the derived progress steps, not its tool calls. An
  admin/debug view of the raw event stream exists for the owner.
- **The homeowner changes models only, never the source.** OpenCode's permissions let the agent
  edit `models/` and run `npm run *` and `git` without asking; edits outside `models/` are denied.
  That is a best-effort rule in the MVP (the agent has a shell); enforcing it properly is later
  work. _(Agreed with the owner.)_
- **Measurements guardrail (MVP).** The hosted prompt tells the agent to ask the homeowner
  before changing, loosening or removing a recorded constraint, as `AGENTS.md` does. After every
  agent turn the session manager compares the constraints the model **resolves to** before and
  after the turn, not the text of the files. This matters because a revision's constraints file
  edits its base's constraints with `remove` and `replace` operations
  (`src/backend/constraints/revise.ts`): the first time the agent writes one, git sees a new
  file, yet it may remove a measurement. A removed or replaced constraint, or a changed one in a
  base model's file, that the homeowner did not confirm is raised in the chat as a plain
  question. A constraint added from a measurement the homeowner just gave is not flagged. The
  pipeline already counts removed, replaced and added constraints (`ConstraintEdits`); exposing
  them is part of the machine-readable result below. Hard
  enforcement in code comes with phase 2. _(Agreed with the owner.)_
- **Unsupported features.** When the house needs something the schema cannot express (a curved
  wall, a dormer, a spiral stair), the agent does **not** follow the local skill's "stop and add a
  new element type" step, and does not approximate. The hosted prompt instructs it to leave the
  feature out and tell the homeowner plainly that it isn't supported yet, then carry on.
  _(Decided by the owner.)_

### LLM provider and keys

- The provider, model and key are set per deployment in the server's configuration and passed to
  OpenCode in the container. The MVP uses the owner's backend (e.g. Claude or a Qwen endpoint).
- The key is injected into the container's environment, never into the clone or the browser.
- A **text-only model is allowed.** With one, the agent cannot read a floorplan or photos, so
  intake falls back to the listing's text plus asking the homeowner for room sizes and layout (the
  skill's "memory" track). The hosted prompt tells the agent which kind of model it is, so it asks
  for the right things up front. _(Decided by the owner.)_
- BYOK later: the same injection path, with the key taken from the user's session instead of the
  deployment. No change to the container or agent is needed for that.

### Access

- The MVP sits behind one shared password, for demos. Single server, a handful of concurrent
  sessions.

## Phases

1. **Phase 1, the MVP (this design).** Approach A, as above.
2. **Phase 2, own the loop.** Replace OpenCode with our own provider-agnostic agent loop and
   pipeline tools (approach B), BYOK in the UI, guardrails enforced in code.
3. **Phase 3, keep things.** Accounts, a project list per homeowner, session branches pushed to
   per-user storage, sharing a link or an IFC with a builder or architect, more than one server.

## Changes to `src/`

The "never change `src/`" rule binds the agent (and so the homeowner) inside a session. It does
not stop us, building the hosted app, from changing the pipeline. Pipeline and
viewer changes the hosted app needs land as numbered OpenSpec changes (`elm-<N>-…`) with their
own tests. The MVP needs at least:

- a machine-readable result from `check` / `build` (pass or fail, issues by element id, and the
  constraint counts including a revision's removed and replaced ones), for the status line and
  the guardrail;
- the viewer's dev server accepting a configured host name (Vite's `allowedHosts`), so it can be
  reached through the proxy;
- an embed mode for the viewer that hides its own model picker when the web app's toggle drives
  it.
  _(Builder's call.)_

## Left to the builder

- The web app's stack. Suggested: React + Vite + Blueprint, as the viewer already uses, with a
  small Node server for the session manager.
- How the browser reaches the container (reverse proxy, port mapping), including the viewer's
  dev-mode reload websocket.
- Container runtime and sandbox strength (Docker with a locked-down network is enough for a
  password-protected demo; gVisor or microVMs are a phase 3 concern).
- How progress steps are derived from OpenCode's events.
- Idle timeout and cleanup of stopped sessions' clones.
- The OpenCode version to pin, after checking its current release and API.
- Whether this lands as one OpenSpec change or several (`elm-<N>-…`, per `AGENTS.md`).
