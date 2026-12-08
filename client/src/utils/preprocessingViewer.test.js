import assert from 'node:assert/strict'
import { File } from 'node:buffer'
import test from 'node:test'
import {
  formatBoundingBox,
  formatFileSize,
  PREPROCESSING_DEFAULTS,
  validatePreprocessingImage,
} from './preprocessingViewer.js'

test('uses preprocessing defaults with denoising disabled', () => {
  assert.deepEqual(PREPROCESSING_DEFAULTS, {
    maxWidth: 2400,
    maxHeight: 3200,
    brightness: 1,
    contrast: 1.08,
    grayscale: true,
    denoise: false,
  })
})

test('formats original-source bounding boxes and upload sizes', () => {
  assert.equal(formatBoundingBox({ left: 12, top: 20, width: 160, height: 45 }), 'left 12, top 20, width 160, height 45')
  assert.equal(formatFileSize(2048), '2 KB')
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB')
})

test('rejects non-image formats, mismatched MIME types, and oversized preprocessing images', () => {
  const pdf = new File(['document'], 'survey.pdf', { type: 'application/pdf' })
  const mismatchedImage = new File(['image'], 'survey.png', { type: 'image/jpeg' })
  const oversizedImage = new File([new Uint8Array(25 * 1024 * 1024 + 1)], 'survey.jpg', { type: 'image/jpeg' })

  assert.match(validatePreprocessingImage(pdf), /JPEG and PNG/u)
  assert.match(validatePreprocessingImage(mismatchedImage), /does not match/u)
  assert.match(validatePreprocessingImage(oversizedImage), /25 MB per-file limit/u)
})
