import react from "@vitejs/plugin-react";
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, searchForWorkspaceRoot } from "vite";
import { outDir, PROJECT_ROOT } from "../../backend/root.js";
import { elmstead } from "./plugin.js";

const out = outDir();
const wasmDir = join(PROJECT_ROOT, "node_modules", "web-ifc");
/**
 * Host names the viewer answers besides localhost, comma-separated, for a viewer reached through
 * another name: a proxy, a tunnel or a LAN address. Unset, Vite's own default applies.
 */
const extraHosts = (process.env.ELMSTEAD_VIEWER_HOSTS ?? "")
  .split(",")
  .map((h) => h.trim())
  .filter(Boolean);
const allowedHosts = extraHosts.length ? { allowedHosts: extraHosts } : {};
/**
 * Vite serves files only from the workspace; node_modules linked in from elsewhere (as in a hosted
 * session's clone) resolves outside it, so allow its real path too. The same folder otherwise.
 */
const root = join(import.meta.dirname, "..");
const fsAllow = [searchForWorkspaceRoot(root), realpathSync(join(PROJECT_ROOT, "node_modules"))];

export default defineConfig({
  root,
  plugins: [elmstead({ out, wasmDir }), react()],
  server: { port: 5173, strictPort: false, fs: { allow: fsAllow }, ...allowedHosts },
  preview: { port: 4173, strictPort: false, ...allowedHosts },
  build: { outDir: "../../dist", emptyOutDir: true },
  logLevel: "warn",
});
