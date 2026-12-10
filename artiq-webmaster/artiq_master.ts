import { createKernel } from "unkernel/web";
import { decompress } from "./xz.js";

export const vm = await createKernel();

export const run = async (
  runtimeUrl: string,
  log: (message: string) => void = console.log,
  repository: Record<string, string> = {},
  onStatus?: (message: string) => void,
) => {
  const status = onStatus ?? log;
  status("Downloading and unpacking Python and ARTIQ…");
  const response = await fetch(runtimeUrl);
  if (!response.ok) throw new Error(`Runtime download: ${response.status}`);
  if (!response.body) throw new Error("Runtime download has no body");

  const unpack = await vm.spawn("tar", ["-xf", "-", "-C", "/"], {
    pty: false,
  });

  let bytes = 0;
  const archive = response.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        const mib = Math.floor(bytes / 2 ** 20);
        bytes += chunk.byteLength;
        const received = Math.floor(bytes / 2 ** 20);
        if (received > mib)
          onStatus?.(`Unpacking Python and ARTIQ… ${received} MiB received`);
        controller.enqueue(chunk);
      },
    }),
  );
  const [, stdout, stderr, ended] = await Promise.all([
    decompress(archive, unpack.stdin),
    new Response(unpack.stdout).text(),
    new Response(unpack.stderr).text(),
    unpack.ended,
  ]);

  if (ended.type !== "exit" || ended.code !== 0) {
    throw new Error(`Runtime extraction failed: ${stderr || stdout}`);
  }
  status("Starting ARTIQ master…");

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
    set -e
    mkdir -p /opt
    ln -s "$(cat /environment)" /opt/artiq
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
