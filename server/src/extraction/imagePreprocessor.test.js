import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { after, before, test } from 'node:test'
import {
  detectDocumentRegions,
  detectTextLines,
  mapOrientedBoxToSource,
  prepareDocumentImage,
  preprocessImage,
} from './imagePreprocessor.js'

let fixtureDirectory

function createSyntheticPage() {
  const width = 360
  const height = 180
  const pixels = Buffer.alloc(width * height * 3, 255)
  const rectangles = [
    { left: 40, top: 30, width: 48, height: 18 },
    { left: 112, top: 96, width: 58, height: 20 },
    { left: 94, top: 23, width: 2, height: 2 },
  ]

  for (const rectangle of rectangles) {
    for (let y = rectangle.top; y < rectangle.top + rectangle.height; y += 1) {
      for (let x = rectangle.left; x < rectangle.left + rectangle.width; x += 1) {
        const offset = (y * width + x) * 3
        pixels[offset] = 15
        pixels[offset + 1] = 15
        pixels[offset + 2] = 15
      }
    }
  }

  return sharp(pixels, { raw: { width, height, channels: 3 } }).png().toBuffer()
}

function createDrawingSurface(width, height, background = 255) {
  const pixels = Buffer.alloc(width * height * 3, background)
  return {
    pixels,
    rectangle(left, top, rectangleWidth, rectangleHeight, value = 8) {
      for (let y = top; y < top + rectangleHeight; y += 1) {
        for (let x = left; x < left + rectangleWidth; x += 1) {
          const offset = (y * width + x) * 3
          pixels[offset] = value
          pixels[offset + 1] = value
          pixels[offset + 2] = value
        }
      }
    },
    image() {
      return sharp(pixels, { raw: { width, height, channels: 3 } }).png().toBuffer()
    },
  }
}

function drawHandwrittenEntry(surface, left, top, variation = 0) {
  const lean = variation % 2
  drawStroke(surface, left, top + 1, left + lean, top + 14)
  drawStroke(surface, left + lean, top + 1, left + 9, top + 2)
  drawStroke(surface, left + 4, top + 7, left + 9, top + 8)
  drawStroke(surface, left + 9, top + 2, left + 8, top + 14)
  drawStroke(surface, left + 16, top + 2, left + 17 + lean, top + 14)
  drawStroke(surface, left + 28, top + 11, left + 43, top + 10)
  drawStroke(surface, left + 54, top + 1, left + 53 + lean, top + 14)
  drawStroke(surface, left + 53 + lean, top + 1, left + 63, top + 2)
  drawStroke(surface, left + 63, top + 2, left + 61, top + 14)
  drawStroke(surface, left + 74, top + 1, left + 75 + lean, top + 14)
  drawStroke(surface, left + 86, top + 2, left + 96, top + 2)
  drawStroke(surface, left + 90, top + 2, left + 88, top + 14)
  surface.rectangle(left + 103, top + 13, 2, 2)
}

const syntheticGlyphs = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['110', '001', '010', '100', '111'],
  '3': ['110', '001', '010', '001', '110'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '110', '001', '110'],
  '6': ['011', '100', '110', '101', '010'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['010', '101', '010', '101', '010'],
  '9': ['010', '101', '011', '001', '110'],
  B: ['110', '101', '110', '101', '110'],
  P: ['110', '101', '110', '100', '100'],
  '-': ['000', '000', '111', '000', '000'],
  '.': ['000', '000', '000', '000', '010'],
  ')': ['010', '001', '001', '010', '000'],
  '(': ['010', '100', '100', '010', '000'],
  ' ': ['000', '000', '000', '000', '000'],
}

function drawSyntheticText(surface, left, top, text, scale = 2) {
  const characterAdvance = scale * 4
  for (let characterIndex = 0; characterIndex < text.length; characterIndex += 1) {
    const glyph = syntheticGlyphs[text[characterIndex]]
    for (let y = 0; y < glyph.length; y += 1) {
      for (let x = 0; x < glyph[y].length; x += 1) {
        if (glyph[y][x] === '1') {
          surface.rectangle(
            left + characterIndex * characterAdvance + x * scale,
            top + y * scale,
            scale,
            scale,
          )
        }
      }
    }
  }
  return { right: left + text.length * characterAdvance, characterAdvance }
}

