import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { after, before, test } from 'node:test'
import * as XLSX from '@e965/xlsx'
import sharp from 'sharp'
import { confirmCoordinateMapping, parseCoordinateCandidate } from './coordinateCandidateParser.js'
import { readExcelDocument } from './excelReader.js'
import { readImageDocument, prepareImageForOcr } from './imageReader.js'
import { readPdfDocument } from './pdfReader.js'
import { createOcrService } from './ocrService.js'
import { createApp } from '../app.js'

let fixtureDirectory

function createPdf(pageTexts) {
  const objects = new Map([
    [1, '<< /Type /Catalog /Pages 2 0 R >>'],
    [2, `<< /Type /Pages /Kids [${pageTexts.map((_, index) => `${4 + index * 2} 0 R`).join(' ')}] /Count ${pageTexts.length} >>`],
    [3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'],
  ])

  pageTexts.forEach((text, index) => {
    const pageId = 4 + index * 2
    const contentId = pageId + 1
    const content = text
      ? `BT /F1 12 Tf 72 720 Td (${text.replace(/([\\()])/gu, '\\$1')}) Tj ET`
      : '% image-only scanned page'

    objects.set(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`)
    objects.set(contentId, `<< /Length ${Buffer.byteLength(content, 'ascii')} >>\nstream\n${content}\nendstream`)
  })

  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  for (const [objectId, body] of [...objects.entries()].sort(([left], [right]) => left - right)) {
    offsets[objectId] = Buffer.byteLength(pdf, 'ascii')
    pdf += `${objectId} 0 obj\n${body}\nendobj\n`
  }

  const crossReferenceOffset = Buffer.byteLength(pdf, 'ascii')
  pdf += `xref\n0 ${objects.size + 1}\n0000000000 65535 f \n`
  for (let objectId = 1; objectId <= objects.size; objectId += 1) {
    pdf += `${String(offsets[objectId]).padStart(10, '0')} 00000 n \n`
  }
  pdf += `trailer\n<< /Size ${objects.size + 1} /Root 1 0 R >>\nstartxref\n${crossReferenceOffset}\n%%EOF\n`
  return Buffer.from(pdf, 'ascii')
}

async function createWorkbook(extension) {
  const workbook = XLSX.utils.book_new()
  const surveySheet = XLSX.utils.aoa_to_sheet([
    ['Survey coordinates'],
    ['Point', 'Y Ordonnée', 'X Abscisse', 'Z Altitude'],
    ['P1', '459526.055500', '536884.090200', null],
    ['B2', 459526.2, 536884.1, 0],
  ])
  surveySheet.D4.z = '0.00000'
  const controlSheet = XLSX.utils.aoa_to_sheet([
    ['Point Name', 'Easting', 'Northing'],
    ['ST-01', '100.0100', '200.0200'],
  ])
  XLSX.utils.book_append_sheet(workbook, surveySheet, 'Survey')
  XLSX.utils.book_append_sheet(workbook, controlSheet, 'Control')

  const filePath = path.join(fixtureDirectory, `survey.${extension}`)
  await writeFile(filePath, XLSX.write(workbook, { bookType: extension, type: 'buffer' }))
  return filePath
}

before(async () => {
  fixtureDirectory = await mkdtemp(path.join(tmpdir(), 'geoextract-reader-tests-'))
})

after(async () => {
  if (fixtureDirectory) await rm(fixtureDirectory, { recursive: true, force: true })
})

test('recognizes point names with varied prefixes without hardcoding P or B', () => {
  for (const pointName of ['P1', 'P2', 'B1', 'B2', 'ST-003', 'CP_04A']) {
    const record = parseCoordinateCandidate(`${pointName} 1.000 2.000`, { sourceRow: 1 })
    assert.equal(record.pointName, pointName)
    assert.equal(record.coordinateMappingStatus, 'unconfirmed')
  }
})

test('keeps leading sequence numbers separate from point names', () => {
  const record = parseCoordinateCandidate('1) P2 1.2300 2.3400 3.4500', { sourceRow: 8 })
  const dotSequence = parseCoordinateCandidate('2. B3 11.20 22.30', { sourceRow: 9 })

  assert.equal(record.sequenceNumber, '1')
  assert.equal(record.pointName, 'P2')
  assert.deepEqual([record.value1, record.value2, record.value3], ['1.2300', '2.3400', '3.4500'])
  assert.equal(dotSequence.sequenceNumber, '2')
  assert.equal(dotSequence.pointName, 'B3')
})

test('preserves two and three coordinate values without assigning X or Y', () => {
  const twoDimensional = parseCoordinateCandidate('B1 536884.090200 459526.055500')
  const threeDimensional = parseCoordinateCandidate('B2 1.2000 2.30000 3.400000')

  assert.deepEqual([twoDimensional.value1, twoDimensional.value2, twoDimensional.value3], [
    '536884.090200',
    '459526.055500',
    null,
  ])
  assert.equal(Object.hasOwn(twoDimensional, 'x'), false)
  assert.equal(Object.hasOwn(twoDimensional, 'y'), false)
  assert.equal(threeDimensional.value3, '3.400000')
})

test('keeps missing values and uncertain point names visible in warnings', () => {
  const namedButIncomplete = parseCoordinateCandidate('P9 123.4500')
  const sequenceOnly = parseCoordinateCandidate('7) 123.4500 678.9000')

  assert.equal(namedButIncomplete.value2, null)
  assert.ok(namedButIncomplete.warnings.some((warning) => warning.includes('Fewer than two')))
  assert.equal(sequenceOnly.sequenceNumber, '7')
  assert.equal(sequenceOnly.pointName, null)
  assert.ok(sequenceOnly.warnings.some((warning) => warning.includes('Point name')))
})

test('applies axes only after an explicit valid mapping', () => {
  const candidate = parseCoordinateCandidate('P1 459526.055500 536884.090200')
  const confirmed = confirmCoordinateMapping(candidate, { x: 'value2', y: 'value1' })

  assert.equal(confirmed.x, '536884.090200')
  assert.equal(confirmed.y, '459526.055500')
  assert.equal(confirmed.coordinateMappingStatus, 'confirmed')
  assert.ok(!confirmed.warnings.some((warning) => warning.includes('Coordinate order is unconfirmed')))
  assert.throws(() => confirmCoordinateMapping(candidate, { x: 'value1', y: 'value1' }), /distinct/)
})

for (const extension of ['xlsx', 'xls']) {
  test(`reads ${extension.toUpperCase()} worksheets, rows, precision, and potential columns`, async () => {
    const filePath = await createWorkbook(extension)
    const document = await readExcelDocument(filePath)
    const survey = document.sheets[0]
    const record = survey.records[0]
    const numericCell = survey.rows[3].cells[3]

    assert.equal(document.format, extension)
    assert.deepEqual(document.sheets.map((sheet) => sheet.name), ['Survey', 'Control'])
    assert.equal(survey.rowCount, 4)
    assert.equal(survey.headerRow, 2)
    assert.equal(survey.columnCandidates.x[0].column, 'C')
    assert.equal(survey.columnCandidates.y[0].column, 'B')
    assert.equal(record.pointName, 'P1')
    assert.equal(record.value1, '459526.055500')
    assert.equal(record.value2, '536884.090200')
    assert.equal(record.coordinateMappingStatus, 'unconfirmed')
    assert.equal(Object.hasOwn(record, 'x'), false)
    assert.equal(numericCell.value, 0)
    assert.match(numericCell.displayValue, /0\.00000/u)
  })
}

test('extracts digital PDF text by page and identifies possible coordinate rows', async () => {
  const filePath = path.join(fixtureDirectory, 'digital.pdf')
  await writeFile(filePath, createPdf([
    'P1 536884.090200 459526.055500',
    '2) B2 1.2300 2.3400',
  ]))

  const document = await readPdfDocument(filePath)

  assert.equal(document.pageCount, 2)
  assert.ok(document.pages[0].text.includes('P1'))
  assert.equal(document.records[0].sourcePage, 1)
  assert.equal(document.records[1].sourcePage, 2)
  assert.equal(document.records[1].sequenceNumber, '2')
  assert.equal(document.requiresOcr, false)
})

test('flags image-only PDF pages for OCR without inventing text', async () => {
  const filePath = path.join(fixtureDirectory, 'scanned.pdf')
  await writeFile(filePath, createPdf(['']))

  const document = await readPdfDocument(filePath)

  assert.equal(document.pages.length, 1)
  assert.equal(document.pages[0].text.trim(), '')
  assert.equal(document.records.length, 0)
  assert.equal(document.requiresOcr, true)
  assert.equal(document.ocr.status, 'provider_not_configured')
})

test('flags individual pages without text in a mixed digital and scanned PDF', async () => {
  const filePath = path.join(fixtureDirectory, 'mixed.pdf')
  await writeFile(filePath, createPdf([
    '',
    'P2 12.300 45.600',
  ]))

  const document = await readPdfDocument(filePath)

  assert.equal(document.requiresOcr, true)
  assert.equal(document.pages[0].requiresOcr, true)
  assert.equal(document.pages[1].requiresOcr, false)
  assert.equal(document.records[0].sourcePage, 2)
})

test('prepares image bytes for OCR but does not claim text recognition', async () => {
  const filePath = path.join(fixtureDirectory, 'scan.png')
  const png = await sharp({
    create: { width: 40, height: 24, channels: 3, background: '#ffffff' },
  }).png().toBuffer()
  await writeFile(filePath, png)

  const prepared = await prepareImageForOcr(filePath)
  const document = await readImageDocument(filePath)
  const ocr = await createOcrService().recognizeDocument(prepared)

  assert.equal(prepared.mimeType, 'image/png')
  assert.deepEqual(prepared.originalData, png)
  assert.notEqual(prepared.data, prepared.originalData)
  assert.equal(prepared.source.width, 40)
  assert.equal(prepared.processed.width, 40)
  assert.equal(document.requiresOcr, true)
  assert.equal(document.records.length, 0)
  assert.equal(document.ocr.status, 'provider_not_configured')
  assert.equal(ocr.providerName, null)
  assert.equal(ocr.extractedText, '')
  assert.ok(ocr.warnings.some((warning) => warning.includes('No recognition was performed')))
})

test('accepts a replaceable OCR provider contract without bundling an OCR engine', async () => {
  const response = {
    extractedText: 'sample recognized text',
    pages: [{ pageNumber: 1, lines: [{ text: 'sample recognized text', confidence: 0.9, boundingBox: null, words: [] }] }],
    lines: [{ text: 'sample recognized text', confidence: 0.9, boundingBox: null, words: [], pageNumber: 1 }],
    words: [],
    boundingBoxes: [],
    confidence: 0.9,
    providerName: 'test-provider',
    processingTimeMs: 1,
    warnings: [],
  }
  const service = createOcrService({
    providerName: 'test-provider',
    configured: true,
    implemented: true,
    async recognizeDocument() {
      return response
    },
  })
  const result = await service.recognizeDocument({
    data: Buffer.from('synthetic image bytes'),
    mimeType: 'image/png',
  })

  assert.equal(service.available, true)
  assert.equal(result.extractedText, 'sample recognized text')
  assert.equal(result.lines[0].confidence, 0.9)
  const invalidProvider = createOcrService({
    providerName: 'broken-provider',
    configured: true,
    implemented: true,
    recognizeDocument: async () => ({ extractedText: 'only partial response' }),
  })
  await assert.rejects(invalidProvider.recognizeDocument({
    data: Buffer.from('synthetic image bytes'),
    mimeType: 'image/png',
  }), { code: 'INVALID_OCR_PROVIDER_RESPONSE' })
})

test('exposes document reading results through the private upload-read endpoint', async () => {
  const uploadId = 'c0d3d5ab-a2f4-4e4e-9f62-2df6dfb4d45a'
  await writeFile(path.join(fixtureDirectory, `${uploadId}.pdf`), createPdf([
    'P1 536884.090200 459526.055500',
  ]))

  const server = createServer(createApp({ uploadDirectory: fixtureDirectory }))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')

  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/uploads/${uploadId}/read`, {
      method: 'POST',
    })
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.success, true)
    assert.equal(body.data.id, uploadId)
    assert.equal(body.data.documentType, 'pdf')
    assert.equal(body.data.records[0].pointName, 'P1')
    assert.equal(body.data.records[0].coordinateMappingStatus, 'unconfirmed')
    assert.equal(Object.hasOwn(body.data.records[0], 'x'), false)
  } finally {
    server.close()
    await once(server, 'close')
  }
})
