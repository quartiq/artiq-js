export const consoleState = $state({
  text: "",
  busy: true,
  ready: false,
});

const started = performance.now();

export function log(text) {
  for (const line of String(text).trimEnd().split(/\r?\n/)) {
    const seconds = ((performance.now() - started) / 1000).toFixed(3);
    consoleState.text += `[${seconds.padStart(9)}] ${line}\n`;
  }
}
