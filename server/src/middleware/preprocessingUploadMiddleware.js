import path from 'node:path'
import multer from 'multer'
import { MAX_UPLOAD_FILE_SIZE, getSupportedUploadType } from '../utils/uploadFileTypes.js'

const imageExtensions = new Set(['.jpg', '.jpeg', '.png'])

function uploadError(code, message, statusCode) {
  const error = new Error(message)
  error.code = code
  error.statusCode = statusCode
  return error
}

export function createPreprocessingUploadMiddleware() {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_UPLOAD_FILE_SIZE,
      files: 1,
      parts: 7,
    },
    fileFilter(request, file, callback) {
      const extension = path.extname(file.originalname).toLowerCase()
      const fileType = getSupportedUploadType(file.originalname)
      if (!imageExtensions.has(extension) || !fileType || file.mimetype !== fileType.mimeType) {
        callback(uploadError(
          'UNSUPPORTED_FILE_TYPE',
          'Only JPG, JPEG and PNG images with matching MIME types can be processed.',
          415,
        ))
        return
      }
      callback(null, true)
    },
  })

  return upload.single('file')
}
