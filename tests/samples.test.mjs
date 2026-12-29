import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { catalog } from '../src/library.ts'
import { readManifest, identifyExample } from '../src/packs.ts'
import { requestFor } from '../src/shoot.ts'
import { fromPreset, readSaved } from '../src/engine.ts'

// Pin the actual delivered PNG to the exact parameters sent to the worker.
// If a contributing pose or look changes, render a new sample before publishing.
const files = [
  [
    'T01',
    271814,
    'd6d9db409d19de6834f731aed915f111ce7524151bd7ef6dd9e15c137bf3acf9',
    '43e2bb6f9e0a26f6928d6e8336bd67d763d89c62b6d6fe835224a02da9158725',
  ],
  [
    'T09',
    28471,
    'f32709bb058371b29a2212717c80742f9823da1413e6532db180444885945fe6',
    '1e3c656bf304691eb82024f573e0cb14058f788cc3addb452d29997348be6592',
  ],
  [
    'W09',
    18527,
    'b5dfdde6cda250b37d42a2a03fb02639e4bee7b8e3b93a113cc831f004d08f9b',
    '3a5fbfc8abbcaa3ba99f4ea01c67a58474783d0c2f27f55593016d48dfb6429b',
  ],
]
const digest = (value) => createHash('sha256').update(value).digest('hex')
test('actual sample images carry the settings that produced them, independent of the book', () => {
  const pack = catalog()
  for (const [code, seed, pngHash, requestHash] of files) {
    const sample = pack.examples.find((a) => a.shot?.seed === seed)
    const { data, missed } = requestFor(sample.recipe, sample.shot)
    assert.deepEqual(missed, [])
    assert.equal(data.cards.outfit, code)
    assert.equal(data.parts.build, 3)
    assert.equal(digest(JSON.stringify(data)), requestHash)
    assert.equal(digest(readFileSync(sample.photo.url)), pngHash)
    assert.equal(sample.photo.aspect, 0.75)
    assert.equal(identifyExample(sample.recipe, pack), sample)
    const [saved] = readSaved({ format: 'framecue/1', items: [sample] })
    assert.deepEqual(saved.shot, sample.shot)
    assert.deepEqual(saved.recipe, sample.recipe)
    assert.notEqual(
      sample.recipe,
      pack.recipeBook.find((x) => x.recipe.custom.outfit?.code === code).recipe,
    )
  }
})
test('book pages only adopt a trial seed if the whole look matches', () => {
  const pack = catalog()
  for (const sample of pack.examples.filter((x) => x.shot)) {
    const page = pack.recipeBook[sample.recipe.basedOn - 1]
    const same = identifyExample(page.recipe, pack) === sample
    assert.equal(same, sample.shot.seed === 18527)
    assert.deepEqual(page.shot, same ? sample.shot : undefined)
  }
})
test('imported samples precede built-ins and accept only known shot parameters', () => {
  const data = {
    format: 'framecue-pack/1',
    entries: [
      { kind: 'outfit', code: 'SAMPLE', name: '针织衫', zh: '红色针织衫', base: 0, file: 'knit.png' },
    ],
    examples: [
      {
        title: '针织衫',
        file: 'knit.png',
        recipe: fromPreset(1),
        shot: { pass: 'quick', seed: 7, pose: false, adapt: true, arbitrary: 'ignore' },
      },
    ],
  }
  const incoming = readManifest(data)
  const pack = catalog(incoming)
  assert.equal(pack.examples[0], incoming.examples[0])
  assert.deepEqual(pack.examples[0].shot, { pass: 'quick', seed: 7, pose: false, adapt: true })
  assert.deepEqual(pack.examples.slice(1), catalog().examples)
  data.examples[0].shot.seed = -1
  assert.throws(() => readManifest(data), /试拍/)
  delete data.examples[0].shot
  assert.equal(readManifest(data).examples[0].shot, undefined)
})

