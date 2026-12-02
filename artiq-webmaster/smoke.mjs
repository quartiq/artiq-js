import assert from "node:assert/strict";
import { once, on } from "node:events";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import test from "node:test";
import { createKernel, nodeFs } from "unkernel";

async function waitForLine(lines, matches, signal) {
  for await (const [line] of on(lines, "line", { signal })) {
    if (matches(line)) return line;
  }
}

test("ARTIQ experiments publish dataset updates through unkernel", {
  timeout: 120_000,
}, async (t) => {
  const vm = await createKernel();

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

  const runtime = fileURLToPath(new URL("./runtime/", import.meta.url));
  const environment = readFileSync(`${runtime}/environment`, "utf8").trim();

  await vm.mount("/nix/store", nodeFs(`${runtime}/nix/store`), {
    readOnly: true,
  });
  await vm.mount("/opt/artiq", nodeFs(`${runtime}${environment}`), {
    readOnly: true,
  });

  const numerical = await vm.exec("/opt/artiq/bin/python", [
    "-c",
    `
import numpy as np

a = np.array([[1., 2.], [3., 4.]])
np.testing.assert_allclose(a @ a, [[7., 10.], [15., 22.]])
np.testing.assert_allclose(np.linalg.solve(a, [5., 11.]), [1., 2.])
    `,
  ]);

  assert.equal(numerical.exitCode, 0, numerical.stderr);

  const setup = await vm.exec("sh", ["-c", `
    mkdir -p /tmp/demo/repository
    echo 'device_db = {}' > /tmp/demo/device_db.py

    cat > /tmp/demo/hello.py <<'PY'
from artiq.experiment import EnvExperiment

class Hello(EnvExperiment):
    def build(self):
        pass

    def run(self):
        self.set_dataset("demo.answer", 42, broadcast=True)
PY
  `]);
  assert.equal(setup.exitCode, 0, setup.stderr);

  const linesFrom = (stream) => {
    const input = Readable.fromWeb(stream);
    readers.push(input);
    return createInterface({ input, crlfDelay: Infinity });
  };

  master = await vm.spawn("sh", ["-c", `
    echo '127.0.0.1 localhost' >> /etc/hosts
    export PATH="/opt/artiq/bin:$PATH"
    cd /tmp/demo
    exec artiq_master
  `]);

  const output = linesFrom(master.output);
  output.on("line", (line) => console.log("[master]", line));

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
    "submit", "/tmp/demo/hello.py",
  ]);
  assert.equal(command.exitCode, 0, command.stderr);
  console.log("[submit]", command.stdout, command.stderr);

  const message = JSON.parse(await updated);
  assert.deepEqual(message.path, []);
  assert.deepEqual(message.value, {
    __jsonclass__: ["tuple", [[false, 42, {}]]],
  });
});
