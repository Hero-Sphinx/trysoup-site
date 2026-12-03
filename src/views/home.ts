// The home page: who the company is, every project grouped by "can I use it today?",
// search and filters, and the about/contact section.

import type { Project, Site, StatusKey } from "../data";
import { categories, groupOf, groupProjects, searchText } from "../data";
import { dataLink, projectCard, projectHref, statusBadge } from "../components";
import { h, icon } from "../dom";
import { groupInfo, usableToday } from "../status";

type GroupKey = StatusKey | "other";

export function homeView(site: Site): HTMLElement {
  const { company, projects } = site;
  const groups = groupProjects(projects);
  const usable = projects.filter(usableToday).length;

  // ---- Hero -----------------------------------------------------------
  const intro = company.about[0];
  const hero = h(
    "section",
    { class: "hero", "aria-labelledby": "hero-title" },
    h(
      "div",
      { class: "hero__text" },
      h("p", { class: "hero__eyebrow", dir: "auto" }, company.name),
    h("h1", { id: "hero-title", class: "hero__title", tabindex: "-1", dir: "auto" }, company.tagline ?? company.name),
    intro ? h("p", { class: "hero__lead", dir: "auto" }, intro) : null,
    projects.length
      ? h(
          "div",
          { class: "hero__actions" },
          h("a", { href: "#/", class: "button button--primary", "data-scroll": "projects" }, "See all projects", icon("arrow")),
          company.about.length || company.email || company.links.length
            ? h("a", { href: "#/", class: "button", "data-scroll": "about" }, "About us")
            : null,
        )
      : null,
    ),
    projects.length ? glance(groups, usable, projects.length) : null,
  );

  // ---- Projects -------------------------------------------------------
  const list = h("div", { class: "groups" });
  const groupEls = new Map<GroupKey, HTMLElement>();
  const cardEls = new Map<string, HTMLElement>();
  for (const g of groups) {
    const info = groupInfo(g.key);
    const grid = h("div", { class: "grid" });
    for (const p of g.projects) {
      const card = projectCard(site, p);
      cardEls.set(p.id, card);
      grid.append(card);
    }
    const section = h(
      "section",
      { class: `group group--${info.tone}`, id: `group-${g.key}`, "aria-labelledby": `group-${g.key}-title` },
      h(
        "div",
        { class: "group__head" },
        h("h3", { class: "group__title", id: `group-${g.key}-title` }, info.heading, h("span", { class: "group__count" }, String(g.projects.length))),
        h("p", { class: "group__plain" }, info.plain),
      ),
      grid,
    );
    groupEls.set(g.key, section);
    list.append(section);
  }

  const filters = projects.length > 1 ? filterBar(site, groups.map((g) => g.key), cardEls, groupEls) : null;

  const projectsSection = h(
    "section",
    { class: "projects", id: "projects", "aria-labelledby": "projects-title" },
    h(
      "div",
      { class: "section-head" },
      h("h2", { id: "projects-title" }, "Projects"),
      h("p", { class: "section-head__sub" }, projects.length === 1 ? "1 project" : `${projects.length} projects`),
    ),
    filters,
    projects.length ? list : h("p", { class: "empty" }, "No projects to show yet."),
  );

  // ---- About ----------------------------------------------------------
  const about =
    company.about.length || company.email || company.links.length
      ? h(
          "section",
          { class: "about", id: "about", "aria-labelledby": "about-title" },
          h("h2", { id: "about-title", dir: "auto" }, "About ", company.name),
          h(
            "div",
            { class: "about__body" },
            h("div", { class: "about__text" }, company.about.map((t) => h("p", { dir: "auto" }, t))),
            company.email || company.links.length
              ? h(
                  "div",
                  { class: "about__contact", id: "contact" },
                  h("h3", {}, "Get in touch"),
                  company.email
                    ? h("a", { class: "about__email", href: `mailto:${company.email}` }, icon("mail"), h("span", { dir: "auto" }, company.email))
                    : null,
                  company.links.length
                    ? h("ul", { class: "linklist" }, company.links.map((l) => h("li", {}, dataLink(l))))
                    : null,
                )
              : null,
          ),
        )
      : null;

  return h("div", { class: "page page--home" }, hero, projectsSection, about);
}

const GLANCE_MAX = 8;

/**
 * "At a glance": how many projects can be used today, then the projects themselves with
 * their status, so the first screen already answers "what is there and can I use it?".
 */
