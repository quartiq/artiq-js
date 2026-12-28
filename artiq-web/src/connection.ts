import { config } from "sipyco-js/net";

const params = new URLSearchParams(location.search);

export const connection = {
  // Master address resolved by the WebSocket proxy.
  master: params.get("master") || "localhost",
  // Proxy address resolved by the browser.
  proxy: params.get("proxy") || undefined,
};

config.proxy = connection.proxy;
