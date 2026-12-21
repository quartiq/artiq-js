import * as sync_struct from "sipyco-js/sync_struct";
import * as pc_rpc from "sipyco-js/pc_rpc";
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

const request = async (
  masterHostname: string,
  rid: number,
  methodName: "request_termination" | "delete",
): Promise<void> => {
  let err = "Scheduler request failed.";

  const resp = await pc_rpc.from<null>({
    masterHostname,
    targetName: "schedule",
    methodName,
    args: [rid],
    onError: (msg) => {
      err = msg;
    },
  });

  if (!resp) throw new Error(err);
};

export const terminate = (masterHostname: string, rid: number) =>
  request(masterHostname, rid, "request_termination");

export const del = (masterHostname: string, rid: number) =>
  request(masterHostname, rid, "delete");
