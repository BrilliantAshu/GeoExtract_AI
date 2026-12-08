import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { after, before, test } from 'node:test'
import { createApp } from '../app.js'

let server
let uploadDirectory
let baseUrl

async function createSyntheticPage() {
  const width = 160
  const height = 80
  const pixels = Buffer.alloc(width * height * 3, 255)
  for (const rectangle of [
    { left: 25, top: 15, width: 48, height: 16 },
    { left: 35, top: 50, width: 58, height: 16 },
  ]) {
    for (let y = rectangle.top; y < rectangle.top + rectangle.height; y += 1) {
      for (let x = rectangle.left; x < rectangle.left + rectangle.width; x += 1) {
        const offset = (y * width + x) * 3
        pixels[offset] = 10
        pixels[offset + 1] = 10
        pixels[offset + 2] = 10
      }
    }
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } }).png().toBuffer()
}

async function createSyntheticTable() {
  const width = 240
  const height = 120
  const pixels = Buffer.alloc(width * height * 3, 255)
  const draw = (left, top, rectangleWidth, rectangleHeight) => {
    for (let y = top; y < top + rectangleHeight; y += 1) {
      for (let x = left; x < left + rectangleWidth; x += 1) {
        const offset = (y * width + x) * 3
        pixels[offset] = 8
        pixels[offset + 1] = 8
        pixels[offset + 2] = 8
      }
    }
  }
  ;[20, 60, 100].forEach((y) => draw(20, y, 201, 2))
  ;[20, 220].forEach((x) => draw(x, 20, 2, 82))
  draw(42, 37, 45, 7)
  draw(42, 77, 65, 7)
  return sharp(pixels, { raw: { width, height, channels: 3 } }).png().toBuffer()
}

async function createTinyMark() {
  const width = 120
  const height = 60
  const pixels = Buffer.alloc(width * height * 3, 255)
  for (let y = 25; y < 27; y += 1) {
    for (let x = 48; x < 51; x += 1) {
      const offset = (y * width + x) * 3
      pixels[offset] = 8
      pixels[offset + 1] = 8
      pixels[offset + 2] = 8
    }
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } }).png().toBuffer()
}

function submitImage(image, settings = {}, filename = 'survey.png') {
  const formData = new FormData()
  formData.append('file', new Blob([image], { type: 'image/png' }), filename)
  Object.entries(settings).forEach(([key, value]) => formData.append(key, String(value)))
  return fetch(`${baseUrl}/api/developer/preprocessing`, { method: 'POST', body: formData })
}

before(async () => {
  uploadDirectory = await mkdtemp(path.join(os.tmpdir(), 'geoextract-preprocessing-'))
  server = createServer(createApp({ uploadDirectory }))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server?.listening) {
    server.close()
    await once(server, 'close')
  }
  if (uploadDirectory) await rm(uploadDirectory, { recursive: true, force: true })
})

test('preprocesses an image in memory and returns original hash, enhanced pixels, regions and line crops', async () => {
  const image = await createSyntheticPage()
  const response = await submitImage(image, {
    maxWidth: 100,
    maxHeight: 100,
    brightness: 1,
    contrast: 1.08,
    grayscale: true,
    denoise: false,
  })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.success, true)
  assert.equal(body.data.source.sha256, createHash('sha256').update(image).digest('hex'))
  assert.deepEqual([body.data.source.width, body.data.source.height], [160, 80])
  assert.deepEqual([body.data.processed.width, body.data.processed.height], [100, 50])
  assert.equal(body.data.enhancedImage.mimeType, 'image/png')
  assert.ok(Buffer.from(body.data.enhancedImage.data, 'base64').subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
  assert.ok(body.data.regions[0].sourceBoundingBox.width > 0)
  assert.equal(body.data.diagnostics.threshold, 220)
  assert.equal(body.data.diagnostics.thresholdMethod, 'local_background_contrast')
  assert.ok(Array.isArray(body.data.diagnostics.columnRegions))
  assert.ok(body.data.diagnostics.contentRegion.sourceBoundingBox.width > 0)
  assert.ok(body.data.diagnostics.masks.foregroundMask.length > 0)
  assert.ok(body.data.diagnostics.masks.structuralRuleMask.length > 0)
  assert.ok(Array.isArray(body.data.rows))
  assert.ok(Array.isArray(body.data.structuralRules))
  assert.ok(Array.isArray(body.data.lowConfidenceCandidates))
  assert.ok(body.data.lines.length >= 2)
  assert.ok(body.data.lines.every((line) => typeof line.data === 'string' && line.sourceBoundingBox.width > 0))
  assert.deepEqual(await readdir(uploadDirectory), [])
})

