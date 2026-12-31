/**
 * Which context groups the viewer draws (openspec change elm-105-add-context-groups): the master switch, a group's
 * checkbox and `?context=0` / `?contextOff=`, as the scenarios of the ifc-viewer spec read.
 */
import { describe, expect, it } from "vitest";
import {
  contextGroupsOf,
  groupDrawn,
  normaliseSelection,
  parseSelection,
  selectionParams,
  toggleGroup,
  toggleMaster,
  type ContextSelection,
} from "../src/frontend/lib/context-groups.js";

const two = [
  { id: "picton-road", name: "Picton Road" },
  { id: "culver-park", name: "Culver Park" },
];
const query = (s: string) => parseSelection(new URLSearchParams(s));
const sel = (context: boolean, ...off: string[]): ContextSelection => ({ context, contextOff: new Set(off) });

describe("the groups of a model's context", () => {
  it("are listed once, in the order they first appear, with the first name given", () => {
    expect(
      contextGroupsOf([
        { group: "Picton Road" },
        { group: "Culver Park" },
        { group: "Picton Road" },
        { group: "culver-park" },
      ]),
    ).toEqual(two);
  });

  it("put a reference with no group in Other, with one named Other", () => {
    expect(contextGroupsOf([{}, { group: "Other" }, { group: "Culver Park" }])).toEqual([
      { id: "other", name: "Other" },
      { id: "culver-park", name: "Culver Park" },
    ]);
    expect(contextGroupsOf([])).toEqual([]);
  });
});

describe("reading the URL", () => {
  it("draws every group when it says nothing", () => {
    expect(query("")).toEqual(sel(true));
    expect(groupDrawn(query(""), "culver-park")).toBe(true);
  });

  it("draws none with ?context=0, whatever contextOff says", () => {
    const off = query("context=0&contextOff=culver-park");
    expect(off.context).toBe(false);
    expect(groupDrawn(off, "picton-road")).toBe(false);
  });

  it("starts the groups named in contextOff off, in lower case, ignoring blanks", () => {
    const s = query("contextOff=Culver-Park,,%20picton-road%20");
    expect([...s.contextOff].sort()).toEqual(["culver-park", "picton-road"]);
    expect(groupDrawn(query("contextOff=culver-park"), "culver-park")).toBe(false);
    expect(groupDrawn(query("contextOff=culver-park"), "picton-road")).toBe(true);
  });
});

describe("settling a selection against the model's groups", () => {
  it("drops an identifier the model has no group for", () => {
    expect(normaliseSelection(sel(true, "nowhere"), two)).toEqual(sel(true));
    expect(normaliseSelection(sel(true, "nowhere", "culver-park"), two)).toEqual(sel(true, "culver-park"));
  });

  it("turns Context off when every group is off", () => {
    expect(normaliseSelection(sel(true, "picton-road", "culver-park"), two)).toEqual(sel(false));
  });

  it("keeps a selection as it is when the model has no groups to judge it by", () => {
    expect(normaliseSelection(sel(true, "culver-park"), [])).toEqual(sel(true, "culver-park"));
  });
});

describe("the group checkboxes", () => {
  it("hide one group and leave the rest drawn", () => {
    const hidden = toggleGroup(sel(true), two, "culver-park");
    expect(hidden).toEqual(sel(true, "culver-park"));
    expect(groupDrawn(hidden, "picton-road")).toBe(true);
    expect(selectionParams(hidden, two)).toEqual({ context: null, contextOff: "culver-park" });
  });

  it("show a hidden group again", () => {
    expect(toggleGroup(sel(true, "culver-park"), two, "culver-park")).toEqual(sel(true));
  });

  it("turn the Context switch off when the last drawn group is unchecked", () => {
    const last = toggleGroup(sel(true, "culver-park"), two, "picton-road");
    expect(last).toEqual(sel(false));
    expect(selectionParams(last, two)).toEqual({ context: "0", contextOff: null });
  });

  it("show only that group when it is checked while Context is off", () => {
    const only = toggleGroup(sel(false), two, "culver-park");
    expect(only).toEqual(sel(true, "picton-road"));
    expect(groupDrawn(only, "culver-park")).toBe(true);
  });
});

describe("the Context switch", () => {
  it("hides every group when it is turned off, and shows every group when it is turned on again", () => {
    const off = toggleMaster(sel(true, "culver-park"));
    expect(off).toEqual(sel(false));
    expect(toggleMaster(off)).toEqual(sel(true));
  });

  it("is on while any group is drawn", () => {
    expect(toggleMaster(sel(true, "picton-road")).context).toBe(false);
  });
});

describe("writing the URL", () => {
  it("writes nothing for every group drawn", () => {
    expect(selectionParams(sel(true), two)).toEqual({ context: null, contextOff: null });
  });

  it("names the hidden groups in the order the model lists them, and nothing the model does not have", () => {
    expect(
      selectionParams(sel(true, "culver-park", "picton-road", "nowhere"), [...two, { id: "other", name: "Other" }]),
    ).toEqual({
      context: null,
      contextOff: "picton-road,culver-park",
    });
  });

  it("writes context=0 alone while Context is off", () => {
    expect(selectionParams(sel(false, "culver-park"), two)).toEqual({ context: "0", contextOff: null });
  });
});
