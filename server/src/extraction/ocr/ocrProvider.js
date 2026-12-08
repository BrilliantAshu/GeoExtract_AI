export class OcrProviderError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'OcrProviderError'
    this.code = code
  }
}

export function assertRecognitionInput(input) {
  if (!input || !(Buffer.isBuffer(input.data) || input.data instanceof Uint8Array)) {
    throw new TypeError('OCR input must include document bytes in data.')
  }
  if (typeof input.mimeType !== 'string' || !input.mimeType) {
    throw new TypeError('OCR input must include a MIME type.')
  }
}

export function assertExternalProcessingConsent(consent, environment) {
  if (consent !== true || environment.OCR_EXTERNAL_PROCESSING_CONSENT !== 'true') {
    throw new OcrProviderError(
      'EXTERNAL_OCR_CONSENT_REQUIRED',
      'External OCR requires explicit per-document consent and OCR_EXTERNAL_PROCESSING_CONSENT=true.',
    )
  }
}

export function normalizeOcrResponse({
  providerName,
  pages = [],
  warnings = [],
  processingTimeMs = 0,
  rawProviderResponse,
  includeRawProviderResponse = false,
}) {
  const normalizedPages = pages.map((page, pageIndex) => {
    const lines = (page.lines ?? []).map((line) => ({
      text: String(line.text ?? ''),
      confidence: normalizeConfidence(line.confidence),
      boundingBox: normalizeBoundingBox(line.boundingBox),
      words: (line.words ?? []).map((word) => ({
        text: String(word.text ?? ''),
        confidence: normalizeConfidence(word.confidence),
        boundingBox: normalizeBoundingBox(word.boundingBox),
      })),
    }))

    return {
      pageNumber: Number.isInteger(page.pageNumber) && page.pageNumber > 0
        ? page.pageNumber
        : pageIndex + 1,
      lines,
    }
  })

  const response = {
    extractedText: normalizedPages
      .map((page) => page.lines.map((line) => line.text).join('\n'))
      .join('\n'),
    pages: normalizedPages,
    lines: normalizedPages.flatMap((page) => page.lines.map((line) => ({
      ...line,
      pageNumber: page.pageNumber,
    }))),
    words: normalizedPages.flatMap((page) => page.lines.flatMap((line) => line.words.map((word) => ({
      ...word,
      pageNumber: page.pageNumber,
    })))),
    boundingBoxes: normalizedPages.flatMap((page) => page.lines.flatMap((line) => [
      ...(line.boundingBox ? [{ pageNumber: page.pageNumber, type: 'line', boundingBox: line.boundingBox }] : []),
      ...line.words
        .filter((word) => word.boundingBox)
        .map((word) => ({ pageNumber: page.pageNumber, type: 'word', boundingBox: word.boundingBox })),
    ])),
    confidence: summarizeConfidence(normalizedPages),
    providerName,
    processingTimeMs: Number.isFinite(processingTimeMs) && processingTimeMs >= 0
      ? processingTimeMs
      : 0,
    warnings: warnings.map(String),
  }

  if (includeRawProviderResponse && rawProviderResponse !== undefined) {
    response.rawProviderResponse = redactProviderResponse(rawProviderResponse)
  }

  return response
}

function normalizeConfidence(value) {
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : null
}

function normalizeBoundingBox(value) {
  if (!Array.isArray(value) || value.length !== 4 || value.some((coordinate) => !Number.isFinite(coordinate))) {
    return null
  }
  return value
}

function summarizeConfidence(pages) {
  const confidences = pages.flatMap((page) => page.lines.flatMap((line) => [
    line.confidence,
    ...line.words.map((word) => word.confidence),
  ])).filter((value) => value !== null)

  if (!confidences.length) return null
  return confidences.reduce((sum, confidence) => sum + confidence, 0) / confidences.length
}

const sensitiveFieldPattern = /authorization|api.?key|access.?token|secret|credential|password|document.?bytes|image.?content|signed.?url|^(text|content|description|symbols?)$/iu

function redactProviderResponse(value) {
  if (Array.isArray(value)) return value.map(redactProviderResponse)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value)
      .filter(([key]) => !sensitiveFieldPattern.test(key))
      .map(([key, entry]) => [key, redactProviderResponse(entry)]))
  }
  return value
}
