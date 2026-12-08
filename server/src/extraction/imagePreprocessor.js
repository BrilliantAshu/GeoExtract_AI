import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import sharp from 'sharp'

const MAX_INPUT_PIXELS = 60_000_000
const DEFAULT_MAX_WIDTH = 2400
const DEFAULT_MAX_HEIGHT = 3200
const STRONG_LOCAL_CONTRAST = 64

export const DEFAULT_IMAGE_PREPROCESSING_OPTIONS = Object.freeze({
  maxWidth: DEFAULT_MAX_WIDTH,
  maxHeight: DEFAULT_MAX_HEIGHT,
  brightness: 1,
  contrast: 1.08,
  grayscale: true,
  denoise: false,
})

export class ImageProcessingError extends Error {
  constructor(code, message, options) {
    super(message, options)
    this.name = 'ImageProcessingError'
    this.code = code
  }
}

async function readImageInput(input) {
  if (Buffer.isBuffer(input) || input instanceof Uint8Array) return Buffer.from(input)
  if (typeof input === 'string' && input.length > 0) return readFile(input)
  throw new TypeError('Image input must be a file path or a Buffer.')
}

function assertProcessingOptions(options) {
  const { maxWidth, maxHeight, brightness, contrast, denoise } = options
  if (!Number.isInteger(maxWidth) || maxWidth < 1 || maxWidth > 10000) {
    throw new RangeError('maxWidth must be an integer between 1 and 10000 pixels.')
  }
  if (!Number.isInteger(maxHeight) || maxHeight < 1 || maxHeight > 10000) {
    throw new RangeError('maxHeight must be an integer between 1 and 10000 pixels.')
  }
  if (!Number.isFinite(brightness) || brightness < 0.5 || brightness > 1.5) {
    throw new RangeError('brightness must be between 0.5 and 1.5.')
  }
  if (!Number.isFinite(contrast) || contrast < 0.5 || contrast > 2) {
    throw new RangeError('contrast must be between 0.5 and 2.')
  }
  if (typeof denoise !== 'boolean') throw new TypeError('denoise must be a boolean.')
}

function orientedDimensions(width, height, orientation) {
  return orientation >= 5 && orientation <= 8
    ? { width: height, height: width }
    : { width, height }
}

function orientedPointToSource(x, y, width, height, orientation) {
  switch (orientation) {
    case 2: return { x: width - x, y }
    case 3: return { x: width - x, y: height - y }
    case 4: return { x, y: height - y }
    case 5: return { x: y, y: x }
    case 6: return { x: y, y: height - x }
    case 7: return { x: width - y, y: height - x }
    case 8: return { x: width - y, y: x }
    default: return { x, y }
  }
}

export function mapOrientedBoxToSource(box, sourceWidth, sourceHeight, orientation = 1) {
  const corners = [
    orientedPointToSource(box.left, box.top, sourceWidth, sourceHeight, orientation),
    orientedPointToSource(box.left + box.width, box.top, sourceWidth, sourceHeight, orientation),
    orientedPointToSource(box.left, box.top + box.height, sourceWidth, sourceHeight, orientation),
    orientedPointToSource(box.left + box.width, box.top + box.height, sourceWidth, sourceHeight, orientation),
  ]
  const xs = corners.map(({ x }) => x)
  const ys = corners.map(({ y }) => y)
  const left = Math.max(0, Math.floor(Math.min(...xs)))
  const top = Math.max(0, Math.floor(Math.min(...ys)))
  const right = Math.min(sourceWidth, Math.ceil(Math.max(...xs)))
  const bottom = Math.min(sourceHeight, Math.ceil(Math.max(...ys)))
  return { left, top, width: right - left, height: bottom - top }
}

export async function preprocessImage(input, options = {}) {
  const settings = {
    ...DEFAULT_IMAGE_PREPROCESSING_OPTIONS,
    ...options,
  }
  assertProcessingOptions(settings)
  if (typeof settings.grayscale !== 'boolean') {
    throw new TypeError('grayscale must be a boolean.')
  }

  const originalData = await readImageInput(input)
  let source
  try {
    source = sharp(originalData, { failOn: 'error', limitInputPixels: MAX_INPUT_PIXELS })
    const metadata = await source.metadata()
    if (!['jpeg', 'png'].includes(metadata.format)) {
      throw new ImageProcessingError('UNSUPPORTED_IMAGE_FORMAT', 'Only JPEG and PNG images can be processed.')
    }
    if (!metadata.width || !metadata.height) {
      throw new ImageProcessingError('INVALID_IMAGE_DIMENSIONS', 'The image has invalid or missing dimensions.')
    }

    const orientation = Number.isInteger(metadata.orientation) ? metadata.orientation : 1
    const orientedSize = orientedDimensions(metadata.width, metadata.height, orientation)
    const operations = source
      .rotate()
      .flatten({ background: '#ffffff' })
      .resize({
        width: settings.maxWidth,
        height: settings.maxHeight,
        fit: 'inside',
        withoutEnlargement: true,
      })

    if (settings.grayscale) operations.greyscale().toColourspace('b-w')
    if (settings.contrast !== 1 || settings.brightness !== 1) {
      const offset = (128 * (1 - settings.contrast)) + ((settings.brightness - 1) * 255)
      operations.linear(settings.contrast, offset)
    }
    if (settings.denoise) operations.median(3)

    const { data: processedData, info } = await operations.png().toBuffer({ resolveWithObject: true })
    const warnings = []
    if (settings.denoise) {
      warnings.push('Median noise reduction can erase small decimal points or minus signs; compare with the original image.')
    }
    if (settings.contrast !== 1 || settings.brightness !== 1) {
      warnings.push('Brightness and contrast were adjusted; compare uncertain marks with the preserved original.')
    }

    return {
      data: processedData,
      mimeType: 'image/png',
      originalData,
      source: {
        sha256: createHash('sha256').update(originalData).digest('hex'),
        width: metadata.width,
        height: metadata.height,
        orientation,
        format: metadata.format,
      },
      processed: {
        width: info.width,
        height: info.height,
        channels: info.channels,
        orientationCorrected: orientation !== 1,
        scaleX: info.width / orientedSize.width,
        scaleY: info.height / orientedSize.height,
        warnings,
      },
    }
  } catch (error) {
    if (error instanceof ImageProcessingError || error instanceof TypeError || error instanceof RangeError) {
      throw error
    }
    throw new ImageProcessingError('IMAGE_PROCESSING_FAILED', 'The image could not be decoded or processed.', {
      cause: error,
    })
  }
}

function findForegroundBounds(pixels, width, height, channels, threshold, minimumInkRatio) {
  let left = width
  let top = height
  let right = -1
  let bottom = -1
  let inkPixels = 0
  const pixelCount = width * height

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * channels
      const brightness = channels === 1
        ? pixels[offset]
        : (pixels[offset] + pixels[offset + 1] + pixels[offset + 2]) / 3
      if (brightness > threshold) continue
      inkPixels += 1
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x)
      bottom = Math.max(bottom, y)
    }
  }

  if (!inkPixels || inkPixels / pixelCount < minimumInkRatio) return null
  return {
    left,
    top,
    width: right - left + 1,
    height: bottom - top + 1,
    inkPixels,
  }
}

