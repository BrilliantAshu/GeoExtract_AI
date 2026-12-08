import { createProviderPlaceholder } from './providerPlaceholder.js'

export function createGoogleCloudVisionAdapter(environment = process.env) {
  const credentialsConfigured = Boolean(environment.GOOGLE_APPLICATION_CREDENTIALS?.trim())
  const projectConfigured = Boolean(environment.GOOGLE_CLOUD_PROJECT_ID?.trim())

  return createProviderPlaceholder({
    providerName: 'google-cloud-vision',
    configurationReady: credentialsConfigured && projectConfigured,
    missingConfiguration: 'Set GOOGLE_APPLICATION_CREDENTIALS and GOOGLE_CLOUD_PROJECT_ID before configuring Google Cloud Vision.',
    external: true,
    environment,
  })
}
