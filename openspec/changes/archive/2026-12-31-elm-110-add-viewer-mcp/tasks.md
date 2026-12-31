# Tasks

## 1. Setup and shared protocol

- [x] 1.1 Add the MCP SDK (`@modelcontextprotocol/sdk`, exact pinned current release, dev dependency) to `package.json`, add a `mcp:viewer` script that runs the server entry under `tsx`, and verify `npm install` and `npm run typecheck` succeed.
- [x] 1.2 Define the bridge protocol in `src/shared/bridge.ts` (RPC request/reply shapes, event names, the action table, query kinds, log entries, result shapes) and verify `tests/frontend-boundaries.test.ts` and `npm run typecheck` pass.

## 2. Development-server bridge and discovery

- [x] 2.1 Add the `/__elmstead/rpc` route to the `elmstead` Vite plugin in development only, mountable only when `ELMSTEAD_BRIDGE` is not `0`: track connected pages from their `hello` and `hello` updates (URL, model when known; updates keep the connection order), remove a page on its socket's close event, target the most recently registered page or a named client, time out slow calls without unregistering the page, accept only loopback remote addresses (403 otherwise), and answer `no-page` and `unknown-client` errors. Verify with unit tests using a fake hot channel and route harness.
- [x] 2.2 Write the discovery record in the output directory with the server's loopback URL derived from its listening address (not `resolvedUrls`; skipping configured port 0 and respecting `ELMSTEAD_OUT_DIR`) and remove it on close; verify by unit tests starting a server on a fixed port, on port 0, with `ELMSTEAD_BRIDGE=0` (no route, no record) and by checking the preview hook registers no route.
- [x] 2.3 Add the page-side bridge client and console capture (`src/frontend/bridge/client.ts`, `console.ts`) started from the `App` effect in development unless the URL has `embed`, before viewer creation settles, stopped on cleanup, attaching the `ViewerApi` when it resolves so a failed viewer still connects, and sending a `hello` update when the shown model changes; the console wrappers keep return values and stacks. Verify `npm run viewer:build` output contains no bridge client or `/__elmstead/rpc` reference, an `embed` page registers no client, and the browser tests in group 6 connect through it and observe a failed viewer's error.

## 3. Viewer API and inspection port

- [x] 3.1 Add `setCamera(spec, projection?)` and `setStoreys(ids)` to `ViewerApi`: extract the common storey-selection apply step from `chooseStorey` so both use it (unknown storey ids error listing valid ids, empty list shows all, custom list clears the Roof notch), and flush the camera URL write for camera and view actions before they settle; verify with browser tests that the pose, projection, shown storeys and URL match when the call answers.
- [x] 3.2 Make the engine's animation-frame waits hidden-safe (treat `document.hidden` like reduced motion so fades and storey sweeps apply at once, and have the two-frame waits resolve without waiting for frames when the page is hidden) with unit tests for the wait helper and a browser test that stubs hidden and pauses animation frames after ready.
- [x] 3.3 Add `src/frontend/scene/inspect.ts` (a `SceneContext` module beside the engine) and expose it on `ViewerApi`: state facts (including hidden), the query kinds (elements, element, layers, labels, diff, constraints) with drawn ids computed from visible items of the shown model and its layers (one entry unstacked), pick under a canvas-relative point converted to client coordinates and working with Ids off, and canvas PNG capture with `maxDimension` scaling and the hidden note; verify with browser tests for each query kind, coordinate mapping and a PNG whose pixels change with the style.
- [x] 3.4 Refactor `identify` to expose the shared pick path used by hover and by `viewer_query` pick; verify the existing `browser-identify` tests still pass and the new pick query test passes with the Ids toggle off.

## 4. Bridge dispatcher

