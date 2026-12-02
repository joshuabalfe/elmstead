import assert from "node:assert/strict";
import { test } from "node:test";
import { loadConfig, parseEnv } from "../server/config.js";

test("reads KEY=value lines, ignoring comments and quotes", () => {
  assert.deepEqual(parseEnv("# c\nA=1\n B = \"two\" \n\nC='3'\n"), { A: "1", B: "two", C: "3" });
});

test("fails at start with a clear message when the provider is missing", () => {
  assert.throws(
    () => loadConfig({ ELMSTEAD_LLM_API_KEY: "k", ELMSTEAD_LLM_MODEL: "m", ELMSTEAD_LLM_BASE_URL: "" }),
    /ELMSTEAD_LLM_BASE_URL is not set/,
  );
  assert.throws(
    () =>
      loadConfig({
        ELMSTEAD_LLM_API_KEY: "k",
        ELMSTEAD_LLM_BASE_URL: "u",
        ELMSTEAD_LLM_MODEL: "m",
        ELMSTEAD_HOSTED_PORT: "x",
      }),
    /not a port/,
  );
});
