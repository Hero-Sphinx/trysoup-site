// Hash routes only: the judging server has no rewrites, so /projects/x would 404.
//   ""  "#"  "#/"            -> home
//   "#/projects/<id>"        -> project page

export type Route = { kind: "home" } | { kind: "project"; id: string };

export function route(hash: string): Route {
  const m = /^#\/projects\/([^/?#]+)\/?$/.exec(hash);
  if (m) {
    let id = m[1];
    try {
      id = decodeURIComponent(id);
    } catch {
      // malformed escape: use the raw text, it simply will not match a project
    }
    return { kind: "project", id };
  }
  return { kind: "home" };
}
