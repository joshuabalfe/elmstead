/**
 * Plain progress steps from the agent's tool calls, for the homeowner: what it is doing, never a
 * file path, command or its output. The raw call is kept for the debug view.
 */

export interface ToolCall {
  tool: string;
  /** The tool's input as OpenCode reports it; only `command` is looked at, for bash. */
  input?: Record<string, unknown>;
}

/** What a shell command is doing, from the pipeline command it runs. */
function shellStep(command: string): string {
  if (/\bnpm run (all|build)\b/.test(command)) return "Building the model";
  if (/\bnpm run render\b/.test(command)) return "Drawing the plans and 3D views";
  if (/\bnpm run check\b/.test(command)) return "Checking the model";
  if (/\bgit commit\b/.test(command)) return "Saving a version";
  if (/\b(curl|wget)\b/.test(command)) return "Reading the page you linked";
  return "Working";
}

export function progressStep(call: ToolCall): string {
  switch (call.tool) {
    case "read":
      return "Reading";
    case "edit":
    case "write":
    case "patch":
    case "multiedit":
      return "Editing the model";
    case "glob":
    case "grep":
    case "list":
      return "Looking through the files";
    case "webfetch":
      return "Reading the page you linked";
    case "todowrite":
    case "todoread":
      return "Planning";
    case "skill":
      return "Reading the instructions for this";
    case "task":
      return "Working on part of it";
    case "bash":
      return shellStep(typeof call.input?.command === "string" ? call.input.command : "");
    default:
      return "Working";
  }
}
