// The page for one project: /#/projects/<id>. Every field present in the data is shown.

import type { Project, Site } from "../data";
import { childrenOf } from "../data";
import { dataLink, installBox, linkKindLabel, parentRef, projectCard, projectImage, statusBadge } from "../components";
import { h, icon } from "../dom";
import { statusInfo } from "../status";

export function projectView(site: Site, p: Project): HTMLElement {
  const info = statusInfo(p);
  const children = childrenOf(site, p.id);
  const parent = parentRef(site, p);

  const header = h(
    "header",
    { class: "detail__header" },
    h("a", { href: "#/", class: "back", "data-back": "" }, icon("back"), "All projects"),
    h(
      "div",
      { class: "detail__title-row" },
      projectImage(p, "detail__image"),
      h(
        "div",
        { class: "detail__titles" },
        h("div", { class: "detail__badges" }, statusBadge(p, true), p.featured ? h("span", { class: "card__flag" }, "Featured") : null),
        h("h1", { class: "detail__name", tabindex: "-1", dir: "auto" }, p.name),
        p.tagline ? h("p", { class: "detail__tagline", dir: "auto" }, p.tagline) : null,
      ),
    ),
    p.summary ? h("p", { class: "detail__summary", dir: "auto" }, p.summary) : null,
  );

  // Key facts, as a definition list. Only rows with data are added.
  const facts = h("dl", { class: "facts" });
  const fact = (term: string, ...value: (Node | string | null)[]): void => {
    if (value.every((v) => v === null)) return;
    facts.append(h("div", { class: "facts__row" }, h("dt", {}, term), h("dd", { dir: "auto" }, ...value)));
  };
  fact("Status", statusBadge(p), h("span", { class: "facts__plain" }, info.plain));
  if (p.statusNote) fact("Status note", p.statusNote);
  if (p.audience) fact("Who it is for", p.audience);
  if (p.category) fact("Category", p.category);
  if (parent) fact("Part of", parent);
  if (p.license) fact("License", p.license);
  if (p.updated) fact("Last updated", h("time", { datetime: p.updated }, formatDate(p.updated)));
  if (p.tags.length) fact("Tags", h("ul", { class: "tags" }, p.tags.map((t) => h("li", { class: "chip", dir: "auto" }, t))));

  const aside = h(
    "aside",
    { class: "detail__aside", "aria-label": "Key facts" },
    p.install ? h("div", { class: "detail__install" }, h("h2", { class: "aside-title" }, "Install"), installBox(p.install)) : null,
    facts,
    p.links.length
      ? h(
          "div",
          { class: "detail__links" },
          h("h2", { class: "aside-title" }, "Links"),
          h(
            "ul",
            { class: "linklist" },
            p.links.map((l) => {
              const kind = linkKindLabel(l.kind);
              return h("li", {}, dataLink(l), kind && kind !== l.label ? h("span", { class: "linklist__kind" }, kind) : null);
            }),
          ),
        )
      : null,
  );

  const main = h(
    "div",
    { class: "detail__main" },
    p.highlights.length
      ? h(
          "section",
          { class: "highlights", "aria-label": "Key numbers" },
          p.highlights.map((x) =>
            h("div", { class: "highlight" }, h("p", { class: "highlight__value", dir: "auto" }, x.value), x.label ? h("p", { class: "highlight__label", dir: "auto" }, x.label) : null),
          ),
        )
      : null,
    p.description.length
      ? h("section", { class: "prose", "aria-labelledby": "about-project" }, h("h2", { id: "about-project" }, "About this project"), p.description.map((t) => h("p", { dir: "auto" }, t)))
      : null,
    p.features.length
      ? h(
          "section",
          { class: "features", "aria-labelledby": "what-it-does" },
          h("h2", { id: "what-it-does" }, "What it does"),
          h(
            "ul",
            { class: "features__grid" },
            p.features.map((f) =>
              h("li", { class: "feature" }, f.title ? h("h3", { class: "feature__title", dir: "auto" }, f.title) : null, f.text ? h("p", { dir: "auto" }, f.text) : null),
            ),
          ),
        )
      : null,
    children.length
      ? h(
          "section",
          { class: "children", "aria-labelledby": "children-title" },
          h("h2", { id: "children-title" }, "Part of this project"),
          h("div", { class: "grid grid--compact" }, children.map((c) => projectCard(site, c, "h3"))),
        )
      : null,
  );

  return h(
    "article",
    { class: "page page--detail detail" },
    header,
    h("div", { class: "detail__body" }, main.childElementCount ? main : null, aside),
  );
}

export function notFoundView(id: string): HTMLElement {
  return h(
    "div",
    { class: "page page--message" },
    h("h1", { tabindex: "-1" }, "Project not found"),
    h("p", {}, "There is no project with the address ", h("code", { dir: "auto" }, id), "."),
    h("a", { href: "#/", class: "button button--primary" }, icon("back"), "All projects"),
  );
}

export function errorView(): HTMLElement {
  return h(
    "div",
    { class: "page page--message" },
    h("h1", { tabindex: "-1" }, "This page could not load"),
    h("p", {}, "The project list is unavailable right now. Please try again in a moment."),
    h("button", { type: "button", class: "button button--primary", id: "retry" }, "Try again"),
  );
}

function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return new Intl.DateTimeFormat(undefined, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(d);
}
