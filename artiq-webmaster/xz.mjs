export async function decompress(readable, writable) {
  const worker = new Worker(new URL("./xz-worker.mjs", import.meta.url), {
    type: "module",
  });

  try {
    await new Promise((resolve, reject) => {
      worker.onmessage = ({ data }) => {
        if (data.error) reject(new Error(data.error));
        else resolve();
      };

      worker.onerror = event => {
        event.preventDefault();
        reject(new Error(event.message));
      };

      worker.postMessage(
        { readable, writable },
        [readable, writable],
      );
    });
  } finally {
    worker.terminate();
  }
}
