import { XzReadableStream } from "xz-decompress";

type Streams = {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
};

self.onmessage = async ({
  data: { readable, writable },
}: MessageEvent<Streams>) => {
  try {
    await new XzReadableStream(readable).pipeTo(writable);
    self.postMessage({ error: null });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