async function getPixelAnalysis(input, threshold = 220, preprocessingOptions = {}) {
  const processed = await preprocessImage(input, {
    brightness: 1,
    contrast: preprocessingOptions.contrast ?? 1.08,
    maxWidth: preprocessingOptions.maxWidth ?? DEFAULT_MAX_WIDTH,
    maxHeight: preprocessingOptions.maxHeight ?? DEFAULT_MAX_HEIGHT,
    grayscale: true,
    denoise: false,
    ...preprocessingOptions,
  })
  const { data: grayscale, info } = await sharp(processed.data)
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const backgroundSigma = Math.max(3, Math.min(24, Math.min(info.width, info.height) * 0.02))
  const background = await sharp(grayscale, {
    raw: { width: info.width, height: info.height, channels: 1 },
  }).blur(backgroundSigma).greyscale().raw().toBuffer()
  const localBackgroundOffset = 24
  const pixels = Buffer.alloc(grayscale.length, 255)
  const strongContrastMask = Buffer.alloc(Math.ceil(grayscale.length / 8))
  for (let index = 0; index < grayscale.length; index += 1) {
    const localThreshold = Math.min(threshold, background[index] - localBackgroundOffset)
    if (grayscale[index] > localThreshold) continue
    pixels[index] = 0
    if (background[index] - grayscale[index] >= STRONG_LOCAL_CONTRAST) {
      strongContrastMask[index >> 3] |= 1 << (index & 7)
    }
  }
  return {
    processed,
    pixels,
    strongContrastMask,
    width: info.width,
    height: info.height,
    channels: 1,
    threshold,
    thresholdMethod: 'local_background_contrast',
    localBackgroundOffset,
    backgroundSigma,
  }
}

function assertRegionOptions({ padding, threshold, minimumInkRatio }) {
  if (!Number.isInteger(padding) || padding < 0) throw new RangeError('padding must be a non-negative integer.')
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 255) {
    throw new RangeError('threshold must be between 0 and 255.')
  }
  if (!Number.isFinite(minimumInkRatio) || minimumInkRatio < 0 || minimumInkRatio > 1) {
    throw new RangeError('minimumInkRatio must be between 0 and 1.')
  }
}

function findDocumentRegions(analysis, { padding, threshold, minimumInkRatio }) {
  const bounds = findForegroundBounds(
    analysis.pixels,
    analysis.width,
    analysis.height,
    analysis.channels,
    threshold,
    minimumInkRatio,
  )
  if (!bounds) return { regions: [], warnings: ['No sufficiently dense foreground region was detected.'] }

  const left = Math.max(0, bounds.left - padding)
  const top = Math.max(0, bounds.top - padding)
  const right = Math.min(analysis.width, bounds.left + bounds.width + padding)
  const bottom = Math.min(analysis.height, bounds.top + bounds.height + padding)
  const processedBoundingBox = { left, top, width: right - left, height: bottom - top }
  const sourceBoundingBox = mapOrientedBoxToSource({
    left: left / analysis.processed.processed.scaleX,
    top: top / analysis.processed.processed.scaleY,
    width: processedBoundingBox.width / analysis.processed.processed.scaleX,
    height: processedBoundingBox.height / analysis.processed.processed.scaleY,
  }, analysis.processed.source.width, analysis.processed.source.height, analysis.processed.source.orientation)

  return {
    regions: [{
      regionId: 'foreground-1',
      kind: 'text_or_document_content',
      sourcePage: 1,
      processedBoundingBox,
      sourceBoundingBox,
      inkPixels: bounds.inkPixels,
      confidence: null,
    }],
    warnings: ['Foreground bounds are heuristic and do not establish the physical document boundary.'],
  }
}

export async function detectDocumentRegions(input, {
  padding = 12,
  threshold = 220,
  minimumInkRatio = 0.00005,
  preprocessing = {},
} = {}) {
  const options = { padding, threshold, minimumInkRatio }
  assertRegionOptions(options)
  const analysis = await getPixelAnalysis(input, threshold, preprocessing)
  return findDocumentRegions(analysis, options)
}

function isInkPixel(pixels, width, channels, x, y, threshold) {
  const offset = (y * width + x) * channels
  const brightness = channels === 1
    ? pixels[offset]
    : (pixels[offset] + pixels[offset + 1] + pixels[offset + 2]) / 3
  return brightness <= threshold
}

function findHorizontalRuleBands(analysis, bounds, threshold) {
  const minimumRun = Math.max(18, Math.ceil(bounds.width * 0.65))
  const candidateRows = []

  for (let y = bounds.top; y < bounds.top + bounds.height; y += 1) {
    let longestRun = 0
    let currentRun = 0
    let currentStart = bounds.left
    let longestStart = bounds.left
    let inkCount = 0

    for (let x = bounds.left; x < bounds.left + bounds.width; x += 1) {
      if (isInkPixel(analysis.pixels, analysis.width, analysis.channels, x, y, threshold)) {
        inkCount += 1
        currentRun += 1
        if (currentRun > longestRun) {
          longestRun = currentRun
          longestStart = currentStart
        }
      } else {
        currentRun = 0
        currentStart = x + 1
      }
    }

    if (longestRun >= minimumRun && inkCount >= minimumRun) {
      candidateRows.push({
        y,
        left: longestStart,
        right: longestStart + longestRun - 1,
        coverage: longestRun / bounds.width,
      })
    }
  }

  const candidateBands = []
  for (const row of candidateRows) {
    const last = candidateBands.at(-1)
    if (!last || row.y - last.bottom > 2) {
      candidateBands.push({ top: row.y, bottom: row.y, left: row.left, right: row.right, rows: [row] })
    } else {
      last.bottom = row.y
      last.left = Math.min(last.left, row.left)
      last.right = Math.max(last.right, row.right)
      last.rows.push(row)
    }
  }

  const maximumThickness = Math.max(2, Math.ceil(analysis.height * 0.002))
  return candidateBands
    .filter((band) => band.bottom - band.top + 1 <= maximumThickness)
    .map((band) => ({
      ...band,
      coverage: band.rows.reduce((sum, row) => sum + row.coverage, 0) / band.rows.length,
    }))
}

