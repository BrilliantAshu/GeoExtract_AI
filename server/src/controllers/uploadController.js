import { open, unlink } from 'node:fs/promises'
import path from 'node:path'
import { hasValidFileSignature } from '../utils/uploadFileTypes.js'

async function removeUploadedFiles(files) {
  await Promise.all(files.map(async (file) => {
    try {
      await unlink(file.path)
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  }))
}

async function readFileHeader(filePath) {
  const file = await open(filePath, 'r')
  try {
    const header = Buffer.alloc(8)
    const { bytesRead } = await file.read(header, 0, header.length, 0)
    return header.subarray(0, bytesRead)
  } finally {
    await file.close()
  }
}

function getDisplayName(originalName) {
  return path.basename(originalName.replace(/\\/g, '/'))
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .slice(0, 255)
}

export function createUploadController() {
  return async function uploadDocuments(request, response, next) {
    const files = request.files ?? []

    if (!files.length) {
      response.status(400).json({
        success: false,
        data: null,
        error: { code: 'NO_FILES', message: 'Select at least one file to upload.' },
      })
      return
    }

    try {
      const signatureResults = await Promise.all(files.map(async (file) => ({
        file,
        valid: hasValidFileSignature(await readFileHeader(file.path), file.originalname),
      })))
      const invalidFiles = signatureResults.filter((result) => !result.valid)

      if (invalidFiles.length) {
        await removeUploadedFiles(files)
        response.status(415).json({
          success: false,
          data: null,
          error: {
            code: 'INVALID_FILE_CONTENT',
            message: `The content of "${getDisplayName(invalidFiles[0].file.originalname)}" does not match its file type.`,
          },
        })
        return
      }

      response.status(201).json({
        success: true,
        data: {
          files: files.map((file) => ({
            id: path.basename(file.filename, path.extname(file.filename)),
            originalName: getDisplayName(file.originalname),
            size: file.size,
            mimeType: file.mimetype,
            status: 'awaiting_processing',
          })),
          message: 'Documents received and awaiting processing.',
        },
        error: null,
      })
    } catch (error) {
      try {
        await removeUploadedFiles(files)
      } catch (cleanupError) {
        next(cleanupError)
        return
      }
      next(error)
    }
  }
}
