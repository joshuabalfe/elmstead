import { defaultExclude, defineConfig } from "vitest/config";

/**
 * The single source of the test groups: each entry is a vitest project and a CI job, named for what
 * its files need: `browser-*` drive headless Chromium, `subprocess-cli` runs the CLI under tsx,
 * `ifc-validation` needs uv and IfcOpenShell. The `unit` project runs every file no group names, with
 * none of those, so a new test file is a unit test until it is given a group. tests/ci-config.test.ts
 * checks the CI matrix against this table.
 */
export const GROUPS = {
  "browser-plan-vs-3d": ["tests/plan-vs-3d.test.ts", "tests/plan-vs-3d-elmstead.test.ts"],
  "browser-storey-selection": ["tests/viewer-storey-selection.test.ts"],
  "browser-storey-labels": ["tests/viewer-storey-labels.test.ts", "tests/viewer-camera-controls.test.ts"],
  "browser-roof": ["tests/viewer-roof.test.ts"],
  "browser-roof-diff": ["tests/viewer-roof-diff.test.ts"],
  "browser-storey-keys": ["tests/viewer-storey-keys.test.ts"],
  "browser-presentation": ["tests/viewer-presentation.test.ts", "tests/viewer-ground.test.ts"],
  "browser-styles": ["tests/viewer-styles.test.ts"],
  "browser-labels": ["tests/viewer-labels.test.ts", "tests/viewer-idle.test.ts"],
  "browser-revisions": ["tests/viewer-revisions.test.ts"],
  "browser-hot-reload": ["tests/viewer-hot-reload.test.ts"],
  "browser-diff-mode": ["tests/viewer-diff-mode.test.ts"],
  "browser-diff-ghosts": ["tests/viewer-diff-ghosts.test.ts", "tests/viewer-diff-parts.test.ts"],
  "browser-identify": ["tests/viewer-identify.test.ts", "tests/viewer-measure.test.ts"],
  "browser-sun": ["tests/viewer-sun.test.ts"],
  "browser-camera-url": ["tests/viewer-camera-url.test.ts"],
  "browser-context": ["tests/viewer-context.test.ts", "tests/viewer-context-groups.test.ts"],
  "browser-view-changes": ["tests/viewer-view-changes.test.ts"],
  "browser-viewer-mcp": ["tests/viewer-mcp.test.ts"],
  "subprocess-cli": ["tests/cli.test.ts", "tests/mcp-stdio.test.ts"],
  "ifc-validation": [
    "tests/ifc-validator.test.ts",
    "tests/snapshot.test.ts",
    "tests/toolchain.test.ts",
    "tests/watch-command.test.ts",
  ],
} as const satisfies Record<string, readonly string[]>;

/** The name of a test group, and so of its vitest project. */
export type GroupName = keyof typeof GROUPS;

/** The project that runs every test file no group names. */
export const UNIT_PROJECT = "unit";

/** The groups that drive headless Chromium are named with this prefix. */
export const BROWSER_PREFIX = "browser-";

/**
 * Where the unit project tells Playwright its browsers are: nowhere. npm ci installs Chromium, so
 * without this a unit file that launches it, by whatever route, would pass; with it, it fails.
 */
export const UNIT_NO_BROWSER = "/nonexistent/elmstead-unit-project-has-no-browser";

const named: string[] = Object.values(GROUPS).flat();

export default defineConfig({
  test: {
    projects: [
      ...Object.entries(GROUPS).map(([name, include]) => ({ test: { name, include: [...include] } })),
      // Setting exclude overrides vitest's defaults, so they are re-added explicitly.
      {
        test: {
          name: UNIT_PROJECT,
          include: ["tests/**/*.test.ts"],
          exclude: [...named, ...defaultExclude],
          env: { PLAYWRIGHT_BROWSERS_PATH: UNIT_NO_BROWSER },
        },
      },
    ],
  },
});
