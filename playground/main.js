import { mount } from "svelte";
import { start } from "artiq-webmaster";
import App from "./App.svelte";
import { consoleState, log } from "./console.svelte.js";

mount(App, { target: document.body });

const sources = import.meta.glob("./repository/**/*.py", {
  query: "?raw",
  import: "default",
  eager: true,
});

const repository = Object.fromEntries(
  Object.entries(sources).map(([path, source]) => [
    path.slice("./repository/".length),
    source,
  ]),
);

try {
  log("Booting…");
  const vm = await start("/runtime.bin", log, repository);
  window.vm = vm;

  log("Playground master ready");

  consoleState.ready = true;
} catch (error) {
  log(error.stack ?? String(error));
} finally {
  consoleState.busy = false;
}
