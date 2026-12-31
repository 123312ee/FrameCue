import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const source = (name) => import(pathToFileURL(resolve("src", name + ".ts")));
const { templateById, templateShot, templates, catalogueShot } = await source("templates");
const { kitText, templateFrame, templateGuide } = await source("template-kit");
const { Studio } = await source("workspace");
const { compose } = await source("stage");
const { exportSaved, readSaved } = await source("engine");
const { tune } = await source("tune");
const { dot, sub } = await source("rig-vectors");
const all = [
  "N0011",
  "N0013",
  "N0023",
  "N0050",
  "N0058",
  "N0062",
  "N0093",
  "N0112",
  "N2584",
];
const seed = templateById(all[0]);
const variants = templates(true).filter(
  (t) => t.variation && t.pose.id === seed.pose.id,
);
const standard = [
  templateById("N0008"),
  templateById("D0001"),
  variants[0],
  { ...seed },
];
const [out, before] = process.argv.slice(2);
const prev = before && JSON.parse(readFileSync(before));
const points = (doc) => {
  const w = doc.canvas_width,
    h = doc.canvas_height;
  const p = doc.people[0].pose_keypoints_2d;
  return {
    width: w,
    height: h,
    pixels: p,
    xyv: Array.from({ length: 18 }, (_, j) => [
      p[3 * j] / (w - 1),
      p[3 * j + 1] / (h - 1),
      p[3 * j + 2],
    ]),
  };
};
const extract = (f) => {
  const { rig, projection, doc } = f.guide(),
    axis = projection.basis[2];
  return {
    ...points(doc),
    body: dot(rig.body[2], axis),
    face: dot(rig.face[2], axis),
    rightDepth: dot(sub(rig.arms[0].shoulder, rig.arms[1].shoulder), axis),
    lens: f.view?.settings.view,
    cautions: rig.cautions,
    motion: f.text("zh").motion,
  };
};
const compare = (a, b) => {
  const changed = a.xyv.flatMap(([x, y, v], i) =>
    v !== b.xyv[i][2] ? [i] : [],
  );
  const delta = [2, 5, 4, 7].map((i) =>
    [0, 1].map((k) => Math.abs(a.xyv[i][k] - b.xyv[i][k])),
  );
  return {
    visibilityChanged: changed,
    shouldersWrists: delta,
    maxComponent: Math.max(...delta.flat()),
    maxError: Math.max(...delta.map((pair) => Math.hypot(...pair))),
  };
};
const cases = {},
  controls = {},
  failures = [];