test('returns serialized possible table-row crops and source bounds from the API', async () => {
  const response = await submitImage(await createSyntheticTable())
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.data.rows.length, 2)
  assert.ok(body.data.rows.every((row) => row.kind === 'possible_table_row'))
  assert.ok(body.data.rows.every((row) => row.detectionMethod === 'horizontal_table_rules'))
  assert.ok(body.data.rows.every((row) => typeof row.data === 'string' && row.data.length > 0))
  assert.ok(body.data.rows.every((row) => row.sourceBoundingBox.width > 0 && row.sourceBoundingBox.height > 0))
  assert.ok(body.data.structuralRules.length >= 2)
  assert.ok(body.data.structuralRules.every((rule) => (
    rule.kind === 'structural_rule'
    && typeof rule.data === 'string'
    && rule.sourceBoundingBox.width > 0
  )))
  assert.deepEqual(await readdir(uploadDirectory), [])
})

test('returns low-confidence candidates with quality metadata and crop bytes', async () => {
  const response = await submitImage(await createTinyMark())
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.data.lines.length, 0)
  assert.equal(body.data.lowConfidenceCandidates.length, 1)
  assert.equal(body.data.lowConfidenceCandidates[0].quality.classification, 'low_confidence')
  assert.ok(body.data.lowConfidenceCandidates[0].quality.reasons.length > 0)
  assert.ok(body.data.lowConfidenceCandidates[0].data.length > 0)
  assert.deepEqual(await readdir(uploadDirectory), [])
})

test('reprocessing applies supported settings and reports denoising risk', async () => {
  const image = await createSyntheticPage()
  const defaults = await submitImage(image, { brightness: 1, contrast: 1, denoise: false })
  const defaultsBody = await defaults.json()
  const adjusted = await submitImage(image, {
    brightness: 1.2,
    contrast: 1.5,
    grayscale: false,
    denoise: true,
  })
  const adjustedBody = await adjusted.json()

  assert.equal(adjusted.status, 200)
  assert.equal(adjustedBody.data.settings.brightness, 1.2)
  assert.equal(adjustedBody.data.settings.contrast, 1.5)
  assert.equal(adjustedBody.data.settings.grayscale, false)
  assert.equal(adjustedBody.data.settings.denoise, true)
  assert.ok(adjustedBody.data.transformations.includes('Median denoising (3 x 3)'))
  assert.ok(adjustedBody.data.warnings.some((warning) => warning.includes('decimal points')))
  assert.notEqual(adjustedBody.data.enhancedImage.data, defaultsBody.data.enhancedImage.data)
  assert.equal(adjustedBody.data.source.sha256, defaultsBody.data.source.sha256)
})

test('preserves EXIF-aware original coordinates for rotated source images', async () => {
  const image = await sharp({
    create: { width: 120, height: 60, channels: 3, background: '#ffffff' },
  }).jpeg().withMetadata({ orientation: 6 }).toBuffer()
  const formData = new FormData()
  formData.append('file', new Blob([image], { type: 'image/jpeg' }), 'rotated.jpg')
  const response = await fetch(`${baseUrl}/api/developer/preprocessing`, { method: 'POST', body: formData })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.data.source.orientation, 6)
  assert.deepEqual([body.data.source.width, body.data.source.height], [120, 60])
  assert.deepEqual([body.data.processed.width, body.data.processed.height], [60, 120])
  assert.ok(body.data.regions.every((region) => (
    region.sourceBoundingBox.left + region.sourceBoundingBox.width <= body.data.source.width
    && region.sourceBoundingBox.top + region.sourceBoundingBox.height <= body.data.source.height
  )))
  assert.ok(body.data.lines.every((line) => (
    line.sourceBoundingBox.left + line.sourceBoundingBox.width <= body.data.source.width
    && line.sourceBoundingBox.top + line.sourceBoundingBox.height <= body.data.source.height
  )))
})

test('rejects invalid image types, mismatched contents, and unsupported settings', async () => {
  const invalidType = await submitImage(Buffer.from('not an image'), {}, 'survey.webp')
  assert.equal(invalidType.status, 415)
  assert.equal((await invalidType.json()).error.code, 'UNSUPPORTED_FILE_TYPE')

  const invalidContent = await submitImage(Buffer.from('not a PNG'), {})
  assert.equal(invalidContent.status, 415)
  assert.equal((await invalidContent.json()).error.code, 'INVALID_FILE_CONTENT')

  const invalidSettings = await submitImage(await createSyntheticPage(), { maxWidth: 0 })
  assert.equal(invalidSettings.status, 400)
  assert.equal((await invalidSettings.json()).error.code, 'INVALID_PROCESSING_SETTINGS')
  assert.deepEqual(await readdir(uploadDirectory), [])
})

test('does not expose the developer preprocessing API when developer tools are disabled', async () => {
  const disabledServer = createServer(createApp({ uploadDirectory, enableDeveloperTools: false }))
  disabledServer.listen(0, '127.0.0.1')
  await once(disabledServer, 'listening')
  try {
    const response = await fetch(`http://127.0.0.1:${disabledServer.address().port}/api/developer/preprocessing`, {
      method: 'POST',
      body: new FormData(),
    })
    assert.equal(response.status, 404)
  } finally {
    disabledServer.close()
    await once(disabledServer, 'close')
  }
})
