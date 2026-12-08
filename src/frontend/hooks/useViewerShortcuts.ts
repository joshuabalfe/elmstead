import { useEffect } from "react";
import { decideShortcut } from "../lib/shortcuts.js";
import type { ViewerApi } from "../scene/engine.js";
import type { ViewerState } from "../state/store.js";

/** Storey, revision and Diff keyboard shortcuts, with the focus and walk-mode exceptions (see `decideShortcut`). */
export function useViewerShortcuts(engine: ViewerApi | null, state: ViewerState): void {
  useEffect(() => {
    if (!engine) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const decision = decideShortcut(
        {
          code: event.code,
          repeat: event.repeat,
          ctrlKey: event.ctrlKey,
          altKey: event.altKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          // A focused switch is a checkbox: it has no arrows or typing of its own, so keep the shortcuts.
          inFormControl:
            target instanceof HTMLElement &&
            target.matches("input:not([type=checkbox]):not([type=radio]), select, textarea"),
          inStoreySlider: target instanceof HTMLElement && target.closest("#storeys") !== null,
          inSunSlider: target instanceof HTMLElement && target.closest("#sun-slider") !== null,
        },
        state,
      );
      // Stop the event before the slider's own handler sees it.
      if (decision.preventDefault) event.preventDefault();
      if (decision.stopPropagation) event.stopPropagation();
      const action = decision.action;
      if (!action) return;
      if (action.kind === "toggleDiff") void engine.toggleDiff();
      else if (action.kind === "stepStorey") void engine.stepStorey(action.direction);
      else void engine.stepRevision(action.direction);
    };
    // Capture so preventDefault runs before a focused select's native arrow handling, which would
    // otherwise move the select and the shortcut both.
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [engine, state.walking, state.diffAvailable, state.storeyDisabled, state.revisionDisabled]);
}
