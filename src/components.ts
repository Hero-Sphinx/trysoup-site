// Small pieces shared by the home page and the project page.

import type { Link, Project, Site } from "./data";
import { findProject } from "./data";
import { h, icon } from "./dom";
import { statusInfo } from "./status";

export const projectHref = (id: string): string => `#/projects/${encodeURIComponent(id)}`;

export function statusBadge(p: Project, withNote = false): HTMLElement {
  const info = statusInfo(p);
  const badge = h(
    "span",
    { class: `badge badge--${info.tone}`, title: info.plain },
    h("span", { class: "badge__dot", "aria-hidden": "true" }),
    h("span", { class: "badge__label", dir: "auto" }, info.label),
  );
  if (!withNote || !p.statusNote) return badge;
  // The note sits next to the pill, so a long note wraps as normal text.
  return h("span", { class: "status" }, badge, h("span", { class: "status__note", dir: "auto" }, p.statusNote));
}

/**
 * The project image, only if it can be loaded from this site.
 * Paths are relative to site.json. Full URLs to other hosts are skipped on purpose:
 * the page must not make requests outside its own server. A missing file removes
 * the whole frame, so no empty box is left behind.
 */
export function projectImage(p: Project, className: string): HTMLElement | null {
  if (!p.image) return null;
  let src: URL;
  try {
    src = new URL(p.image, new URL("./site.json", document.baseURI));
  } catch {
    return null;
  }
  if (src.origin !== location.origin || !/^https?:$/.test(src.protocol)) return null;

  const img = h("img", { src: src.href, alt: "", loading: "lazy", decoding: "async" });
  const frame = h("div", { class: className }, img);
  img.addEventListener("error", () => frame.remove(), { once: true });
  return frame;
}

const LINK_KIND_LABEL: Record<string, string> = {
  site: "Website",
  docs: "Docs",
  github: "Source code",
  download: "Download",
  paper: "Paper",
  video: "Video",
  community: "Community",
  social: "Social",
  email: "Email",
};

export function linkKindLabel(kind: string): string | null {
  return LINK_KIND_LABEL[kind] ?? null;
}

/** A link from the data. Unsafe addresses (javascript:, data:, …) are shown as text only. */
export function dataLink(l: Link, className = "link"): HTMLElement {
  if (!l.url) {
    return h("span", { class: `${className} ${className}--disabled`, dir: "auto" }, l.label);
  }
  const external = !l.url.startsWith("mailto:");
  return h(
    "a",
    {
      class: className,
      href: l.url,
      dir: "auto",
      ...(external ? { target: "_blank", rel: "noopener noreferrer" } : {}),
    },
    l.label,
    external ? icon("external") : null,
    external ? h("span", { class: "visually-hidden" }, " (opens in a new tab)") : null,
  );
}

/** "Part of <parent>": a link when the parent exists, plain text when it does not. */
export function parentRef(site: Site, p: Project): HTMLElement | null {
  if (!p.parent) return null;
  const parent = findProject(site, p.parent);
  return parent
    ? h("a", { href: projectHref(parent.id), class: "parent-link", dir: "auto" }, parent.name)
    : h("span", { dir: "auto" }, p.parent);
}

/** A command with a copy button. */
export function installBox(command: string): HTMLElement {
  const label = h("span", { class: "visually-hidden" }, "Copy command");
  const status = h("span", { class: "install__status", role: "status" });
  const button = h("button", { type: "button", class: "install__copy", title: "Copy" }, icon("copy"), label);
  const code = h("code", { class: "install__code" }, command);

  button.addEventListener("click", async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(command);
      ok = true;
    } catch {
      // Clipboard API blocked (e.g. no secure context): select the text instead.
      const range = document.createRange();
      range.selectNodeContents(code);
      const sel = getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      ok = document.execCommand?.("copy") ?? false;
    }
    status.textContent = ok ? "Copied" : "Press Ctrl+C to copy";
    button.replaceChildren(icon(ok ? "check" : "copy"), label);
    setTimeout(() => {
      status.textContent = "";
      button.replaceChildren(icon("copy"), label);
    }, 2000);
  });

  return h("div", { class: "install" }, h("span", { class: "install__prompt", "aria-hidden": "true" }, "$"), code, button, status);
}

/** The card used in the project lists. `level` keeps the heading order right where it is used. */
export function projectCard(site: Site, p: Project, level: "h3" | "h4" = "h4"): HTMLElement {
  const parent = parentRef(site, p);
  const image = projectImage(p, "card__image");
  const card = h(
    "article",
    { class: `card${p.featured ? " card--featured" : ""}`, "data-id": p.id },
    h(
      "div",
      { class: "card__top" },
      statusBadge(p, true),
      p.featured ? h("span", { class: "card__flag" }, "Featured") : null,
    ),
    h(
      "div",
      { class: "card__head" },
      image,
      h(
        "div",
        { class: "card__titles" },
        h(level, { class: "card__name", dir: "auto" }, h("a", { href: projectHref(p.id), class: "card__link" }, p.name)),
        p.tagline ? h("p", { class: "card__tagline", dir: "auto" }, p.tagline) : null,
      ),
    ),
    p.summary ? h("p", { class: "card__summary", dir: "auto" }, p.summary) : null,
    p.audience
      ? h("p", { class: "card__audience", dir: "auto" }, h("span", { class: "card__label" }, "For "), p.audience)
      : null,
    h(
      "div",
      { class: "card__foot" },
      p.category ? h("span", { class: "chip", dir: "auto" }, p.category) : null,
      parent ? h("span", { class: "card__parent" }, "Part of ", parent) : null,
      h("span", { class: "card__more", "aria-hidden": "true" }, "Details", icon("arrow")),
    ),
  );
  return card;
}
