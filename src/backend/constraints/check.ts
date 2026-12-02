import type { Issue } from "../checks/issue.js";
import type { BuildingModel } from "../../shared/schema/schema.js";
import {
  ConstraintError,
  indexModel,
  lookup,
  measureConstraintPoints,
  type ConstraintMeasurement,
  type ModelIndex,
  type Scope,
} from "./resolve.js";
import { DEFAULT_TOLERANCE, type Constraint, type ConstraintGroup } from "../../shared/constraints/schema.js";
import type { ResolvedConstraint } from "../../shared/constraints/types.js";

export interface ConstraintsReport {
  issues: Issue[];
  met: number;
  total: number;
  /** Every constraint that could be measured, met or not. */
  resolved: ResolvedConstraint[];
  /** Every constraint checked, as written, and whether it was met; one that could not be measured was not. */
  results: { id: string; met: boolean; constraint: Constraint }[];
}

/** The group's scope, or an ERROR against the scope id when the model has no such storey or room. */
function scopeOf(ix: ModelIndex, group: ConstraintGroup): Scope | Issue {
  const [kind, id] =
    group.storey !== undefined ? (["storey", group.storey] as const) : (["room", group.room!] as const);
  try {
    return { kind, id, storey: lookup(ix, id, [kind], kind).storey };
  } catch (e) {
    if (!(e instanceof ConstraintError)) throw e;
    return { level: "ERROR", id, message: `constraint group's ${kind}: ${e.message}` };
  }
}

/**
 * Measure every constraint against the model. Each one that cannot be measured or is not met is an
 * ERROR against its id, ending with its group's scope; the others still run.
 */
export function checkConstraints(model: BuildingModel, groups: readonly ConstraintGroup[]): ConstraintsReport {
  const ix = indexModel(model);
  const issues: Issue[] = [];
  const resolved: ResolvedConstraint[] = [];
  const results: ConstraintsReport["results"] = [];
  let met = 0;
  let total = 0;
  for (const group of groups) {
    total += group.constraints.length;
    const scope = scopeOf(ix, group);
    if ("level" in scope) {
      issues.push(scope);
      for (const c of group.constraints) results.push({ id: c.id, met: false, constraint: c });
      continue;
    }
    for (const c of group.constraints) {
      const tolerance = c.tolerance ?? DEFAULT_TOLERANCE;
      let measurement: ConstraintMeasurement;
      try {
        measurement = measureConstraintPoints(ix, c, scope);
      } catch (e) {
        if (!(e instanceof ConstraintError)) throw e;
        issues.push({ level: "ERROR", id: c.id, message: `${e.message} (${scope.id})` });
        results.push({ id: c.id, met: false, constraint: c });
        continue;
      }
      resolved.push({
        id: c.id,
        scope: scope.id,
        storey: scope.storey,
        from: measurement.from,
        to: measurement.to,
        span: measurement.span,
        distance: c.distance,
      });
      const ok = Math.abs(measurement.distance - c.distance) <= tolerance;
      results.push({ id: c.id, met: ok, constraint: c });
      if (ok) met++;
      else
        issues.push({
          level: "ERROR",
          id: c.id,
          message: `is ${measurement.distance} mm, should be ${c.distance} ±${tolerance} mm (${scope.id})`,
        });
    }
  }
  return { issues, met, total, resolved, results };
}
