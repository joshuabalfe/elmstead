# Proposal

## Why

An agent working on elmstead checks the viewer by launching a separate headless Chromium and reading
PNG screenshots (the `inspect-the-rendered-output` skill). That is slow, blind to the viewer a
developer already has open — its GPU, its tab, its console and its interaction state — and answers
questions about state, elements and geometry only by reading pixels. During development of the app,
models and debugging problems, most feedback is structured: what is shown, what an element is, why a
frame was drawn, what a switch changed, what went wrong in the console.

## What Changes

- **Development-only bridge in the viewer.** While the viewer is served by the Vite dev server
  (`npm run view`), the page connects to the dev server and answers requests that read its state and
  scene and call the same `ViewerApi` the toolbar uses. The bridge is absent from production builds
  and the preview server, does not start in embed mode (`?embed=1`), and the dev server can turn it
  off with `ELMSTEAD_BRIDGE=0` (which the hosted container sets), so the hosted embed has none.
- **New MCP server** (`src/backend/mcp/`, stdio), registered in `.mcp.json` for Claude Code and
  runnable by any MCP client. It finds the running viewer through a discovery file the dev server
  writes in the output directory (`out/.viewer.json`, or `ELMSTEAD_VIEWER_URL`) and offers tools:
  `viewer_state`, `viewer_act`, `viewer_query`, `viewer_logs`, `viewer_eval` and
  `viewer_screenshot`.
- **Viewer additions the tools need:** `setCamera` (the same camera spec as `?camera=`) and
  `setStoreys` (the same storey list as `?storeys=`) on `ViewerApi`, and an inspection port beside
  the engine for element/label/diff/constraint queries, picking under a point, and reading the
  rendered canvas.
- **Docs and skills:** a new docs page for the MCP tools; `inspect-the-rendered-output` prefers
  them for state, queries and canvas pictures and keeps the Playwright recipe as the fallback.
- Not in this change: editing model files through MCP tools (file and shell tools still do that),
  capturing the DOM toolbar and panels, launching a browser when no viewer is open, hosted or remote
  deployment, and the snapshot driver.

## Capabilities

### New Capabilities

- `viewer-mcp`: development-time MCP access to the running viewer: the dev-server bridge and its
  discovery, the page-side handler, and the behaviour of each tool (state, actions, queries,
  console, evaluation, canvas capture), including its dev-only limits and multi-tab targeting.

### Modified Capabilities

None.

## Impact

- New code: `src/backend/mcp/` (server entry, tools, bridge client), `src/frontend/bridge/` (page
  client, request dispatcher, console buffer), `src/frontend/scene/inspect.ts` (scene inspection
  port), `src/shared/bridge.ts` (protocol types), `.mcp.json`.
- Modified: `src/frontend/vite/plugin.ts` (development RPC route, page tracking, discovery file),
  `src/frontend/App.tsx` (start the bridge in development), `src/frontend/scene/engine.ts`
  (`ViewerApi` additions and hidden-page waits), `src/frontend/scene/identify.ts` (share the pick
  path), `package.json` (pinned `@modelcontextprotocol/sdk` dev dependency), docs, skills.
- Tests: unit tests for the dispatcher, console buffer, MCP tools and discovery; a new browser
  group for the bridge and tools end to end.
- No schema, model, IFC, plan or snapshot output changes.
