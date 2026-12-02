import assert from "node:assert/strict";
import { test } from "node:test";
import { progressStep } from "../server/progress.js";

test("maps reads, edits, checks and builds to plain steps", () => {
  assert.equal(progressStep({ tool: "read", input: { filePath: "/x/models/house/index.ts" } }), "Reading");
  assert.equal(progressStep({ tool: "edit" }), "Editing the model");
  assert.equal(
    progressStep({ tool: "bash", input: { command: "npm run check -- models/house" } }),
    "Checking the model",
  );
  assert.equal(progressStep({ tool: "bash", input: { command: "npm run all -- models/house" } }), "Building the model");
  assert.equal(progressStep({ tool: "bash", input: { command: "git add -A && git commit -m x" } }), "Saving a version");
});

test("falls back to a generic step for an unknown tool or command", () => {
  assert.equal(progressStep({ tool: "something-new" }), "Working");
  assert.equal(progressStep({ tool: "bash", input: { command: "ls -la" } }), "Working");
});

test("never puts a path or command in a step", () => {
  for (const call of [
    { tool: "read", input: { filePath: "/secret/path.ts" } },
    { tool: "bash", input: { command: "cat /etc/passwd" } },
    { tool: "write", input: { filePath: "models/house/index.ts" } },
  ]) {
    const step = progressStep(call);
    assert.ok(!step.includes("/"), step);
    assert.ok(!/passwd|index\.ts/.test(step), step);
  }
});
