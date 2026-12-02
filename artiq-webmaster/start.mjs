import { createKernel } from "unkernel/web";
import { decompress } from "./xz.mjs";

export async function start(runtimeUrl, log = console.log, repository = {}) {
  const vm = await createKernel();

  const uname = await vm.exec("uname", ["-a"]);
  if (uname.exitCode !== 0) throw new Error(uname.stderr);
  log(uname.stdout);

  log("Loading ARTIQ runtime…");

  const downloadStarted = performance.now();
  const response = await fetch(runtimeUrl);
  if (!response.ok) throw new Error(`Runtime download: ${response.status}`);
  const compressed = response.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      controller.enqueue(chunk);
    },
    flush() {
      const seconds = (performance.now() - downloadStarted) / 1000;
      log(`Download stream consumed in ${seconds.toFixed(2)} s`);
    },
  }));

  const unpack = await vm.spawn("tar", ["-xf", "-", "-C", "/"], {
    pty: false,
  });

  const decompressionStarted = performance.now();
  const [, stdout, stderr, ended] = await Promise.all([
    decompress(compressed, unpack.stdin).then(() => {
      const seconds = (performance.now() - decompressionStarted) / 1000;
      log(`Decompression stream finished in ${seconds.toFixed(2)} s`);
    }),
    new Response(unpack.stdout).text(),
    new Response(unpack.stderr).text(),
    unpack.ended,
  ]);

  if (ended.code !== 0) {
    throw new Error(`Runtime extraction failed: ${stderr || stdout}`);
  }
  log("Runtime extracted");

  const result = await vm.exec("sh", ["-c", `
    mkdir -p /opt
    ln -s "$(cat /environment)" /opt/artiq
    /opt/artiq/bin/python -c \
      'import artiq, numpy; print("ARTIQ", artiq.__version__); print("NumPy", numpy.__version__)'
  `]);

  if (result.exitCode !== 0) throw new Error(result.stderr);
  log(result.stdout);

  if (Object.keys(repository).length) {
    const result = await vm.exec("/opt/artiq/bin/python", [
      "-c",
      `
import json
import pathlib
import sys

root = pathlib.Path("/tmp/demo/repository")
for name, source in json.loads(sys.argv[1]).items():
    path = root / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(source)
  `,
      JSON.stringify(repository),
    ]);

    if (result.exitCode !== 0) throw new Error(result.stderr);
  }

  const master = await vm.spawn("sh", ["-c", `
    echo '127.0.0.1 localhost' >> /etc/hosts
    mkdir -p /tmp/demo/repository
    echo 'device_db = {}' > /tmp/demo/device_db.py
    export PATH="/opt/artiq/bin:$PATH"
    cd /tmp/demo
    exec artiq_master
  `]);

  await new Promise((resolve, reject) => {
    let pending = "";

    master.output
      .pipeThrough(new TextDecoderStream())
      .pipeTo(new WritableStream({
        write(text) {
          pending += text;
          const lines = pending.split("\n");
          pending = lines.pop();

          for (const line of lines) {
            log(line);
            if (line.includes("ARTIQ master is now ready.")) resolve();
          }
        },
        close() {
          if (pending) log(pending);
        },
      }))
      .then(
        () => reject(new Error("Master exited before becoming ready")),
        reject,
      );
  });

  return vm;
}