test('archived COCO settings apply to the matching trial only and survive recipe changes safely', () => {
  const [s] = catalog().examples
  const req = (settings, r = s.recipe) => requestFor(r, settings).data.joints
  const initial = structuredClone(s.shotJoints)
  assert.deepEqual(req(s.shot), initial)
  assert.equal(req({ ...s.shot, pose: false }), null)
  const retaken = req({ ...s.shot, seed: s.shot.seed + 1 })
  assert.notDeepEqual(retaken, initial)
  assert.deepEqual(req(s.shot, { ...s.recipe, note: 'new' }), retaken)
  const copy = req(s.shot)
  copy[0] = null
  assert.deepEqual(req(s.shot), initial)
  const data = {
    format: 'framecue-pack/1',
    entries: [
      { kind: 'outfit', code: 'OTHER', name: '针织衫', zh: '红色针织衫', base: 0, file: 'knit.png' },
    ],
    examples: [
      { title: '试拍', file: 'look.png', recipe: fromPreset(2), shot: s.shot, shotJoints: initial },
    ],
  }
  assert.deepEqual(readManifest(data).examples[0].shotJoints, initial)
  for (const points of [
    [null],
    Array(18).fill([0, 10001]),
    Array(18).fill([-1, 0]),
    Array(18).fill(['4', 3]),
  ]) {
    data.examples[0].shotJoints = points
    assert.throws(() => readManifest(data))
  }
})

test('the park image is the unchanged output paired to the exact public production prompt', async () => {
  const { direction } = await import('../src/direction.ts')
  const page = catalog().recipeBook[424].recipe
  const sample = identifyExample(page, catalog())
  assert.equal(sample.recipe.basedOn, 425)
  assert.equal(sample.shot, undefined)
  assert.equal(
    digest(readFileSync(sample.photo.url)),
    '674c5200907ddc8278875f58450f1f81294d892da4b96553f093916c5dbf237b',
  )
  assert.equal(
    digest(direction(page).positive),
    '89dccd16a4abad2633424602f4d5e25fc2764158d31392e30fae14cb98eed44c',
  )
})

test('the ball gown links to the selected camera and actual output, never to a different crop', async () => {
  const { direction } = await import('../src/direction.ts')
  const { sampleView, sampleOrbit, matchesLens } = await import('../src/sample-view.ts')
  const { cameraGuide } = await import('../src/shot-guide.ts')
  const pack = catalog()
  const r = structuredClone(pack.recipeBook[412].recipe)
  const photo = identifyExample(r, pack)
  assert.equal(photo.recipe.basedOn, 413)
  assert.equal(photo.shot, undefined)
  assert.equal(
    digest(readFileSync(photo.photo.url)),
    '91fe2e2ffe9627fe39d8beca7090b96ece63094f0b90dd746be236b4fdfcfba6',
  )
  const orbit = sampleOrbit(r, pack)
  assert.equal(orbit.settings.view.yaw, -38)
  assert.equal(orbit.lift, 5)
  assert.equal(orbit.ratio, '3:4')
  assert.deepEqual(orbit.guide.doc, cameraGuide(r, 1800, pack).doc)
  const brief = direction(r, 'zh', true, orbit).positive
  assert.match(brief, /上身向人物左侧转约9°/)
  assert.match(brief, /头部相对肩线向人物左侧转约7°/)
  assert.equal(digest(brief), 'ef3a37b7ec6305db8100f7dae0c6a43ec9749959851decac9bb7e478a9db96fe')
  assert.ok(matchesLens(r, pack, orbit))
  assert.ok(!matchesLens(r, pack))
  for (const delta of [
    { yaw: 0 },
    { pitch: 6 },
    { zoom: 2 },
    { panX: -0.1 },
    { panY: 0.05 },
    { upper: true },
  ]) {
    const settings = sampleView(r, pack)
    Object.assign(settings.view, delta)
    assert.ok(!matchesLens(r, pack, { ...orbit, settings }))
  }
  assert.ok(!matchesLens(r, pack, { ...orbit, settings: { ...orbit.settings, follow: false } }))
  for (const altered of [
    { ...r, ratio: 1 },
    { ...r, note: 'new' },
    { ...r, edit: { lang: 'en', positive: 'try again' } },
    { ...pack.recipeBook[424].recipe, basedOn: 413 },
  ]) {
    assert.equal(sampleView(altered, pack), undefined)
    assert.ok(!matchesLens(altered, pack, orbit))
  }
  assert.equal(sampleView(r, undefined), undefined)
  assert.ok(matchesLens(pack.recipeBook[424].recipe, pack))
})

