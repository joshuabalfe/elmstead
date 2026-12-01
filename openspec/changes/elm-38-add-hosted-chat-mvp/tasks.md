# Tasks

## 1. Machine-readable report from the CLI

- [ ] 1.1 Add `--report=<file>` to `src/backend/cli/index.ts` for `check`, `build`, `render` and `all`, writing one JSON report atomically (`src/backend/io.ts`) whatever the outcome: command, model path, output name, passed, issues, constraints result. Add it to the usage line. Test in `tests/cli.test.ts`: a passing build, a model that fails to load, an unexpected failure, `check` writing nothing to `out/`, and printed lines and exit status unchanged with the flag.
- [ ] 1.2 Include the constraints result: file, met of total, each constraint's id, definition as written and met, and for a revision its removed and replaced base ids (from the counts and edits `reviseConstraints` already makes). Test a base model, a revision that removes and replaces, and a model with no constraints file, in `tests/cli-revisions.test.ts`.
- [ ] 1.3 Document `--report` in `docs/development.md` (or the CLI section that lists flags), including that it is passed after `--` with `npm run`, and verify the documented command runs as written.

## 2. Viewer: allowed hosts and embed mode

- [ ] 2.1 Read `ELMSTEAD_VIEWER_HOSTS` in `src/frontend/vite/vite.config.ts` into `server.allowedHosts` and `preview.allowedHosts`, keeping the defaults. Test that a request with a listed `Host` is served and the rebuild event reaches it, and an unlisted one is refused, in the viewer's server tests.
- [ ] 2.2 Add `?embed=1` to the viewer: hide the model picker and revision tree, otherwise unchanged. Test with the viewer's Playwright tests that both are hidden when embedded and shown otherwise, and that the starting model and Diff come from the URL.
- [ ] 2.3 Add the parent-window message: accept `{ model, diff }` only from `window.parent`, ignore unknown models, show it as a revision switch would, and post the built-model list to the parent when it changes. Test switching base → revision → Diff without a reload, a message from another window being ignored, and the list being sent when a new revision is built.
- [ ] 2.4 Document `ELMSTEAD_VIEWER_HOSTS` and embed mode in `docs/rendering.md` (the viewer section), and verify `npm run view` without them behaves as before.

## 3. Session image

- [ ] 3.1 Check the current OpenCode release and SDK, pin both exactly, and record the version and the SDK calls used (send a message, stream events, resume) in `hosted/README.md`.
- [ ] 3.2 Write `hosted/image/Dockerfile`: Linux, Node ≥ 22, `npm ci`, `uv` with the validator's cache pre-filled, Chromium and its system libraries, OpenCode; the repo copied to a fixed folder for installing only; a label holding the hashes of `package-lock.json` and `validator/validate.py.lock`. Verify by starting the image with no network, mounting a fresh clone inside that folder, and running `npm run all models/examples/example-cottage` with 3D snapshots.
- [ ] 3.3 Write `hosted/image/opencode.json`: provider and model from environment, `hosted/instructions.md` added, edit allowed under `models/` only, `npm run *` and `git *` allowed without asking. Verify in the image that an edit to `src/` is refused and an edit under `models/` is not.

## 4. Session manager: sessions, clones and containers

