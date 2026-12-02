/** Git for a session: its clone, its commits, and bringing its branch back to the server's repo. */
import { execFile } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);

export async function git(cwd: string, ...args: string[]): Promise<string> {
  const { stdout } = await exec("git", args, { cwd, maxBuffer: 16 * 1024 * 1024 });
  return stdout.trim();
}

/**
 * A new clone of `repo` at `base`, on a new branch, with the repo's node_modules linked in so the
 * pipeline runs, and the link, uploads and out/ kept out of git.
 */
export async function cloneSession(repo: string, base: string, dir: string, branch: string): Promise<void> {
  await exec("git", ["clone", "--quiet", "--local", "--branch", base, repo, dir]);
  await git(dir, "switch", "--quiet", "-c", branch);
  // Commits in a session are the agent's, not the person running the server.
  await git(dir, "config", "user.name", "elmstead session");
  await git(dir, "config", "user.email", "session@elmstead.invalid");
  appendFileSync(join(dir, ".git", "info", "exclude"), "\nnode_modules\nuploads/\nout/\n");
  if (!existsSync(join(dir, "node_modules"))) symlinkSync(join(repo, "node_modules"), join(dir, "node_modules"));
  mkdirSync(join(dir, "uploads"), { recursive: true });
}

/** Commit whatever the turn changed under models/; returns false when there was nothing. */
export async function commitModels(dir: string, message: string): Promise<boolean> {
  await git(dir, "add", "-A", "--", "models");
  const staged = await git(dir, "diff", "--cached", "--name-only");
  if (!staged) return false;
  await git(dir, "commit", "--quiet", "-m", message);
  return true;
}

/** Files changed since `ref`, committed or not. */
export async function changedSince(dir: string, ref: string): Promise<string[]> {
  const committed = (await git(dir, "diff", "--name-only", ref, "HEAD")).split("\n");
  const working = (await git(dir, "status", "--porcelain")).split("\n").map((l) => l.slice(3));
  return [...new Set([...committed, ...working].filter(Boolean))];
}

/**
 * Bring the session's branch into the server's repo through a bundle, so the server never reads
 * the clone's own repository (its hooks or config). Never pushes anywhere.
 */
export async function fetchBack(repo: string, dir: string, branch: string, handoff: string): Promise<void> {
  mkdirSync(handoff, { recursive: true });
  const bundle = join(handoff, "session.bundle");
  await git(dir, "bundle", "create", bundle, branch);
  await git(repo, "fetch", "--quiet", bundle, `+${branch}:${branch}`);
}
