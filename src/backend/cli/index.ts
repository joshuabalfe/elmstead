import { outDir } from "../root.js";
import { runCli } from "./run.js";

process.exitCode = await runCli(process.argv.slice(2), { out: outDir(), log: console.log, error: console.error });
