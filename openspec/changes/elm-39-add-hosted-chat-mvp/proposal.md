# Proposal

## Why

elmstead is only usable today by someone running a coding agent on their own machine against a
local checkout. We want a homeowner to open a browser, give a chat bot a link to their house, and
sketch an extension or remodel by talking, while the LLM keeps writing checked TypeScript exactly
as it does locally. This change is the **MVP**: a password-protected demo on one server that proves
that UX, not a production service.

## What Changes

- A new **hosted app**: a web page with a chat pane beside the existing viewer, and a small Node
  server (the session manager) behind one shared password, with a separate admin password for the debug view and pushing branches.
- A **session per conversation**: its own `git clone --local` of the repo on a new branch
  `session/<id>`, in its own container that runs OpenCode (an open-source,
  provider-agnostic coding agent, in headless `opencode serve` mode) and the viewer's dev server.
  The host copies the branch back from a git bundle after every turn, so each session becomes a new branch of the
  repo; nothing is pushed or merged automatically. Reopening a session resumes its chat.
- **The LLM keeps writing TypeScript** in `models/` and runs the same `check` / `build` / `render`
  loop with the same `AGENTS.md` and skills. A hosted-session prompt adds: the user is a homeowner
  (no code, paths, check output or git in replies), unsupported features are left out and said so,
  and recorded measurements are never changed without asking.
- **Scoped model tools, late in the MVP**: an MCP server in the container replaces the agent's
  shell and general file tools, so it can write only its own house's folder (it still writes whole
  TypeScript files), read references, and run the pipeline, git and web fetches through scoped
  tools.
- A **measurements guardrail**: after every turn the session manager compares the constraints the
  model resolves to before and after, and raises any unconfirmed removal or change in the chat.
- The **LLM provider** (and its key) is deployment configuration; a text-only model is allowed.
- **Pipeline changes** the hosted app needs:
  - `check`, `build`, `render` and `all` gain a `--json` flag that prints one machine-readable
    report (issues by element id, constraint counts, revision constraint edits).
  - The viewer's dev server accepts extra host names from `ELMSTEAD_VIEWER_HOSTS`, so it can be
    reached through a proxy.
  - The viewer gains an embed mode (`?embed=1`) that hides its own model picker when the hosted
    page drives it, keeping the revision tree.

Out of scope for the MVP: accounts, long-term storage beyond the branch, bring-your-own-key in the
UI, more than one server, our own agent loop (a later change), and restricting what a model file's
own code can do when the pipeline runs it (the container stays the boundary).

## Capabilities

### New Capabilities

- `hosted-sessions`: hosted session lifecycle: access, the per-session clone, branch and container,
  fetching the branch back, uploads, resuming, and ending a session.
- `hosted-chat`: the homeowner's chat: the page layout and what the viewer shows, progress and status, the
  hosted-session agent instructions, the measurements guardrail, and LLM provider configuration.

### Modified Capabilities

- `cli`: a `--json` report for `check`, `build`, `render` and `all`.
- `ifc-viewer`: extra allowed host names for the dev server, and an embed mode.

## Impact

- New code: the hosted app (web page and session manager) and a container image definition, in a
  new top-level `hosted/` folder, with its own tests.
- `src/backend/cli/` (the `--json` report), `src/frontend/vite/vite.config.ts` (allowed hosts),
  `src/frontend/` (embed mode).
- New pinned dependencies: OpenCode and its JS SDK (versions checked at implementation time), and
  whatever the session manager needs to run containers.
- Runtime: a Linux server with a container runtime; images carry Node, `node_modules`, the uv
  cache for `validator/validate.py`, and Chromium's system libraries.
- Docs: a new page in `docs/` on running the hosted MVP.
