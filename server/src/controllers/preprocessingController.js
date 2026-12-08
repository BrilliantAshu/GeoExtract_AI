import { hasValidFileSignature } from '../utils/uploadFileTypes.js'
import {
  DEFAULT_IMAGE_PREPROCESSING_OPTIONS,
  prepareDocumentImage,
} from '../extraction/imagePreprocessor.js'

const numericSettings = ['maxWidth', 'maxHeight', 'brightness', 'contrast']

function parseSettings(body) {
  const settings = { ...DEFAULT_IMAGE_PREPROCESSING_OPTIONS }

  for (const key of numericSettings) {
    if (body[key] !== undefined) settings[key] = Number(body[key])
  }

  for (const key of ['grayscale', 'denoise']) {
    if (body[key] === undefined) continue
    if (body[key] !== 'true' && body[key] !== 'false') {
      throw Object.assign(new TypeError(`${key} must be true or false.`), { statusCode: 400 })
    }
    settings[key] = body[key] === 'true'
  }

  return settings
}

function getTransformations(result, settings) {
  const transformations = []
  if (result.processed.orientationCorrected) transformations.push('EXIF orientation correction')
  if (result.processed.scaleX < 1 || result.processed.scaleY < 1) {
    transformations.push(`Proportional downscale (maximum ${settings.maxWidth} x ${settings.maxHeight} px)`)
  }
  if (settings.grayscale) transformations.push('Grayscale')
  if (settings.brightness !== 1 || settings.contrast !== 1) {
    transformations.push(`Brightness ${settings.brightness}; contrast ${settings.contrast}`)
  }
  if (settings.denoise) transformations.push('Median denoising (3 x 3)')
  return transformations
}

function toImageData(buffer) {
  return buffer.toString('base64')
}

function sendError(response, status, code, message) {
  response.status(status).json({
    success: false,
    data: null,
    error: { code, message },
  })
}

export function createPreprocessingController() {
  return async function preprocessUploadedImage(request, response, next) {
    const file = request.file
    if (!file) {
      sendError(response, 400, 'NO_IMAGE', 'Select a JPG or PNG image to inspect.')
      return
    }

    if (!hasValidFileSignature(file.buffer.subarray(0, 8), file.originalname)) {
      sendError(response, 415, 'INVALID_FILE_CONTENT', 'The image content does not match its file type.')
      return
    }

    let settings
    try {
      settings = parseSettings(request.body)
    } catch (error) {
      sendError(response, error.statusCode ?? 400, 'INVALID_PROCESSING_SETTINGS', error.message)
      return
    }

    try {
      const result = await prepareDocumentImage(file.buffer, settings)
      response.json({
        success: true,
        data: {
          source: result.source,
          processed: result.processed,
          settings,
          transformations: getTransformations(result, settings),
          enhancedImage: {
            mimeType: result.mimeType,
            data: toImageData(result.data),
          },
          regions: result.regions,
          lines: result.lines.map((line) => ({
            ...line,
            data: toImageData(line.data),
          })),
          lowConfidenceCandidates: result.lowConfidenceCandidates.map((candidate) => ({
            ...candidate,
            data: toImageData(candidate.data),
          })),
          rows: result.rows.map((row) => ({
            ...row,
            data: toImageData(row.data),
          })),
          structuralRules: result.structuralRules.map((rule) => ({
            ...rule,
            data: toImageData(rule.data),
          })),
          possibleTables: result.possibleTables,
          diagnostics: result.diagnostics,
          warnings: result.warnings,
        },
        error: null,
      })
    } catch (error) {
      if (error.code === 'UNSUPPORTED_IMAGE_FORMAT') {
        sendError(response, 415, error.code, error.message)
        return
      }
      if (error instanceof RangeError || error instanceof TypeError) {
        sendError(response, 400, 'INVALID_PROCESSING_SETTINGS', error.message)
        return
      }
      if (error.code === 'IMAGE_PROCESSING_FAILED' || error.code === 'INVALID_IMAGE_DIMENSIONS') {
        sendError(response, 422, error.code, error.message)
        return
      }
      next(error)
    }
  }
}
