// Turns any site.json (including awkward or hostile data) into clean values.
//
// Rules from the brief, enforced here once so the views never have to think about them:
// - a field may be missing, null, "" or [] and all four mean "not there";
// - text is plain text (the views only ever use textContent);
// - links open only http, https and mailto;
// - the order of projects in the file has no meaning.

export type StatusKey = "released" | "beta" | "in_development" | "archived";

export interface Link {
  kind: string;
  label: string;
  url: string | null; // null when the address is not safe to open: shown as text only
}

export interface Highlight {
  value: string;
  label: string | null;
}

export interface Feature {
  title: string | null;
  text: string | null;
}

export interface Project {
  id: string;
  name: string;
  status: string; // raw value, e.g. "beta" or "sunset_2027"
  statusKey: StatusKey | null; // null for a status we do not know
  tagline: string | null;
  summary: string | null;
  description: string[]; // paragraphs
  audience: string | null;
  statusNote: string | null;
  category: string | null;
  tags: string[];
  license: string | null;
  install: string | null;
  links: Link[];
  highlights: Highlight[];
  features: Feature[];
  image: string | null;
  parent: string | null;
  featured: boolean;
  updated: string | null;
}

export interface Company {
  name: string;
  tagline: string | null;
  about: string[]; // paragraphs
  email: string | null;
  links: Link[];
}

export interface Site {
  company: Company;
  projects: Project[];
}

const KNOWN_STATUSES: readonly StatusKey[] = ["released", "beta", "in_development", "archived"];

type Json = unknown;

function isObject(v: Json): v is Record<string, Json> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** A trimmed string, or null for anything empty or not text. Numbers are accepted as text. */
export function text(v: Json): string | null {
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

/** Paragraphs separated by an empty line. */
export function paragraphs(v: Json): string[] {
  const t = text(v);
  if (!t) return [];
  return t
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter((p) => p !== "");
}

function list(v: Json): Json[] {
  return Array.isArray(v) ? v : [];
}

/**
 * The address if it is safe to open, otherwise null.
 * Only absolute http:, https: and mailto: are allowed; javascript:, data: and anything
 * relative or malformed are refused.
 */
export function safeUrl(v: Json): string | null {
  const raw = text(v);
  if (!raw) return null;
  // Strip control characters and whitespace that browsers ignore inside a scheme ("java\tscript:").
  const cleaned = raw.replace(/[\u0000- \u007f-\u009f]/g, "");
  let url: URL;
  try {
    url = new URL(cleaned);
  } catch {
    return null;
  }
  if (url.protocol === "http:" || url.protocol === "https:" || url.protocol === "mailto:") {
    return url.href;
  }
  return null;
}

function link(v: Json): Link | null {
  if (!isObject(v)) return null;
  const url = safeUrl(v.url);
  const label = text(v.label) ?? (url ? url.replace(/^mailto:/, "") : null);
  if (!label) return null;
  return { kind: text(v.kind)?.toLowerCase() ?? "link", label, url };
}

function links(v: Json): Link[] {
  return list(v)
    .map(link)
    .filter((l): l is Link => l !== null);
}

function highlight(v: Json): Highlight | null {
  if (!isObject(v)) return null;
  const value = text(v.value);
  const label = text(v.label);
  if (!value) return null; // a highlight is its number; a label alone says nothing
  return { value, label };
}

function feature(v: Json): Feature | null {
  if (!isObject(v)) return null;
  const title = text(v.title);
  const body = text(v.text);
  if (!title && !body) return null;
  return { title, text: body };
}

/** YYYY-MM-DD only; anything else is dropped rather than shown as "Invalid Date". */
export function isoDate(v: Json): string | null {
  const t = text(v);
  if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return null;
  const d = new Date(`${t}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : t;
}

function project(v: Json): Project | null {
  if (!isObject(v)) return null;
  const id = text(v.id);
  const name = text(v.name) ?? id;
  if (!id || !name) return null;
  const status = text(v.status) ?? "unknown";
  const statusKey = (KNOWN_STATUSES as readonly string[]).includes(status) ? (status as StatusKey) : null;
  const parent = text(v.parent);
  return {
    id,
    name,
    status,
    statusKey,
    tagline: text(v.tagline),
    summary: text(v.summary),
    description: paragraphs(v.description),
    audience: text(v.audience),
    statusNote: text(v.status_note),
    category: text(v.category),
    tags: list(v.tags)
      .map(text)
      .filter((t): t is string => t !== null),
    license: text(v.license),
    install: text(v.install),
    links: links(v.links),
    highlights: list(v.highlights)
      .map(highlight)
      .filter((h): h is Highlight => h !== null),
    features: list(v.features)
      .map(feature)
      .filter((f): f is Feature => f !== null),
    image: text(v.image),
    parent: parent === id ? null : parent,
    featured: v.featured === true,
    updated: isoDate(v.updated),
  };
}

/** Normalises the whole file. Throws only when there is no company name at all. */
export function parseSite(raw: Json): Site {
  const root = isObject(raw) ? raw : {};
  const c = isObject(root.company) ? root.company : {};
  const contact = isObject(c.contact) ? c.contact : {};
  const name = text(c.name);
  if (!name) throw new Error("site.json has no company name");

  const email = text(contact.email);
  const seen = new Set<string>();
  const projects: Project[] = [];
  for (const item of list(root.projects)) {
    const p = project(item);
    if (p && !seen.has(p.id)) {
      seen.add(p.id);
      projects.push(p);
    }
  }

  return {
    company: {
      name,
      tagline: text(c.tagline),
      about: paragraphs(c.about),
      email: email && safeUrl(`mailto:${email}`) ? email : null,
      links: links(c.links),
    },
    projects,
  };
}

// ---------------------------------------------------------------------------
// Ordering and grouping

/** Display groups, in the order a visitor cares about: usable today first. */
export const GROUP_ORDER: readonly (StatusKey | "other")[] = [
  "released",
  "beta",
  "in_development",
  "other",
  "archived",
];

export function groupOf(p: Project): StatusKey | "other" {
  return p.statusKey ?? "other";
}

const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

/** Featured first, then by name. */
export function compareProjects(a: Project, b: Project): number {
  if (a.featured !== b.featured) return a.featured ? -1 : 1;
  return collator.compare(a.name, b.name);
}

export function groupProjects(projects: Project[]): { key: StatusKey | "other"; projects: Project[] }[] {
  return GROUP_ORDER.map((key) => ({
    key,
    projects: projects.filter((p) => groupOf(p) === key).sort(compareProjects),
  })).filter((g) => g.projects.length > 0);
}

/** Projects whose parent is this one. */
export function childrenOf(site: Site, id: string): Project[] {
  return site.projects.filter((p) => p.parent === id).sort(compareProjects);
}

export function findProject(site: Site, id: string): Project | undefined {
  return site.projects.find((p) => p.id === id);
}

/** Lower-cased text a search box matches against. */
export function searchText(p: Project): string {
  return [p.name, p.tagline, p.summary, p.audience, p.category, p.statusNote, ...p.tags]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/** Distinct categories, for the filter. */
export function categories(projects: Project[]): string[] {
  return [...new Set(projects.map((p) => p.category).filter((c): c is string => c !== null))].sort(
    collator.compare,
  );
}
