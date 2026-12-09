import { describe, expect, it } from "vitest";
import { decideShortcut, type KeyFacts, type ShortcutState } from "../src/frontend/lib/shortcuts.js";

const key = (code: string, more: Partial<KeyFacts> = {}): KeyFacts => ({
  code,
  repeat: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  shiftKey: false,
  inFormControl: false,
  inStoreySlider: false,
  inSunSlider: false,
  ...more,
});
const ready: ShortcutState = { walking: false, diffAvailable: true, storeyDisabled: false, revisionDisabled: false };
const NOTHING = { preventDefault: false, stopPropagation: false, action: null };

describe("decideShortcut", () => {
  it("steps the storey with the up and down arrows, up being +1", () => {
    expect(decideShortcut(key("ArrowUp"), ready)).toEqual({
      preventDefault: true,
      stopPropagation: false,
      action: { kind: "stepStorey", direction: 1 },
    });
    expect(decideShortcut(key("ArrowDown"), ready).action).toEqual({ kind: "stepStorey", direction: -1 });
  });

  it("steps the revision with the left and right arrows, right being +1", () => {
    expect(decideShortcut(key("ArrowRight"), ready).action).toEqual({ kind: "stepRevision", direction: 1 });
    expect(decideShortcut(key("ArrowLeft"), ready).action).toEqual({ kind: "stepRevision", direction: -1 });
  });

  it("toggles Diff with D", () => {
    expect(decideShortcut(key("KeyD"), ready)).toEqual({
      preventDefault: true,
      stopPropagation: false,
      action: { kind: "toggleDiff" },
    });
  });

  it("ignores every shortcut with a modifier held", () => {
    for (const modifier of ["ctrlKey", "altKey", "metaKey", "shiftKey"] as const)
      for (const code of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyD"])
        expect(decideShortcut(key(code, { [modifier]: true }), ready), `${modifier} ${code}`).toEqual(NOTHING);
  });

  it("ignores keys that are no shortcut", () => {
    expect(decideShortcut(key("KeyA"), ready)).toEqual(NOTHING);
    expect(decideShortcut(key("Enter"), ready)).toEqual(NOTHING);
  });

  it("leaves a form control its own keys", () => {
    for (const code of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyD"])
      expect(decideShortcut(key(code, { inFormControl: true }), ready), code).toEqual(NOTHING);
  });

  it("does nothing in walk mode, where the arrows and D move the camera", () => {
    const walking = { ...ready, walking: true };
    for (const code of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyD"])
      expect(decideShortcut(key(code), walking), code).toEqual(NOTHING);
    // Not even the slider's arrows are taken from it.
    expect(decideShortcut(key("ArrowUp", { inStoreySlider: true }), walking)).toEqual(NOTHING);
  });

  it("does nothing while its subject is unavailable", () => {
    expect(decideShortcut(key("ArrowUp"), { ...ready, storeyDisabled: true })).toEqual(NOTHING);
    expect(decideShortcut(key("ArrowLeft"), { ...ready, revisionDisabled: true })).toEqual(NOTHING);
    expect(decideShortcut(key("KeyD"), { ...ready, diffAvailable: false })).toEqual(NOTHING);
  });

  it("toggles Diff once for a held D, but steps a held arrow's storey each time", () => {
    expect(decideShortcut(key("KeyD", { repeat: true }), ready)).toEqual(NOTHING);
    expect(decideShortcut(key("ArrowUp", { repeat: true }), ready).action).toEqual({
      kind: "stepStorey",
      direction: 1,
    });
  });

  it("takes a held left or right arrow from the browser but steps the revision once", () => {
    expect(decideShortcut(key("ArrowRight", { repeat: true }), ready)).toEqual({
      preventDefault: true,
      stopPropagation: false,
      action: null,
    });
  });

  describe("with the storey slider focused", () => {
    const onSlider = { inStoreySlider: true };

    it("takes every arrow from the slider and stops it seeing them", () => {
      for (const code of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"])
        expect(decideShortcut(key(code, onSlider), ready), code).toMatchObject({
          preventDefault: true,
          stopPropagation: true,
        });
    });

    it("takes the arrows even with a modifier held or no shortcut to run, rather than let the slider move", () => {
      expect(decideShortcut(key("ArrowDown", { ...onSlider, shiftKey: true }), ready)).toEqual({
        preventDefault: true,
        stopPropagation: true,
        action: null,
      });
      expect(decideShortcut(key("ArrowUp", onSlider), { ...ready, storeyDisabled: true })).toEqual({
        preventDefault: true,
        stopPropagation: true,
        action: null,
      });
    });

    it("still steps the storey, and leaves D alone to bubble", () => {
      expect(decideShortcut(key("ArrowDown", onSlider), ready).action).toEqual({ kind: "stepStorey", direction: -1 });
      expect(decideShortcut(key("KeyD", onSlider), ready)).toMatchObject({ stopPropagation: false });
    });
  });

  describe("with the sun slider focused", () => {
    const onSlider = { inSunSlider: true };

    it("leaves every arrow to the slider", () => {
      for (const code of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"])
        expect(decideShortcut(key(code, onSlider), ready), code).toEqual(NOTHING);
    });

    it("still lets D toggle Diff", () => {
      expect(decideShortcut(key("KeyD", onSlider), ready).action).toEqual({ kind: "toggleDiff" });
    });
  });
});
