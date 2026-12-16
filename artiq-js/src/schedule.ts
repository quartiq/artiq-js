import * as sync_struct from "sipyco-js/sync_struct";
import type { Dict } from "sipyco-js/pyon";

// TODO: Expand to the full scheduler record, including expid fields,
// flush, repo_msg, and corrected nullability.
export type Run = {
  pipeline: string;
  status: string;
  priority: number;
  due_date: number | null;
  expid: {
    file: string;
    class_name: string;
    repo_rev?: string | null;
  };
};

export const from = (params: {
  masterHostname: string;
  onReceive: (mod: sync_struct.Mod) => void;
}) =>
  sync_struct.from<Dict<number, Run>>({
    ...params,
    notifierName: "schedule",
  });