function drawStroke(surface, startX, startY, endX, endY, thickness = 2) {
  const steps = Math.max(Math.abs(endX - startX), Math.abs(endY - startY))
  for (let step = 0; step <= steps; step += 1) {
    const ratio = steps === 0 ? 0 : step / steps
    const x = Math.round(startX + (endX - startX) * ratio)
    const y = Math.round(startY + (endY - startY) * ratio)
    surface.rectangle(x, y, thickness, thickness)
  }
}

async function createPrintedLines({ width = 320, height = 150, lineTops = [28, 72, 116] } = {}) {
  const surface = createDrawingSurface(width, height)
  const samples = ['P1 -12.34', 'B2 45.60', 'P3 -0.75']
  const textBounds = lineTops.map((top, index) => ({
    top,
    ...drawSyntheticText(surface, 35, top, samples[index]),
  }))
  return { image: await surface.image(), textBounds, surface }
}

async function createBorderlessHandwrittenEntries() {
  const surface = createDrawingSurface(300, 120)
  const tops = [18, 49, 80]
  tops.forEach((top, index) => {
    const slant = index % 2
    drawStroke(surface, 30, top, 30 + slant, top + 13)
    drawStroke(surface, 30 + slant, top, 39, top + 1)
    drawStroke(surface, 34, top + 6, 39, top + 7)
    drawStroke(surface, 39, top + 1, 38, top + 13)
    drawStroke(surface, 47, top + 2, 48, top + 13)
    drawStroke(surface, 58, top + 10, 72, top + 9)
    drawStroke(surface, 83, top + 1, 82 + slant, top + 13)
    drawStroke(surface, 82 + slant, top + 1, 91, top + 2)
    drawStroke(surface, 91, top + 2, 90, top + 13)
    drawStroke(surface, 103, top + 2, 104 + slant, top + 13)
    surface.rectangle(110, top + 12, 2, 2)
  })
  return { image: await surface.image(), tops }
}

async function createRuledTable({ outerRulesOnly = false } = {}) {
  const width = 360
  const height = 180
  const surface = createDrawingSurface(width, height)
  const horizontalPositions = outerRulesOnly ? [20, 132] : [20, 76, 132]
  horizontalPositions.forEach((y) => surface.rectangle(20, y, 321, 2))
  for (const x of [20, 100, 200, 340]) surface.rectangle(x, 20, 2, 114)

  const rowTops = outerRulesOnly ? [38, 68, 98] : [40, 96]
  rowTops.forEach((top, index) => {
    const pointName = ['P1', 'B2', 'P3'][index]
    const east = ['-12.34', '45.60', '-0.75'][index]
    const north = ['536.01', '459.80', '001.25'][index]
    drawSyntheticText(surface, 34, top, pointName)
    drawSyntheticText(surface, 112, top, east)
    drawSyntheticText(surface, 225, top, north)
  })

  return {
    image: await surface.image(),
    rowTops,
    surface,
  }
}

async function createRuledNotebook() {
  const width = 360
  const height = 170
  const surface = createDrawingSurface(width, height)
  const lineTops = [28, 72, 116]
  const ruleTops = [35, 79, 123]
  ruleTops.forEach((top) => surface.rectangle(12, top, width - 24, 2, 80))
  lineTops.forEach((top, index) => {
    drawSyntheticText(surface, 34, top, ['P1 -12.34', 'B2 45.60', 'P3 -0.75'][index])
  })
  return { image: await surface.image(), lineTops, ruleTops }
}

async function createRuleOnlyTable() {
  const surface = createDrawingSurface(280, 100)
  surface.rectangle(24, 18, 232, 2)
  surface.rectangle(24, 78, 232, 2)
  surface.rectangle(24, 18, 2, 62)
  surface.rectangle(254, 18, 2, 62)
  return surface.image()
}

async function createStaggeredTwoColumnPage() {
  const width = 600
  const height = 220
  const surface = createDrawingSurface(width, height)
  surface.rectangle(10, 10, width - 20, 2, 100)
  surface.rectangle(10, 190, width - 20, 2, 100)
  const samples = ['P1 -12.34', 'B2 45.60', 'P3 -0.75', 'P4 10.25']
  for (let index = 0; index < samples.length; index += 1) {
    drawSyntheticText(surface, 34, 30 + index * 24, samples[index])
    drawSyntheticText(surface, 332, 42 + index * 24, samples[index])
  }
  return surface.image()
}