function findSlantedHorizontalRules(analysis, bounds, threshold, existingRules) {
  const width = bounds.right - bounds.left + 1
  const height = bounds.bottom - bounds.top + 1
  if (width < 160) return []
  const minimumCoverage = Math.max(24, Math.ceil(width * 0.58))
  const slopes = [-0.05, -0.04, -0.03, -0.02, -0.01, 0.01, 0.02, 0.03, 0.04, 0.05]
  const acceptedLines = existingRules.map((rule) => ({
    slope: 0,
    centerY: (rule.top + rule.bottom) / 2,
  }))
  const rules = []

  for (const slope of slopes) {
    const offset = Math.ceil(Math.abs(slope) * width)
    const counts = new Uint32Array(height + offset * 2 + 1)
    for (let y = bounds.top; y <= bounds.bottom; y += 1) {
      for (let x = bounds.left; x <= bounds.right; x += 1) {
        if (!isInkPixel(analysis.pixels, analysis.width, analysis.channels, x, y, threshold)) continue
        const projectedY = Math.round(y - slope * (x - bounds.left))
        counts[projectedY - bounds.top + offset] += 1
      }
    }

    const candidateBands = []
    for (let index = 0; index < counts.length; index += 1) {
      if (counts[index] >= minimumCoverage) candidateBands.push(index)
    }
    candidateBands.sort((first, second) => counts[second] - counts[first])
    let examined = 0
    for (const band of candidateBands) {
      if (examined >= 24) break
      const intercept = bounds.top + band - offset
      const centerY = intercept + slope * (width / 2)
      if (acceptedLines.some((line) => Math.abs(line.centerY - centerY) < 2.5)) continue
      examined += 1

      const rowPixels = new Map()
      let activeColumns = 0
      let supportPixelCount = 0
      let top = bounds.bottom
      let bottom = bounds.top
      let left = bounds.right
      let right = bounds.left
      for (let x = bounds.left; x <= bounds.right; x += 1) {
        const predictedY = Math.round(intercept + slope * (x - bounds.left))
        const hits = []
        for (let y = Math.max(bounds.top, predictedY - 1); y <= Math.min(bounds.bottom, predictedY + 1); y += 1) {
          if (isInkPixel(analysis.pixels, analysis.width, analysis.channels, x, y, threshold)) hits.push(y)
        }
        if (!hits.length) continue
        activeColumns += 1
        supportPixelCount += hits.length
        left = Math.min(left, x)
        right = Math.max(right, x)
        for (const y of hits) {
          top = Math.min(top, y)
          bottom = Math.max(bottom, y)
          if (!rowPixels.has(y)) rowPixels.set(y, [])
          rowPixels.get(y).push(x)
        }
      }
      if (activeColumns < minimumCoverage || supportPixelCount / activeColumns > 2.1) continue

      const rows = []
      for (const [y, xs] of rowPixels) {
        xs.sort((first, second) => first - second)
        let runLeft = xs[0]
        let runRight = xs[0]
        for (const x of xs.slice(1)) {
          if (x > runRight + 1) {
            rows.push({ y, left: runLeft, right: runRight })
            runLeft = x
          }
          runRight = x
        }
        rows.push({ y, left: runLeft, right: runRight })
      }
      const rule = {
        top,
        bottom,
        left,
        right,
        rows,
        coverage: activeColumns / width,
        thickness: 1,
        slope,
      }
      acceptedLines.push({ slope, centerY })
      rules.push(rule)
      if (rules.length >= 32) return rules
    }
  }
  return rules
}

function findVerticalRuleColumns(analysis, horizontalRules, threshold) {
  if (horizontalRules.length < 2) return new Set()
  const left = Math.min(...horizontalRules.map((rule) => rule.left))
  const right = Math.max(...horizontalRules.map((rule) => rule.right))
  const top = horizontalRules[0].top
  const bottom = horizontalRules[horizontalRules.length - 1].bottom
  const minimumRun = Math.max(10, Math.ceil((bottom - top + 1) * 0.3))
  const columns = new Set()

  for (let x = left; x <= right; x += 1) {
    let longestRun = 0
    let currentRun = 0
    for (let y = top; y <= bottom; y += 1) {
      if (isInkPixel(analysis.pixels, analysis.width, analysis.channels, x, y, threshold)) {
        currentRun += 1
        longestRun = Math.max(longestRun, currentRun)
      } else {
        currentRun = 0
      }
    }
    if (longestRun >= minimumRun) columns.add(x)
  }

  return columns
}

function buildRowGroups(pixels, width, height, channels, threshold, minimumInkPerRow, gapTolerance, {
  top = 0,
  bottom = height - 1,
  left = 0,
  right = width - 1,
  ignoredPixels,
  ignoredColumns = new Set(),
} = {}) {
  const activeRows = []
  const projection = []
  for (let y = top; y <= bottom; y += 1) {
    let ink = 0
    let rowLeft = width
    let rowRight = -1
    for (let x = left; x <= right; x += 1) {
      if (ignoredColumns.has(x)) continue
      if (ignoredPixels?.[y * width + x]) continue
      if (!isInkPixel(pixels, width, channels, x, y, threshold)) continue
      ink += 1
      rowLeft = Math.min(rowLeft, x)
      rowRight = Math.max(rowRight, x)
    }
    projection.push({ y, ink })
    if (ink >= minimumInkPerRow) activeRows.push({ y, ink, left: rowLeft, right: rowRight })
  }

  const groups = []
  for (const { y, ink, left: rowLeft, right: rowRight } of activeRows) {
    const last = groups.at(-1)
    if (!last || y - last.bottom > gapTolerance + 1) {
      groups.push({ top: y, bottom: y, left: rowLeft, right: rowRight, inkPixels: ink })
    } else {
      last.bottom = y
      last.left = Math.min(last.left, rowLeft)
      last.right = Math.max(last.right, rowRight)
      last.inkPixels += ink
    }
  }
  return { groups, projection }
}

function mergeSmallInkGroups(groups, maximumGap, maximumSmallInkGap = maximumGap) {
  const merged = groups.map((group) => ({ ...group }))
  const removed = new Set()

  for (let index = 0; index < merged.length; index += 1) {
    const group = merged[index]
    if (removed.has(index) || group.bottom - group.top + 1 > 3) continue

    const candidates = [index - 1, index + 1]
      .filter((neighborIndex) => neighborIndex >= 0 && neighborIndex < merged.length && !removed.has(neighborIndex))
      .map((neighborIndex) => {
        const neighbor = merged[neighborIndex]
        const gap = neighborIndex < index
          ? group.top - neighbor.bottom - 1
          : neighbor.top - group.bottom - 1
        const horizontalMargin = Math.max(2, Math.min(8, maximumGap))
        const horizontalOverlap = (
          group.left <= neighbor.right + horizontalMargin
          && group.right >= neighbor.left - horizontalMargin
        )
        return { neighborIndex, gap, neighbor, horizontalOverlap }
      })
      .filter(({ gap, neighbor, horizontalOverlap }) => (
        gap <= maximumSmallInkGap && horizontalOverlap && neighbor.bottom - neighbor.top + 1 > 3
      ))
      .sort((first, second) => first.gap - second.gap)

    const nearest = candidates[0]
    if (!nearest) continue
    const neighbor = merged[nearest.neighborIndex]
    neighbor.top = Math.min(neighbor.top, group.top)
    neighbor.bottom = Math.max(neighbor.bottom, group.bottom)
    neighbor.inkPixels += group.inkPixels
    removed.add(index)
  }

  return merged.filter((group, index) => !removed.has(index)).sort((first, second) => first.top - second.top)
}

