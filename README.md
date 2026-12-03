# trysoup-site

A new home for trysoup.dev: a static site that presents the company and every project so that
someone who does not work in IT can tell, within seconds, what each project does, who it is for
and whether they can use it today. All content comes from `site.json` at runtime.

## Build

Needs Node 20.19+ (22 recommended).

```
npm ci && npm run build
```

`dist/` is the site: `index.html` at the root, `site.json` next to it. Serve it with any static
server, for example `cd dist && python3 -m http.server 8000`, then open
http://127.0.0.1:8000/ and http://127.0.0.1:8000/#/projects/soup-cli.

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm test` | Unit tests for the data layer and router (Vitest) |
| `npm run check` | The brief's automatic gate in headless Chrome or Edge, on every file in `tests/fixtures/` (real, stress and a 40-project set) at 360, 768 and 1440 px |
| `npm run zip` | Packs `dist/` into `dist.zip` for the release |

## Code map

- `src/data.ts`: the only place that reads `site.json`. Missing, `null`, `""` and `[]` all become "not there"; links keep only `http`, `https` and `mailto`; unknown statuses are kept as given.
- `src/dom.ts`: a tiny element builder. Data reaches the page only as text nodes, never `innerHTML`.
- `src/views/home.ts`, `src/views/project.ts`: the two pages. `src/router.ts`: hash routes.
- `src/status.ts`: how each status is explained in plain words.

## Notes

**Who I designed for.** A visitor who does not work in IT. The first screen gives the company's
one-line description and an "at a glance" panel: how many projects can be used today, then each
project with its status. Projects are grouped by "Ready to use today", "In beta", "Coming soon",
then other statuses and "Archived", so the key question is answered by position, not just colour.

**Main decisions.** No framework: a few hundred lines of TypeScript give a 20 KB script (7 KB compressed), Lighthouse
mobile scores of 99 to 100, and code that is easy to read. One normalisation layer handles awkward
data, so views never see `null`. Images load only from the site's own server (the page makes no
outside requests); a missing image removes its frame, leaving no empty box. The font (Inter, OFL)
is bundled. Extras: search, status and category filters, dark theme with a switch, a copy button,
parent and child links, full keyboard use, and reduced-motion support.

**What I would change next.** Sort options (by last update), a print layout per project, and
translated interface words when the data is not in English.

**AI tools.** I used Claude (Anthropic) as a pair programmer for the code and the gate-check
script. I reviewed every part, made the design and wording decisions, and tested it on the real,
stress and 40-project data.