async function createStaggeredHandwrittenColumns({ width = 640, height = 230 } = {}) {
  const surface = createDrawingSurface(width, height, 215)
  const rowTops = [24, 62, 100, 138, 176]
  rowTops.forEach((top, index) => {
    surface.rectangle(12, top - 4, width - 24, 2, 155)
    drawHandwrittenEntry(surface, 40, top, index)
    drawHandwrittenEntry(surface, 365, top + 17, index + 1)
  })
  return { image: await surface.image(), rowTops }
}

async function createIlluminatedPrintedLines() {
  const { surface } = await createPrintedLines()
  const { pixels } = surface
  const width = 320
  const height = 150
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 3
      if (pixels[offset] < 200) continue
      const shadow = x > width * 0.72 && y > height * 0.65 ? 24 : 0
      const shade = Math.max(150, Math.min(238, 178 + Math.round((x / width) * 48) + Math.round((y / height) * 12) - shadow))
      pixels[offset] = shade
      pixels[offset + 1] = shade
      pixels[offset + 2] = shade
    }
  }
  return surface.image()
}

async function createShadowOnlyPage() {
  const width = 420
  const height = 280
  const pixels = Buffer.alloc(width * height * 3)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const shade = x > 220 && y > 140 ? 165 : 238
      const offset = (y * width + x) * 3
      pixels[offset] = shade
      pixels[offset + 1] = shade
      pixels[offset + 2] = shade
    }
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } }).png().toBuffer()
}

async function createFoldOnlyPage() {
  const width = 320
  const height = 240
  const pixels = Buffer.alloc(width * height * 3, 238)
  for (let y = 0; y < height; y += 1) {
    const foldCenter = 145 + Math.round(y * 0.08)
    for (let x = foldCenter - 3; x <= foldCenter + 3; x += 1) {
      if (x < 0 || x >= width) continue
      const shade = 190
      const offset = (y * width + x) * 3
      pixels[offset] = shade
      pixels[offset + 1] = shade
      pixels[offset + 2] = shade
    }
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } }).png().toBuffer()
}

async function assertCropHasDarkPixel(crop, sourceX, sourceY) {
  const { data, info } = await sharp(crop.data).greyscale().raw().toBuffer({ resolveWithObject: true })
  const x = sourceX - crop.processedBoundingBox.left
  const y = sourceY - crop.processedBoundingBox.top
  assert.ok(x >= 0 && x < info.width && y >= 0 && y < info.height, 'source mark should be within the crop bounds')
  assert.ok(data[y * info.width + x] < 100, 'crop should preserve the original small dark mark')
}

before(async () => {
  fixtureDirectory = await mkdtemp(path.join(os.tmpdir(), 'geoextract-image-tests-'))
})

after(async () => {
  if (fixtureDirectory) await rm(fixtureDirectory, { recursive: true, force: true })
})

test('loads a PNG path, reports dimensions, and leaves original bytes unchanged', async () => {
  const image = await createSyntheticPage()
  const filePath = path.join(fixtureDirectory, 'page.png')
  await writeFile(filePath, image)

  const prepared = await preprocessImage(filePath)
  const storedImage = await readFile(filePath)
  const expectedHash = createHash('sha256').update(image).digest('hex')

  assert.deepEqual(storedImage, image)
  assert.deepEqual(prepared.originalData, image)
  assert.equal(prepared.source.sha256, expectedHash)
  assert.deepEqual([prepared.source.width, prepared.source.height], [360, 180])
  assert.equal(prepared.mimeType, 'image/png')
})

test('applies EXIF orientation and preserves a reversible source-coordinate mapping', async () => {
  const image = await sharp({
    create: { width: 80, height: 40, channels: 3, background: '#ffffff' },
  }).jpeg().withMetadata({ orientation: 6 }).toBuffer()

  const prepared = await preprocessImage(image)

  assert.equal(prepared.source.orientation, 6)
  assert.equal(prepared.processed.orientationCorrected, true)
  assert.deepEqual([prepared.processed.width, prepared.processed.height], [40, 80])
  assert.deepEqual(
    mapOrientedBoxToSource({ left: 10, top: 20, width: 30, height: 15 }, 100, 60, 6),
    { left: 20, top: 20, width: 15, height: 30 },
  )
})