function findPersistentColumnSplit(analysis, bounds, {
  threshold,
  minimumInkPerRow,
  gapTolerance,
  ignoredPixels,
  ignoredColumns,
}) {
  const regionWidth = bounds.right - bounds.left + 1
  const regionHeight = bounds.bottom - bounds.top + 1
  const minimumGapWidth = Math.max(16, Math.ceil(regionWidth * 0.025))
  if (regionWidth < minimumGapWidth * 2 + 40 || regionHeight < 24) return null

  const columnInk = new Uint32Array(regionWidth)
  const longestRuns = new Uint32Array(regionWidth)
  const currentRuns = new Uint32Array(regionWidth)
  let totalInk = 0
  for (let y = bounds.top; y <= bounds.bottom; y += 1) {
    for (let x = bounds.left; x <= bounds.right; x += 1) {
      const localX = x - bounds.left
      const ink = !ignoredColumns.has(x)
        && !ignoredPixels[y * analysis.width + x]
        && isInkPixel(analysis.pixels, analysis.width, analysis.channels, x, y, threshold)
      if (!ink) {
        currentRuns[localX] = 0
        continue
      }
      totalInk += 1
      columnInk[localX] += 1
      currentRuns[localX] += 1
      longestRuns[localX] = Math.max(longestRuns[localX], currentRuns[localX])
    }
  }
  if (!totalInk) return null

  const persistentLineLength = Math.max(24, Math.ceil(regionHeight * 0.25))
  for (let x = 0; x < regionWidth; x += 1) {
    if (longestRuns[x] >= persistentLineLength) columnInk[x] = 0
  }
  const prefixInk = new Uint32Array(regionWidth + 1)
  for (let x = 0; x < regionWidth; x += 1) prefixInk[x + 1] = prefixInk[x] + columnInk[x]

  const minimumStart = Math.floor(regionWidth * 0.16)
  const maximumStart = Math.floor(regionWidth * 0.84) - minimumGapWidth
  const wholeAreaDensity = totalInk / (regionWidth * regionHeight)
  const maximumGapDensity = Math.max(0.002, wholeAreaDensity * 0.6)
  const valleys = []
  let valley = null
  for (let start = minimumStart; start <= maximumStart; start += 1) {
    const density = (prefixInk[start + minimumGapWidth] - prefixInk[start])
      / (minimumGapWidth * regionHeight)
    if (density > maximumGapDensity) {
      if (valley) valleys.push(valley)
      valley = null
      continue
    }

    const centerDistance = Math.abs(start + minimumGapWidth / 2 - regionWidth / 2)
    if (!valley) {
      valley = { start, density, centerDistance }
    } else if (
      density < valley.density
      || (density === valley.density && centerDistance < valley.centerDistance)
    ) {
      valley = { start, density, centerDistance }
    }
  }
  if (valley) valleys.push(valley)

  const minimumRegionWidth = Math.max(32, Math.ceil(analysis.width * 0.22))
  const candidates = []
  for (const gap of valleys) {
    const gapLeft = bounds.left + gap.start
    const gapRight = gapLeft + minimumGapWidth - 1
    const leftBounds = { ...bounds, right: gapLeft - 1 }
    const rightBounds = { ...bounds, left: gapRight + 1 }
    if (
      leftBounds.right - leftBounds.left + 1 < minimumRegionWidth
      || rightBounds.right - rightBounds.left + 1 < minimumRegionWidth
    ) continue

    const leftGroups = mergeSmallInkGroups(buildRowGroups(
      analysis.pixels,
      analysis.width,
      analysis.height,
      analysis.channels,
      threshold,
      minimumInkPerRow,
      gapTolerance,
      {
        top: bounds.top,
        bottom: bounds.bottom,
        left: leftBounds.left,
        right: leftBounds.right,
        ignoredPixels,
        ignoredColumns,
      },
    ).groups, gapTolerance)
    const rightGroups = mergeSmallInkGroups(buildRowGroups(
      analysis.pixels,
      analysis.width,
      analysis.height,
      analysis.channels,
      threshold,
      minimumInkPerRow,
      gapTolerance,
      {
        top: bounds.top,
        bottom: bounds.bottom,
        left: rightBounds.left,
        right: rightBounds.right,
        ignoredPixels,
        ignoredColumns,
      },
    ).groups, gapTolerance)
    const leftInk = leftGroups.reduce((sum, group) => sum + group.inkPixels, 0)
    const rightInk = rightGroups.reduce((sum, group) => sum + group.inkPixels, 0)
    const sideInk = leftInk + rightInk
    if (
      leftGroups.length < 3
      || rightGroups.length < 3
      || leftInk < totalInk * 0.12
      || rightInk < totalInk * 0.12
      || sideInk === 0
    ) continue

    candidates.push({
      gap: { left: gapLeft, right: gapRight },
      leftBounds,
      rightBounds,
      leftLineBands: leftGroups.length,
      rightLineBands: rightGroups.length,
      gapInkDensity: Number(gap.density.toFixed(5)),
      score: gap.density + (gap.centerDistance / regionWidth) * 0.002
        + (Math.abs(leftInk - rightInk) / sideInk) * 0.0002,
    })
  }

  return candidates.sort((first, second) => first.score - second.score)[0] ?? null
}

function detectContentColumns(analysis, bounds, options) {
  const splits = []
  function splitRegion(regionBounds, depth = 0) {
    if (depth >= 2) return [regionBounds]
    const split = findPersistentColumnSplit(analysis, regionBounds, options)
    if (!split) return [regionBounds]
    splits.push({
      gap: split.gap,
      leftLineBands: split.leftLineBands,
      rightLineBands: split.rightLineBands,
      gapInkDensity: split.gapInkDensity,
    })
    return [
      ...splitRegion(split.leftBounds, depth + 1),
      ...splitRegion(split.rightBounds, depth + 1),
    ]
  }

  const regions = splitRegion(bounds)
    .sort((first, second) => first.left - second.left)
    .map((region, index) => ({
      columnId: `column-${index + 1}`,
      left: region.left,
      top: region.top,
      right: region.right,
      bottom: region.bottom,
      width: region.right - region.left + 1,
      height: region.bottom - region.top + 1,
    }))
  return { regions, splits }
}

function horizontalBounds(pixels, width, channels, top, bottom, threshold, {
  left: scanLeft = 0,
  right: scanRight = width - 1,
  ignoredPixels,
  ignoredColumns = new Set(),
} = {}) {
  let left = width
  let right = -1
  let firstRow = bottom + 1
  let lastRow = -1
  for (let y = top; y <= bottom; y += 1) {
    for (let x = scanLeft; x <= scanRight; x += 1) {
      if (ignoredColumns.has(x)) continue
      if (ignoredPixels?.[y * width + x]) continue
      if (isInkPixel(pixels, width, channels, x, y, threshold)) {
        left = Math.min(left, x)
        right = Math.max(right, x)
        firstRow = Math.min(firstRow, y)
        lastRow = Math.max(lastRow, y)
      }
    }
  }
  return right < left ? null : { left, right, top: firstRow, bottom: lastRow }
}

function createStructuralRuleMask(width, height, horizontalRules) {
  const mask = new Uint8Array(width * height)
  for (const rule of horizontalRules) {
    for (const row of rule.rows) {
      const offset = row.y * width
      for (let x = row.left; x <= row.right; x += 1) mask[offset + x] = 1
    }
  }
  return mask
}

