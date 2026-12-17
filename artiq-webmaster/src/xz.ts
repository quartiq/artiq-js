export const decompress = async (
  readable: ReadableStream<Uint8Array>,
  writable: WritableStream<Uint8Array>,
  progress: (bytes: number) => void = () => {},
) => {
  const worker = new Worker(new URL("./xz-worker.js", import.meta.url), {
    type: "module",
  });

  try {
    await new Promise<void>((resolve, reject) => {
      worker.onmessage = ({ data }) => {
        if ("bytes" in data) progress(data.bytes);
        else if (data.error) reject(new Error(data.error));
        else resolve();
      };

      worker.onerror = (event) => {
        event.preventDefault();
        reject(new Error(event.message));
      };

      worker.postMessage({ readable, writable }, [readable, writable]);
    });
  } finally {
    worker.terminate();
  }
};
