import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { childrenOf, groupProjects, isoDate, paragraphs, parseSite, safeUrl, text } from "../src/data";
import { route } from "../src/router";
import { statusInfo, usableToday } from "../src/status";

const load = (name: string) => JSON.parse(readFileSync(join(process.cwd(), "tests", "fixtures", name), "utf8"));

describe("text", () => {
  it("treats missing, null, empty and blank the same", () => {
    for (const v of [undefined, null, "", "   ", [], {}]) expect(text(v)).toBeNull();
  });
  it("trims and keeps numbers", () => {
    expect(text("  hi ")).toBe("hi");
    expect(text(42)).toBe("42");
  });
});

describe("paragraphs", () => {
  it("splits on blank lines and drops empties", () => {
    expect(paragraphs("a\n\nb\r\n\r\n\n c ")).toEqual(["a", "b", "c"]);
    expect(paragraphs(null)).toEqual([]);
  });
});

describe("safeUrl", () => {
  it("allows only http, https and mailto", () => {
    expect(safeUrl("https://example.com/a")).toBe("https://example.com/a");
    expect(safeUrl("http://example.com")).toBe("http://example.com/");
    expect(safeUrl("mailto:team@example.com")).toBe("mailto:team@example.com");
  });
  it.each([
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    " java\tscript:alert(1)",
    "\u0001javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "/relative/path",
    "//evil.example",
    "not a url",
    "",
    null,
  ])("refuses %j", (v) => {
    expect(safeUrl(v)).toBeNull();
  });
});

describe("isoDate", () => {
  it("keeps real YYYY-MM-DD dates only", () => {
    expect(isoDate("2026-11-20")).toBe("2026-11-20");
    expect(isoDate("2026-13-45")).toBeNull();
    expect(isoDate("yesterday")).toBeNull();
  });
});

describe("parseSite on the real data", () => {
  const site = parseSite(load("site.json"));

  it("reads the company and all projects", () => {
    expect(site.company.name).toBe("Soup");
    expect(site.projects.map((p) => p.id).sort()).toEqual(["layer-streaming", "soup-cli", "soup-wall", "soup-zero"]);
  });

  it("groups usable projects first and featured first inside a group", () => {
    const groups = groupProjects(site.projects);
    expect(groups.map((g) => g.key)).toEqual(["released", "beta", "in_development"]);
    expect(site.projects.filter(usableToday)).toHaveLength(3);
  });

  it("links children to their parent", () => {
    expect(childrenOf(site, "soup-cli").map((p) => p.id)).toEqual(["layer-streaming"]);
  });
});

describe("parseSite on awkward data", () => {
  const site = parseSite(load("site.stress.json"));
  const byId = (id: string) => site.projects.find((p) => p.id === id)!;

  it("keeps every project, even bare ones", () => {
    expect(site.projects).toHaveLength(18);
    expect(byId("acme-bare").summary).toBeNull();
  });

  it("turns nulls into empty values, never the text null", () => {
    const p = byId("acme-nulls");
    expect(p.tagline).toBeNull();
    expect(p.tags).toEqual([]);
    expect(p.links).toEqual([]);
    expect(p.featured).toBe(false);
    expect(JSON.stringify(p)).not.toMatch(/"null"|undefined/);
  });

  it("keeps HTML as plain text and disables javascript: links", () => {
    const p = byId("acme-html");
    expect(p.name).toBe("<b>Not bold</b> & <i>not italic</i>");
    expect(p.links).toEqual([{ kind: "site", label: "javascript link", url: null }]);
  });

  it("shows an unknown status as given", () => {
    const p = site.projects.find((x) => x.statusKey === null)!;
    expect(statusInfo(p).label).toBe(p.status);
  });

  it("keeps a parent id that does not exist, without linking it", () => {
    expect(byId("acme-orphan").parent).toBe("no-such-project");
    expect(childrenOf(site, "acme-01").map((p) => p.id)).toEqual(["acme-child"]);
  });
});

describe("parseSite with broken input", () => {
  it("needs a company name", () => {
    expect(() => parseSite({ company: {} })).toThrow();
    expect(() => parseSite(null)).toThrow();
  });
  it("skips projects without id and duplicate ids", () => {
    const site = parseSite({
      company: { name: "X" },
      projects: [{ name: "no id" }, { id: "a", name: "A", status: "beta" }, { id: "a", name: "A2" }, "junk"],
    });
    expect(site.projects.map((p) => p.name)).toEqual(["A"]);
  });
  it("drops an email that is not a plain address", () => {
    expect(parseSite({ company: { name: "X", contact: { email: "x@y.z" } } }).company.email).toBe("x@y.z");
    expect(parseSite({ company: { name: "X", contact: { email: null } } }).company.email).toBeNull();
  });
});

describe("route", () => {
  it("reads hash routes", () => {
    expect(route("")).toEqual({ kind: "home" });
    expect(route("#/")).toEqual({ kind: "home" });
    expect(route("#/projects/soup-cli")).toEqual({ kind: "project", id: "soup-cli" });
    expect(route("#/projects/soup-cli/")).toEqual({ kind: "project", id: "soup-cli" });
    expect(route("#/projects/a%20b")).toEqual({ kind: "project", id: "a b" });
    expect(route("#/projects/%E0%A4%A")).toEqual({ kind: "project", id: "%E0%A4%A" });
    expect(route("#/something")).toEqual({ kind: "home" });
  });
});