async function createDiagnosticMasks(analysis, threshold, structuralRuleMask) {
  const foregroundMask = Buffer.alloc(analysis.width * analysis.height, 255)
  for (let y = 0; y < analysis.height; y += 1) {
    for (let x = 0; x < analysis.width; x += 1) {
      if (isInkPixel(analysis.pixels, analysis.width, analysis.channels, x, y, threshold)) {
        foregroundMask[y * analysis.width + x] = 0
      }
    }
  }
  const foreground = await sharp(foregroundMask, {
    raw: { width: analysis.width, height: analysis.height, channels: 1 },
  }).resize({
    width: 1200,
    height: 1600,
    fit: 'inside',
    withoutEnlargement: true,
  }).png().toBuffer()
  foregroundMask.fill(255)
  for (let index = 0; index < structuralRuleMask.length; index += 1) {
    if (structuralRuleMask[index]) foregroundMask[index] = 0
  }
  const encode = (data) => sharp(data, {
    raw: { width: analysis.width, height: analysis.height, channels: 1 },
  }).resize({
    width: 1200,
    height: 1600,
    fit: 'inside',
    withoutEnlargement: true,
  }).png().toBuffer()
  const rules = await encode(foregroundMask)
  return {
    width: analysis.width,
    height: analysis.height,
    previewMaxWidth: 1200,
    previewMaxHeight: 1600,
    foregroundMask: foreground.toString('base64'),
    structuralRuleMask: rules.toString('base64'),
  }
}

function countForegroundComponents(analysis, box, threshold, ignoredPixels, ignoredColumns) {
  let inkPixels = 0
  let componentCount = 0
  let strongContrastPixels = 0
  let largestComponentPixels = 0
  const boxWidth = box.right - box.left + 1
  const boxHeight = box.bottom - box.top + 1
  const area = boxWidth * boxHeight
  if (area <= 0) {
    return {
      inkPixels,
      componentCount,
      strongContrastPixels,
      largestComponentPixels,
      rowCoverage: 0,
      columnCoverage: 0,
    }
  }
  const visited = new Uint8Array(area)
  const queue = new Int32Array(area)
  const { pixels, width, channels } = analysis
  const rowInkCounts = new Uint32Array(boxHeight)
  const columnInkCounts = new Uint32Array(boxWidth)

  for (let y = box.top; y <= box.bottom; y += 1) {
    for (let x = box.left; x <= box.right; x += 1) {
      const localIndex = (y - box.top) * boxWidth + x - box.left
      if (
        visited[localIndex]
        || ignoredColumns.has(x)
        || ignoredPixels[y * width + x]
        || !isInkPixel(pixels, width, channels, x, y, threshold)
      ) continue

      componentCount += 1
      let head = 0
      let tail = 0
      let componentPixels = 0
      visited[localIndex] = 1
      queue[tail] = localIndex
      tail += 1

      while (head < tail) {
        const current = queue[head]
        head += 1
        inkPixels += 1
        componentPixels += 1
        const currentX = current % boxWidth
        const currentY = Math.floor(current / boxWidth)
        rowInkCounts[currentY] += 1
        columnInkCounts[currentX] += 1
        const imageIndex = (box.top + currentY) * width + box.left + currentX
        if (analysis.strongContrastMask?.[imageIndex >> 3] & (1 << (imageIndex & 7))) {
          strongContrastPixels += 1
        }
        for (let deltaY = -1; deltaY <= 1; deltaY += 1) {
          for (let deltaX = -1; deltaX <= 1; deltaX += 1) {
            if (deltaX === 0 && deltaY === 0) continue
            const nextX = currentX + deltaX
            const nextY = currentY + deltaY
            if (nextX < 0 || nextX >= boxWidth || nextY < 0 || nextY >= boxHeight) continue
            const next = nextY * boxWidth + nextX
            const imageX = box.left + nextX
            const imageY = box.top + nextY
            if (
              visited[next]
              || ignoredColumns.has(imageX)
              || ignoredPixels[imageY * width + imageX]
              || !isInkPixel(pixels, width, channels, imageX, imageY, threshold)
            ) continue
            visited[next] = 1
            queue[tail] = next
            tail += 1
          }
        }
      }
      largestComponentPixels = Math.max(largestComponentPixels, componentPixels)
    }
  }
  return {
    inkPixels,
    componentCount,
    strongContrastPixels,
    largestComponentPixels,
    rowCoverage: rowInkCounts.filter((count) => count > 0).length / boxHeight,
    columnCoverage: columnInkCounts.filter((count) => count > 0).length / boxWidth,
  }
}

function assessTextCandidate(analysis, box, threshold, ignoredPixels, ignoredColumns) {
  const stats = countForegroundComponents(analysis, box, threshold, ignoredPixels, ignoredColumns)
  const cropWidth = box.right - box.left + 1
  const cropHeight = box.bottom - box.top + 1
  const density = stats.inkPixels / Math.max(1, cropWidth * cropHeight)
  const strongLocalContrastRatio = stats.strongContrastPixels / Math.max(1, stats.inkPixels)
  const largestComponentRatio = stats.largestComponentPixels / Math.max(1, stats.inkPixels)
  const reasons = []
  const artifactReasons = []
  if (stats.inkPixels < 8) reasons.push('Very little foreground ink')
  if (density < 0.003) reasons.push('Very low foreground ink density')
  if (cropHeight < 8) reasons.push('Candidate is unusually thin')
  if (cropHeight > Math.max(48, analysis.height * 0.1)) {
    reasons.push('Candidate is unusually tall and may contain more than one line')
  }
  if (stats.componentCount === 1 && stats.inkPixels < 16) {
    reasons.push('Only one small connected foreground component')
  }
  if (strongLocalContrastRatio < 0.01 && stats.inkPixels >= 8) {
    reasons.push('Foreground has weak local contrast and may be shadow or background texture')
    if (cropHeight >= 14 && stats.componentCount <= 12) {
      artifactReasons.push('Weak local contrast across a region with few connected components')
    }
  }
  if (
    stats.inkPixels >= 8
    && cropHeight <= 12
    && cropWidth / Math.max(1, cropHeight) >= 12
    && density >= 0.3
    && stats.componentCount <= 2
  ) {
    artifactReasons.push('Dense, extremely thin foreground shape is more likely a rule or edge artifact')
  }
  if (stats.rowCoverage > 0.8 && stats.columnCoverage < 0.3 && cropHeight >= 14) {
    reasons.push('Foreground is concentrated in a narrow vertical span')
    if (strongLocalContrastRatio < 0.03 && stats.componentCount <= 12) {
      artifactReasons.push('Narrow vertical foreground with weak local contrast is likely a fold or shadow')
    }
  }
  return {
    classification: artifactReasons.length
      ? 'likely_artifact'
      : reasons.length ? 'low_confidence' : 'text_candidate',
    inkPixels: stats.inkPixels,
    inkDensity: Number(density.toFixed(4)),
    connectedComponents: stats.componentCount,
    cropHeight,
    strongLocalContrastRatio: Number(strongLocalContrastRatio.toFixed(4)),
    rowCoverage: Number(stats.rowCoverage.toFixed(4)),
    columnCoverage: Number(stats.columnCoverage.toFixed(4)),
    largestComponentRatio: Number(largestComponentRatio.toFixed(4)),
    reasons: [...artifactReasons, ...reasons],
  }
}