function glance(groups: { key: GroupKey; projects: Project[] }[], usable: number, total: number): HTMLElement {
  const ordered = groups.flatMap((g) => g.projects);
  const shown = ordered.slice(0, GLANCE_MAX);
  return h(
    "aside",
    { class: "glance", "aria-labelledby": "glance-title" },
    h("h2", { class: "glance__title", id: "glance-title" }, "At a glance"),
    h(
      "p",
      { class: "glance__lead" },
      h("strong", {}, String(usable)),
      ` of ${total} ${total === 1 ? "project" : "projects"} can be used today`,
    ),
    h(
      "ul",
      { class: "glance__counts" },
      groups.map((g) => {
        const info = groupInfo(g.key);
        return h(
          "li",
          {},
          h(
            "a",
            { href: "#/", "data-scroll": `group-${g.key}`, class: `count count--${info.tone}` },
            h("span", { class: "badge__dot", "aria-hidden": "true" }),
            h("span", { class: "count__num" }, String(g.projects.length)),
            " ",
            info.heading.toLowerCase(),
          ),
        );
      }),
    ),
    h(
      "ul",
      { class: "glance__list" },
      shown.map((p) =>
        h(
          "li",
          {},
          h(
            "a",
            { href: projectHref(p.id), class: "glance__item" },
            h("span", { class: "glance__name", dir: "auto" }, p.name),
            statusBadge(p),
          ),
        ),
      ),
    ),
    ordered.length > shown.length
      ? h("a", { href: "#/", "data-scroll": "projects", class: "glance__more" }, `and ${ordered.length - shown.length} more`, icon("arrow"))
      : null,
  );
}

/** Search, status and category filters. All projects stay visible until the visitor filters. */
function filterBar(
  site: Site,
  present: GroupKey[],
  cards: Map<string, HTMLElement>,
  groups: Map<GroupKey, HTMLElement>,
): HTMLElement {
  let query = "";
  let status: GroupKey | "all" = "all";
  let category = "all";
  const haystack = new Map(site.projects.map((p) => [p.id, searchText(p)]));

  const result = h("p", { class: "filters__result", role: "status", "aria-live": "polite" });
  const none = h(
    "div",
    { class: "filters__none", hidden: true },
    h("p", {}, "No projects match these filters."),
  );
  const clear = h("button", { type: "button", class: "button button--small" }, "Clear filters");
  none.append(clear);

  const apply = (): void => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const p of site.projects) {
      const ok =
        (status === "all" || groupOf(p) === status) &&
        (category === "all" || p.category === category) &&
        words.every((w) => haystack.get(p.id)!.includes(w));
      const card = cards.get(p.id);
      if (card) card.hidden = !ok;
      if (ok) shown++;
    }
    for (const [, el] of groups) {
      el.hidden = !el.querySelector(".card:not([hidden])");
    }
    const filtering = query !== "" || status !== "all" || category !== "all";
    result.textContent = filtering ? `Showing ${shown} of ${site.projects.length}` : "";
    none.hidden = shown > 0;
  };

  // Search
  const input = h("input", {
    type: "search",
    class: "filters__search",
    id: "project-search",
    placeholder: "Search projects",
    autocomplete: "off",
    spellcheck: "false",
  });
  input.addEventListener("input", () => {
    query = input.value;
    apply();
  });
  const search = h(
    "div",
    { class: "filters__field" },
    h("label", { for: "project-search", class: "visually-hidden" }, "Search projects"),
    icon("search"),
    input,
  );

  // Status: a group of toggle buttons
  const statusButtons: HTMLButtonElement[] = [];
  const statusGroup = h("div", { class: "filters__status", role: "group", "aria-label": "Filter by status" });
  const options: (GroupKey | "all")[] = ["all", ...present];
  for (const key of options) {
    const label = key === "all" ? "All" : groupInfo(key).heading;
    const b = h("button", { type: "button", class: `pill pill--${key}`, "aria-pressed": key === "all" ? "true" : "false" }, label);
    b.addEventListener("click", () => {
      status = key;
      for (const other of statusButtons) other.setAttribute("aria-pressed", String(other === b));
      apply();
    });
    statusButtons.push(b);
    statusGroup.append(b);
  }

  // Category
  const cats = categories(site.projects);
  let select: HTMLElement | null = null;
  if (cats.length > 1) {
    const sel = h("select", { id: "project-category", class: "filters__select" }, h("option", { value: "all" }, "All categories"));
    for (const c of cats) sel.append(h("option", { value: c }, c));
    sel.addEventListener("change", () => {
      category = sel.value;
      apply();
    });
    select = h("div", { class: "filters__field filters__field--select" }, h("label", { for: "project-category", class: "visually-hidden" }, "Category"), sel);
  }

  clear.addEventListener("click", () => {
    query = "";
    input.value = "";
    status = "all";
    category = "all";
    if (select) (select.querySelector("select") as HTMLSelectElement).value = "all";
    statusButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === 0)));
    apply();
    input.focus();
  });

  return h(
    "div",
    { class: "filters" },
    h("div", { class: "filters__row" }, search, select),
    statusGroup,
    result,
    none,
  );
}
