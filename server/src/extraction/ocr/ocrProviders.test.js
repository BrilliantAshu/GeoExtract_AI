import assert from 'node:assert/strict'
import test from 'node:test'
import { createAzureDocumentIntelligenceAdapter } from './azureDocumentIntelligenceAdapter.js'
import { evaluateOcrResult } from './benchmarkMetrics.js'
import { createGoogleCloudVisionAdapter } from './googleCloudVisionAdapter.js'
import { createLocalOcrAdapter } from './localOcrAdapter.js'
import { normalizeAzureDocumentIntelligenceResponse, normalizeGoogleVisionResponse } from './normalizeProviderResponse.js'
import { normalizeOcrResponse } from './ocrProvider.js'
import { createOcrProviderRegistry } from './ocrProviderRegistry.js'
import { createOcrService } from '../ocrService.js'

const imageInput = { data: Buffer.from('synthetic image bytes'), mimeType: 'image/png' }

test('registry exposes three disabled providers with the common recognizeDocument method', () => {
  const registry = createOcrProviderRegistry({})

  assert.deepEqual(registry.providers.map((provider) => provider.providerName), [
    'google-cloud-vision',
    'azure-document-intelligence',
    'local-trocr',
  ])
  for (const provider of registry.providers) {
    assert.equal(typeof provider.recognizeDocument, 'function')
    assert.equal(provider.implemented, false)
    assert.equal(createOcrService(provider).available, false)
  }
})

test('external adapters require explicit environment configuration and document consent', async () => {
  const google = createGoogleCloudVisionAdapter({
    GOOGLE_APPLICATION_CREDENTIALS: 'C:\\private\\google-credentials.json',
    GOOGLE_CLOUD_PROJECT_ID: 'benchmark-project',
    OCR_EXTERNAL_PROCESSING_CONSENT: 'true',
  })
  const azure = createAzureDocumentIntelligenceAdapter({
    AZURE_DOCUMENT_INTELLIGENCE_ENDPOINT: 'https://example.cognitiveservices.azure.com',
    AZURE_DOCUMENT_INTELLIGENCE_KEY: 'synthetic-key',
    OCR_EXTERNAL_PROCESSING_CONSENT: 'true',
  })

  await assert.rejects(google.recognizeDocument(imageInput), {
    code: 'EXTERNAL_OCR_CONSENT_REQUIRED',
  })
  await assert.rejects(azure.recognizeDocument(imageInput, { consent: true }), {
    code: 'OCR_PROVIDER_NOT_IMPLEMENTED',
  })
})

test('external adapters fail closed when consent or credentials are absent', async () => {
  const google = createGoogleCloudVisionAdapter({})
  const azure = createAzureDocumentIntelligenceAdapter({})

  await assert.rejects(google.recognizeDocument(imageInput, { consent: true }), {
    code: 'EXTERNAL_OCR_CONSENT_REQUIRED',
  })
  await assert.rejects(azure.recognizeDocument(imageInput, { consent: true }), {
    code: 'EXTERNAL_OCR_CONSENT_REQUIRED',
  })
})

test('local placeholder accepts model paths but remains unavailable until implemented', async () => {
  const local = createLocalOcrAdapter({
    LOCAL_OCR_MODEL_PATH: 'models/trocr',
    LOCAL_OCR_LINE_DETECTOR_PATH: 'models/line-detector',
  })

  assert.equal(local.configured, true)
  assert.equal(createOcrService(local).available, false)
  await assert.rejects(local.recognizeDocument(imageInput), {
    code: 'OCR_PROVIDER_NOT_IMPLEMENTED',
  })
})

test('OCR service normalizes the no-provider case and enforces the response contract', async () => {
  const noProvider = await createOcrService().recognizeDocument(imageInput)
  assert.equal(noProvider.providerName, null)
  assert.deepEqual(noProvider.words, [])
  assert.ok(noProvider.warnings.length)

  const invalidProvider = {
    providerName: 'broken-provider',
    configured: true,
    implemented: true,
    async recognizeDocument() {
      return { extractedText: 'only partial response' }
    },
  }
  await assert.rejects(createOcrService(invalidProvider).recognizeDocument(imageInput), {
    code: 'INVALID_OCR_PROVIDER_RESPONSE',
  })
})

test('normalized provider responses include pages, lines, words, boxes, confidence and timing', () => {
  const response = normalizeOcrResponse({
    providerName: 'test-provider',
    pages: [{
      pageNumber: 2,
      lines: [{
        text: '1) P1 10.20 30.400',
        confidence: 0.9,
        boundingBox: [1, 2, 30, 12],
        words: [{ text: 'P1', confidence: 0.95, boundingBox: [8, 2, 12, 12] }],
      }],
    }],
    processingTimeMs: 42,
  })

  assert.equal(response.extractedText, '1) P1 10.20 30.400')
  assert.equal(response.pages[0].pageNumber, 2)
  assert.equal(response.lines[0].pageNumber, 2)
  assert.equal(response.words[0].text, 'P1')
  assert.equal(response.boundingBoxes.length, 2)
  assert.equal(response.confidence, 0.925)
  assert.equal(response.processingTimeMs, 42)
})

