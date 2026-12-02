# Tasks

## 1. Machine-readable report from the CLI

- [x] 1.1 Add `--report=<file>` to `src/backend/cli/index.ts` for `check`, `build`, `render` and `all`, writing one JSON report atomically (`src/backend/io.ts`) whatever the outcome: command, model path, output name, passed, issues, constraints result. Add it to the usage line. Test in `tests/cli.test.ts`: a passing build, a model that fails to load, an unexpected failure, `check` writing nothing to `out/`, and printed lines and exit status unchanged with the flag.
- [x] 1.2 Include the constraints result: file, met of total, each constraint's id, definition as written and met, and for a revision its removed and replaced base ids (today `reviseConstraints` records only counts, in `CONSTRAINT_EDITS`, so extend it and `src/backend/constraints/load.ts` to keep the removed and replaced ids too, without changing the summary line). Test a base model, a revision that removes and replaces, and a model with no constraints file, in `tests/cli-revisions.test.ts`.
- [x] 1.3 Document `--report` in `docs/development.md` (or the CLI section that lists flags), including that it is passed after `--` with `npm run`, and verify the documented command runs as written.

## 2. Viewer: allowed hosts and embed mode

- [x] 2.1 Read `ELMSTEAD_VIEWER_HOSTS` in `src/frontend/vite/vite.config.ts` into `server.allowedHosts` and `preview.allowedHosts`, keeping the defaults. Test that a request with a listed `Host` is served and the rebuild event reaches it, and an unlisted one is refused, in the viewer's server tests.
- [x] 2.2 Add `?embed=1` to the viewer: hide the model picker, keeping the revision tree, otherwise unchanged. Test with the viewer's Playwright tests that the picker is hidden when embedded and shown otherwise, that the tree is shown and choosing a revision in it tells the parent, and that the starting model and Diff come from the URL.
- [x] 2.3 Add the parent-window message, only when the viewer is embedded (`?embed=1`), so a viewer opened on its own neither listens nor posts: accept `{ model, diff }` only from `window.parent`, ignore unknown models, show it as a revision switch would, and post the built-model list to the parent when it changes. Test switching base → revision → Diff without a reload, a message from another window being ignored, and the list being sent when a new revision is built.
- [x] 2.4 Document `ELMSTEAD_VIEWER_HOSTS` and embed mode in `docs/rendering.md` (the viewer section), and verify `npm run view` without them behaves as before.

## 3. Session image

- [x] 3.1 Before anything else in this group: check the current OpenCode release and SDK, pin both exactly, and find out (a) whether its permissions can allow edits under `models/` and refuse them elsewhere, and (b) whether the SDK can ask a side question outside a session's history, and (c) whether its built-in shell, edit and write tools can be turned off while MCP tools stay on. Record the version, both answers and the SDK calls used (send a message, stream events, resume, side question) in `hosted/README.md`. Verify each answer with a small script against a running `opencode serve`.
- [ ] 3.2 Write `hosted/image/Dockerfile`: Linux, Node ≥ 22, `npm ci`, `uv` with the validator's cache pre-filled, Chromium and its system libraries, Python 3.12–3.15 (so uv downloads no interpreter), OpenCode; the repo copied to a fixed folder for installing only; a label holding the hashes of `package-lock.json` and `validator/validate.py.lock`. Verify by starting the image with no network, mounting a fresh clone at the session path with `node_modules` linked to the image's copy, and running `npm run all -- models/examples/example-cottage`: the IfcOpenShell validation and the 3D snapshots must both succeed.
- [ ] 3.3 Write `hosted/image/opencode.json`: provider and model from environment, `hosted/instructions.md` added, edit allowed under `models/` only if 3.1 found that expressible (otherwise edits allowed and the after-turn check in 7.3 is the rule), `npm run *` and `git *` allowed without asking. Verify in the image whichever behaviour 3.1 found: an edit to `src/` refused and one under `models/` allowed, or both allowed.

## 4. Session manager: sessions, clones and containers

