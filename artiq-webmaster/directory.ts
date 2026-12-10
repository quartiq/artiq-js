import { FsError, type Fs, type FsAttr, type FsDirEntry } from "unkernel/web";

// Translate browser filesystem errors into guest filesystem errors.
const access = async <T>(operation: () => Promise<T>): Promise<T> => {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof DOMException) {
      const codes: Record<string, string> = {
        NotFoundError: "ENOENT",
        NotAllowedError: "EACCES",
        NotReadableError: "EIO",
        TypeMismatchError: "ENOTDIR",
      };

      throw new FsError(codes[error.name] ?? "EIO", error.message);
    }

    throw error;
  }
};

export const directoryFs = (root: FileSystemDirectoryHandle): Fs => {
  const directory = async (parts: string[]) => {
    let handle = root;

    for (const name of parts) {
      handle = await handle.getDirectoryHandle(name);
    }

    return handle;
  };

  // Unkernel supplies normalized absolute paths.
  const lookup = async (
    path: string,
  ): Promise<FileSystemFileHandle | FileSystemDirectoryHandle> => {
    const parts = path.split("/").filter(Boolean);
    const name = parts.pop();

    if (name === undefined) return root;

    const parent = await directory(parts);

    try {
      return await parent.getFileHandle(name);
    } catch (error) {
      if (
        !(error instanceof DOMException) ||
        error.name !== "TypeMismatchError"
      ) {
        throw error;
      }

      return parent.getDirectoryHandle(name);
    }
  };

  const attributes = (file: File): FsAttr => ({
    type: "file",
    mode: 0o444,
    size: file.size,
    mtimeMs: file.lastModified,
  });

  return {
    getattr: (path) =>
      access(async () => {
        const handle = await lookup(path);

        return handle.kind === "directory"
          ? { type: "dir", mode: 0o555 }
          : attributes(await handle.getFile());
      }),

    readdir: (path) =>
      access(async () => {
        const handle = await directory(path.split("/").filter(Boolean));
        const entries: FsDirEntry[] = [];

        for await (const [name, child] of handle.entries()) {
          entries.push({
            name,
            type: child.kind === "directory" ? "dir" : "file",
          });
        }

        return entries;
      }),

    open: (path, flags) =>
      access(async () => {
        if (flags.write || flags.truncate || flags.append) {
          throw new FsError("EROFS");
        }

        const handle = await lookup(path);
        if (handle.kind === "directory") throw new FsError("EISDIR");

        const file = await handle.getFile();

        return {
          getattr: () => attributes(file),
          read: (offset, length) =>
            access(
              async () =>
                new Uint8Array(
                  await file.slice(offset, offset + length).arrayBuffer(),
                ),
            ),
        };
      }),
  };
};
