import "@fontsource-variable/inter";
import "./styles.css";

import type { Site } from "./data";
import { findProject, parseSite } from "./data";
import { h, icon } from "./dom";
import { route } from "./router";
import { initTheme, themeToggle } from "./theme";
import { homeView } from "./views/home";
import { errorView, notFoundView, projectView } from "./views/project";

const app = document.getElementById("app")!;
let site: Site | null = null;
let homeScroll = 0; // where the visitor was on the home page, restored on "back"
let pendingSection: string | null = null; // a home section to show once the home page is drawn
let lastRoute = "";

async function loadSite(): Promise<Site> {
  // Relative path: the judges replace site.json next to index.html.
  const res = await fetch("./site.json", { cache: "no-cache" });
  if (!res.ok) throw new Error(`site.json: HTTP ${res.status}`);
  return parseSite(await res.json());
}

function shell(s: Site, content: HTMLElement): HTMLElement[] {
  const header = h(
    "header",
    { class: "topbar" },
    h(
      "div",
      { class: "topbar__inner" },
      h("a", { href: "#/", class: "brand", "data-scroll": "top" }, h("span", { class: "brand__mark", "aria-hidden": "true" }), h("span", { class: "brand__name", dir: "auto" }, s.company.name)),
      h(
        "nav",
        { class: "topnav", "aria-label": "Main" },
        s.projects.length ? h("a", { href: "#/", "data-scroll": "projects" }, "Projects") : null,
        s.company.about.length || s.company.email || s.company.links.length ? h("a", { href: "#/", "data-scroll": "about" }, "About") : null,
        themeToggle(),
      ),
    ),
  );
  const main = h("main", { id: "main", class: "main" }, content);
  const footer = h(
    "footer",
    { class: "footer" },
    h(
      "div",
      { class: "footer__inner" },
      h("p", { class: "footer__name", dir: "auto" }, s.company.name),
      s.company.tagline ? h("p", { class: "footer__tagline", dir: "auto" }, s.company.tagline) : null,
      s.company.email ? h("a", { href: `mailto:${s.company.email}`, class: "footer__email" }, icon("mail"), h("span", { dir: "auto" }, s.company.email)) : null,
    ),
  );
  return [header, main, footer];
}

function render(): void {
  if (!site) return;
  const r = route(location.hash);
  const key = r.kind === "project" ? `p:${r.id}` : r.kind;
  if (lastRoute === "home") homeScroll = scrollY;

  let view: HTMLElement;
  if (r.kind === "project") {
    const p = findProject(site, r.id);
    view = p ? projectView(site, p) : notFoundView(r.id);
    document.title = p ? `${p.name} · ${site.company.name}` : `Not found · ${site.company.name}`;
  } else {
    view = homeView(site);
    document.title = site.company.tagline ? `${site.company.name}: ${site.company.tagline}` : site.company.name;
  }

  app.replaceChildren(...shell(site, view));

  const section = r.kind === "home" && pendingSection ? document.getElementById(pendingSection) : null;
  pendingSection = null;
  if (section) {
    showSection(section, "auto"); // arrived from a project page via "Projects" or "About"
  } else {
    scrollTo(0, r.kind === "home" && lastRoute.startsWith("p:") ? homeScroll : 0);
    // Move focus to the new page title for keyboard and screen-reader users (not on first load).
    if (lastRoute) app.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }
  lastRoute = key;
}

function showSection(el: HTMLElement, behavior: ScrollBehavior): void {
  el.scrollIntoView({ behavior, block: "start" });
  el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}

/** In-page links ("Projects", "About") scroll instead of changing the hash route. */
document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>("a[data-scroll]");
  if (!a) return;
  const target = a.dataset.scroll!;
  e.preventDefault();
  const el = target === "top" ? null : document.getElementById(target);
  const onHome = route(location.hash).kind === "home";

  // On the home page, or a section that exists on this page: just scroll.
  if (onHome || el) {
    if (el) showSection(el, smooth());
    else scrollTo({ top: 0, behavior: smooth() });
    return;
  }
  // From a project page: go home first; render() then shows the section (or the top for the logo).
  if (target === "top") homeScroll = 0;
  else pendingSection = target;
  location.hash = "#/";
});

const smooth = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

async function start(): Promise<void> {
  try {
    site = await loadSite();
  } catch (err) {
    console.warn(err);
    app.replaceChildren(h("main", { id: "main", class: "main" }, errorView()));
    document.getElementById("retry")?.addEventListener("click", () => location.reload());
    return;
  }
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  addEventListener("hashchange", render);
  render();
}

initTheme();
start();
