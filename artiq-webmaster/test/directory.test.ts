import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { chromium } from "playwright";
import { createServer } from "vite";

test("directory adapter reads browser files and rejects writes", async (t) => {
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
  assert.ok(url, "Vite did not provide a local URL");

  // An empty page on localhost gives us a secure origin for browser storage.
  await page.route("**/__directory_test", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Directory test</title>",
    }),
  );
  await page.goto(new URL("__directory_test", url).href);

  const result = await page.evaluate(async () => {
    const modulePath = "/dist/directory.js";
    const { directoryFs } = await import(modulePath);

    const storage = await navigator.storage.getDirectory();
    const name = `directory-test-${crypto.randomUUID()}`;
    const root = await storage.getDirectoryHandle(name, { create: true });

    const errorCode = async (operation: () => unknown) => {
      try {
        await operation();
        return null;
      } catch (error) {
        return (error as { code?: string }).code ?? null;
      }
    };

    try {
      const nested = await root.getDirectoryHandle("nested", { create: true });
      const handle = await nested.getFileHandle("example.py", { create: true });

      const write = async (text: string) => {
        const writable = await handle.createWritable();
        await writable.write(text);
        await writable.close();
      };

      await write("abcdef");

      const fs = directoryFs(root);
      const flags = {
        read: true,
        write: false,
        truncate: false,
        append: false,
      };

      const rootAttributes = await fs.getattr("/");
      const fileAttributes = await fs.getattr("/nested/example.py");
      const file = await fs.open("/nested/example.py", flags);
      const slice = new TextDecoder().decode(await file.read(2, 3));
      await file.close?.();

      await write("updated");
      const reopened = await fs.open("/nested/example.py", flags);
      const updated = new TextDecoder().decode(await reopened.read(0, 7));
      await reopened.close?.();

      return {
        rootType: rootAttributes.type,
        fileType: fileAttributes.type,
        fileSize: fileAttributes.size,
        rootEntries: await fs.readdir("/"),
        nestedEntries: await fs.readdir("/nested"),
        slice,
        updated,
        missing: await errorCode(() => fs.getattr("/missing.py")),
        writing: await errorCode(() =>
          fs.open("/nested/example.py", { ...flags, write: true }),
        ),
      };
    } finally {
      await storage.removeEntry(name, { recursive: true });
    }
  });

  assert.deepEqual(result, {
    rootType: "dir",
    fileType: "file",
    fileSize: 6,
    rootEntries: [{ name: "nested", type: "dir" }],
    nestedEntries: [{ name: "example.py", type: "file" }],
    slice: "cde",
    updated: "updated",
    missing: "ENOENT",
    writing: "EROFS",
  });
});
