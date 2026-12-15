import { root, empty, type RootNode } from "../tree.svelte";
import * as dbio from "../dbio";

const k = "artiq.applets.workspace";
const latest = localStorage.getItem(k) ?? "";
const keys = dbio.keys("/applets");

export const workspace = $state<dbio.Key>({
  appName: "artiq",
  viewType: "/applets",
  name:
    keys.find((key) => key.name === latest)?.name ??
    keys[0]?.name ??
    "My Workspace",
});

Object.assign(root, dbio.read<RootNode>(workspace) ?? empty());

export const write = (): void => dbio.write(root, workspace);

export const selectWorkspace = (name: string): void => {
  if (name === workspace.name) return;

  const key: dbio.Key = { ...workspace, name };
  const next = dbio.read<RootNode>(key) ?? empty();

  write();
  workspace.name = name;
  Object.assign(root, next);
  write();
  localStorage.setItem(k, name);
};
