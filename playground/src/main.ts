import { mount } from "svelte";
import { vm, run } from "artiq-webmaster";
import App from "./App.svelte";
import { consoleState, log } from "./console.svelte";

mount(App, { target: document.body });

const sources = import.meta.glob<string>("../repository/**/*.py", {
  query: "?raw",
  import: "default",
  eager: true,
});

declare global {
  interface Window {
    vm?: typeof vm;
  }
}

const repository = Object.fromEntries(
  Object.entries(sources).map(([path, source]) => [
    path.slice("../repository/".length),
    source,
  ]),
);

try {
  log("Booting…");
  await run(
    `${import.meta.env.BASE_URL}runtime.bin`,
    log,
    repository,
    (msg, phase) => {
      consoleState.status = msg;
      if (phase !== undefined) consoleState.phase = phase;
    },
  );
  window.vm = vm;

  consoleState.ready = true;
} catch (error) {
  consoleState.details = true;
  log(String(error));
  if (error instanceof Error && error.stack) {
    log(error.stack);
  }
} finally {
  consoleState.busy = false;
}
