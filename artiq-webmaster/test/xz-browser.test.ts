import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium } from "playwright";
import { createServer } from "vite";

// XZ-compressed UTF-8 text: "ARTIQ µ\n".
const fixture =
  "/Td6WFoAAATm1rRGAgAhARYAAAB0L+WjAQAIQVJUSVEgwrUKAAAAAOM6v+LNYIPQAAEhCWwYxdUftvN9AQAAAAAEWVo=";

test("browser decompression", { timeout: 30_000 }, async (t) => {
  const server = await createServer({
    root: fileURLToPath(new URL("../", import.meta.url)),
    server: {
      host: "127.0.0.1",
      port: 0,
      open: false,
    },
  });

  t.after(() => server.close());
  await server.listen();

  const browser = await chromium.launch();
  t.after(() => browser.close());

  const page = await browser.newPage();
  const url = server.resolvedUrls?.local[0];
  assert.ok(url);

  await page.goto(new URL("test/xz.html", url).href);

  const exercise = (mode: "valid" | "corrupt" | "write-error") =>
    page.evaluate(
      async ({ moduleUrl, fixture, mode }) => {
        const { decompress } = (await import(
          moduleUrl
        )) as typeof import("../dist/xz.js");

        const bytes = Uint8Array.from(atob(fixture), (char) =>
          char.charCodeAt(0),
        );

        if (mode === "corrupt") bytes[0] ^= 0xff;

        const output: number[] = [];
        const progress: number[] = [];

        const readable = new ReadableStream<Uint8Array>({
          start: (controller) => {
            controller.enqueue(bytes);
            controller.close();
          },
        });

        const writable = new WritableStream<Uint8Array>({
          write: (chunk) => {
            if (mode === "write-error") throw new Error("Output failed");
            output.push(...chunk);
          },
        });

        let error = "";

        try {
          await decompress(readable, writable, (bytes) => {
            progress.push(bytes);
          });
        } catch (caught) {
          error = String(caught);
        }

        return { output, progress, error };
      },
      {
        moduleUrl: new URL("dist/xz.js", url).href,
        fixture,
        mode,
      },
    );

  await t.test(
    "extracts the expected bytes and reports final size",
    async () => {
      const result = await exercise("valid");
      const expected = [...new TextEncoder().encode("ARTIQ µ\n")];

      assert.equal(result.error, "");
      assert.deepEqual(result.output, expected);
      assert.equal(result.progress.at(-1), expected.length);
    },
  );

  await t.test("rejects corrupt input", async () => {
    const result = await exercise("corrupt");

    assert.notEqual(result.error, "");
    assert.deepEqual(result.output, []);
  });

  await t.test("propagates output stream failures", async () => {
    const result = await exercise("write-error");

    assert.match(result.error, /Output failed/);
  });
});