test('resizes proportionally without enlarging and emits grayscale pixels', async () => {
  const image = await createSyntheticPage()
  const prepared = await preprocessImage(image, {
    maxWidth: 180,
    maxHeight: 180,
    contrast: 1,
  })
  const raw = await sharp(prepared.data).raw().toBuffer({ resolveWithObject: true })

  assert.deepEqual([prepared.processed.width, prepared.processed.height], [180, 90])
  assert.equal(prepared.processed.channels, 1)
  assert.ok(Array.from({ length: raw.data.length / raw.info.channels }, (_, index) => {
    const offset = index * raw.info.channels
    return raw.data[offset] === raw.data[offset + 1] && raw.data[offset] === raw.data[offset + 2]
  }).every(Boolean))
  assert.ok(raw.data.some((value) => value < 100))
  assert.ok(raw.data.some((value) => value > 200))
})

test('flattens transparent image backgrounds to white before OCR preprocessing', async () => {
  const pixels = Buffer.alloc(20 * 20 * 4)
  for (let index = 0; index < 20 * 20; index += 1) {
    pixels[index * 4] = 0
    pixels[index * 4 + 1] = 0
    pixels[index * 4 + 2] = 0
    pixels[index * 4 + 3] = 0
  }
  for (let y = 8; y < 12; y += 1) {
    for (let x = 4; x < 16; x += 1) {
      pixels[(y * 20 + x) * 4 + 3] = 255
    }
  }
  const image = await sharp(pixels, { raw: { width: 20, height: 20, channels: 4 } }).png().toBuffer()
  const prepared = await preprocessImage(image, { contrast: 1 })
  const { data } = await sharp(prepared.data).greyscale().raw().toBuffer({ resolveWithObject: true })

  assert.equal(prepared.processed.channels, 1)
  assert.equal(data[0], 255)
  assert.equal(data[9 * 20 + 8], 0)
})

test('brightness, contrast, and optional denoising report applied transforms', async () => {
  const image = await sharp({
    create: { width: 32, height: 24, channels: 3, background: '#888888' },
  }).png().toBuffer()
  const neutral = await preprocessImage(image, { brightness: 1, contrast: 1 })
  const enhanced = await preprocessImage(image, { brightness: 1.1, contrast: 1.4, denoise: true })

  assert.notDeepEqual(enhanced.data, neutral.data)
  assert.ok(enhanced.processed.warnings.some((warning) => warning.includes('decimal points')))
  assert.ok(enhanced.processed.warnings.some((warning) => warning.includes('Brightness and contrast')))
})

test('finds foreground content and crops separate text-line bands with source coordinates', async () => {
  const image = await createSyntheticPage()
  const detected = await detectTextLines(image, {
    sourcePage: 2,
    paddingX: 7,
    paddingY: 5,
    minimumInkPerRow: 2,
  })
  const regions = await detectDocumentRegions(image)

  assert.equal(detected.lines.length, 2)
  assert.equal(detected.lines[0].sourcePage, 2)
  assert.ok(detected.lines[0].sourceBoundingBox.left <= 40)
  assert.ok(detected.lines[0].sourceBoundingBox.top <= 23)
  assert.ok(detected.lines[0].width >= 48)
  assert.ok(detected.lines.every((line) => Buffer.isBuffer(line.data)))
  assert.equal(detected.possibleTables.length, 1)
  assert.equal(detected.possibleTables[0].sourcePage, 2)
  assert.equal(regions.regions.length, 1)
  assert.equal(regions.regions[0].sourcePage, 1)
  assert.ok(regions.regions[0].sourceBoundingBox.left <= 40)
})

test('prepares enhanced page assets while keeping detected crops tied to the original source', async () => {
  const image = await createSyntheticPage()
  const prepared = await prepareDocumentImage(image, { sourcePage: 4, contrast: 1.12 })

  assert.equal(prepared.lines.length, 2)
  assert.ok(prepared.lines.every((line) => line.sourcePage === 4))
  assert.ok(prepared.lines[0].sourceBoundingBox.left <= 40)
  assert.equal(prepared.source.sha256, createHash('sha256').update(image).digest('hex'))
  assert.ok(prepared.warnings.some((warning) => warning.includes('heuristic')))
})

