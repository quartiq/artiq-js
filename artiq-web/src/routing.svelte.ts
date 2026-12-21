const queryRouting = import.meta.env.VITE_QUERY_ROUTING === "true";
const defaultView = import.meta.env.VITE_DEFAULT_VIEW || "applets";

const currentPath = () =>
  queryRouting
    ? `/${new URLSearchParams(location.search).get("view") || defaultView}`
    : location.pathname;

if (!queryRouting && location.pathname === "/") {
  history.replaceState(
    null,
    "",
    `/${defaultView}` + location.search + location.hash,
  );
}

let path = $state(currentPath());

export const routing = {
  get path() {
    return path;
  },

  sync: () => {
    path = currentPath();
  },

  to: (next: string) => {
    if (next === path) return;

    const url = new URL(location.href);
    if (queryRouting) {
      url.searchParams.set("view", next.slice(1));
    } else {
      url.pathname = next;
    }

    history.pushState(null, "", url);
    path = next;
  },
};
