# Design

> **Scope: this is the design for the MVP**: a password-protected demo on one server, to prove the
> chat-plus-viewer UX (see proposal.md, Why). Several choices are deliberate MVP shortcuts, marked
> as such below, and are revisited in later changes. It is not the design for a production service.

## Context

- Today a coding agent (Claude Code, Qwen or another) runs on the owner's machine, edits
  `models/` in a git worktree, and uses `npm run check` / `build` / `render` / `all` and the viewer.
  `check` on `models/elmstead` takes about 5 s.
- What makes this work for an LLM is that it writes structured TypeScript and every edit is
  checked: zod parsing, the model checks, constraints, the IFC round-trip and IfcOpenShell.
- The JSON in `out/<name>.building.json` is the real contract; TypeScript is the authoring layer
  that lets a model derive values ("every window is `windowW` wide").
- Revisions (`models/<home>/revisions/<idea>`) already express "an idea for this house", build to
  `<model>@<revision>`, and the viewer already has Diff mode for them.
- The viewer serves whatever is in `ELMSTEAD_OUT_DIR`, and its dev server (not preview) tells open
  pages when an IFC is rebuilt (`src/frontend/vite/plugin.ts`). Vite rejects requests whose `Host`
  is not one it knows (`server.allowedHosts`).
- A local worktree has no `node_modules` of its own: Node finds the main checkout's copy in a
  parent folder. `node_modules` holds native, per-platform packages (resvg is
  `resvg-js-darwin-arm64` on the owner's Mac).
- `out/<name>.constraints.json` is written only by a successful build, so it cannot tell the
  guardrail about a failing turn.

## Goals / Non-Goals

**Goals:**

- A homeowner goes from a listing link to a model, and from "what if…" to a revision with a Diff,
  through chat alone.
- The agent keeps writing TypeScript under the same rules, skills and checks as locally.
- The parts that will outlive the MVP (container image, session lifecycle, viewer wiring, the
  pipeline's `--report`) are built so a later change can replace only the agent.

**Non-Goals:**

- Accounts, a project list, sharing, long-term storage beyond the server's branches.
- Bring-your-own-key in the UI (the key path must not block it).
- Our own agent loop; restricting what a model file's own code can do when the pipeline runs it.
- Scaling past a handful of sessions on one server; strong sandboxing (gVisor, microVMs).
- Stripping the repo's existing models from sessions: they stay in, as references and sample
  houses (owner's decision; revisit before strangers use it, since they are real houses).

## Decisions

### 1. The LLM writes TypeScript, driven by an existing coding agent (approach A)

Each session's container runs **OpenCode**, an open-source, provider-agnostic CLI coding agent,
in headless mode (`opencode serve`: an HTTP server with an OpenAPI spec, a generated JS SDK, and
basic auth via `OPENCODE_SERVER_PASSWORD`). It reads `AGENTS.md` and `.agents/skills/` and edits the
model as a local agent does. The session manager drives it through the SDK.

Alternatives considered:

- **B. Our own agent loop** on a provider-agnostic library, with file tools plus the pipeline as
  structured tools (`check` / `build` / `render` returning issues by element id and the plan PNG).
  It keeps full control (the LLM still writes TypeScript) and lets us enforce guardrails in code.
  Exposing those tools over MCP would be a wiring detail: control is lost only with domain-verb
  tools, not with MCP. Chosen for a later change, once the MVP shows which guardrails and progress
  messages matter. It costs more up front, and the skills' guidance must be carried over.
- **Domain-verb edits over the JSON** (`add_wall`, `move_window`), with or without MCP. The schema
  and checks would still validate, but derivation is lost: a room made wider would not move its
  door, and models would decay into hard-coded numbers. Rejected.

OpenCode is pinned to an exact version after checking its current release and API at
implementation time. Its config sets the provider and model from the server's configuration, adds
the hosted-session instructions (below), and, until the scoped model tools (decision 12) land,
sets permissions: edit under `models/` allowed,
other edits denied, `npm run *` and `git *` allowed without asking.

### 2. One container and one clone per session

A session gets `git clone --local` of the server's repo (about a second; the object store is
hard-linked, so it costs almost no disk) on branch `session/<id>` from `main`. The clone, with its
own `.git`, is the container's; the server's `.git` is never mounted.

Alternative considered: **a worktree of the server's repo** (the owner's first choice, as locally).
Rejected after review: a worktree's `.git` is an absolute-path pointer into the server's `.git`,
so the container would need the server's repo mounted writable at the same paths; the agent could
then write the server's git config and hooks (`core.fsmonitor`, `post-checkout`, …), which would run
on the server the next time it runs git, and every session could read every other's branches.

The branch is named `session/<id>` (not `session/<id>-<home>`): the house is not known when the
session starts, and the id is what the link and the server use.

### 3. Branches come back as bundles

After every turn and when the session ends, the session manager has the container run
`git bundle create /handoff/session.bundle session/<id>` into a per-session hand-off folder, then
runs `git fetch <bundle> +session/<id>:session/<id>` in the server's repo. A bundle is a plain data
file: fetching from it reads nothing of the clone's config or hooks, and it avoids git's
"dubious ownership" refusal when the clone's files belong to the container's user. The server
never fetches from the clone directly, and never sets `safe.directory` for it. A one-branch
bundle is small, so doing this every turn is cheap.

Alternative considered: `git fetch <clone-path>`. It works when the server and container share a
user, but fetching from a repo another user owns is refused by recent git, and allowing it with
`safe.directory` turns off the protection added against crafted local repos.

The server never pushes or merges by itself; an admin action pushes one named branch.

### 4. The image carries the toolchain

One Linux image: Node ≥ 22, `npm ci` run at image build time, `uv` with its cache pre-filled for
`validator/validate.py`, Chromium and its system libraries, and OpenCode. The repo is copied to a
fixed folder in the image only to install dependencies. The image also carries Python 3.12–3.15
(the range `validator/validate.py` requires), so uv never downloads an interpreter.

Each session's clone is mounted at a fixed path, and at session start the session manager creates
`node_modules` in the clone as a symbolic link to the image's `node_modules` (git-ignored, so never
committed). The clone must have its own `node_modules` path, not inherit one from a parent folder:
the viewer serves the web-ifc WASM from `<project root>/node_modules/web-ifc`
(`src/frontend/vite/vite.config.ts`), and Vite writes its bundled config and cache under
`node_modules/`. Inside a container the image's `node_modules` sits in that container's own
copy-on-write layer, so those writes stay per session. (Checked: a worktree nested in a checkout
with no `node_modules` of its own renders plans but fails its 3D snapshots.)

