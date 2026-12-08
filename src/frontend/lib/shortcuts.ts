/** Which keyboard shortcut a key press is, apart from the DOM so the rules can be tested without a browser. */

/** What the hook reads from the event: the key, its modifiers, and where it landed. */
export interface KeyFacts {
  code: string;
  repeat: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  /** Focus is on an input, select or textarea of its own (a checkbox or radio is not: it has no arrows or typing). */
  inFormControl: boolean;
  /** Focus is on the storey slider. */
  inStoreySlider: boolean;
  /** Focus is on the sun slider, which handles its own arrow keys. */
  inSunSlider: boolean;
}

/** What the shortcuts depend on in the viewer's state. */
export interface ShortcutState {
  walking: boolean;
  diffAvailable: boolean;
  storeyDisabled: boolean;
  revisionDisabled: boolean;
}

export type ShortcutAction =
  { kind: "toggleDiff" } | { kind: "stepStorey"; direction: 1 | -1 } | { kind: "stepRevision"; direction: 1 | -1 };

export interface ShortcutDecision {
  /** Stop the browser's own handling of the key. */
  preventDefault: boolean;
  /** Stop the event reaching the focused element's own handler. */
  stopPropagation: boolean;
  /** What the viewer should do, if anything. */
  action: ShortcutAction | null;
}

const ARROWS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

/**
 * The decision for one key press. The storey slider treats every arrow as its own step, so the viewer
 * takes them from it, except in first-person mode, where the arrows move the camera. A modifier, a
 * form control's own keys and walk mode leave the key alone.
 */
export function decideShortcut(key: KeyFacts, state: ShortcutState): ShortcutDecision {
  const none: ShortcutDecision = { preventDefault: false, stopPropagation: false, action: null };
  // The sun slider moves itself with the arrows; the viewer must not step a storey or revision from it.
  if (key.inSunSlider && ARROWS.has(key.code)) return none;
  const sliderArrow = key.inStoreySlider && !state.walking && ARROWS.has(key.code);
  const swallowed: ShortcutDecision = { ...none, preventDefault: sliderArrow, stopPropagation: sliderArrow };

  if (key.ctrlKey || key.altKey || key.metaKey || key.shiftKey) return swallowed;

  const act = (action: ShortcutAction): ShortcutDecision => ({ ...swallowed, preventDefault: true, action });

  if (key.code === "KeyD") {
    if (state.walking || key.repeat || !state.diffAvailable || key.inFormControl) return swallowed;
    return act({ kind: "toggleDiff" });
  }

  if (key.code === "ArrowUp" || key.code === "ArrowDown") {
    if (state.walking || state.storeyDisabled || key.inFormControl) return swallowed;
    return act({ kind: "stepStorey", direction: key.code === "ArrowUp" ? 1 : -1 });
  }

  if (key.code === "ArrowLeft" || key.code === "ArrowRight") {
    if (state.walking || state.revisionDisabled || key.inFormControl) return swallowed;
    // A held key is taken from the browser but steps once.
    if (key.repeat) return { ...swallowed, preventDefault: true };
    return act({ kind: "stepRevision", direction: key.code === "ArrowRight" ? 1 : -1 });
  }

  return swallowed;
}
