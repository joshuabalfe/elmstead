/** The proof of concept's settings, from the environment and `hosted/.env`. See README.md. */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const HOSTED_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export interface Config {
  /** The repo sessions are cloned from and their branches fetched back into. */
  repo: string;
  /** The branch a new session starts from. */
  base: string;
  /** Where sessions keep their clones, chat data and records. */
  data: string;
  port: number;
  llm: { baseUrl: string; model: string; apiKey: string; readsImages: boolean };
}

/** `KEY=value` lines; `#` comments and blank lines ignored. Values already in the environment win. */
export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m || line.trimStart().startsWith("#")) continue;
    out[m[1]!] = m[2]!.replace(/^(["'])(.*)\1$/, "$2");
  }
  return out;
}

/** A provider's key from Qwen Code's settings, so the key need not be copied anywhere. */
function keyFromQwen(provider: string): string {
  const path = join(homedir(), ".qwen", "settings.json");
  const settings = JSON.parse(readFileSync(path, "utf8")) as { providers?: Record<string, { apiKey?: string }> };
  const key = settings.providers?.[provider]?.apiKey;
  if (!key) throw new Error(`no apiKey for provider "${provider}" in ${path}`);
  return key;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const file = join(HOSTED_DIR, ".env");
  const e = { ...(existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {}), ...env };
  const need = (name: string): string => {
    const v = e[name];
    if (!v) throw new Error(`${name} is not set: set it in hosted/.env or the environment (see hosted/README.md)`);
    return v;
  };
  const apiKey =
    e.ELMSTEAD_LLM_API_KEY || (e.ELMSTEAD_LLM_KEY_FROM_QWEN ? keyFromQwen(e.ELMSTEAD_LLM_KEY_FROM_QWEN) : "");
  if (!apiKey)
    throw new Error("set ELMSTEAD_LLM_API_KEY, or ELMSTEAD_LLM_KEY_FROM_QWEN to a provider in ~/.qwen/settings.json");
  const port = Number(e.ELMSTEAD_HOSTED_PORT ?? 5190);
  if (!Number.isInteger(port) || port <= 0)
    throw new Error(`ELMSTEAD_HOSTED_PORT is not a port: ${e.ELMSTEAD_HOSTED_PORT}`);
  return {
    repo: resolve(e.ELMSTEAD_REPO ?? join(HOSTED_DIR, "..")),
    base: e.ELMSTEAD_BASE ?? "main",
    data: resolve(e.ELMSTEAD_DATA ?? join(HOSTED_DIR, "data")),
    port,
    llm: {
      baseUrl: need("ELMSTEAD_LLM_BASE_URL"),
      model: need("ELMSTEAD_LLM_MODEL"),
      apiKey,
      readsImages: e.ELMSTEAD_LLM_READS_IMAGES === "true",
    },
  };
}