test('the original shoot archives stay independent of live geometry and user packs', async () => {
  const { unzipSync, strFromU8 } = await import('fflate')
  const pack = catalog()
  const cases = [
    [
      413,
      'ffcef9abb7eba5e5b74b7b17eb9811c315a77b42a4b4e37ec53d7435e9f28205',
      '858172ba57aaf4bb1d4ac5cec8f4fa2f45593a193db544df7a3ee3447ad741a2',
    ],
    [
      430,
      '7e36de57c69450bfde1824f5dbacc4ac4112b23c19f2757ecc57562fc1668030',
      '9d077af6552afbaaaf90fedc0442be9c469f6fcb8130b93b4f33318a5f45649a',
    ],
    [
      425,
      '87b8f3f536f55e9968f0b909966d37fb009201756a7f827456e21c91bf5dc18b',
      '89dccd16a4abad2633424602f4d5e25fc2764158d31392e30fae14cb98eed44c',
    ],
  ]
  for (const [id, checksum, prompt] of cases) {
    const r = pack.recipeBook[id - 1].recipe
    const proof = identifyExample(r, pack)
    assert.equal(proof.publicInput, id)
    const bytes = readFileSync('assets/guide-' + id + '.zip')
    assert.equal(digest(bytes), checksum)
    const files = unzipSync(bytes)
    assert.equal(Object.keys(files).length, 9)
    assert.equal(digest(files['prompt.txt']), prompt)
    const meta = JSON.parse(strFromU8(files['shot.json']))
    assert.equal(meta.language, 'zh')
    assert.equal(meta.aspectRatio, '3:4')
    assert.equal(meta.manual, false)
    assert.deepEqual(meta.unavailable, [])
    for (const image of ['01-reference.png', '02-pose.png', '03-depth.png', 'preview/composition.png'])
      assert.equal(Buffer.from(files[image]).readUInt32BE(0), 0x89504e47)
    const file = {
      format: 'framecue-pack/1',
      entries: [
        {
          kind: 'outfit',
          code: 'EXAMPLE',
          name: '黑色外套',
          zh: '黑色长外套',
          base: 0,
          file: 'coat.png',
        },
      ],
      examples: [
        {
          file: 'demo.png',
          title: '试拍',
          recipe: fromPreset(0),
          publicInput: id,
          lens: { yaw: 60, pitch: 15 },
        },
      ],
    }
    const imported = readManifest(file).examples[0]
    assert.equal(imported.publicInput, undefined)
    assert.equal(imported.lens, undefined)
  }
})

test('the flower shop view keeps external and local inputs and the two original outputs distinct', () => {
  const book = catalog()
  const item = book.recipeBook[429]
  const ex = identifyExample(item.recipe, book)
  assert.equal(ex.publicInput, 430)
  assert.equal(ex.shot, undefined)
  assert.equal(
    digest(readFileSync(ex.photo.url)),
    '73293cd506ad34ff49698906077f0bcb0c37281e074b61687300c65c09d35333',
  )
  assert.equal(
    digest(readFileSync('assets/trial-flowers.png')),
    '0d7eef54d8b749f07c62842f0e5e6cc7de0febb23a8fdaed62b2547b2c767ad9',
  )
  const saved = readFileSync('docs/trial-430.json')
  assert.equal(digest(saved), '4d51d7b83104cc80a2cff5481b931bf0ef4cae174b069fc69edb710936ded8e4')
  const { job, plan } = JSON.parse(saved)
  const { data, missed } = requestFor(item.recipe, {
    pass: 'quick',
    seed: 28471,
    pose: true,
    adapt: true,
  })
  assert.deepEqual(missed, [])
  assert.deepEqual(data, job)
  assert.deepEqual(plan.omitted, [])
  assert.match(plan.text, /ballet flats.*holding bouquet/)
  assert.deepEqual([plan.width, plan.height], [384, 512])
})
