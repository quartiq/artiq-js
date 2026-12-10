import { type KernelHandle, MemoryFs } from "unkernel/web";
import { useRepository } from "../artiq_master.js";
import { connect } from "../proxy.js";

export const smoke = async (
  vm: KernelHandle,
  log: (message: string) => void,
) => {
  const setup = await vm.exec("sh", [
    "-c",
    `cat > /tmp/artiq/updates.py <<'PY'
import time
from artiq.experiment import EnvExperiment

class Updates(EnvExperiment):
    def build(self):
        pass

    def run(self):
        for i in range(10):
            self.set_dataset("test.answer", i, broadcast=True)
            time.sleep(0.1)
PY
`,
  ]);

  if (setup.exitCode !== 0) throw new Error(setup.stderr);

  const channel = connect(3250);
  let timeout: ReturnType<typeof setTimeout> | undefined;

  try {
    await new Promise<void>((resolve, reject) => {
      let initialized = false;
      let submitted = false;
      let expected = 0;

      const finish = () => {
        if (submitted && expected === 10) resolve();
      };

      const submit = async () => {
        const started = performance.now();
        const result = await vm.exec("/opt/artiq/bin/artiq_client", [
          "submit",
          "/tmp/artiq/updates.py",
        ]);

        if (result.exitCode !== 0) throw new Error(result.stderr);

        log(
          `Submitted in ${((performance.now() - started) / 1000).toFixed(1)} s`,
        );
        submitted = true;
        finish();
      };

      timeout = setTimeout(
        () => reject(new Error("Dataset test timed out after 60 seconds")),
        60_000,
      );

      channel.addEventListener("open", () => {
        try {
          channel.send("ARTIQ sync_struct\n");
          channel.send("datasets\n");
        } catch (error) {
          reject(error);
        }
      });

      channel.addEventListener("message", ({ data }) => {
        try {
          const update = JSON.parse(data);

          if (!initialized) {
            if (update.action !== "init") {
              throw new Error("Expected initial dataset snapshot");
            }

            initialized = true;
            void submit().catch(reject);
            return;
          }

          if (update.action !== "setitem" || update.key !== "test.answer") {
            return;
          }

          const value = update.value?.__jsonclass__?.[1]?.[0]?.[1];
          if (value !== expected) {
            throw new Error(`Expected ${expected}, received ${value}`);
          }

          log(`test.answer = ${value}`);
          expected++;
          finish();
        } catch (error) {
          reject(error);
        }
      });

      channel.addEventListener("close", ({ reason }) => {
        reject(new Error(reason || "Dataset connection closed"));
      });
    });

    log("PASS: experiment published all ten updates in order");
  } finally {
    clearTimeout(timeout);
    channel.close();
  }
};

export const repository = async (
  vm: KernelHandle,
  log: (message: string) => void,
) => {
  const replacement = new MemoryFs();
  replacement.writeFile("repository.txt", "local");

  const expectRepository = async (expected: string) => {
    const result = await vm.exec("cat", [
      "/tmp/artiq/repository/repository.txt",
    ]);

    if (result.exitCode !== 0) throw new Error(result.stderr);
    if (result.stdout !== expected) {
      throw new Error(
        `Expected repository ${expected}, received ${result.stdout}`,
      );
    }
  };

  await expectRepository("master");

  try {
    await useRepository(replacement);
    await expectRepository("local");
  } finally {
    await useRepository();
  }

  await expectRepository("master");
  log("PASS: repository switching restores the master repository");
};
