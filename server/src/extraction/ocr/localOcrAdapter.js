import { createProviderPlaceholder } from './providerPlaceholder.js'

export function createLocalOcrAdapter(environment = process.env) {
  const modelPathConfigured = Boolean(environment.LOCAL_OCR_MODEL_PATH?.trim())
  const lineDetectorConfigured = Boolean(environment.LOCAL_OCR_LINE_DETECTOR_PATH?.trim())

  return createProviderPlaceholder({
    providerName: 'local-trocr',
    configurationReady: modelPathConfigured && lineDetectorConfigured,
    missingConfiguration: 'Set LOCAL_OCR_MODEL_PATH and LOCAL_OCR_LINE_DETECTOR_PATH before configuring local OCR.',
    environment,
  })
}