test('separates multiple borderless text lines and keeps small point names, minus signs, and decimals in crops', async () => {
  const { image, textBounds } = await createPrintedLines()
  const detected = await detectTextLines(image)

  assert.equal(detected.lines.length, 3)
  assert.equal(detected.rows.length, 0)
  assert.ok(detected.lines.every((line) => line.kind === 'text_line'))
  assert.ok(detected.lines.every((line) => line.detectionMethod === 'adaptive_local_background_projection'))
  assert.ok(detected.lines.every((line) => line.heuristic && line.confidence === null))
  assert.ok(detected.lines.every((line) => Buffer.isBuffer(line.data)))
  assert.ok(detected.lines.every((line) => line.sourceBoundingBox.left < 35))
  assert.ok(detected.lines.every((line, index) => (
    line.sourceBoundingBox.left + line.sourceBoundingBox.width >= textBounds[index].right
  )))
  await assertCropHasDarkPixel(detected.lines[0], 35 + 3 * textBounds[0].characterAdvance + 2, textBounds[0].top + 2 * 2)
  await assertCropHasDarkPixel(detected.lines[0], 35 + 6 * textBounds[0].characterAdvance + 2, textBounds[0].top + 4 * 2)
})

test('separates borderless stroke-style handwritten entries with small decimal marks', async () => {
  const { image, tops } = await createBorderlessHandwrittenEntries()
  const detected = await detectTextLines(image)

  assert.equal(detected.lines.length, 3)
  assert.equal(detected.lowConfidenceCandidates.length, 0)
  assert.equal(detected.diagnostics.columnRegions.length, 1)
  assert.ok(detected.lines.every((line, index) => (
    line.processedBoundingBox.top <= tops[index]
    && line.processedBoundingBox.top + line.processedBoundingBox.height >= tops[index] + 13
  )))
  assert.ok(detected.lines.every((line) => line.quality.connectedComponents >= 2))
})

test('keeps a nearby small mark with its handwritten line when the vertical gap scales with page size', async () => {
  const surface = createDrawingSurface(300, 1000)
  drawHandwrittenEntry(surface, 30, 400)
  surface.rectangle(133, 427, 2, 2)

  const detected = await detectTextLines(await surface.image(), { paddingX: 0, paddingY: 0 })

  assert.equal(detected.lines.length, 1)
  assert.ok(detected.lines[0].processedBoundingBox.top <= 401)
  assert.ok(
    detected.lines[0].processedBoundingBox.top + detected.lines[0].processedBoundingBox.height >= 429,
  )
})

test('preserves line candidates that touch ruled notebook lines and reports rules separately', async () => {
  const { image } = await createRuledNotebook()
  const detected = await detectTextLines(image)

  assert.equal(detected.lines.length, 3)
  assert.equal(detected.rows.length, 0)
  assert.equal(detected.structuralRules.length, 3)
  assert.ok(detected.lines.every((line) => line.kind === 'text_line'))
  assert.ok(detected.lines.every((line) => line.quality.classification === 'text_candidate'))
  assert.ok(detected.structuralRules.every((rule) => rule.kind === 'structural_rule'))
  assert.ok(detected.structuralRules.every((rule) => rule.quality.horizontalCoverage > 0.9))
})

test('retains border-only lines as structural rules without creating text or table rows', async () => {
  const detected = await detectTextLines(await createRuleOnlyTable())

  assert.equal(detected.lines.length, 0)
  assert.equal(detected.lowConfidenceCandidates.length, 0)
  assert.equal(detected.rows.length, 0)
  assert.equal(detected.structuralRules.length, 2)
})

test('detects slanted notebook rules without discarding nearby text lines', async () => {
  const surface = createDrawingSurface(320, 150)
  drawSyntheticText(surface, 40, 35, 'P1 -2.35')
  drawStroke(surface, 20, 72, 300, 86, 1)
  drawSyntheticText(surface, 40, 105, 'B2 -3.50')

  const detected = await detectTextLines(await surface.image(), { paddingX: 0, paddingY: 0 })

  assert.equal(detected.lines.length, 2)
  assert.equal(detected.structuralRules.length, 1)
  assert.equal(detected.structuralRules[0].detectionMethod, 'near_horizontal_projection')
  assert.ok(detected.lines.every((line) => (
    line.processedBoundingBox.top + line.processedBoundingBox.height <= detected.structuralRules[0].processedBoundingBox.top
    || line.processedBoundingBox.top >= detected.structuralRules[0].processedBoundingBox.top
      + detected.structuralRules[0].processedBoundingBox.height
  )))
})