test('Google and Azure response mappers retain provider page structure and confidence', () => {
  const google = normalizeGoogleVisionResponse({
    fullTextAnnotation: {
      pages: [{
        blocks: [{
          paragraphs: [{
            confidence: 0.92,
            boundingBox: { vertices: [{ x: 1, y: 2 }, { x: 20, y: 2 }, { x: 20, y: 9 }, { x: 1, y: 9 }] },
            words: [{
              confidence: 0.95,
              boundingBox: { vertices: [{ x: 1, y: 2 }, { x: 5, y: 2 }, { x: 5, y: 9 }, { x: 1, y: 9 }] },
              symbols: [{ text: 'P' }, { text: '1' }],
            }],
          }],
        }],
      }],
    },
  }, 13)
  const azure = normalizeAzureDocumentIntelligenceResponse({
    analyzeResult: {
      pages: [{
        pageNumber: 3,
        lines: [{
          content: 'P1 10.2',
          polygon: [1, 2, 20, 2, 20, 9, 1, 9],
          words: [{ content: 'P1', confidence: 0.88, polygon: [1, 2, 5, 2, 5, 9, 1, 9] }],
        }],
      }],
    },
  }, 24)

  assert.equal(google.providerName, 'google-cloud-vision')
  assert.equal(google.extractedText, 'P1')
  assert.equal(google.words[0].confidence, 0.95)
  assert.deepEqual(google.words[0].boundingBox, [1, 2, 5, 9])
  assert.equal(azure.pages[0].pageNumber, 3)
  assert.equal(azure.lines[0].text, 'P1 10.2')
  assert.equal(azure.words[0].confidence, 0.88)
})

test('debug provider responses redact OCR text, image content, and credentials', () => {
  const response = normalizeOcrResponse({
    providerName: 'test-provider',
    pages: [{ lines: [{ text: 'private coordinates 1.20 3.40' }] }],
    rawProviderResponse: {
      text: 'private coordinates 1.20 3.40',
      apiKey: 'secret',
      nested: { content: 'private scan', requestId: 'safe-diagnostic-id' },
    },
    includeRawProviderResponse: true,
  })

  assert.deepEqual(response.rawProviderResponse, {
    nested: { requestId: 'safe-diagnostic-id' },
  })
})

test('benchmark metrics separate digits, point names, sequence labels and exact decimals', () => {
  const groundTruthRecords = [
    {
      recordId: 'line-1',
      originalText: '1) P1 10.200 30.400',
      sequenceNumber: '1',
      pointName: 'P1',
      coordinateValues: ['10.200', '30.400'],
    },
    {
      recordId: 'line-2',
      originalText: '2. B2 10.201 30.401',
      sequenceNumber: '2',
      pointName: 'B2',
      coordinateValues: ['10.201', '30.401'],
    },
  ]
  const exactMetrics = evaluateOcrResult({
    groundTruthRecords,
    recognizedRecords: groundTruthRecords,
    processingTimeMs: 137.5,
  })

  assert.equal(exactMetrics.characterAccuracy, 1)
  assert.equal(exactMetrics.digitAccuracy, 1)
  assert.equal(exactMetrics.pointNameAccuracy, 1)
  assert.equal(exactMetrics.sequenceNumberAccuracy, 1)
  assert.equal(exactMetrics.decimalPreservationAccuracy, 1)
  assert.equal(exactMetrics.exactCoordinateRecordAccuracy, 1)
  assert.equal(exactMetrics.processingTimeMs, 137.5)

  const damagedMetrics = evaluateOcrResult({
    groundTruthRecords,
    recognizedRecords: [{
      ...groundTruthRecords[0],
      originalText: '1) P1 10.20 30.400',
      coordinateValues: ['10.20', '30.400'],
    }],
  })

  assert.ok(damagedMetrics.digitAccuracy < 1)
  assert.equal(damagedMetrics.pointNameAccuracy, 0.5)
  assert.equal(damagedMetrics.sequenceNumberAccuracy, 0.5)
  assert.equal(damagedMetrics.decimalPreservationAccuracy, 0.25)
  assert.equal(damagedMetrics.exactCoordinateRecordAccuracy, 0)

  const wrongCoordinateDigit = evaluateOcrResult({
    groundTruthRecords,
    recognizedRecords: [
      {
        ...groundTruthRecords[0],
        originalText: '1) P1 10.201 30.400',
        coordinateValues: ['10.201', '30.400'],
      },
      groundTruthRecords[1],
    ],
  })

  assert.ok(wrongCoordinateDigit.digitAccuracy < 1)
  assert.equal(wrongCoordinateDigit.exactCoordinateRecordAccuracy, 0.5)

  const unexpectedRecord = evaluateOcrResult({
    groundTruthRecords: [groundTruthRecords[0]],
    recognizedRecords: [
      groundTruthRecords[0],
      {
        recordId: 'unexpected-line',
        originalText: '3) C3 10.202 30.402',
        sequenceNumber: '3',
        pointName: 'C3',
        coordinateValues: ['10.202', '30.402'],
      },
    ],
  })

  assert.ok(unexpectedRecord.characterAccuracy < 1)
  assert.ok(unexpectedRecord.digitAccuracy < 1)
  assert.equal(unexpectedRecord.exactCoordinateRecordAccuracy, 0.5)
})
