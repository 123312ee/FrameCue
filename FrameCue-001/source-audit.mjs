// Run from the FrameCue source root. Arguments: root of the local archives, output JSON path.
// No network and no photo or keypoint data written. The 32-file set is independent of the 834-entry index.
import { pathToFileURL } from "node:url";
import { resolve, join } from "node:path";
import {
  readFileSync,
  writeFileSync,
  existsSync,
  createReadStream,
} from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const [dir, out] = process.argv.slice(2);
const source = (name) => import(pathToFileURL(resolve("src", name)));
const { findPacks, shotNumber, numberedId, purposeFilters } = await source(
  "portrait-search.mjs",
);
const { portraitGesture, searchPortraits } = await source("portraits.ts");
const { photoGuideStatus, controlWrists } = await source("portrait-brief.ts");
const { gestureLimbs } = await source("rig-import.ts");
const { portraitChoices, visibleChoices, portraitMarks } =
  await source("portrait-picks.ts");
const packs = JSON.parse(readFileSync("tools/portraits/packs.json"));
const numbers = (ids) => ids.map(shotNumber).sort((a, b) => a - b);
const publicIds = (q) =>
  findPacks(packs, q).flatMap(({ pack, matches }) =>
    matches.map((i) => pack.ids[i]),
  );
const manifest = (root) =>
  readFileSync(join(root, "index.jsonl"), "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
const inspect = async (root, row) => {
  const checked = [];
  for (const [key, rel] of Object.entries(row.files)) {
    const path = join(root, rel);
    if (!existsSync(path)) continue;
    const h = createHash("sha256");
    for await (const chunk of createReadStream(path)) h.update(chunk);
    assert.equal(h.digest("hex"), row.checksums[key]);
    checked.push(key);
  }
  const raw = JSON.parse(readFileSync(join(root, row.files.keypoints)));
  const parsed = portraitGesture(raw, row);
  const limbs = gestureLimbs(parsed),
    guide = photoGuideStatus(parsed);
  const count = (k) =>
    parsed.people[0][k]?.filter((v, i) => i % 3 === 2 && v > 0).length || 0;
  const cues = { limbs, guide };
  const local = { ...row, ...cues };
  return {
    local,
    metrics: {
      number: shotNumber(row.asset_id),
      asset: row.asset_id,
      dimensions: [row.width, row.height],
      checked,
      ...cues,
      body: count("pose_keypoints_2d"),
      observedBody: raw.body.filter(
        (p) => p.state !== "derived" && p.x_px != null && p.y_px != null,
      ).length,
      L: count("hand_left_keypoints_2d"),
      R: count("hand_right_keypoints_2d"),
      drift: controlWrists(parsed).drift,
      paired: controlWrists(parsed).paired,
      occlusion: row.occlusion,
      attribution: row.source.attribution,
      license: row.source.license,
      page: row.source.page,
      purposes: purposeFilters.filter(
        (q) => searchPortraits([local], q).length,
      ),
    },
  };
};
const chosen = [];
for (const [n, sub] of [
  [23, "public/assets/portraits"],
  [472, "album33"],
  [615, "album42"],
  [669, "album46"],
]) {
  const folder = join(dir, sub),
    id = numberedId("#" + n);
  const row = manifest(folder).find((r) => r.asset_id === id);
  const { metrics } = await inspect(folder, row);
  assert.deepEqual(
    metrics.purposes,
    purposeFilters.filter((q) => publicIds(q).includes(id)),
  );
  chosen.push(metrics);
}
const local = [],
  root = join(dir, "mega/local-32");
for (const entry of manifest(root)) {
  const { local: r, metrics } = await inspect(root, entry);
  assert.equal(metrics.checked.length, 5);
  local.push(r);
}
const prefs = portraitMarks(),
  choices = portraitChoices(local);
const load = choices.filter((c) => c.local);
const loadedIds = new Set(load.map((c) => c.id));
const stats = {};
for (const q of [
  "",
  ...purposeFilters,
  "四肢齐全",
  "四肢齐全 长边≥2000",
  "四肢齐全 长边≥2000 腕点复核",
  "手和道具 可调全身",
  "看神态 可调全身",
  "看神态 可调全身 手和道具",
]) {
  const ids = publicIds(q);
  const localHits = searchPortraits(local, q);
  const focus = visibleChoices(choices, prefs, "picks", q);
  const numbersLocal = numbers(localHits.map((x) => x.asset_id));
  stats[q || "全部"] = {
    public: ids.length,
    publicLoaded: ids.filter((x) => loadedIds.has(x)).length,
    local32: localHits.length,
    local32Nos: numbersLocal,
    focus: numbers(focus.map((x) => x.id)),
    publicFocus: numbers(publicIds("精选 " + q)),
  };
}
const info = {
  public: publicIds("").length,
  localRecords: local.length,
  matchedKnown: load.length,
  publicOverlaps: [...loadedIds].filter((id) => publicIds("").includes(id))
    .length,
  stats,
  chosen,
};
writeFileSync(out, JSON.stringify(info, null, 2) + "\n");
console.log(
  "public",
  info.public,
  "local",
  info.localRecords,
  "overlap",
  info.publicOverlaps,
);
for (const [name, r] of Object.entries(stats))
  console.log(
    name,
    r.public,
    r.publicLoaded,
    r.local32,
    r.focus.join("/"),
    r.publicFocus.join("/"),
  );
for (const c of chosen)
  console.log(
    c.number,
    c.body,
    c.L,
    c.R,
    c.guide,
    c.paired,
    c.purposes.join("/"),
    c.checked.length,
  );