test('classifies a slanted rule-only page as structural without creating text lines', async () => {
  const surface = createDrawingSurface(320, 100)
  drawStroke(surface, 10, 30, 310, 45, 1)

  const detected = await detectTextLines(await surface.image())

  assert.equal(detected.lines.length, 0)
  assert.equal(detected.rows.length, 0)
  assert.ok(detected.structuralRules.length > 0)
})

test('keeps a tiny isolated mark visible as a low-confidence candidate', async () => {
  const surface = createDrawingSurface(120, 60)
  surface.rectangle(48, 25, 3, 2)
  const detected = await detectTextLines(await surface.image())

  assert.equal(detected.lines.length, 0)
  assert.equal(detected.lowConfidenceCandidates.length, 1)
  assert.equal(detected.lowConfidenceCandidates[0].quality.classification, 'low_confidence')
  assert.ok(detected.lowConfidenceCandidates[0].quality.reasons.length > 0)
})

test('retains a shadow-only candidate for review instead of presenting it as a text line', async () => {
  const detected = await detectTextLines(await createShadowOnlyPage())

  assert.equal(detected.lines.length, 0)
  assert.ok(detected.lowConfidenceCandidates.length > 0)
  assert.ok(detected.lowConfidenceCandidates.some((candidate) => (
    candidate.quality.classification === 'likely_artifact'
  )))
  assert.ok(detected.lowConfidenceCandidates.every((candidate) => (
    candidate.quality.reasons.length > 0
  )))
  assert.ok(detected.diagnostics.candidateGroups.every((candidate) => (
    candidate.classification !== 'text_candidate'
  )))
})

test('classifies a low-contrast paper fold as a reviewable artifact', async () => {
  const detected = await detectTextLines(await createFoldOnlyPage())
  const fold = detected.lowConfidenceCandidates.find((candidate) => (
    candidate.quality.classification === 'likely_artifact'
  ))

  assert.ok(fold, 'the fold should be retained with a likely-artifact classification')
  assert.ok(fold.quality.strongLocalContrastRatio < 0.03)
  assert.ok(fold.quality.connectedComponents > 0)
})

