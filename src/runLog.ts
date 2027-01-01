import { appendFileSync } from "node:fs";

const LOG_PATH = "./run-log.jsonl";

export interface PatchLogEntry {
  filePath: string;
  // pr_exists: a fix PR for this change and file came from an earlier run (a retry skipped it)
  // gave_up: it failed in MAX_FILE_ATTEMPTS runs (pipeline.ts), so it no longer holds the releases unseen
  status: "pr_opened" | "pr_exists" | "no_change_needed" | "error" | "gave_up";
  attempts?: number; // for error and gave_up: the failed runs so far, this one included. Not set when GitHub or Gemini was down (outage.ts)
  prUrl?: string;
  explanation?: string;
  typeErrors?: string[]; // what the patch adds against the SDK's types; its PR says Needs review
  error?: string;
}

export interface ChangeLogEntry {
  version: string;
  entry: string;
  methodName?: string; // what was scanned for: a method's calls,
  fieldPath?: string; // or a field's reads,
  apiVersion?: string; // or pins of an older API version than this one
  usagesFound: number;
  patches: PatchLogEntry[];
  error?: string;
}

export interface RunLogEntry {
  runId: string;
  startedAt: string;
  durationMs: number;
  targetPackageRepo: string;
  changesFound: number;
  changes: ChangeLogEntry[];
  // Why releases' notes may have been missed or misread; they stay unseen
  notesProblems?: string[];
  // Breaking changes with no method call or field read to patch, with why
  notPatched?: { version: string; entry: string }[];
  // The SDK version the patched repo has (null: it doesn't say), and the
  // releases passed over because that repo won't meet them
  installedVersion?: string | null;
  skippedReleases?: string[];
  error?: string;
  // "setup" for a failure of the deployment rather than the agent (a wrong
  // token secret), labelled so on the dashboard instead of being removed.
  errorKind?: "setup";
}

/** Appends one run as a single line of JSON to run-log.jsonl. */
export function appendRunLog(entry: RunLogEntry): void {
  appendFileSync(LOG_PATH, JSON.stringify(entry) + "\n");
}
