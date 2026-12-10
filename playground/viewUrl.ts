export function viewUrl(view: string, hash = location.hash) {
  const url = new URL(location.href);
  url.searchParams.set("view", view);
  url.hash = hash;
  return url;
}
