import assert from "node:assert/strict";
import { once, on } from "node:events";
import { realpathSync } from "node:fs";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import test from "node:test";
import { createKernel, fetchDistro, nodeFs } from "unkernel";

async function waitForLine(lines, matches, signal) {
  for await (const [line] of on(lines, "line", { signal })) {
    if (matches(line)) return line;
  }
}

test("ARTIQ publishes dataset updates through unkernel", {
  timeout: 120_000,
}, async (t) => {
  const vm = await createKernel({
    distro: await fetchDistro("debian"),
  });

  const readers = [];
  let master;
  let socket;

  t.after(async () => {
    try {
      await Promise.all(readers.map(async (input) => {
        if (input.closed) return;
        const closed = once(input, "close");
        input.destroy();
        await closed;
      }));

      socket?.close();
      await master?.close();
    } finally {
      vm.stop();
    }
  });

  const environment = realpathSync(new URL("./result", import.meta.url));

  await vm.mount("/nix/store", nodeFs("/nix/store"), { readOnly: true });
  await vm.mount("/opt/artiq", nodeFs(environment), { readOnly: true });

  const setup = await vm.exec("sh", ["-c", `
    mkdir -p /tmp/demo/repository
    printf 'device_db = {}\\n' > /tmp/demo/device_db.py
  `]);
  assert.equal(setup.exitCode, 0, setup.stderr);

  const linesFrom = (stream) => {
    const input = Readable.fromWeb(stream);
    readers.push(input);
    return createInterface({ input, crlfDelay: Infinity });
  };

  master = await vm.spawn("sh", ["-c", `
    export PATH="/opt/artiq/bin:$PATH"
    cd /tmp/demo
    exec artiq_master
  `]);

  const output = linesFrom(master.output);

  await waitForLine(
    output,
    (line) => line.includes("ARTIQ master is now ready."),
    t.signal,
  );

  socket = await vm.connect(3250);

  const messages = linesFrom(socket.readable);

  const initial = waitForLine(
    messages,
    (line) => JSON.parse(line).action === "init",
    t.signal,
  );

  const writer = socket.writable.getWriter();
  await writer.write(
    new TextEncoder().encode("ARTIQ sync_struct\ndatasets\n"),
  );
  writer.releaseLock();

  await initial;

  // Listen before issuing the command: the update may arrive before it exits.
  const updated = waitForLine(
    messages,
    (line) => {
      const message = JSON.parse(line);
      return message.action === "setitem" && message.key === "demo.answer";
    },
    t.signal,
  );

  const command = await vm.exec("/opt/artiq/bin/artiq_client", [
    "set-dataset", "demo.answer", "42",
  ]);
  assert.equal(command.exitCode, 0, command.stderr);

  const message = JSON.parse(await updated);
  assert.deepEqual(message.path, []);
  assert.deepEqual(message.value, {
    __jsonclass__: ["tuple", [[false, 42, {}]]],
  });
});
