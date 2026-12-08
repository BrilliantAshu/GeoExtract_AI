import assert from 'node:assert/strict'
import { File } from 'node:buffer'
import test from 'node:test'
import { MAX_UPLOAD_FILE_SIZE, validateUploadFile } from './uploadFileValidation.js'

test('accepts supported document formats with their matching MIME types', () => {
  const files = [
    new File(['%PDF-1.7'], 'survey.pdf', { type: 'application/pdf' }),
    new File(['PK\u0003\u0004'], 'survey.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    new File(['\u00d0\u00cf\u0011\u00e0'], 'survey.xls', { type: 'application/vnd.ms-excel' }),
    new File(['\u00ff\u00d8\u00ff'], 'survey.jpg', { type: 'image/jpeg' }),
    new File(['\u00ff\u00d8\u00ff'], 'survey.jpeg', { type: 'image/jpeg' }),
    new File(['\u0089PNG\r\n\u001a\n'], 'survey.png', { type: 'image/png' }),
  ]

  files.forEach((file) => assert.equal(validateUploadFile(file), ''))
})

test('rejects unsupported extensions and mismatched MIME types', () => {
  assert.match(validateUploadFile(new File(['coordinates'], 'survey.csv', { type: 'text/csv' })), /Unsupported file format/)
  assert.match(validateUploadFile(new File(['%PDF-'], 'survey.pdf', { type: 'image/png' })), /does not match/)
})

test('rejects empty and oversized files', () => {
  assert.match(validateUploadFile(new File([], 'empty.pdf', { type: 'application/pdf' })), /is empty/)
  const oversized = new File([new Uint8Array(MAX_UPLOAD_FILE_SIZE + 1)], 'large.pdf', { type: 'application/pdf' })
  assert.match(validateUploadFile(oversized), /25 MB per-file limit/)
})
