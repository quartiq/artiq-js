import { mount } from "svelte";
import { start } from "artiq-webmaster";
import { setTransport } from "sipyco-js/net";
import App from "./App.svelte";
import { channel } from "./channel.js";
import { consoleState, log } from "./console.svelte.js";

mount(App, { target: document.body });

try {
  log("Booting…");
  const vm = await start("/runtime.bin", log);
  window.vm = vm;

  setTransport((_host, port) => channel(vm, port));
  log("Playground master ready");

  const result = await vm.exec("/opt/artiq/bin/artiq_client", [
    "set-dataset", "demo.answer", "42",
  ]);
  if (result.exitCode !== 0) throw new Error(result.stderr);

  log("Created demo.answer = 42");
  consoleState.ready = true;
} catch (error) {
  log(error.stack ?? String(error));
} finally {
  consoleState.busy = false;
}
