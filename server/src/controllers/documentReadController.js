import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { readDocument } from '../extraction/documentReaderService.js'

const uploadIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu

function sendError(response, status, code, message) {
  response.status(status).json({
    success: false,
    data: null,
    error: { code, message },
  })
}

async function findStoredUpload(uploadDirectory, uploadId) {
  const normalizedId = uploadId.toLowerCase()
  const names = await readdir(uploadDirectory)
  const allowedNames = ['.pdf', '.xlsx', '.xls', '.jpg', '.jpeg', '.png']
    .map((extension) => `${normalizedId}${extension}`)
  const storedName = names.find((name) => allowedNames.includes(name))

  if (!storedName) return null

  const filePath = path.join(uploadDirectory, storedName)
  const fileStats = await stat(filePath)
  return fileStats.isFile() ? filePath : null
}

export function createDocumentReadController(uploadDirectory) {
  return async function readUploadedDocument(request, response, next) {
    const { id } = request.params
    if (!uploadIdPattern.test(id)) {
      sendError(response, 400, 'INVALID_UPLOAD_ID', 'The upload identifier is invalid.')
      return
    }

    let filePath
    try {
      filePath = await findStoredUpload(uploadDirectory, id)
    } catch (error) {
      if (error.code === 'ENOENT') {
        sendError(response, 404, 'UPLOAD_NOT_FOUND', 'The uploaded document could not be found.')
        return
      }
      next(error)
      return
    }

    if (!filePath) {
      sendError(response, 404, 'UPLOAD_NOT_FOUND', 'The uploaded document could not be found.')
      return
    }

    try {
      const document = await readDocument(filePath)
      response.json({
        success: true,
        data: { id: id.toLowerCase(), ...document },
        error: null,
      })
    } catch (error) {
      if (error.code === 'ENOENT') {
        sendError(response, 404, 'UPLOAD_NOT_FOUND', 'The uploaded document could not be found.')
        return
      }

      console.error('Document reading failed:', error)
      const readError = new Error('The uploaded document could not be read. Check that it is not damaged or password-protected.')
      readError.code = 'DOCUMENT_READ_FAILED'
      readError.statusCode = 422
      next(readError)
    }
  }
}
