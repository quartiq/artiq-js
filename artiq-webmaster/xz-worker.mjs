import { XzReadableStream } from "xz-decompress";

self.onmessage = async ({ data: { readable, writable } }) => {
  try {
    await new XzReadableStream(readable).pipeTo(writable);
    self.postMessage({ error: null });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
