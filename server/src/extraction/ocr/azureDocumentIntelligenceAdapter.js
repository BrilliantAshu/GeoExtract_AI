import { createProviderPlaceholder } from './providerPlaceholder.js'

export function createAzureDocumentIntelligenceAdapter(environment = process.env) {
  const endpoint = environment.AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT?.trim() ?? ''
  const key = environment.AZURE_DOCUMENT_INTELLIGENCE_KEY?.trim() ?? ''
  let endpointIsValid = false

  try {
    endpointIsValid = new URL(endpoint).protocol === 'https:'
  } catch {
    endpointIsValid = false
  }

  return createProviderPlaceholder({
    providerName: 'azure-document-intelligence',
    configurationReady: endpointIsValid && Boolean(key),
    missingConfiguration: 'Set a valid HTTPS AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT and AZURE_DOCUMENT_INTELLIGENCE_KEY before configuring Azure Document Intelligence.',
    external: true,
    environment,
  })
}
