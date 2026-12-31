import { createKernel, ConsoleRouter } from "unkernel/web";
import { decompress } from "./xz.js";
import * as snapshot from "./snapshot.js";

export type LogSource = "kernel" | "runtime";

export let vm: Awaited<ReturnType<typeof createKernel>> | undefined;

export const run = async (
  runtimeUrl: string,
  log: (msg: string, source?: LogSource) => void = console.log,
  repository: Record<string, string> = {},
  status: (message: string, phase?: number) => void = () => {},
) => {
  const consoleRouter = new ConsoleRouter({
    onKernelLine: (line) => log(line, "kernel"),
  });

  const options = {
    memoryMiB: 1024,
    onOutput: (bytes: Uint8Array) => consoleRouter.write(bytes),
    log: (msg: string) => log(msg),
  };

  status("Checking runtime cache…", 0);
  const cache = await snapshot.open(runtimeUrl, log);
  vm = await cache?.restore(options);

  if (!vm) {
    status("Starting kernel…", 0);
    vm = await createKernel(options);

    const uname = await vm.exec("uname", ["-a"]);
    if (uname.exitCode !== 0) throw new Error(uname.stderr);
    log(uname.stdout);
    const resources = await vm.exec("sh", [
      "-c",
      `
        df -h
        df -i
        free -m
        cat /proc/mounts
      `,
    ]);
    log(resources.stdout);
    if (resources.stderr) log(resources.stderr);

    status("Loading ARTIQ runtime…", 1);

    log("Runtime download started");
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
          log("Runtime download finished");
        },
      }),
    );

    log("Runtime extraction started");
    const unpack = await vm.spawn("tar", ["-xf", "-", "-C", "/"], {
      pty: false,
    });

    const [, stdout, stderr, ended] = await Promise.all([
      decompress(compressed, unpack.stdin, (bytes) => {
        decompressed = bytes;
        report();
      }),

      new Response(unpack.stdout).text(),
      new Response(unpack.stderr).text().then((stderr) => {
        if (stderr.trim()) log(`tar: ${stderr.trim()}`);
        return stderr;
      }),
      unpack.ended.then((ended) => {
        if (ended.type !== "exit" || ended.code !== 0) {
          log(`tar ended: ${JSON.stringify(ended)}`);
        }
        return ended;
      }),
    ]);

    if (ended.type !== "exit" || ended.code !== 0) {
      throw new Error(`Runtime extraction failed: ${stderr || stdout}`);
    }
    log("Runtime extraction finished");

    status("Preparing ARTIQ runtime…", 2);
    log("Preparing ARTIQ runtime…");

    const result = await vm.exec("sh", [
      "-c",
      `
        mkdir -p /opt
        ln -s "$(cat /environment)" /opt/artiq
      `,
    ]);

    if (result.exitCode !== 0) throw new Error(result.stderr);

    if (cache) {
      status("Saving runtime snapshot…", 2);
      await cache.save(vm);
    }
  }

  if (Object.keys(repository).length) {
    status("Preparing experiment repository…", 3);
    log("Preparing experiment repository…");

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

  status("Starting ARTIQ master…", 4);
  log("Starting ARTIQ master…");

  const master = await vm.spawn("sh", [
    "-c",
    `
    echo '127.0.0.1 localhost' >> /etc/hosts
    mkdir -p /tmp/artiq/repository
    echo 'device_db = {}' > /tmp/artiq/device_db.py
    export PATH="/opt/artiq/bin:$PATH"
    cd /tmp/artiq
    exec python -u -c '
import artiq
print("ARTIQ", artiq.__version__)
from artiq.frontend.artiq_master import main
main()
'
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

  status("ARTIQ is ready", 5);
  return vm;
};
