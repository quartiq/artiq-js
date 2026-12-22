let msg = $state("");
let err = $state(false);
let timer: ReturnType<typeof setTimeout> | undefined;

const clear = () => {
  clearTimeout(timer);
  msg = "";
  err = false;
};

const show = (text: string, failed = false) => {
  clear();
  msg = text;
  err = failed;

  if (!failed) timer = setTimeout(clear, 5000);
};

export const status = {
  get message() {
    return msg;
  },
  get error() {
    return err;
  },
  show,
  fail: (cause: unknown) =>
    show(cause instanceof Error ? cause.message : String(cause), true),
  clear,
};