- [ ] 4.1 Scaffold `hosted/` as its own package, with its own `package.json`, lockfile, typecheck and tests, so the root `npm ci`, `npm run typecheck` and `npm run test:fast` don't change. Then scaffold `hosted/server/` (Node + TypeScript, pinned deps), its configuration (password, provider, model, key, reads-images, session limit, idle timeout, repo path, data folder) with validation, and a vitest project for hosted tests. Verify the hosted package's typecheck covers it, the root commands are unchanged, and a bad configuration fails at start with a clear message.
- [ ] 4.2 Add the shared password to every route, including the viewer proxy and websockets, and the separate admin password to the admin routes (session list, debug view, push). Test that an unauthenticated page, API and proxied viewer request are refused with no session data, and that the shared password opens no admin route.
- [ ] 4.3 Implement starting a session: 128-bit id, `git clone --local` from `main`, branch `session/<id>`, per-session folders (uploads, OpenCode data, record JSON), and the session limit. Test two sessions get different ids, clones and branches, and the limit refuses a fourth of three.
- [ ] 4.4 Run each session's container: clone mounted at the session path with `node_modules` created in it as a link to the image's copy (never committed: the root `.gitignore` rule must be `node_modules`, not `node_modules/`, which misses a symlink), a hand-off folder for bundles, uploads at `/uploads`, OpenCode data mounted, the LLM key as an environment variable, OpenCode and the viewer dev server (`0.0.0.0`, no `--open`, `ELMSTEAD_OUT_DIR`, `ELMSTEAD_VIEWER_HOSTS`) started; refuse to start on an image whose lockfile hashes differ from the repo's. Test with Docker (in a named test project, like the uv and Chromium ones, skipped with a clear message where Docker isn't available) that the container can see none of the server's repo or other sessions' files.
- [ ] 4.5 Set up the container network: outbound HTTP/HTTPS to the public internet only, no route to the host, other containers, private, link-local or metadata ranges. Test a public fetch succeeds and a private-range and metadata request fail.
- [ ] 4.6 Bring `session/<id>` back into the server's repo after each turn and on end: the container runs `git bundle create /handoff/session.bundle session/<id>`, the server runs `git fetch <bundle> +session/<id>:session/<id>` and never reads the clone's repository. Test that a hook and a `core.fsmonitor` setting written in the clone do not run on the server, that it works when the clone's files belong to another user with no `safe.directory` set, and that nothing is pushed and `main` is unchanged.
- [ ] 4.7 End sessions on request and after the idle timeout (fetch, then remove container and clone, keep branch, chat data and uploads), and reopen them (new clone on the branch, same OpenCode data). Test idle end keeps the branch, reopening shows the earlier chat, and an unknown id starts nothing.
- [ ] 4.8 Add the admin "push this session" action, pushing only `session/<id>`. Test against a local bare remote that only that ref changes.

## 5. The agent in a session

- [ ] 5.1 Write `hosted/instructions.md` (the hosted-session instructions in design §8), with a placeholder for whether the model reads images that the session manager fills in. Verify by reading it against the hosted-chat spec's instruction, unsupported-feature and text-only requirements.
- [ ] 5.2 Write the OpenCode adapter in `hosted/server/` (the only module that knows OpenCode): send a user message, stream events, resume a session, ask a follow-up question. Test against a stub OpenCode server that a message is sent, events stream in order, and a reopened session resumes.
- [ ] 5.3 Map agent events to plain progress steps, with a generic fallback for unknown events, keeping raw events for the debug view. Unit-test the mapping for reads, edits, checks, builds and an unknown event, and that no file path or command output reaches a progress step.

## 6. The chat page

- [ ] 6.1 Scaffold `hosted/web/` (React + Vite + Blueprint) with the password screen, a session start, and the chat beside the embedded viewer (`?embed=1`, proxied). Verify in a browser that a new session opens with the first-message invitation and an upload control, and that uploads land in `/uploads` and are never committed.
- [ ] 6.2 Stream the agent's messages and progress steps into the chat; show no tool calls. Verify with the stub OpenCode server that progress shows during a long turn and no raw output appears.
- [ ] 6.3 After a turn, show the model or revision it built in the viewer, leaving every other choice to the viewer's revision tree and Diff switch. Test with Playwright that a built revision is shown without a reload and that the page has no controls duplicating the viewer's.
- [ ] 6.4 Add the debug view for a session's raw events, behind the admin password. Verify it shows tool calls and command output for a turn.

