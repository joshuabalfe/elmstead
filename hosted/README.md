# hosted

The hosted chat: a homeowner talks to an agent in the browser, and the agent edits a building
model in its own clone of this repo. See the OpenSpec change
[elm-39-add-hosted-chat-mvp](../openspec/changes/elm-39-add-hosted-chat-mvp/) for the design.

`hosted/` is its own npm package, with its own lockfile, so the root `npm ci`,
`npm run typecheck` and `npm test` are unchanged by it.

What is here now is the **proof of concept** (tasks group 10): one machine, no containers, no
network rules, no passwords, bound to `127.0.0.1`. It is for trying the experience, not for
hosting. See [Running the proof of concept](#running-the-proof-of-concept).

## OpenCode

Pinned: `opencode-ai@1.19.6` and `@opencode-ai/sdk@1.19.6` (released 2026-11-17). The server
talks to it only through the SDK's v2 client, `@opencode-ai/sdk/v2`.

Findings for task 3.1, each checked against a running `opencode serve` with a real model (Model
Studio Token Plan, `qwen4-max`) on 2026-12-01:

| Question                                                                   | Answer                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (a) Can permissions allow edits under `models/` and refuse them elsewhere? | **Yes.** `"permission": { "edit": { "*": "deny", "models/**": "allow" } }`, patterns relative to the project folder. A `write` to `models/probe-ok.txt` succeeded and one to `src/probe-bad.txt` failed with "The user has specified a rule which prevents you from using this specific tool call". This covers OpenCode's own edit tools only, not `bash`. |
| (b) Can the SDK ask a side question outside a session's history?           | **Not inside a session**, but a throwaway session does it: `session.create`, `session.prompt` with every tool off, read the answer, `session.delete`. The user's session never sees it.                                                                                                                                                                     |
| (c) Can the built-in shell, edit and write tools be turned off?            | **Yes, per message:** `session.promptAsync({ tools: { bash: false, edit: false, write: false, patch: false } })`. The agent then reported only `glob, grep, question, read, skill, task, todowrite, webfetch`. `task` starts subagents, so it must be turned off too when the shell is.                                                                     |

SDK calls used:

- start a session: `session.create({ title })`
- send a message: `session.promptAsync({ sessionID, parts: [{ type: "text", text }], tools? })`
- stream events: `event.subscribe()`, then `for await (const e of r.stream)`; a turn ends with
  `session.idle` for that session, tool calls arrive as `message.part.updated` with a `tool` part
- read the history when a session is reopened: `session.messages({ sessionID })`
- side question: `session.create`, `session.prompt` (waits for the reply), `session.delete`

`opencode serve` warns that it is unsecured without `OPENCODE_SERVER_PASSWORD`. The proof of
concept binds it to `127.0.0.1` only.

### Keeping OpenCode to the session

OpenCode reads the user's own configuration and, by default, Claude Code's. Each session's
OpenCode gets its own `XDG_CONFIG_HOME`, `XDG_DATA_HOME`, `XDG_STATE_HOME` and `XDG_CACHE_HOME`,
`OPENCODE_CONFIG` pointing at the generated config, and `OPENCODE_DISABLE_CLAUDE_CODE=1`.

## The LLM provider

Any OpenAI-compatible endpoint. Configure it in `hosted/.env` (git-ignored):

```sh
ELMSTEAD_LLM_BASE_URL=https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1
ELMSTEAD_LLM_MODEL=qwen4-max
ELMSTEAD_LLM_READS_IMAGES=true
ELMSTEAD_LLM_API_KEY=...
```

Or leave `ELMSTEAD_LLM_API_KEY` out and set `ELMSTEAD_LLM_KEY_FROM_QWEN=token-plan` to read the
key of that provider from Qwen Code's `~/.qwen/settings.json`. The key is passed to OpenCode as
an environment variable and never written to the clone.

The Model Studio Token Plan is the provider for the MVP. Check a plan's terms before serving
other people with it.

## Running the proof of concept

From the repo root, with the root `npm ci` done:

```sh
cd hosted
npm ci
cp .env.example .env   # then fill in the provider
npm start              # http://127.0.0.1:5190/
```

Open the page, choose **Start a new sketch**, and describe your home. Each session:

- is a `git clone --local` of `ELMSTEAD_BASE` (default `main`) under `hosted/data/sessions/<id>/`,
  on a new branch `session/<id>`, with the repo's `node_modules` linked in;
- runs its own `opencode serve` and viewer dev server on free ports on `127.0.0.1`;
- after each turn, commits what changed under `models/`, checks each model or revision the turn
  touched with `check --report` for the status line, and fetches `session/<id>` back into the
  repo through a git bundle. Nothing is pushed.

Reopen an earlier sketch from the start page: the chat comes back, and the viewer shows the last
model that passed. `hosted/data/sessions/<id>/events.jsonl` holds the agent's raw events (the
debug view, for now), and `opencode.log` and `viewer.log` the two servers' output.

What it leaves out, from the MVP's tasks: containers, network rules and passwords (groups 3–4),
the measurements guardrail (7.2), the after-turn revert outside `models/` (7.3; OpenCode's
edit tools are already confined to `models/`, but the shell is not) and the scoped tools (8).
Every session's viewer shares the repo's `node_modules/.vite` cache.

```sh
npm run typecheck
npm test               # unit tests: progress steps, status line, config
```
