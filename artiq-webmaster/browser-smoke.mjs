export async function smoke(vm, log) {
  const setup = await vm.exec("sh", ["-c", `cat > /tmp/demo/updates.py <<'PY'
import time
from artiq.experiment import EnvExperiment

class Updates(EnvExperiment):
    def build(self):
        pass

    def run(self):
        for i in range(10):
            self.set_dataset("demo.answer", i, broadcast=True)
            time.sleep(0.1)
PY
`]);

  if (setup.exitCode !== 0) throw new Error(setup.stderr);

  const socket = await vm.connect(3250);
  const reader = socket.readable
    .pipeThrough(new TextDecoderStream())
    .getReader();

  let buffer = "";
  let timedOut = false;

  const timeout = setTimeout(() => {
    timedOut = true;
    socket.close();
  }, 60_000);

  async function message() {
    while (!buffer.includes("\n")) {
      const { value, done } = await reader.read();
      if (done) throw new Error("Dataset connection closed");
      buffer += value;
    }

    const end = buffer.indexOf("\n");
    const line = buffer.slice(0, end);
    buffer = buffer.slice(end + 1);
    return JSON.parse(line);
  }

  try {
    const writer = socket.writable.getWriter();
    try {
      await writer.write(
        new TextEncoder().encode("ARTIQ sync_struct\ndatasets\n"),
      );
    } finally {
      writer.releaseLock();
    }

    if ((await message()).action !== "init") {
      throw new Error("Expected initial dataset snapshot");
    }

    const started = performance.now();
    const submitted = await vm.exec("/opt/artiq/bin/artiq_client", [
      "submit", "/tmp/demo/updates.py",
    ]);
    if (submitted.exitCode !== 0) throw new Error(submitted.stderr);

    log(`Submitted in ${((performance.now() - started) / 1000).toFixed(1)} s`);

    let expected = 0;

    while (expected < 10) {
      const update = await message();
      if (update.action !== "setitem" || update.key !== "demo.answer") {
        continue;
      }

      const value = update.value?.__jsonclass__?.[1]?.[0]?.[1];
      if (value !== expected) {
        throw new Error(`Expected ${expected}, received ${value}`);
      }

      log(`demo.answer = ${value}`);
      expected++;
    }

    log("PASS: experiment published all ten updates in order");
  } catch (error) {
    if (timedOut) throw new Error("Dataset test timed out after 60 seconds");
    throw error;
  } finally {
    clearTimeout(timeout);
    await reader.cancel().catch(() => {});
    reader.releaseLock();
    socket.close();
  }
}
