import { readFile } from 'node:fs/promises'
import { PDFParse } from 'pdf-parse'
import { parseCoordinateCandidate } from './coordinateCandidateParser.js'
import { getSupportedUploadType } from '../utils/uploadFileTypes.js'

export async function readPdfDocument(filePath) {
  if (!filePath.toLowerCase().endsWith('.pdf') || !getSupportedUploadType(filePath)) {
    throw new TypeError('The PDF reader supports PDF files only.')
  }

  const parser = new PDFParse({ data: await readFile(filePath) })

  try {
    const result = await parser.getText()
    const pages = result.pages.map((page) => ({
      pageNumber: page.num,
      text: page.text,
      requiresOcr: page.text.trim().length === 0,
    }))
    const hasEmbeddedText = pages.some((page) => page.text.trim().length > 0)
    const pagesRequiringOcr = pages.filter((page) => page.requiresOcr)
    const requiresOcr = pagesRequiringOcr.length > 0
    const records = pages.flatMap((page) => page.text.split(/\r?\n/u)
      .map((line, index) => parseCoordinateCandidate(line, {
        sourcePage: page.pageNumber,
        sourceRow: index + 1,
      }))
      .filter(Boolean))
    const warnings = []

    if (!hasEmbeddedText) {
      warnings.push('No embedded text was found; OCR is required.')
    } else if (requiresOcr) {
      const pageNumbers = pagesRequiringOcr.map((page) => page.pageNumber).join(', ')
      warnings.push(`No embedded text was found on page(s) ${pageNumbers}; OCR is required for those pages.`)
    } else if (!records.length) {
      warnings.push('No coordinate-like rows were identified in the PDF text.')
    }

    return {
      documentType: 'pdf',
      format: 'pdf',
      pageCount: pages.length,
      pages,
      records,
      requiresOcr,
      ocr: { status: requiresOcr ? 'provider_not_configured' : 'not_required_for_text_layer' },
      warnings,
      status: requiresOcr ? 'ocr_required' : 'reading_complete',
    }
  } finally {
    await parser.destroy()
  }
}
