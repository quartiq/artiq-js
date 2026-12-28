import { config } from "sipyco-js/net";

const params = new URLSearchParams(location.search);

export const connection = {
  // Master address resolved by the WebSocket proxy.
  master: params.get("master") || "localhost",
  // Proxy address resolved by the browser.
  proxy: params.get("proxy") || undefined,
};

config.proxy = connection.proxy;

export const configure = (defaults: { master?: string; proxy?: string }) => {
  if (!params.get("master")) {
    connection.master = defaults.master || "localhost";
  }
  if (!params.get("proxy")) {
    connection.proxy = defaults.proxy || undefined;
  }
  config.proxy = connection.proxy;
};
