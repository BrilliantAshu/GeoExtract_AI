import path from 'node:path'

export const MAX_UPLOAD_FILE_SIZE = 25 * 1024 * 1024
export const MAX_UPLOAD_FILES = 5

const supportedTypes = {
  '.pdf': { mimeType: 'application/pdf', label: 'PDF document' },
  '.xlsx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    label: 'Excel workbook',
  },
  '.xls': { mimeType: 'application/vnd.ms-excel', label: 'Excel workbook' },
  '.jpg': { mimeType: 'image/jpeg', label: 'JPEG image' },
  '.jpeg': { mimeType: 'image/jpeg', label: 'JPEG image' },
  '.png': { mimeType: 'image/png', label: 'PNG image' },
}

export function getSupportedUploadType(originalName) {
  return supportedTypes[path.extname(originalName).toLowerCase()] ?? null
}

export function isSupportedUpload(originalName, mimeType) {
  const fileType = getSupportedUploadType(originalName)
  return Boolean(fileType && fileType.mimeType === mimeType)
}

export function hasValidFileSignature(buffer, originalName) {
  const extension = path.extname(originalName).toLowerCase()

  if (extension === '.pdf') return buffer.subarray(0, 5).toString('ascii') === '%PDF-'
  if (extension === '.png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  if (extension === '.jpg' || extension === '.jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  }
  if (extension === '.xls') {
    return buffer.subarray(0, 8).equals(Buffer.from([208, 207, 17, 224, 161, 177, 26, 225]))
  }
  if (extension === '.xlsx') {
    return buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))
  }

  return false
}
