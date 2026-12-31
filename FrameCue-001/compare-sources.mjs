// Verify every public metadata record with a local copy of the corresponding index.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const albums = JSON.parse(readFileSync("tools/portraits/packs.json"));
const { findPacks, shotNumber, purposeFilters, matchesPhoto } = await import(
  pathToFileURL(resolve("src/portrait-search.mjs"))
);
const base = process.argv[2],
  rows = new Map();
for (const part of ["merged", "merged31"])
  for (const line of readFileSync(base + "/" + part + "/index.jsonl", "utf8")
    .trim()
    .split("\n")) {
    const r = JSON.parse(line);
    rows.set(r.asset_id, r);
  }
const n = albums.flatMap((p) => p.ids).filter((id) => rows.has(id)).length;
console.log("indexes", rows.size, n);
assert.equal(n, 834);
for (const q of purposeFilters) {
  const publicResults = new Set(
    findPacks(albums, q).flatMap(({ pack, matches }) =>
      matches.map((i) => pack.ids[i]),
    ),
  );
  const onlyLocal = [],
    onlyPublic = [];
  for (const p of albums)
    for (const [i, id] of p.ids.entries()) {
      const r = rows.get(id);
      const pass = matchesPhoto(r, [q], "", id, p.limbs[i], p.guides[i]);
      if (publicResults.has(id) !== pass)
        (pass ? onlyLocal : onlyPublic).push(shotNumber(id));
    }
  console.log(
    q,
    publicResults.size,
    "only local",
    onlyLocal,
    "only public",
    onlyPublic,
  );
  if (onlyLocal.length + onlyPublic.length) process.exitCode = 1;
}