- [ ] 4.1 Scaffold `hosted/server/` (Node + TypeScript, pinned deps), its configuration (password, provider, model, key, reads-images, session limit, idle timeout, repo path, data folder) with validation, and a vitest project for hosted tests. Verify `npm run typecheck` covers it and a bad configuration fails at start with a clear message.
- [ ] 4.2 Add the shared password to every route, including the viewer proxy and websockets. Test that an unauthenticated page, API and proxied viewer request are refused with no session data.
- [ ] 4.3 Implement starting a session: 128-bit id, `git clone --local` from `main`, branch `session/<id>`, per-session folders (uploads, OpenCode data, record JSON), and the session limit. Test two sessions get different ids, clones and branches, and the limit refuses a fourth of three.
- [ ] 4.4 Run each session's container: clone mounted inside the image's repo folder, uploads at `/uploads`, OpenCode data mounted, the LLM key as an environment variable, OpenCode and the viewer dev server (`0.0.0.0`, no `--open`, `ELMSTEAD_OUT_DIR`, `ELMSTEAD_VIEWER_HOSTS`) started; refuse to start on an image whose lockfile hashes differ from the repo's. Test with Docker (in a named test project, like the uv and Chromium ones) that the container can see none of the server's repo or other sessions' files.
- [ ] 4.5 Set up the container network: outbound HTTP/HTTPS to the public internet only, no route to the host, other containers, private, link-local or metadata ranges. Test a public fetch succeeds and a private-range and metadata request fail.
- [ ] 4.6 Fetch `session/<id>` back into the server's repo after each turn and on end (`git fetch <clone> +session/<id>:session/<id>`). Test that a hook and a `core.fsmonitor` setting written in the clone do not run on the server, and that nothing is pushed and `main` is unchanged.
- [ ] 4.7 End sessions on request and after the idle timeout (fetch, then remove container and clone, keep branch, chat data and uploads), and reopen them (new clone on the branch, same OpenCode data). Test idle end keeps the branch, reopening shows the earlier chat, and an unknown id starts nothing.
- [ ] 4.8 Add the admin "push this session" action, pushing only `session/<id>`. Test against a local bare remote that only that ref changes.

## 5. The agent in a session

- [ ] 5.1 Write `hosted/instructions.md` (the hosted-session instructions in design §8), with a placeholder for whether the model reads images that the session manager fills in. Verify by reading it against the hosted-chat spec's instruction, unsupported-feature and text-only requirements.
- [ ] 5.2 Write the OpenCode adapter in `hosted/server/` (the only module that knows OpenCode): send a user message, stream events, resume a session, ask a follow-up question. Test against a stub OpenCode server that a message is sent, events stream in order, and a reopened session resumes.
- [ ] 5.3 Map agent events to plain progress steps, with a generic fallback for unknown events, keeping raw events for the debug view. Unit-test the mapping for reads, edits, checks, builds and an unknown event, and that no file path or command output reaches a progress step.

## 6. The chat page

- [ ] 6.1 Scaffold `hosted/web/` (React + Vite + Blueprint) with the password screen, a session start, and the chat beside the embedded viewer (`?embed=1`, proxied). Verify in a browser that a new session opens with the first-message invitation and an upload control, and that uploads land in `/uploads` and are never committed.
- [ ] 6.2 Stream the agent's messages and progress steps into the chat; show no tool calls. Verify with the stub OpenCode server that progress shows during a long turn and no raw output appears.
- [ ] 6.3 Add the viewer toggle (as it is / your idea / Diff) driven by the viewer's model-list messages, offering only choices that exist. Test with Playwright: base only offers one choice; after a revision is built all three appear and Diff shows Diff mode.
- [ ] 6.4 Add the debug view for a session's raw events, behind the password. Verify it shows tool calls and command output for a turn.

## 7. Status line and measurements guardrail

- [ ] 7.1 After each turn, run `check --report` in the container for each model and revision the turn touched, keep the report per model, and show the status line from the latest. Test passing and failing builds, and that the viewer keeps the last good build on a failure.
- [ ] 7.2 Compare each report with the one before the turn: raise removed, replaced and changed constraints, not added ones, after asking the agent whether the user confirmed each. Test a new revision constraints file that removes a base constraint (raised), a measurement added (not raised), and a confirmed change (not raised), with the stub agent's answer.

## 8. Docs and the demo

- [ ] 8.1 Write `docs/hosted.md`: what the MVP is and is not, how to build the image, configure and start the server, push a session, and the accepted MVP risks; link it from `docs/README.md` and `README.md`. Verify the documented steps start a working server on a clean Linux machine.
- [ ] 8.2 End-to-end demo with a real provider: start a session, paste a listing link, get a model built with progress shown, give a measurement, ask for an idea, switch to Diff, end and reopen the session, and check the branch is in the server's repo. Do it once with a vision model and once with a text-only model. Take screenshots with the `inspect-the-rendered-output` skill for the PR.
- [ ] 8.3 Run `npm test`, `npm run typecheck`, `npm run format` and `npx openspec validate --all`, and verify all pass.

## Workflow follow-up

- Open the draft pull request `ELM-38: Add hosted chat MVP` as soon as the number is taken, per `AGENTS.md`.
- Archive the change once it is merged and reviewed.
