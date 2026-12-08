import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs'
import path from 'node:path'
import multer from 'multer'
import {
  isSupportedUpload,
  MAX_UPLOAD_FILE_SIZE,
  MAX_UPLOAD_FILES,
} from '../utils/uploadFileTypes.js'

function uploadError(code, message, statusCode) {
  const error = new Error(message)
  error.code = code
  error.statusCode = statusCode
  return error
}

export function createUploadMiddleware(uploadDirectory) {
  const storage = multer.diskStorage({
    destination(request, file, callback) {
      mkdir(uploadDirectory, { recursive: true }, (error) => callback(error, uploadDirectory))
    },
    filename(request, file, callback) {
      callback(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
    },
  })

  const upload = multer({
    storage,
    limits: {
      fileSize: MAX_UPLOAD_FILE_SIZE,
      files: MAX_UPLOAD_FILES,
      parts: MAX_UPLOAD_FILES,
    },
    fileFilter(request, file, callback) {
      if (!isSupportedUpload(file.originalname, file.mimetype)) {
        callback(uploadError(
          'UNSUPPORTED_FILE_TYPE',
          'This file type is not supported. Choose PDF, XLSX, XLS, JPG, JPEG or PNG.',
          415,
        ))
        return
      }
      callback(null, true)
    },
  })

  return upload.array('files', MAX_UPLOAD_FILES)
}