## 7. Status line and measurements guardrail

- [ ] 7.1 After each turn, run `check --report` in the container for each model and revision the turn touched, keep the report per model, and show the status line from the latest. Test passing and failing builds, and that the viewer keeps the last good build on a failure.
- [ ] 7.2 Compare each report with the one before the turn: raise removed, replaced and changed constraints, not added ones, after asking whether the user confirmed each as a throwaway question outside the session (a side session if 3.1 found one, otherwise a direct call to the provider). Test a new revision constraints file that removes a base constraint (raised), a measurement added (not raised), a confirmed change (not raised), and that a reopened session's history holds no trace of the question, with a stubbed answer.
- [ ] 7.3 After each turn, list the files the turn's commits changed and revert any change outside `models/` with a new commit, shown in the debug view. Test a shell-made, committed change to `src/` being reverted and a change under `models/` being kept.

## 8. Scoped model tools (MCP)

- [ ] 8.1 Write the MCP server in `hosted/mcp/`, run inside the container: the file tools confined to the house's folder (write) and the read-only paths, reusing the viewer's path confinement. Unit-test reads and writes inside the house, refused writes to other models, `src/` and `.git`, and refused `..`, absolute and symlinked escapes.
- [ ] 8.2 Add `start_model(name)`: writing refused until it is called, the folder fixed after. Test writing before it, a second call naming another house, and an existing house being accepted.
- [ ] 8.3 Add the pipeline tools (`check`, `build`, `render` on the house or a revision, via `npm run <cmd> -- <path> --report=<file>`), returning the report and the plan PNG as an image. Test a passing and a failing build, and a revision path outside the house being refused.
- [ ] 8.4 Add commit, undo-last-commit and fetch (public pages only). Test a commit, an undo, and the fetch tool refusing private, link-local and metadata addresses.
- [ ] 8.5 Switch the image's OpenCode config to the MCP tools only, with its shell, edit and write tools off (or denied, per 3.1), and update `hosted/instructions.md` to name the tools. Verify in a session that no shell is available, that an edit outside the house is refused, and that the agent still builds the example cottage end to end.
- [ ] 8.6 List the scoped tools and what each refuses in `hosted/README.md`, update the design's risk notes if anything differs from the plan, and verify the after-turn revert check (7.3) still passes.

## 9. Docs and the demo

- [ ] 9.1 Write `docs/hosted.md`: what the MVP is and is not, how to build the image, configure and start the server, push a session, and the accepted MVP risks; link it from `docs/README.md` and `README.md`. Verify the documented steps start a working server on a clean Linux machine.
- [ ] 9.2 End-to-end demo with a real provider: start a session, paste a listing link, get a model built with progress shown, give a measurement, ask for an idea, switch to Diff, end and reopen the session, and check the branch is in the server's repo, all with the scoped tools only. Do it once with a vision model and once with a text-only model. Take screenshots with the `inspect-the-rendered-output` skill for the PR.
- [ ] 9.3 Run `npm test`, `npm run typecheck`, `npm run format` and `npx openspec validate --all`, and verify all pass.

## 10. Proof of concept

A chat you can use on one machine before groups 3–8 exist: no containers, no network rules, no
passwords, bound to `127.0.0.1` only. It is for trying the user experience, not for hosting.

- [x] 10.1 Answer 3.1's questions against a pinned OpenCode run locally, and record them in `hosted/README.md`.
- [x] 10.2 A local server in `hosted/` that starts a session as a `git clone --local` on `session/<id>` with `node_modules` linked, starts `opencode serve` and the viewer in it, and fetches the branch back after each turn.
- [x] 10.3 A chat page beside the embedded viewer: send a message, stream the agent's replies and plain progress steps, show what each turn built in the viewer, and resume a session.
- [x] 10.4 A status line from `check --report` after each turn.

## Workflow follow-up

- The draft pull request is open (#118). It took ELM-38 at first; #117 merged ELM-38 first, so this change is ELM-39, per `AGENTS.md`.
- Archive the change once it is merged and reviewed.
