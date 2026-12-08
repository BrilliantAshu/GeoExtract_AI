import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { getSupportedUploadType, hasValidFileSignature } from '../utils/uploadFileTypes.js'
import { preprocessImage } from './imagePreprocessor.js'

const imageExtensions = new Set(['.jpg', '.jpeg', '.png'])

export async function prepareImageForOcr(filePath, options = {}) {
  const extension = path.extname(filePath).toLowerCase()
  const fileType = getSupportedUploadType(filePath)
  if (!imageExtensions.has(extension) || !fileType) {
    throw new TypeError('The image reader supports JPG, JPEG and PNG files only.')
  }

  const data = await readFile(filePath)
  if (!hasValidFileSignature(data.subarray(0, 8), filePath)) {
    throw new TypeError('Image content does not match its file type.')
  }

  const processed = await preprocessImage(data, options)
  return {
    ...processed,
    originalMimeType: fileType.mimeType,
    originalSize: data.length,
    size: processed.data.length,
  }
}

export async function readImageDocument(filePath) {
  const preparedImage = await prepareImageForOcr(filePath)

  return {
    documentType: 'image',
    format: path.extname(filePath).slice(1).toLowerCase(),
    image: {
      mimeType: preparedImage.mimeType,
      size: preparedImage.size,
      width: preparedImage.processed.width,
      height: preparedImage.processed.height,
      sourceSha256: preparedImage.source.sha256,
      orientationCorrected: preparedImage.processed.orientationCorrected,
    },
    preprocessing: {
      status: 'prepared',
      warnings: preparedImage.processed.warnings,
    },
    records: [],
    requiresOcr: true,
    ocr: { status: 'provider_not_configured' },
    warnings: ['No OCR provider is configured; no text or handwriting was recognized.'],
    status: 'ocr_required',
  }
}
