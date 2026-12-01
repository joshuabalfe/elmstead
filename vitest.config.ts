import { defaultExclude, defineConfig } from "vitest/config";

/**
 * The single source of the test groups: each entry is a vitest project and a CI shard, `toolchain`
 * holds the uv/CLI-subprocess files that rest runs but test:fast skips, and `rest` runs every file
 * no group names. tests/ci-config.test.ts checks the CI matrix against this table.
 */
export const GROUPS: Record<string, string[]> = {
  "plan-vs-3d": ["tests/plan-vs-3d.test.ts", "tests/plan-vs-3d-elmstead.test.ts"],
  "viewer-storey-selection": ["tests/viewer-storey-selection.test.ts"],
  "viewer-storey-labels": ["tests/viewer-storey-labels.test.ts", "tests/viewer-camera-controls.test.ts"],
  "viewer-roof": ["tests/viewer-roof.test.ts"],
  "viewer-roof-diff": ["tests/viewer-roof-diff.test.ts"],
  "viewer-storey-keys": ["tests/viewer-storey-keys.test.ts"],
  "viewer-presentation": ["tests/viewer-presentation.test.ts"],
  "viewer-labels": ["tests/viewer-labels.test.ts"],
  "viewer-revisions": ["tests/viewer-revisions.test.ts", "tests/viewer-embed.test.ts"],
  "viewer-hot-reload": ["tests/viewer-hot-reload.test.ts"],
  "viewer-diff-mode": ["tests/viewer-diff-mode.test.ts"],
  "viewer-diff-ghosts": ["tests/viewer-diff-ghosts.test.ts"],
  "viewer-identify": ["tests/viewer-identify.test.ts", "tests/viewer-measure.test.ts"],
  cli: ["tests/cli.test.ts", "tests/cli-report.test.ts"],
  "cli-revisions": ["tests/cli-revisions.test.ts"],
  "cli-diff-snapshots": ["tests/cli-diff-snapshots.test.ts"],
  toolchain: ["tests/ifc.test.ts", "tests/snapshot.test.ts", "tests/toolchain.test.ts", "tests/watch-command.test.ts"],
};

const named = Object.values(GROUPS).flat();

export default defineConfig({
  test: {
    projects: [
      ...Object.entries(GROUPS).map(([name, include]) => ({ test: { name, include } })),
      // Setting exclude overrides vitest's defaults, so they are re-added explicitly.
      { test: { name: "rest", include: ["tests/**/*.test.ts"], exclude: [...named, ...defaultExclude] } },
    ],
  },
});
