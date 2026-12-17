import { XzReadableStream } from "xz-decompress";

type Streams = {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
};

self.onmessage = async ({
  data: { readable, writable },
}: MessageEvent<Streams>) => {
  let bytes = 0;
  let lastReport = 0;

  try {
    await new XzReadableStream(readable)
      .pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          transform: (chunk, controller) => {
            bytes += chunk.byteLength;

            const now = performance.now();
            if (now - lastReport >= 100) {
              lastReport = now;
              self.postMessage({ bytes });
            }

            controller.enqueue(chunk);
          },
          flush: () => self.postMessage({ bytes }),
        }),
      )
      .pipeTo(writable);

    self.postMessage({ error: null });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
