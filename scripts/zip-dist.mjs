// Packs dist/ into dist.zip with index.html at the root of the archive (no parent folder),
// as the release asset the brief asks for.  Usage: npm run build && npm run zip
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync } from "fflate";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
if (!fs.existsSync(path.join(dist, "index.html"))) {
  console.error("Run `npm run build` first.");
  process.exit(1);
}

const files = {};
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else files[path.relative(dist, full).split(path.sep).join("/")] = fs.readFileSync(full);
  }
};
walk(dist);

const zip = zipSync(files, { level: 9 });
fs.writeFileSync(path.join(root, "dist.zip"), zip);
console.log(`dist.zip: ${Object.keys(files).length} files, ${(zip.length / 1024).toFixed(0)} KB`);
