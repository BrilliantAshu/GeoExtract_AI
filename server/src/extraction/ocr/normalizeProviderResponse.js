import { normalizeOcrResponse } from './ocrProvider.js'

function polygonToBoundingBox(polygon) {
  if (!Array.isArray(polygon) || polygon.length < 4) return null
  const coordinates = []
  for (let index = 0; index + 1 < polygon.length; index += 2) {
    coordinates.push([polygon[index], polygon[index + 1]])
  }
  if (coordinates.some((point) => point.some((coordinate) => !Number.isFinite(coordinate)))) return null

  const xCoordinates = coordinates.map(([x]) => x)
  const yCoordinates = coordinates.map(([, y]) => y)
  return [
    Math.min(...xCoordinates),
    Math.min(...yCoordinates),
    Math.max(...xCoordinates),
    Math.max(...yCoordinates),
  ]
}

export function normalizeGoogleVisionResponse(providerResponse, processingTimeMs) {
  const annotation = providerResponse?.fullTextAnnotation
  const pages = (annotation?.pages ?? []).map((page, pageIndex) => ({
    pageNumber: pageIndex + 1,
    lines: (page.blocks ?? []).flatMap((block) => (block.paragraphs ?? []).flatMap((paragraph) => {
      const paragraphWords = (paragraph.words ?? []).map((word) => ({
        text: (word.symbols ?? []).map((symbol) => symbol.text ?? '').join(''),
        confidence: word.confidence,
        boundingBox: polygonToBoundingBox(word.boundingBox?.vertices?.flatMap((vertex) => [vertex.x ?? 0, vertex.y ?? 0])),
      }))
      const lineText = paragraphWords.map((word) => word.text).join(' ')
      return lineText ? [{
        text: lineText,
        confidence: paragraph.confidence,
        boundingBox: polygonToBoundingBox(paragraph.boundingBox?.vertices?.flatMap((vertex) => [vertex.x ?? 0, vertex.y ?? 0])),
        words: paragraphWords,
      }] : []
    })),
  }))

  return normalizeOcrResponse({
    providerName: 'google-cloud-vision',
    pages,
    warnings: providerResponse?.error?.message ? [providerResponse.error.message] : [],
    processingTimeMs,
    rawProviderResponse: providerResponse,
    includeRawProviderResponse: true,
  })
}

export function normalizeAzureDocumentIntelligenceResponse(providerResponse, processingTimeMs) {
  const pages = (providerResponse?.analyzeResult?.pages ?? []).map((page) => ({
    pageNumber: page.pageNumber,
    lines: (page.lines ?? []).map((line) => ({
      text: line.content,
      confidence: null,
      boundingBox: polygonToBoundingBox(line.polygon),
      words: (line.words ?? []).map((word) => ({
        text: word.content,
        confidence: word.confidence,
        boundingBox: polygonToBoundingBox(word.polygon),
      })),
    })),
  }))

  return normalizeOcrResponse({
    providerName: 'azure-document-intelligence',
    pages,
    processingTimeMs,
    rawProviderResponse: providerResponse,
    includeRawProviderResponse: true,
  })
}

export function normalizeLocalOcrResponse(providerResponse, processingTimeMs) {
  return normalizeOcrResponse({
    providerName: 'local-trocr',
    pages: providerResponse?.pages ?? [],
    warnings: providerResponse?.warnings ?? [],
    processingTimeMs,
    rawProviderResponse: providerResponse,
    includeRawProviderResponse: false,
  })
}
