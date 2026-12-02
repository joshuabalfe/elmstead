import assert from "node:assert/strict";
import { test } from "node:test";
import { label, modelOf, statusLine } from "../server/status.js";

const files = new Set([
  "models/house/index.ts",
  "models/examples/cottage/index.ts",
  "models/house/revisions/attic/index.ts",
]);
const exists = (p: string) => files.has(p);

test("finds the model a changed file belongs to", () => {
  assert.equal(modelOf("models/house/ground.ts", exists), "models/house");
  assert.equal(modelOf("models/house/constraints.ts", exists), "models/house");
  assert.equal(modelOf("models/examples/cottage/index.ts", exists), "models/examples/cottage");
});

test("finds a revision, file or folder", () => {
  assert.equal(modelOf("models/house/revisions/idea.ts", exists), "models/house/revisions/idea.ts");
  assert.equal(modelOf("models/house/revisions/idea.constraints.ts", exists), "models/house/revisions/idea.ts");
  assert.equal(modelOf("models/house/revisions/attic/roof.ts", exists), "models/house/revisions/attic");
});

test("ignores files outside a model", () => {
  assert.equal(modelOf("src/backend/cli/index.ts", exists), undefined);
  assert.equal(modelOf("models/README.md", exists), undefined);
});

test("says plainly how a model stands", () => {
  const c = { file: "c.ts", met: 6, total: 6 };
  assert.equal(
    statusLine({ name: "house", passed: true, issues: [], constraints: c }),
    "Your home as it is: checks pass, 6 of 6 measurements met",
  );
  assert.equal(
    statusLine({
      name: "house",
      passed: false,
      issues: [{ level: "ERROR", message: "x" }],
      constraints: { ...c, met: 5 },
    }),
    "Your home as it is: 1 problem to fix, 5 of 6 measurements met",
  );
  assert.equal(
    statusLine({ name: "house", passed: true, issues: [], constraints: { file: null, met: 0, total: 0 } }),
    "Your home as it is: checks pass",
  );
});

test("names an idea by its revision", () => {
  assert.equal(label("house@rear-extension"), "Your idea (rear extension)");
  assert.equal(label("house@a@b-c"), "Your idea (a, b c)");
});