- [x] 4.1 Implement the console ring buffer (level, text, stack, sequence, time; uncaught errors and unhandled rejections; bounded; sequence keeps rising after a clear; clear returns the filtered entries; module-level so it survives remounts; wrappers preserve return values) and verify it with unit tests covering ordering, filtering, overflow, clear and sequence continuity.
- [x] 4.2 Implement the pure request dispatcher (`src/frontend/bridge/handle.ts`) over a port (`store`, optional `api` and `inspect`, `logs`, `eval`): common `client`/`timeoutMs` handling, readiness errors before the API exists, `viewer_state` (including a failed viewer's error and `hidden`), `viewer_act` (action routing, named-object argument validation rejecting positional arrays, hidden-safe settle, returning the fresh state, unknown-action error), `viewer_query` (filters and limits with a truncation marker naming the filter, pick result shape), `viewer_logs`, `viewer_eval` (async function body with `store`, `api`, `inspect`, JSON/string result, truncation, timeout) and `viewer_screenshot` (`maxDimension` scaling, dimensions, scaled/hidden notes); verify with unit tests using fakes for every tool, error, limit and readiness state.

## 5. MCP server and tools

- [x] 5.1 Implement the stdio MCP server entry: per-call address resolution (`ELMSTEAD_VIEWER_URL`, then the discovery record), the HTTP client to `/__elmstead/rpc`, mapped errors (no server, no page, timeout, page error) with `viewer_state` returning its disconnected result where no server or page exists, and stdio hygiene (only JSON-RPC on stdout, diagnostics on stderr). Verify with unit tests against a fake HTTP server and temporary discovery files, and a test that the server's stdout carries only protocol messages.
- [x] 5.2 Register the six tools (`viewer_state`, `viewer_act`, `viewer_query`, `viewer_logs`, `viewer_eval`, `viewer_screenshot`) from the shared action/query tables with zod input schemas, JSON text results, image content plus dimensions and scaled note for screenshots, `isError` for failures and truncation markers; verify each tool's handler with unit tests using a fake bridge.
- [x] 5.3 Add `.mcp.json` registering the server for Claude Code using the repo's installed `tsx` without network fallback (`./node_modules/.bin/tsx src/backend/mcp/index.ts`), and verify the configured command starts the server from the project root and answers `tools/list` (and fails with a clear install hint without `node_modules`).

## 6. End-to-end browser tests

- [x] 6.1 Add a `browser-viewer-mcp` group to `vitest.config.ts` and `tests/viewer-mcp.test.ts`: start a development viewer server (ephemeral port) and a Playwright page, drive the tools in-process through the HTTP route, and cover the spec scenarios: state, every act family, camera and storey-list controls including unknown storey and positional args, every query kind with pick coordinates and element visibility, page list updating with the model, console entries and clear sequence continuity, eval (JSON, await, throw, timeout with the page still reachable), screenshot PNG with maxDimension scaling, no-page, named client, reload re-registration, a failed viewer's error in state, a hidden page (stubbed visibility with animation frames paused), loopback-only rejection, an `embed` page with no bridge, a server with `ELMSTEAD_BRIDGE=0` having no route or record, and absence from the preview server.
- [x] 6.2 Verify `npm run test:changed` selects the new browser group and passes (including the existing browser groups that now load the bridge client), and `npm run typecheck` and `npm run format` are clean.

## 7. Documentation and skills

- [x] 7.1 Write `docs/mcp.md` (starting the viewer and server, `.mcp.json` approval, each tool with an example, and the limits: dev-only, loopback-only, off in embed mode and with `ELMSTEAD_BRIDGE=0`, matching `ELMSTEAD_OUT_DIR`, no https dev server, hidden-tab screenshots and blocking eval code) and link it from `docs/README.md`, `docs/development.md` and `AGENTS.md`; verify the documented commands match the scripts and tools.
- [x] 7.2 Update `inspect-the-rendered-output` (MCP tools first for state, queries, driving views and canvas pictures; Playwright recipe kept for headless runs and full-page pictures) and check the other skills and docs that reference screenshots still read correctly; verify `npm run format:check` passes.

## 8. Final checks and archive

- [x] 8.1 Run `npm run test:changed`, `npm run typecheck`, `npm run format:check` and `npx openspec validate --all`; run the full `npm test` once the user approves it. All pass.
- [x] 8.2 Archive the change in the same pull request through the archive workflow (sync the delta spec into `openspec/specs/viewer-mcp/` and move the change to `openspec/changes/archive/`), and verify `npx openspec validate --all` passes.

## Workflow follow-up

- Open a draft pull request titled `ELM-110: Add a viewer MCP server` as soon as implementation starts, per AGENTS.md.
- Attach no model screenshots unless the docs or viewer output visibly changes; if the docs change, none are needed.
