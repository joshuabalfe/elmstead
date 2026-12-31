/**
 * The viewer's status-line notes: one slot for each source, so one source's refresh keeps the others,
 * joined in a fixed order.
 */
import { describe, expect, it } from "vitest";
import { createStatusNotes, SNAPSHOT_NOTE_SOURCES } from "../src/frontend/lib/status-notes.js";

describe("status-line notes", () => {
  it("joins every source's note in the fixed order, whatever order they were set in", () => {
    const notes = createStatusNotes();
    notes.set("infill", " · infill");
    notes.set("context", " · context");
    notes.set("diff", " · diff");
    notes.set("layers", " · layers");
    notes.set("storeys", " · storeys");
    expect(notes.text()).toBe(" · storeys · layers · diff · context · infill");
    expect(notes.text(SNAPSHOT_NOTE_SOURCES)).toBe(" · diff · context · infill");
  });

  it("clears one source's note and keeps the others", () => {
    const notes = createStatusNotes();
    notes.set("diff", " · removed elements need x built");
    notes.set("context", " · context models need building: y");
    notes.set("diff", "");
    expect(notes.text()).toBe(" · context models need building: y");
    expect(notes.get("diff")).toBe("");
    notes.clear();
    expect(notes.text()).toBe("");
  });
});