function findPossibleTableGroups(lines, imageWidth, sourcePage) {
  if (lines.length < 2) return []
  const candidates = []
  let group = [lines[0]]

  for (const line of lines.slice(1)) {
    const previous = group.at(-1)
    const verticalGap = line.processedBoundingBox.top
      - (previous.processedBoundingBox.top + previous.processedBoundingBox.height)
    const maxGap = Math.max(18, previous.processedBoundingBox.height * 2.5)
    if (verticalGap <= maxGap) {
      group.push(line)
    } else {
      if (group.length >= 2) candidates.push(group)
      group = [line]
    }
  }
  if (group.length >= 2) candidates.push(group)

  return candidates.map((candidate, index) => {
    const leftEdges = candidate.map((line) => line.processedBoundingBox.left)
    const alignmentSpread = (Math.max(...leftEdges) - Math.min(...leftEdges)) / imageWidth
    return {
      tableId: `possible-table-${index + 1}`,
      kind: 'possible_table_or_repeated_rows',
      sourcePage,
      lineIds: candidate.map((line) => line.lineId ?? line.candidateId),
      alignmentSpread: Number(alignmentSpread.toFixed(3)),
      heuristic: true,
      warnings: ['Heuristic row grouping only; verify this region visually.'],
    }
  })
}

function assertLineOptions({ sourcePage, paddingX, paddingY, threshold, minimumInkPerRow, gapTolerance }) {
  if (!Number.isInteger(sourcePage) || sourcePage < 1) {
    throw new RangeError('sourcePage must be a positive integer.')
  }
  if (![paddingX, paddingY, gapTolerance].every((value) => Number.isInteger(value) && value >= 0)) {
    throw new RangeError('Line padding and gap tolerance must be non-negative integers.')
  }
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 255) {
    throw new RangeError('threshold must be between 0 and 255.')
  }
  if (minimumInkPerRow !== null && (!Number.isInteger(minimumInkPerRow) || minimumInkPerRow < 1)) {
    throw new RangeError('minimumInkPerRow must be a positive integer.')
  }
}

