import {
  createKernel,
  encodeSnapshot,
  decodeSnapshot,
  type CreateKernelOptions,
  type KernelHandle,
} from "unkernel/web";
import unkernel from "unkernel/package.json" with { type: "json" };

export const open = async (
  runtimeUrl: string,
  log: (message: string) => void,
) => {
  try {
    const runtime = new URL(runtimeUrl, location.href);
    const checksum = await fetch(new URL("runtime.sha256", runtime), {
      cache: "no-cache",
    });

    if (!checksum.ok) throw new Error(`Runtime checksum: ${checksum.status}`);

    const digest = (await checksum.text()).trim().split(/\s+/)[0];
    if (!/^[a-f0-9]{64}$/i.test(digest))
      throw new Error("Invalid runtime checksum");

    const key = new URL(runtime);
    key.searchParams.set("snapshot", `1-${unkernel.version}-${digest}`);

    const cache = await caches.open("artiq-runtime-snapshots");

    return {
      restore: async (options: CreateKernelOptions) => {
        try {
          const started = performance.now();
          const cached = await cache.match(key);
          if (!cached) return;

          log("Restoring cached runtime…");
          const encoded = new Uint8Array(await cached.arrayBuffer());
          const vm = await createKernel({
            ...options,
            restore: decodeSnapshot(encoded),
          });

          log(
            `Cached runtime restored in ${((performance.now() - started) / 1000).toFixed(3)} s`,
          );
          return vm;
        } catch (error) {
          log(`Snapshot restore failed; starting normally: ${error}`);
          await cache.delete(key).catch((error) => {
            log(`Could not remove invalid snapshot: ${error}`);
          });
        }
      },

      save: async (vm: KernelHandle) => {
        try {
          const started = performance.now();
          log("Saving runtime snapshot…");

          // Keep this VM running, including if saving fails.
          const encoded = await vm
            .snapshot({ dropCaches: true })
            .then(encodeSnapshot);

          await cache.put(
            key,
            new Response(
              new ReadableStream<Uint8Array>({
                start: (controller) => {
                  controller.enqueue(encoded);
                  controller.close();
                },
              }),
            ),
          );

          await Promise.all(
            (await cache.keys())
              .filter(
                (entry) =>
                  entry.url !== key.href &&
                  new URL(entry.url).pathname === runtime.pathname,
              )
              .map((entry) => cache.delete(entry)),
          );

          log(
            `Snapshot saved: ${(encoded.byteLength / 1024 ** 2).toFixed(1)} MiB in ${((performance.now() - started) / 1000).toFixed(3)} s`,
          );
        } catch (error) {
          log(`Snapshot not saved; continuing startup: ${error}`);
        }
      },
    };
  } catch (error) {
    log(`Snapshot cache unavailable; starting normally: ${error}`);
  }
};
