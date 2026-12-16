import * as broadcast from "sipyco-js/broadcast";

export type Name = string;
type Command = string;
type Code = string;
export type GroupEl = string;
export type Group = GroupEl[];

type GroupKey = { group: Group };
export type AppletKey = GroupKey & { name: Name };
export type TargetKey = AppletKey | (GroupKey & { name: null });
export type CreateArgs = AppletKey & { command: Command; code: Code };

type ArgTypes = {
  create_applet: [Name, Command, Group, string];
  restart_applet: [Name | null, Group];
  disable_applet: [Name | null, Group];
  disable_applet_group: [Group];
};

type KwargTypes = {
  create_applet: CreateArgs;
  restart_applet: TargetKey;
  disable_applet: TargetKey;
  disable_applet_group: GroupKey;
};

type ServiceName = keyof KwargTypes;

type Message<S extends ServiceName> = {
  service: S;
  args: ArgTypes[S];
  kwargs: KwargTypes[S];
};

const keyLists: { [K in ServiceName]: Array<keyof KwargTypes[K]> } = {
  create_applet: ["name", "command", "group", "code"],
  restart_applet: ["name", "group"],
  disable_applet: ["name", "group"],
  disable_applet_group: ["group"],
};

const normalize = <S extends ServiceName>(msg: Message<S>): KwargTypes[S] => {
  const keys = keyLists[msg.service] as (keyof KwargTypes[S])[];
  const args = msg.args.reduce((a, v, i) => ({ ...a, [keys[i]]: v }), {});

  const union: KwargTypes[S] = { ...args, ...msg.kwargs };
  if (!Object.hasOwn(union, "group")) union.group = [];
  if (union.group === null) union.group = [];
  if (typeof union.group === "string") union.group = [union.group];
  return union;
};

type Handlers = {
  [S in ServiceName]: (args: KwargTypes[S]) => void;
};

export const listen = (
  masterHostname: string,
  handlers: Handlers,
) =>
  broadcast.subscribe<Message<ServiceName>>({
    masterHostname,
    targetName: "ccb",
    onReceive: <S extends ServiceName>(msg: Message<S>) => {
      const handler = handlers[msg.service];
      if (!handler) {
        console.error(`applets: unknown ccb service "${msg.service}"`);
        return;
      }

      handler(normalize(msg));
    },
  });
