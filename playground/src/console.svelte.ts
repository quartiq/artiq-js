import type { LogSource } from "artiq-webmaster";

export const consoleState = $state({
  lines: [] as { source: LogSource; text: string }[],
  busy: true,
  ready: false,
  details: false,
  status: "Starting ARTIQ…",
});

const started = performance.now();

export const log = (text: string, source: LogSource = "runtime"): void => {
  if (source === "runtime")
    consoleState.status = text.trimEnd().split(/\r?\n/).at(-1) ?? "";

  for (const line of text.trimEnd().split(/\r?\n/)) {
    const seconds = ((performance.now() - started) / 1000).toFixed(6);
    const timestamp = source === "kernel" ? "" : `[${seconds.padStart(12)}] `;

    consoleState.lines.push({
      source,
      text: `${source.padEnd(7)} ${timestamp}${line}`,
    });
  }
};
