import { assertExternalProcessingConsent, assertRecognitionInput, OcrProviderError } from './ocrProvider.js'

export function createProviderPlaceholder({
  providerName,
  configurationReady,
  missingConfiguration,
  external = false,
  environment = process.env,
}) {
  return {
    providerName,
    configured: configurationReady,
    implemented: false,
    async recognizeDocument(input, { consent = false } = {}) {
      assertRecognitionInput(input)
      if (external) assertExternalProcessingConsent(consent, environment)
      if (!configurationReady) {
        throw new OcrProviderError('OCR_PROVIDER_NOT_CONFIGURED', missingConfiguration)
      }

      throw new OcrProviderError(
        'OCR_PROVIDER_NOT_IMPLEMENTED',
        `${providerName} is a placeholder; no OCR request was sent.`,
      )
    },
  }
}
