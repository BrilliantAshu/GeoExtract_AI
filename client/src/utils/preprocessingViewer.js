import { validateUploadFile } from './uploadFileValidation.js'

export const PREPROCESSING_DEFAULTS = {
  maxWidth: 2400,
  maxHeight: 3200,
  brightness: 1,
  contrast: 1.08,
  grayscale: true,
  denoise: false,
}

export const PREPROCESSING_IMAGE_TYPES = new Set(['jpg', 'jpeg', 'png'])

export function validatePreprocessingImage(file) {
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (!PREPROCESSING_IMAGE_TYPES.has(extension)) {
    return 'The preprocessing viewer accepts JPEG and PNG images only.'
  }
  return validateUploadFile(file)
}

export function formatFileSize(size) {
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`
  return `${(size / (1024 * 1024)).toFixed(2)} MB`
}

export function formatBoundingBox(box) {
  return `left ${box.left}, top ${box.top}, width ${box.width}, height ${box.height}`
}

