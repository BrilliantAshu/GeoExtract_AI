import { createOcrProviderRegistry } from './ocr/ocrProviderRegistry.js'
import { OcrProviderError } from './ocr/ocrProvider.js'

function isNormalizedOcrResponse(response, providerName) {
  return response
    && typeof response.extractedText === 'string'
    && Array.isArray(response.pages)
    && Array.isArray(response.lines)
    && Array.isArray(response.words)
    && Array.isArray(response.boundingBoxes)
    && typeof response.providerName === 'string'
    && response.providerName === providerName
    && Number.isFinite(response.processingTimeMs)
    && Array.isArray(response.warnings)
}

export function createOcrService(provider = null) {
  if (provider !== null && typeof provider?.recognizeDocument !== 'function') {
    throw new TypeError('An OCR provider must expose a recognizeDocument(input) function.')
  }

  const providerName = provider?.providerName ?? null

  return {
    providerName,
    available: provider !== null && provider.configured === true && provider.implemented === true,
    async recognizeDocument(input, options = {}) {
      if (!provider) {
        return {
          extractedText: '',
          pages: [],
          lines: [],
          words: [],
          boundingBoxes: [],
          confidence: null,
          providerName: null,
          processingTimeMs: 0,
          warnings: ['No OCR provider was selected or configured. No recognition was performed.'],
        }
      }

      const response = await provider.recognizeDocument(input, options)
      if (!isNormalizedOcrResponse(response, providerName)) {
        throw new OcrProviderError(
          'INVALID_OCR_PROVIDER_RESPONSE',
          'The OCR provider did not return the required normalized response shape.',
        )
      }

      return response
    },
  }
}

export function createDefaultOcrProviderRegistry(environment = process.env) {
  return createOcrProviderRegistry(environment)
}
