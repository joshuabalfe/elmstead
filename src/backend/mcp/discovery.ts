/**
 * How the MCP server finds the running viewer's dev server: `ELMSTEAD_VIEWER_URL` when set, else the
 * discovery record the dev server writes in the output directory (`.viewer.json`).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DISCOVERY_FILE } from "../../shared/bridge.js";
import { outDir } from "../root.js";

export function discoveryPath(out: string = outDir()): string {
  return join(out, DISCOVERY_FILE);
}

/** The URL in a discovery record, or undefined when the file is missing or unreadable. */
export function readDiscovery(file: string): string | undefined {
  try {
    if (!existsSync(file)) return undefined;
    const parsed = JSON.parse(readFileSync(file, "utf8")) as { url?: unknown };
    return typeof parsed.url === "string" && parsed.url ? parsed.url : undefined;
  } catch {
    return undefined;
  }
}

export type ResolvedViewer = { url: string } | { missing: string };

/** Resolve the viewer dev server's URL: `ELMSTEAD_VIEWER_URL` first, then the discovery record. */
export function resolveViewerUrl(env: NodeJS.ProcessEnv = process.env, file: string = discoveryPath()): ResolvedViewer {
  const fromEnv = typeof env.ELMSTEAD_VIEWER_URL === "string" ? env.ELMSTEAD_VIEWER_URL.trim() : "";
  if (fromEnv) return { url: fromEnv.replace(/\/+$/, "") };
  const fromFile = readDiscovery(file);
  if (fromFile) return { url: fromFile.replace(/\/+$/, "") };
  return {
    missing: `no running viewer found: start one with npm run view (no discovery record at ${file} and ELMSTEAD_VIEWER_URL is unset)`,
  };
}
