export const MAX_UPLOAD_FILE_SIZE = 25 * 1024 * 1024
export const MAX_UPLOAD_FILES = 5

const supportedTypes = {
  pdf: { mimeType: 'application/pdf', label: 'PDF document' },
  xlsx: {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    label: 'Excel workbook',
  },
  xls: { mimeType: 'application/vnd.ms-excel', label: 'Excel workbook' },
  jpg: { mimeType: 'image/jpeg', label: 'JPEG image' },
  jpeg: { mimeType: 'image/jpeg', label: 'JPEG image' },
  png: { mimeType: 'image/png', label: 'PNG image' },
}

export const ACCEPTED_UPLOAD_TYPES = Object.entries(supportedTypes)
  .map(([extension, type]) => `.${extension},${type.mimeType}`)
  .join(',')

export function getUploadFileType(file) {
  return supportedTypes[file.name.split('.').pop()?.toLowerCase()] ?? null
}

export function validateUploadFile(file) {
  const fileType = getUploadFileType(file)

  if (!fileType) {
    return 'Unsupported file format. Choose PDF, XLSX, XLS, JPG, JPEG or PNG.'
  }

  if (file.type !== fileType.mimeType) {
    return `The file type for "${file.name}" does not match its extension.`
  }

  if (file.size === 0) {
    return `"${file.name}" is empty. Choose a file containing data.`
  }

  if (file.size > MAX_UPLOAD_FILE_SIZE) {
    return `"${file.name}" exceeds the 25 MB per-file limit.`
  }

  return ''
}