function measure(t, control = false) {
  const app = new Studio(t.night);
  const f = templateFrame(t, app.pack);
  const detail = extract(f);
  const guide = points(templateGuide(t, app.pack).map);
  const bundle = points(templateFrame(t, app.pack, 1200).guide().doc);
  const docs = kitText(t);
  const [stored] = readSaved(JSON.parse(docs["FrameCue.json"]));
  const fromKit = extract(compose(stored, app.pack, 1800));
  const work = templateShot(t, app.work, app.locks, "all");
  app.commit(work);
  const applied = extract(compose(app.work, app.pack, 900, true));
  const exported = extract(compose(app.work, app.pack, 1800));
  const [saved] = readSaved(JSON.parse(exportSaved([app.capture()])));
  const reopen = new Studio(t.night);
  reopen.open(saved);
  const reopened = extract(compose(reopen.work, reopen.pack, 1800));
  const key = t === standard[3] ? "copy-N0011" : t.id;
  const comparisons = {};
  for (const [name, s] of Object.entries({
    guide,
    bundle,
    fromKit,
    applied,
    exported,
    reopened,
  })) {
    const stat = compare(detail, s);
    comparisons[name] = stat;
    if (
      !control &&
      (stat.maxError > 0.005 ||
        stat.visibilityChanged.length ||
        s.body >= -0.35 ||
        s.face <= 0.45 ||
        s.rightDepth <= 0 ||
        s.xyv[2][0] <= s.xyv[5][0])
    )
      failures.push(key + "/" + name);
  }
  const original = prev?.[control ? "controls" : "cases"][key].detail;
  if (original) comparisons.baselineDetail = compare(original, detail);
  if (
    original &&
    (comparisons.baselineDetail.maxError > 0.005 ||
      comparisons.baselineDetail.visibilityChanged.length)
  )
    failures.push(key + "/baselineDetail");
  if (control && prev)
    for (const field of [
      "guide",
      "bundle",
      "fromKit",
      "applied",
      "exported",
      "reopened",
    ]) {
      const current = { guide, bundle, fromKit, applied, exported, reopened };
      assert.deepEqual(
        current[field].pixels,
        prev.controls[key][field].pixels,
        key + "/" + field,
      );
    }
  const record = {
    id: key,
    pose: t.pose.id,
    detail,
    guide,
    bundle,
    fromKit,
    applied,
    exported,
    reopened,
    comparisons,
  };
  if (control) controls[key] = record;
  else cases[key] = record;
  console.log(
    key,
    "·",
    ...[detail, applied].map((s) =>
      [2, 5].map((i) => (100 * s.xyv[i][0]).toFixed(4)).join("/"),
    ),
    "·",
    (100 * comparisons.exported.maxError).toFixed(4) + "%",
    "·",
    comparisons.exported.visibilityChanged.join(","),
  );
}
for (const id of all) measure(templateById(id));
for (const t of standard) measure(t, true);
const prior = templateShot(standard[0]);
const partial = {};
for (const part of ["outfit", "pose", "scene"]) {
  const w = templateShot(seed, prior, new Set(), part);
  partial[part] = extract(compose(w, undefined, 1800));
  if (prev) {
    const raw = catalogueShot(seed, prior, new Set(), part);
    const original = extract(compose(raw, undefined, 1800));
    assert.deepEqual(original.pixels, prev.partial[part].pixels);
    assert.deepEqual(w.recipe.rig, raw.recipe.rig);
    assert.deepEqual(w.recipe.closet, raw.recipe.closet);
    assert.equal(w.recipe.parts.frame, prior.recipe.parts.frame);
    assert.equal(w.recipe.parts.angle, prior.recipe.parts.angle);
    assert.equal(w.recipe.ratio, prior.recipe.ratio);
    if (part === "pose") {
      partial.originalPose = original;
      assert.ok(partial.pose.body > 0.5);
      assert.doesNotMatch(partial.pose.motion, /背部朝向镜头/);
      assert.match(partial.pose.motion, /上身向人物左侧/);
    } else {
      assert.deepEqual(partial[part].pixels, prev.partial[part].pixels);
    }
  }
}
const locked = { recipe: tune(prior.recipe, "rightLeg", "locked", 1) };
for (const part of ["all", "pose"]) {
  assert.throws(() => templateShot(seed, locked, new Set(), part), /解锁脚踝/);
  partial[part + "Ankle"] = "blocked";
}
const pinned = templateShot(seed, locked, new Set(["pose"]));
assert.deepEqual(pinned.recipe.rig, locked.recipe.rig);
partial.poseLock = extract(compose(pinned, undefined, 1800));
if (prev)
  assert.deepEqual(partial.poseLock.pixels, prev.partial.poseLock.pixels);
const output = {
  notes:
    "18 COCO joints in anatomical order. xyv is x/(width-1),y/(height-1),confidence. Shoulder and wrist deltas are absolute x,y for right shoulder, left shoulder, right wrist, left wrist. maxError is the largest Euclidean distance among those four normalized pairs. Body/face are signed cosines with camera axis. Positive rightDepth means anatomical right shoulder is closer.",
  cases,
  controls,
  partial,
  failures,
};
writeFileSync(out, JSON.stringify(output, null, 2) + "\n");
assert.deepEqual(failures, []);
