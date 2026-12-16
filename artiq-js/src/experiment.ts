import * as pc_rpc from "sipyco-js/pc_rpc";

export type Scheduling = {
  pipeline_name: string;
  priority: number;
  due_date: number | null;
  flush: boolean;
};

export type Experiment = {
  file: string;
  class_name: string;
  scheduler_defaults: Partial<Scheduling>;
};

// TODO: Accept a full submission description to support edited arguments,
// scheduling, log levels, and files outside the repository.
export const submit = async (
  masterHostname: string,
  exp: Experiment,
): Promise<number> => {
  const defaults = exp.scheduler_defaults;
  let error = "Submission failed.";

  const resp = await pc_rpc.from<number | null>({
    masterHostname,
    targetName: "schedule",
    methodName: "submit",
    kwargs: {
      pipeline_name: defaults.pipeline_name ?? "main",
      priority: defaults.priority ?? 0,
      due_date: defaults.due_date ?? null,
      flush: defaults.flush ?? false,
      expid: {
        file: exp.file,
        class_name: exp.class_name,
        repo_rev: null,
        arguments: {},
        log_level: 20,
      },
    },
    onError: (message) => {
      error = message;
    },
  });

  if (!resp) throw new Error(error);
  if (resp.ret === null) throw new Error("The scheduler has stopped.");

  return resp.ret;
};