async function findTextLines(analysis, {
  sourcePage,
  paddingX,
  paddingY,
  threshold,
  minimumInkPerRow,
  gapTolerance,
}) {
  const effectiveMinimumInkPerRow = minimumInkPerRow
    ?? (analysis.width >= 600 && analysis.height >= 600 ? Math.ceil(analysis.width * 0.05) : 2)
  const contentBounds = findForegroundBounds(
    analysis.pixels,
    analysis.width,
    analysis.height,
    analysis.channels,
    threshold,
    0,
  )
  if (!contentBounds) {
    const emptyRuleMask = new Uint8Array(analysis.width * analysis.height)
    return {
      sourcePage,
      lines: [],
      lowConfidenceCandidates: [],
      rows: [],
      structuralRules: [],
      possibleTables: [],
      diagnostics: {
        threshold,
        minimumInkPerRow: effectiveMinimumInkPerRow,
        thresholdMethod: analysis.thresholdMethod,
        localBackgroundOffset: analysis.localBackgroundOffset,
        backgroundSigma: analysis.backgroundSigma,
        contentRegion: null,
        columnRegions: [],
        columnSplits: [],
        rowProjection: [],
        columnProjections: [],
        candidateGroups: [],
        rejectedCandidates: [],
        masks: await createDiagnosticMasks(analysis, threshold, emptyRuleMask),
      },
      warnings: ['No text-line bands or structural rules were detected at the configured threshold.'],
    }
  }

  const contentProcessedBoundingBox = {
    left: contentBounds.left,
    top: contentBounds.top,
    width: contentBounds.width,
    height: contentBounds.height,
  }
  const contentSourceBoundingBox = mapOrientedBoxToSource({
    left: contentBounds.left / analysis.processed.processed.scaleX,
    top: contentBounds.top / analysis.processed.processed.scaleY,
    width: contentBounds.width / analysis.processed.processed.scaleX,
    height: contentBounds.height / analysis.processed.processed.scaleY,
  }, analysis.processed.source.width, analysis.processed.source.height, analysis.processed.source.orientation)
  const contentRegionBounds = {
    left: contentBounds.left,
    top: contentBounds.top,
    right: contentBounds.left + contentBounds.width - 1,
    bottom: contentBounds.top + contentBounds.height - 1,
  }
  const horizontalRules = findHorizontalRuleBands(analysis, contentBounds, threshold)
  const slantedRules = findSlantedHorizontalRules(analysis, contentRegionBounds, threshold, horizontalRules)
  const structuralRulesDetected = [...horizontalRules, ...slantedRules].sort((first, second) => first.top - second.top)
  const verticalRuleColumns = findVerticalRuleColumns(analysis, horizontalRules, threshold)
  const ignoredPixels = createStructuralRuleMask(analysis.width, analysis.height, structuralRulesDetected)
  const hasTableBoundaries = horizontalRules.length >= 2 && verticalRuleColumns.size >= 2
  const effectiveGapTolerance = Math.min(
    gapTolerance,
    Math.max(2, Math.floor(Math.min(analysis.width, analysis.height) * 0.0025)),
  )
  const projectionAnalysis = buildRowGroups(
    analysis.pixels,
    analysis.width,
    analysis.height,
    analysis.channels,
    threshold,
    effectiveMinimumInkPerRow,
    effectiveGapTolerance,
    {
      top: contentBounds.top,
      bottom: contentBounds.top + contentBounds.height - 1,
      left: contentBounds.left,
      right: contentBounds.left + contentBounds.width - 1,
      ignoredPixels,
      ignoredColumns: verticalRuleColumns,
    },
  )
  const columnDetection = hasTableBoundaries
    ? {
      regions: [{
        columnId: 'column-1',
        left: contentRegionBounds.left,
        top: contentRegionBounds.top,
        right: contentRegionBounds.right,
        bottom: contentRegionBounds.bottom,
        width: contentRegionBounds.right - contentRegionBounds.left + 1,
        height: contentRegionBounds.bottom - contentRegionBounds.top + 1,
      }],
      splits: [],
    }
    : detectContentColumns(analysis, contentRegionBounds, {
      threshold,
      minimumInkPerRow: effectiveMinimumInkPerRow,
      gapTolerance: effectiveGapTolerance,
      ignoredPixels,
      ignoredColumns: verticalRuleColumns,
    })
  const columnAnalyses = columnDetection.regions.map((column) => {
    const rowAnalysis = buildRowGroups(
      analysis.pixels,
      analysis.width,
      analysis.height,
      analysis.channels,
      threshold,
      effectiveMinimumInkPerRow,
      effectiveGapTolerance,
      {
        top: column.top,
        bottom: column.bottom,
        left: column.left,
        right: column.right,
        ignoredPixels,
        ignoredColumns: verticalRuleColumns,
      },
    )
    return {
      column,
      rowAnalysis,
      groups: mergeSmallInkGroups(
        rowAnalysis.groups,
        gapTolerance,
        Math.max(gapTolerance, Math.min(14, Math.ceil(analysis.height * 0.012))),
      ),
    }
  })
  const lineGroups = columnAnalyses.flatMap(({ column, groups }) => groups.map((group) => ({
    ...group,
    columnId: column.columnId,
    columnBounds: column,
  })))

  async function createCrop({
    id,
    kind,
    detectionMethod,
    box,
    paddingX: cropPaddingX = 0,
    paddingY: cropPaddingY = 0,
    clip = { top: 0, bottom: analysis.height - 1 },
    quality,
    columnId,
  }) {
    const left = Math.max(0, box.left - cropPaddingX)
    const top = Math.max(clip.top, box.top - cropPaddingY)
    const right = Math.min(analysis.width, box.right + cropPaddingX + 1)
    const bottom = Math.min(analysis.height - 1, clip.bottom, box.bottom + cropPaddingY) + 1
    if (right <= left || bottom <= top) return null

    const processedBoundingBox = { left, top, width: right - left, height: bottom - top }
    const orientedBox = {
      left: left / analysis.processed.processed.scaleX,
      top: top / analysis.processed.processed.scaleY,
      width: processedBoundingBox.width / analysis.processed.processed.scaleX,
      height: processedBoundingBox.height / analysis.processed.processed.scaleY,
    }
    const sourceBoundingBox = mapOrientedBoxToSource(
      orientedBox,
      analysis.processed.source.width,
      analysis.processed.source.height,
      analysis.processed.source.orientation,
    )
    const idField = {
      text_line: 'lineId',
      possible_table_row: 'rowId',
      low_confidence_candidate: 'candidateId',
      structural_rule: 'ruleId',
    }[kind]
    const data = await sharp(analysis.processed.data)
      .extract(processedBoundingBox)
      .png()
      .toBuffer()
    return {
      [idField]: id,
      kind,
      sourcePage,
      processedBoundingBox,
      sourceBoundingBox,
      ...(columnId ? { columnId } : {}),
      width: processedBoundingBox.width,
      height: processedBoundingBox.height,
      detectionMethod,
      heuristic: true,
      confidence: null,
      quality,
      data,
      mimeType: 'image/png',
    }
  }

  const lines = []
  const lowConfidenceCandidates = []
  const candidateGroups = []
  const rejectedCandidates = []
  for (let index = 0; index < lineGroups.length; index += 1) {
    const group = lineGroups[index]
    const horizontal = horizontalBounds(
      analysis.pixels,
      analysis.width,
      analysis.channels,
      group.top,
      group.bottom,
      threshold,
      {
        left: group.columnBounds.left,
        right: group.columnBounds.right,
        ignoredPixels,
        ignoredColumns: verticalRuleColumns,
      },
    )
    if (!horizontal) {
      rejectedCandidates.push({ group: index + 1, reason: 'No foreground bounds remained after masking structural rules.' })
      continue
    }
    if (horizontal.right - horizontal.left < 2) {
      rejectedCandidates.push({
        group: index + 1,
        processedBoundingBox: {
          left: horizontal.left,
          top: horizontal.top,
          width: horizontal.right - horizontal.left + 1,
          height: horizontal.bottom - horizontal.top + 1,
        },
        reason: 'Candidate width was less than three pixels.',
      })
      continue
    }
    const quality = assessTextCandidate(
      analysis,
      horizontal,
      threshold,
      ignoredPixels,
      verticalRuleColumns,
    )
    const previous = lineGroups[index - 1]?.columnId === group.columnId ? lineGroups[index - 1] : null
    const next = lineGroups[index + 1]?.columnId === group.columnId ? lineGroups[index + 1] : null
    const clip = {
      top: previous ? Math.floor((previous.bottom + group.top) / 2) + 1 : group.columnBounds.top,
      bottom: next ? Math.floor((group.bottom + next.top) / 2) : group.columnBounds.bottom,
    }
    const isReviewCandidate = quality.classification !== 'text_candidate'
    const candidateId = `page-${sourcePage}-${isReviewCandidate ? 'candidate' : 'line'}-${isReviewCandidate ? lowConfidenceCandidates.length + 1 : lines.length + 1}`
    const line = await createCrop({
      id: candidateId,
      kind: isReviewCandidate ? 'low_confidence_candidate' : 'text_line',
      detectionMethod: columnDetection.regions.length > 1
        ? 'adaptive_column_projection'
        : 'adaptive_local_background_projection',
      box: horizontal,
      paddingX,
      paddingY,
      clip,
      quality,
      columnId: group.columnId,
    })
    if (!line) {
      rejectedCandidates.push({ group: index + 1, reason: 'Crop bounds were empty after padding and clipping.' })
      continue
    }
    candidateGroups.push({
      candidateId,
      columnId: group.columnId,
      processedBoundingBox: line.processedBoundingBox,
      sourceBoundingBox: line.sourceBoundingBox,
      activeRows: columnAnalyses
        .find((columnAnalysis) => columnAnalysis.column.columnId === group.columnId)
        .rowAnalysis.projection.filter((row) => row.y >= group.top && row.y <= group.bottom).length,
      classification: quality.classification,
      disposition: quality.classification === 'text_candidate'
        ? 'retained_text_line'
        : quality.classification === 'likely_artifact'
          ? 'retained_likely_artifact'
          : 'retained_low_confidence',
      quality,
    })
    if (isReviewCandidate) lowConfidenceCandidates.push(line)
    else lines.push(line)
  }

  const rows = []
  const structuralRules = []
  for (let index = 0; index < structuralRulesDetected.length; index += 1) {
    const rule = structuralRulesDetected[index]
    const structuralRule = await createCrop({
      id: `page-${sourcePage}-rule-${index + 1}`,
      kind: 'structural_rule',
      detectionMethod: rule.slope ? 'near_horizontal_projection' : 'long_horizontal_run',
      box: rule,
      quality: {
        classification: 'structural_rule',
        thickness: rule.thickness ?? rule.bottom - rule.top + 1,
        horizontalCoverage: Number(rule.coverage.toFixed(3)),
        reasons: [rule.slope
          ? 'Near-horizontal foreground trace detected by projection; inspect for document structure.'
          : 'Thin, long horizontal foreground run; inspect for document structure.'],
      },
    })
    if (structuralRule) structuralRules.push(structuralRule)
  }

  if (hasTableBoundaries) {
    const tableLeft = Math.min(...horizontalRules.map((rule) => rule.left))
    const tableRight = Math.max(...horizontalRules.map((rule) => rule.right))
    const rowIntervals = []
    if (horizontalRules.length === 2) {
      const top = horizontalRules[0].bottom + 1
      const bottom = horizontalRules[1].top - 1
      const containedLines = lineGroups.filter((group) => group.bottom >= top && group.top <= bottom)
      for (let index = 0; index < containedLines.length; index += 1) {
        const group = containedLines[index]
        rowIntervals.push({
          top: Math.max(top, index > 0
            ? Math.floor((containedLines[index - 1].bottom + group.top) / 2) + 1
            : group.top - paddingY),
          bottom: Math.min(bottom, index < containedLines.length - 1
            ? Math.floor((group.bottom + containedLines[index + 1].top) / 2)
            : group.bottom + paddingY),
          detectionMethod: 'table_boundary_and_row_projection',
        })
      }
    } else {
      for (let index = 0; index < horizontalRules.length - 1; index += 1) {
        const top = horizontalRules[index].bottom + 1
        const bottom = horizontalRules[index + 1].top - 1
        if (top > bottom) continue
        if (!lineGroups.some((group) => group.bottom >= top && group.top <= bottom)) continue
        rowIntervals.push({
          top,
          bottom,
          detectionMethod: 'horizontal_table_rules',
        })
      }
    }

    for (const interval of rowIntervals) {
      const rowBox = { left: tableLeft, right: tableRight, top: interval.top, bottom: interval.bottom }
      const quality = assessTextCandidate(
        analysis,
        rowBox,
        threshold,
        ignoredPixels,
        verticalRuleColumns,
      )
      if (!quality.inkPixels) continue
      const row = await createCrop({
        id: `page-${sourcePage}-row-${rows.length + 1}`,
        kind: 'possible_table_row',
        detectionMethod: interval.detectionMethod,
        box: rowBox,
        quality: {
          ...quality,
          classification: 'possible_table_row',
          candidateClassification: quality.classification,
        },
      })
      if (row) rows.push(row)
    }
  }

  const possibleTableLines = [
    ...lines,
    ...lowConfidenceCandidates.filter((candidate) => candidate.quality.classification !== 'likely_artifact'),
  ]
  const likelyArtifactCount = lowConfidenceCandidates.filter(
    (candidate) => candidate.quality.classification === 'likely_artifact',
  ).length
  return {
    sourcePage,
    lines,
    lowConfidenceCandidates,
    rows,
    structuralRules,
    possibleTables: findPossibleTableGroups(possibleTableLines, analysis.width, sourcePage),
    diagnostics: {
      threshold,
      minimumInkPerRow: effectiveMinimumInkPerRow,
      thresholdMethod: analysis.thresholdMethod,
      localBackgroundOffset: analysis.localBackgroundOffset,
      backgroundSigma: analysis.backgroundSigma,
      contentRegion: {
        processedBoundingBox: contentProcessedBoundingBox,
        sourceBoundingBox: contentSourceBoundingBox,
      },
      columnRegions: columnAnalyses.map(({ column, groups }) => {
        const processedBoundingBox = {
          left: column.left,
          top: column.top,
          width: column.width,
          height: column.height,
        }
        return {
          columnId: column.columnId,
          processedBoundingBox,
          sourceBoundingBox: mapOrientedBoxToSource({
            left: processedBoundingBox.left / analysis.processed.processed.scaleX,
            top: processedBoundingBox.top / analysis.processed.processed.scaleY,
            width: processedBoundingBox.width / analysis.processed.processed.scaleX,
            height: processedBoundingBox.height / analysis.processed.processed.scaleY,
          }, analysis.processed.source.width, analysis.processed.source.height, analysis.processed.source.orientation),
          lineBandCount: groups.length,
        }
      }),
      columnSplits: columnDetection.splits,
      rowProjection: projectionAnalysis.projection,
      columnProjections: columnAnalyses.map(({ column, rowAnalysis }) => ({
        columnId: column.columnId,
        rows: rowAnalysis.projection,
      })),
      candidateGroups,
      rejectedCandidates,
      masks: await createDiagnosticMasks(analysis, threshold, ignoredPixels),
    },
    warnings: [
      'Foreground candidates use local-background contrast thresholding; inspect the diagnostic mask for shadows, paper texture, or faint marks.',
      ...(lines.length || lowConfidenceCandidates.length
        ? ['Text-line candidates use local-background pixel projections and connected-component heuristics; inspect for merged or clipped marks.']
        : ['No text-line candidates were detected at the configured threshold.']),
      ...(columnDetection.regions.length > 1
        ? [`${columnDetection.regions.length} content columns were separated by a persistent low-ink gutter; verify the heuristic split visually.`]
        : []),
      ...(rows.length
        ? ['Possible table rows require detected horizontal and vertical boundaries plus foreground content; they are not confirmed coordinate records.']
        : []),
      ...(structuralRules.length
        ? ['Horizontal and near-horizontal structural-rule pixels are masked during projection; inspect overlays because strokes touching rules may be affected.']
        : []),
      ...(lowConfidenceCandidates.length
        ? [`${lowConfidenceCandidates.length} review candidate(s) are retained for manual inspection; these are not confirmed text lines.`]
        : []),
      ...(likelyArtifactCount
        ? [`${likelyArtifactCount} likely background or structural artifact(s) are retained for inspection and excluded from repeated-row grouping.`]
        : []),
    ],
  }
}

