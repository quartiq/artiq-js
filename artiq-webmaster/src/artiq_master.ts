import { createKernel, ConsoleRouter } from "unkernel/web";
import { decompress } from "./xz.js";

export type LogSource = "kernel" | "runtime";

export let vm: Awaited<ReturnType<typeof createKernel>> | undefined;

export const run = async (
  runtimeUrl: string,
  log: (msg: string, source?: LogSource) => void = console.log,
  repository: Record<string, string> = {},
  status: (message: string) => void = () => {},
) => {
  const consoleRouter = new ConsoleRouter({
    onKernelLine: (line) => log(line, "kernel"),
  });

  vm = await createKernel({
    onOutput: (bytes) => consoleRouter.write(bytes),
    log: (msg) => log(msg),
  });

  const uname = await vm.exec("uname", ["-a"]);
  if (uname.exitCode !== 0) throw new Error(uname.stderr);
  log(uname.stdout);

  log("Loading ARTIQ runtime…");

  const downloadStarted = performance.now();
  const response = await fetch(runtimeUrl);
  if (!response.ok) throw new Error(`Runtime download: ${response.status}`);
  if (!response.body) throw new Error("Runtime download has no body");

  const total = Number(response.headers.get("Content-Length"));

  let received = 0;
  let lastReport = 0;
  let decompressed = 0;

  const report = () => {
    const downloaded = (received / 1024 ** 2).toFixed(1);
    const size = total > 0 ? ` / ${(total / 1024 ** 2).toFixed(1)}` : "";

    status(
      `Downloaded ${downloaded}${size} MiB · Decompressed ${(decompressed / 1024 ** 2).toFixed(1)} MiB`,
    );
  };

  const compressed = response.body.pipeThrough(
    new TransformStream({
      transform: (chunk, controller) => {
        received += chunk.byteLength;

        const now = performance.now();
        if (now - lastReport >= 100) {
          lastReport = now;
          report();
        }

        controller.enqueue(chunk);
      },

      flush: () => {
        report();
        const seconds = (performance.now() - downloadStarted) / 1000;
        log(`Download stream consumed in ${seconds.toFixed(2)} s`);
      },
    }),
  );

  const unpack = await vm.spawn("tar", ["-xf", "-", "-C", "/"], {
    pty: false,
  });

  const decompressionStarted = performance.now();
  const [, stdout, stderr, ended] = await Promise.all([
    decompress(compressed, unpack.stdin, (bytes) => {
      decompressed = bytes;
      report();
    }).then(() => {
      const seconds = (performance.now() - decompressionStarted) / 1000;
      log(`Decompression stream finished in ${seconds.toFixed(2)} s`);
    }),

    new Response(unpack.stdout).text(),
    new Response(unpack.stderr).text(),
    unpack.ended,
  ]);

  if (ended.type !== "exit" || ended.code !== 0) {
    throw new Error(`Runtime extraction failed: ${stderr || stdout}`);
  }
  log("Runtime extracted");

  const result = await vm.exec("sh", [
    "-c",
    `
    mkdir -p /opt
    ln -s "$(cat /environment)" /opt/artiq
    /opt/artiq/bin/python -c \
      'import artiq, numpy; print("ARTIQ", artiq.__version__); print("NumPy", numpy.__version__)'
  `,
  ]);

  if (result.exitCode !== 0) throw new Error(result.stderr);
  log(result.stdout);

  if (Object.keys(repository).length) {
    const result = await vm.exec("/opt/artiq/bin/python", [
      "-c",
      `
import json
import pathlib
import sys

root = pathlib.Path("/tmp/artiq/repository")
for name, source in json.loads(sys.argv[1]).items():
    path = root / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(source)
  `,
      JSON.stringify(repository),
    ]);

    if (result.exitCode !== 0) throw new Error(result.stderr);
  }

  const master = await vm.spawn("sh", [
    "-c",
    `
    echo '127.0.0.1 localhost' >> /etc/hosts
    mkdir -p /tmp/artiq/repository
    echo 'device_db = {}' > /tmp/artiq/device_db.py
    export PATH="/opt/artiq/bin:$PATH"
    cd /tmp/artiq
    exec artiq_master
  `,
  ]);

  await new Promise<void>((resolve, reject) => {
    const decoder = new TextDecoder();
    let pending = "";

    master.output
      .pipeTo(
        new WritableStream<Uint8Array>({
          write: (chunk) => {
            pending += decoder.decode(chunk, { stream: true });
            const lines = pending.split("\n");
            pending = lines.pop() ?? "";

            for (const line of lines) {
              log(line);
              if (line.includes("ARTIQ master is now ready.")) resolve();
            }
          },
          close: () => {
            pending += decoder.decode();
            if (pending) log(pending);
          },
        }),
      )
      .then(
        () => reject(new Error("Master exited before becoming ready")),
        reject,
      );
  });

  return vm;
};
