import { createAzureDocumentIntelligenceAdapter } from './azureDocumentIntelligenceAdapter.js'
import { createGoogleCloudVisionAdapter } from './googleCloudVisionAdapter.js'
import { createLocalOcrAdapter } from './localOcrAdapter.js'

export function createOcrProviderRegistry(environment = process.env) {
  const providers = [
    createGoogleCloudVisionAdapter(environment),
    createAzureDocumentIntelligenceAdapter(environment),
    createLocalOcrAdapter(environment),
  ]

  return {
    providers,
    get(providerName) {
      return providers.find((provider) => provider.providerName === providerName) ?? null
    },
  }
}