export async function detectTextLines(input, {
  sourcePage = 1,
  paddingX = 12,
  paddingY = 8,
  threshold = 220,
  minimumInkPerRow = null,
  gapTolerance = 8,
  preprocessing = {},
} = {}) {
  const options = { sourcePage, paddingX, paddingY, threshold, minimumInkPerRow, gapTolerance }
  assertLineOptions(options)
  const analysis = await getPixelAnalysis(input, threshold, preprocessing)
  return findTextLines(analysis, options)
}

export async function prepareDocumentImage(input, options = {}) {
  const threshold = options.threshold ?? 220
  const preprocessing = {
    maxWidth: options.maxWidth ?? DEFAULT_IMAGE_PREPROCESSING_OPTIONS.maxWidth,
    maxHeight: options.maxHeight ?? DEFAULT_IMAGE_PREPROCESSING_OPTIONS.maxHeight,
    brightness: options.brightness ?? DEFAULT_IMAGE_PREPROCESSING_OPTIONS.brightness,
    contrast: options.contrast ?? DEFAULT_IMAGE_PREPROCESSING_OPTIONS.contrast,
    grayscale: options.grayscale ?? DEFAULT_IMAGE_PREPROCESSING_OPTIONS.grayscale,
    denoise: options.denoise ?? DEFAULT_IMAGE_PREPROCESSING_OPTIONS.denoise,
  }
  const analysis = await getPixelAnalysis(input, threshold, preprocessing)
  const regionOptions = {
    padding: options.regionPadding ?? 12,
    threshold,
    minimumInkRatio: options.minimumInkRatio ?? 0.00005,
  }
  const lineOptions = {
    sourcePage: options.sourcePage ?? 1,
    paddingX: options.linePaddingX ?? 12,
    paddingY: options.linePaddingY ?? 8,
    threshold,
    minimumInkPerRow: options.minimumInkPerRow ?? null,
    gapTolerance: options.gapTolerance ?? 8,
  }
  assertRegionOptions(regionOptions)
  assertLineOptions(lineOptions)
  const regions = findDocumentRegions(analysis, regionOptions)
  const lineDetection = await findTextLines(analysis, lineOptions)
  return {
    ...analysis.processed,
    regions: regions.regions,
    lines: lineDetection.lines,
    lowConfidenceCandidates: lineDetection.lowConfidenceCandidates,
    rows: lineDetection.rows,
    structuralRules: lineDetection.structuralRules,
    possibleTables: lineDetection.possibleTables,
    diagnostics: lineDetection.diagnostics,
    warnings: [...analysis.processed.processed.warnings, ...regions.warnings, ...lineDetection.warnings],
  }
}
