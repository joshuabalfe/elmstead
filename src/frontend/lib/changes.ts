/**
 * The Changes panel's state for the shown revision's diff, apart from the scene so what it counts and
 * lists, for which storeys, can be tested without a browser.
 */
import type { DiffStatus, ModelDiff } from "../../shared/diff/index.js";
import type { ChangeCategory, ChangeGroup } from "../state/store.js";
import { DIFF_COLOURS } from "./diff.js";

const STATUSES = ["added", "changed", "removed"] as const;
const SIGN: Record<DiffStatus, string> = { added: "+", changed: "~", removed: "−" };

/**
 * Each category's count with whether its checkbox is on, then every change of the shown storeys, by
 * storey in the model's order, for the categories that are on. A storey with nothing to list is left out.
 */
export function changesState(
  diff: ModelDiff,
  categories: Readonly<Record<DiffStatus, boolean>>,
  storeys: readonly { id: string; name: string }[],
  isShown: (id: string) => boolean,
): { categories: ChangeCategory[]; groups: ChangeGroup[] } {
  const listed: ChangeCategory[] = STATUSES.map((status) => ({
    status,
    count: diff[status].length,
    checked: categories[status],
    fill: DIFF_COLOURS[status].fill,
    accent: DIFF_COLOURS[status].accent,
  }));
  const groups: ChangeGroup[] = [];
  for (const storey of storeys) {
    if (!isShown(storey.id)) continue;
    const entries = STATUSES.flatMap((status) =>
      categories[status]
        ? diff[status]
            .filter((e) => e.storey === storey.id)
            .map((e) => ({ id: e.id, status, label: `${SIGN[status]} ${e.id}`, color: DIFF_COLOURS[status].accent }))
        : [],
    );
    if (entries.length) groups.push({ storeyId: storey.id, storeyName: storey.name, entries });
  }
  return { categories: listed, groups };
}
