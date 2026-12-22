import { config } from "sipyco-js/net";

const params = new URLSearchParams(location.search);

export const connection = {
  master: params.get("master") || "localhost",
  proxy: params.get("proxy") || undefined,
};

config.proxy = connection.proxy;