test('separates staggered text in independent columns instead of merging it into one tall candidate', async () => {
  const detected = await detectTextLines(await createStaggeredTwoColumnPage())

  assert.equal(detected.lines.length, 8)
  assert.equal(detected.lowConfidenceCandidates.length, 0)
  assert.equal(detected.structuralRules.length, 2)
  assert.equal(detected.diagnostics.columnRegions.length, 2)
  assert.ok(detected.lines.every((line) => line.columnId === 'column-1' || line.columnId === 'column-2'))
  assert.ok(detected.lines.every((line) => line.processedBoundingBox.width < 300))
  assert.equal(detected.diagnostics.candidateGroups.length, 8)
  assert.ok(detected.diagnostics.rowProjection.some((row) => row.ink > 0))
  assert.equal(detected.diagnostics.rejectedCandidates.length, 0)
  for (const mask of [
    detected.diagnostics.masks.foregroundMask,
    detected.diagnostics.masks.structuralRuleMask,
  ]) {
    assert.ok(Buffer.from(mask, 'base64').subarray(0, 8)
      .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
  }
})

test('adapts to uneven paper lighting and shadow without treating the page as foreground', async () => {
  const detected = await detectTextLines(await createIlluminatedPrintedLines())

  assert.equal(detected.lines.length, 3)
  assert.equal(detected.diagnostics.columnRegions.length, 1)
  assert.equal(detected.diagnostics.thresholdMethod, 'local_background_contrast')
  assert.ok(detected.lines.every((line) => line.quality.inkDensity < 0.5))
  assert.ok(detected.lines.every((line) => line.processedBoundingBox.height < 30))
})

test('segments staggered handwritten entries in two unruled content columns', async () => {
  const { image } = await createStaggeredHandwrittenColumns()
  const detected = await detectTextLines(image)

  assert.equal(detected.diagnostics.columnRegions.length, 2)
  assert.ok(detected.diagnostics.columnSplits.length > 0)
  assert.ok(detected.diagnostics.columnRegions.every((column) => column.lineBandCount >= 3))
  assert.ok(detected.lines.length >= 8)
  assert.equal(new Set(detected.lines.map((line) => line.columnId)).size, 2)
  assert.ok(detected.lines.every((line) => line.sourceBoundingBox.width < 400))
})

test('does not split one continuous handwritten line into independent columns', async () => {
  const surface = createDrawingSurface(420, 100)
  drawHandwrittenEntry(surface, 45, 42)
  drawStroke(surface, 155, 49, 205, 48)
  drawHandwrittenEntry(surface, 210, 42, 1)
  const detected = await detectTextLines(await surface.image())

  assert.equal(detected.diagnostics.columnRegions.length, 1)
  assert.equal(detected.lines.length, 1)
})

test('keeps closely spaced text lines separate and prevents their padded crops from overlapping', async () => {
  const { image } = await createPrintedLines({ width: 240, height: 100, lineTops: [25, 39] })
  const detected = await detectTextLines(image, { paddingY: 8 })

  assert.equal(detected.lines.length, 2)
  assert.ok(
    detected.lines[0].processedBoundingBox.top + detected.lines[0].processedBoundingBox.height
      <= detected.lines[1].processedBoundingBox.top,
  )
})

test('detects individual rows and text lines inside a horizontally and vertically ruled table', async () => {
  const { image } = await createRuledTable()
  const detected = await detectTextLines(image, { sourcePage: 3 })

  assert.equal(detected.lines.length, 2)
  assert.equal(detected.rows.length, 2)
  assert.ok(detected.rows.every((row) => row.kind === 'possible_table_row'))
  assert.ok(detected.rows.every((row) => row.detectionMethod === 'horizontal_table_rules'))
  assert.ok(detected.rows.every((row) => row.heuristic && row.confidence === null))
  assert.ok(detected.rows.every((row) => row.sourcePage === 3))
  assert.ok(detected.rows.every((row) => row.width > detected.lines[0].width))
  assert.ok(detected.rows.every((row) => Buffer.isBuffer(row.data)))
  assert.ok(detected.rows.every((row) => row.quality.inkPixels > 0))
  assert.ok(detected.rows[0].processedBoundingBox.top > 20)
  assert.ok(detected.rows[0].processedBoundingBox.top + detected.rows[0].processedBoundingBox.height <= 76)
  assert.ok(detected.rows[0].sourceBoundingBox.top < detected.rows[1].sourceBoundingBox.top)
})

test('uses table boundaries with row projections when only the outer table rules are present', async () => {
  const { image } = await createRuledTable({ outerRulesOnly: true })
  const detected = await detectTextLines(image)

  assert.equal(detected.lines.length, 3)
  assert.equal(detected.rows.length, 3)
  assert.ok(detected.rows.every((row) => row.detectionMethod === 'table_boundary_and_row_projection'))
})

test('maps resized, EXIF-oriented crop boxes back into the original image coordinate space', async () => {
  const width = 200
  const height = 120
  const surface = createDrawingSurface(width, height)
  surface.rectangle(30, 20, 10, 80)
  surface.rectangle(70, 15, 10, 90)
  const rawPage = await sharp(surface.pixels, { raw: { width, height, channels: 3 } })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer()
  const prepared = await preprocessImage(rawPage, { maxWidth: 60, maxHeight: 100 })
  const detected = await detectTextLines(rawPage, {
    paddingX: 0,
    paddingY: 0,
    preprocessing: { maxWidth: 60, maxHeight: 100 },
  })

  assert.equal(prepared.source.orientation, 6)
  assert.deepEqual([prepared.processed.width, prepared.processed.height], [60, 100])
  const mappedCrops = [...detected.lines, ...detected.lowConfidenceCandidates]
  assert.equal(mappedCrops.length, 2)
  assert.equal(detected.diagnostics.columnRegions.length, 1)
  for (const column of detected.diagnostics.columnRegions) {
    const expected = mapOrientedBoxToSource({
      left: column.processedBoundingBox.left / prepared.processed.scaleX,
      top: column.processedBoundingBox.top / prepared.processed.scaleY,
      width: column.processedBoundingBox.width / prepared.processed.scaleX,
      height: column.processedBoundingBox.height / prepared.processed.scaleY,
    }, width, height, 6)
    assert.deepEqual(column.sourceBoundingBox, expected)
  }
  for (const line of mappedCrops) {
    const expected = mapOrientedBoxToSource({
      left: line.processedBoundingBox.left / prepared.processed.scaleX,
      top: line.processedBoundingBox.top / prepared.processed.scaleY,
      width: line.processedBoundingBox.width / prepared.processed.scaleX,
      height: line.processedBoundingBox.height / prepared.processed.scaleY,
    }, width, height, 6)
    assert.deepEqual(line.sourceBoundingBox, expected)
    assert.ok(line.sourceBoundingBox.left >= 0)
    assert.ok(line.sourceBoundingBox.top >= 0)
    assert.ok(line.sourceBoundingBox.left + line.sourceBoundingBox.width <= width)
    assert.ok(line.sourceBoundingBox.top + line.sourceBoundingBox.height <= height)
  }
  assert.ok(mappedCrops[0].sourceBoundingBox.left <= 30)
  assert.ok(mappedCrops[0].sourceBoundingBox.left + mappedCrops[0].sourceBoundingBox.width >= 40)
  assert.ok(mappedCrops[1].sourceBoundingBox.left <= 70)
  assert.ok(mappedCrops[1].sourceBoundingBox.left + mappedCrops[1].sourceBoundingBox.width >= 80)
})

test('maps structural-rule crops to original coordinates after resizing and EXIF rotation', async () => {
  const width = 200
  const height = 120
  const surface = createDrawingSurface(width, height)
  surface.rectangle(30, 20, 2, 80)
  surface.rectangle(170, 20, 2, 80)
  surface.rectangle(30, 20, 142, 2)
  surface.rectangle(30, 98, 142, 2)
  const image = await sharp(surface.pixels, { raw: { width, height, channels: 3 } })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer()
  const options = { maxWidth: 90, maxHeight: 150 }
  const prepared = await preprocessImage(image, options)
  const detected = await detectTextLines(image, { preprocessing: options })

  assert.equal(prepared.source.orientation, 6)
  assert.deepEqual([prepared.processed.width, prepared.processed.height], [90, 150])
  assert.equal(detected.structuralRules.length, 2)
  for (const rule of detected.structuralRules) {
    const expected = mapOrientedBoxToSource({
      left: rule.processedBoundingBox.left / prepared.processed.scaleX,
      top: rule.processedBoundingBox.top / prepared.processed.scaleY,
      width: rule.processedBoundingBox.width / prepared.processed.scaleX,
      height: rule.processedBoundingBox.height / prepared.processed.scaleY,
    }, width, height, 6)
    assert.deepEqual(rule.sourceBoundingBox, expected)
    assert.ok(rule.sourceBoundingBox.left >= 0)
    assert.ok(rule.sourceBoundingBox.top >= 0)
    assert.ok(rule.sourceBoundingBox.left + rule.sourceBoundingBox.width <= width)
    assert.ok(rule.sourceBoundingBox.top + rule.sourceBoundingBox.height <= height)
  }
})

test('returns no line or row crops for an empty page', async () => {
  const emptyImage = await sharp({
    create: { width: 100, height: 80, channels: 3, background: '#ffffff' },
  }).png().toBuffer()
  const detected = await detectTextLines(emptyImage)
  const prepared = await prepareDocumentImage(emptyImage)

  assert.deepEqual(detected.lines, [])
  assert.deepEqual(detected.lowConfidenceCandidates, [])
  assert.deepEqual(detected.rows, [])
  assert.deepEqual(detected.structuralRules, [])
  assert.deepEqual(prepared.lines, [])
  assert.deepEqual(prepared.rows, [])
  assert.ok(detected.warnings.some((warning) => warning.includes('No text-line bands')))
})

test('rejects missing, invalid, and unsupported images explicitly', async () => {
  await assert.rejects(preprocessImage(path.join(fixtureDirectory, 'missing.png')), /ENOENT/u)
  await assert.rejects(preprocessImage(Buffer.from('not an image')), { code: 'IMAGE_PROCESSING_FAILED' })

  const webp = await sharp({
    create: { width: 4, height: 4, channels: 3, background: '#ffffff' },
  }).webp().toBuffer()
  await assert.rejects(preprocessImage(webp), { code: 'UNSUPPORTED_IMAGE_FORMAT' })
})