The image is rebuilt when `package-lock.json` or `validator/validate.py.lock` change on `main`;
the session manager refuses to start a session on an image built from different lockfiles.

### 5. Network

Containers sit on a network with no route to the host, other containers or private ranges
(including link-local and cloud metadata), and outbound HTTP/HTTPS to the public internet only.
This protects the server from user-supplied listing URLs. The LLM key is passed as an environment
variable to the container only.

### 6. The viewer in the container, through the session manager

The container runs the viewer's dev server (live reload exists only there) on `0.0.0.0`, without
`--open`, with `ELMSTEAD_OUT_DIR` set to the clone's `out/` and `ELMSTEAD_VIEWER_HOSTS` set to the
name the session manager proxies it under. The session manager proxies the session's path to the
container, including websockets, after checking the password. The hosted page frames the viewer
with `?embed=1` and drives it by `postMessage` (see the ifc-viewer delta). The toggle's choices
come from the viewer's model list: the base model and any `<model>@<revision>`. With several
revisions the user picks one in the viewer's revision tree, which stays in embed mode; the page
has no revision list of its own.

### 7. Progress, status and the guardrail come from the session manager

- **Progress:** the session manager subscribes to OpenCode's event stream and maps tool events to
  short plain steps (reading a page or file, editing a storey's file, running a check or build),
  with a fallback "Working on it…". Only the agent's own messages and these steps reach the chat.
  The raw stream goes to the debug view.
- **Status line and guardrail:** after each turn the session manager runs, inside the container,
  `npm run check -- <model> --report=<file>` (npm would take `--report` as its own setting
  without the `--`) on each model and revision touched in the turn (found from the files the
  turn changed), and compares each report with the one from before the turn. The status line uses
  the latest report. The guardrail raises a constraint that is in `removed` or `replaced`, or
  whose definition changed, unless the turn's user message confirmed it. "Confirmed" is decided by
  a separate, throwaway question to the LLM, given the turn's messages and the changed
  constraint, never asked in the session itself, so it does not enter the chat history a reopened
  session resumes. It uses a side session through the OpenCode SDK if OpenCode offers one, and a
  direct call to the configured provider otherwise.
- **Models-only check:** after each turn the session manager also lists the files the turn's
  commits changed. A change outside `models/` is reverted with a new commit and reported in the
  debug view. This backs up OpenCode's edit permissions, which may not express a folder rule, and
  stays as a backstop once the scoped model tools replace them.

### 8. Hosted-session instructions

A file the session manager adds to OpenCode's instructions, beside `AGENTS.md`. It says: the user
is a homeowner; never show code, file paths, command output or git; fix failing checks or ask a
plain question; never ask the user to run anything; the user's uploads are in `/uploads`; follow
`start-a-new-building-model`, `edit-an-existing-building-model`, `record-model-constraints` and
`propose-a-model-revision`; ideas are revisions; when the schema cannot express something, leave
it out and say it is not supported yet, instead of the skill's "add an element type" step; ask
before changing a recorded measurement; and whether the model can read images.

### 9. Two passwords

The shared password lets a homeowner start and use sessions. A separate admin password, also in
the server's configuration, guards the session list, the debug view and "push this session". A
homeowner's password never reaches an admin route.

### 10. Chat persistence

OpenCode's data directory is a per-session folder on the server, mounted into the container, so a
reopened session's agent has the conversation. The session manager keeps its own small record per
session (id, created, last message, state) in a JSON file per session on disk; no database for the
MVP.

### 11. Where the code lives

A new top-level `hosted/` folder: `hosted/server/` (session manager, Node + TypeScript),
`hosted/web/` (the chat page, React + Vite + Blueprint like the viewer), `hosted/image/` (the
Dockerfile and OpenCode config) and `hosted/instructions.md`. Tests live in `tests/hosted/`. The
container runtime is Docker, driven through its CLI or API from the session manager.

### 12. Scoped model tools over MCP (late in the MVP)

Once the rest of the MVP works, the agent's shell and OpenCode's own file tools are turned off and
replaced by an MCP server in the container that scopes every tool to the house being worked on.
The agent still writes whole TypeScript files, so it keeps the same control over the model; only
the paths it can reach change. The tools:

- **Edit, in its house only:** read, write, edit, list and delete under `models/<home>/`, revisions
  included. Paths are confined as the viewer's `confinedPath` (`src/frontend/vite/serve.ts`) does.
- **Read only:** the other models (as references), `docs/`, `.agents/skills/`,
  `src/backend/model/` (the helpers' API), the session's `out/` files and `/uploads`.
- **Pipeline:** `check`, `build`, `render` on the house or one of its revisions, returning the
  `--report` JSON, and the plan PNG as an image so the agent can look at its drawing.
- **History:** commit with a message; undo the last commit.
- **Fetch:** public web pages, refusing private, link-local and metadata addresses.
- **`start_model(name)`:** fixes `<home>` once per session (the house is not known when the session
  starts); writing is refused until then and the folder cannot change after.

It is late in the MVP because everything before it (image, sessions, chat, guardrail) is easier to
build and debug with a shell, and the tools wrap pieces those groups produce (`--report`, path
confinement). It turns "models only" from best effort into enforcement, and the after-turn revert
check stays as a backstop.

What it does not do: the pipeline imports the model's TypeScript, so a model file can still run
any code when `check` loads it. The container stays the security boundary; the scoped tools keep
the agent's edits on its own house. A model check that allows imports only from
`src/backend/model/` and the model's own folder would raise the bar further, and is left to a
later change.

Alternative considered: keep OpenCode's shell and rely on its permissions plus the revert check.
Rejected as the MVP's end state, because a shell can reach anything in the clone.

## Risks / Trade-offs

- [We don't own the agent loop] → OpenCode is pinned; the session manager talks to it only
  through one small adapter module, which is what a later change replaces.
- [Until the scoped tools land, the agent has a shell, so "models only" is best effort] → the
  scoped model tools (decision 12) remove the shell before the MVP is done; meanwhile the
  container isolation and the
  network rules are the real boundary; the clone holds nothing secret; the branch is reviewed
  before anything merges.
- [Progress mapping depends on OpenCode's event shapes] → unknown events fall back to a generic
  step; the debug view shows the raw stream.
- [Guardrail "confirmed" relies on the agent's answer] → a wrong answer raises a question that
  was not needed, or misses one that was; the branch keeps the history either way. Hard
  enforcement comes with our own loop.
- [Real houses are in every session] → accepted for the MVP by the owner, behind the password.
- [Docker isolation is weaker than a VM] → acceptable behind a shared password with few users.
- [OpenCode may not express "edit only under `models/`"] → checked first, before the image is
  built; the after-turn models-only check covers either way until the scoped tools land.
- [Agent misses ad hoc scripts once the shell is gone] → the debug view shows where it struggles;
  add a scoped tool for what it actually needs rather than bringing the shell back.
- [OpenCode cannot turn off its built-in tools] → checked in task 3.1; if it cannot, the scoped
  tools are added beside them and the shell is denied by permission.
- [Image drifts from `main`] → lockfile check at session start.
- [A slow, long first build] → the agent builds storey by storey as the skill says, so the
  viewer fills in as it goes.

## Migration Plan

New code beside the pipeline; nothing existing changes behaviour without a flag (`--report`,
`ELMSTEAD_VIEWER_HOSTS`, `?embed=1`). Deploy: build the image, configure the server (password,
provider, model, key, image-reads flag, session limit, idle timeout), start the session manager.
Rollback: stop the session manager; session branches remain in the server's repo.

## Open Questions

- Which OpenCode version, and the exact SDK calls for sending a message, streaming events and
  resuming a session; checked at implementation time.
- Where the server runs (a cloud VM or a machine on the owner's network). Nothing in the design
  depends on it beyond needing Linux and Docker.
