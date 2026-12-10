import assert from "node:assert/strict";
import { access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium } from "playwright";
import { createServer } from "vite";

test(
  "browser runs an experiment and receives all dataset updates",
  {
    timeout: 180_000,
  },
  async (t) => {
    const root = fileURLToPath(new URL("../", import.meta.url));
    await access(new URL("../public/runtime.bin", import.meta.url));

    const server = await createServer({
      root,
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
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    const url = server.resolvedUrls?.local[0];
    assert.ok(url, "Vite did not provide a local URL");

    try {
      await page.goto(new URL("test/", url).href);

      await page.waitForFunction(
        () => document.querySelector<HTMLElement>("#busy")?.hidden === true,
        undefined,
        { timeout: 150_000 },
      );

      const output = await page.locator("#output").innerText();
      assert.deepEqual(errors, [], output);
      assert.match(
        output,
        /PASS: experiment published all ten updates in order/,
      );
      assert.match(
        output,
        /PASS: repository switching restores the master repository/,
      );
    } finally {
      for (const error of errors) console.error(error);
      console.log(
        await page
          .locator("#output")
          .textContent()
          .catch(() => ""),
      );
    }
  },
);
