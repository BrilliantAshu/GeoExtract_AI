import path from 'node:path'
import { readExcelDocument } from './excelReader.js'
import { readImageDocument } from './imageReader.js'
import { readPdfDocument } from './pdfReader.js'
import { getSupportedUploadType } from '../utils/uploadFileTypes.js'

export async function readDocument(filePath) {
  const fileType = getSupportedUploadType(filePath)
  if (!fileType) throw new TypeError('This document format is not supported by the document readers.')

  const extension = path.extname(filePath).toLowerCase()
  if (extension === '.pdf') return readPdfDocument(filePath)
  if (extension === '.xlsx' || extension === '.xls') return readExcelDocument(filePath)
  return readImageDocument(filePath)
}
