import { readFile } from 'node:fs/promises'
import path from 'node:path'
import * as XLSX from '@e965/xlsx'
import { parseCoordinateCandidate } from './coordinateCandidateParser.js'
import { getSupportedUploadType } from '../utils/uploadFileTypes.js'

const pointNameHeaders = new Set([
  'id',
  'name',
  'point',
  'point id',
  'point identifier',
  'point name',
  'point no',
  'point number',
  'nom du point',
  'numero du point',
  'matricule',
  'matricule du point',
  'station',
  'station name',
])

const coordinateHeaders = {
  x: new Set(['x', 'x m', 'x abscisse', 'x coord', 'x coordinate', 'axe x', 'abscisse x', 'coord x', 'coordonnee x', 'abscisse', 'easting', 'east']),
  y: new Set(['y', 'y m', 'y ordonnee', 'y coord', 'y coordinate', 'axe y', 'ordonnee y', 'coord y', 'coordonnee y', 'ordonnee', 'northing', 'north']),
  z: new Set(['z', 'z m', 'z altitude', 'z coord', 'z coordinate', 'axe z', 'altitude z', 'coord z', 'coordonnee z', 'altitude', 'elevation', 'height']),
}

function normalizeHeader(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function createCell(sheet, rowIndex, columnIndex) {
  const address = XLSX.utils.encode_cell({ r: rowIndex, c: columnIndex })
  const cell = sheet[address]
  const rawValue = cell?.v ?? null
  const displayValue = cell?.w ?? (rawValue === null ? '' : String(rawValue))

  return {
    columnIndex: columnIndex + 1,
    column: XLSX.utils.encode_col(columnIndex),
    value: rawValue,
    displayValue: String(displayValue),
    formula: cell?.f ?? null,
    type: cell?.t ?? null,
    numberFormat: cell?.z ?? null,
  }
}

function findHeaderRow(rows) {
  for (const row of rows.slice(0, 30)) {
    const columnCandidates = { pointName: [], x: [], y: [], z: [] }

    row.cells.forEach((cell) => {
      const label = normalizeHeader(cell.displayValue)
      if (pointNameHeaders.has(label)) {
        columnCandidates.pointName.push({ columnIndex: cell.columnIndex, column: cell.column, label: cell.displayValue })
      }

      Object.entries(coordinateHeaders).forEach(([axis, aliases]) => {
        if (aliases.has(label)) {
          columnCandidates[axis].push({ columnIndex: cell.columnIndex, column: cell.column, label: cell.displayValue })
        }
      })
    })

    if (Object.values(columnCandidates).some((candidates) => candidates.length)) {
      return { rowNumber: row.rowNumber, columnCandidates }
    }
  }

  return { rowNumber: null, columnCandidates: { pointName: [], x: [], y: [], z: [] } }
}

export async function readExcelDocument(filePath) {
  const extension = path.extname(filePath).toLowerCase()
  if (!['.xlsx', '.xls'].includes(extension) || !getSupportedUploadType(filePath)) {
    throw new TypeError('The Excel reader supports XLSX and XLS files only.')
  }

  const workbook = XLSX.read(await readFile(filePath), {
    cellDates: false,
    cellNF: true,
    cellText: true,
    raw: true,
    type: 'buffer',
  })

  const sheets = workbook.SheetNames.map((name) => {
    const worksheet = workbook.Sheets[name]
    const range = worksheet['!ref'] ? XLSX.utils.decode_range(worksheet['!ref']) : null
    const rows = []

    if (range) {
      for (let rowIndex = range.s.r; rowIndex <= range.e.r; rowIndex += 1) {
        const cells = []
        for (let columnIndex = range.s.c; columnIndex <= range.e.c; columnIndex += 1) {
          cells.push(createCell(worksheet, rowIndex, columnIndex))
        }
        rows.push({ rowNumber: rowIndex + 1, cells })
      }
    }

    const { rowNumber: headerRow, columnCandidates } = findHeaderRow(rows)
    const dataRows = rows.filter((row) => headerRow === null || row.rowNumber > headerRow)
    const records = dataRows
      .map((row) => {
        const originalText = row.cells.map((cell) => cell.displayValue).join('\t')
        return parseCoordinateCandidate(originalText, {
          sourceRow: row.rowNumber,
          sourceSheet: name,
        })
      })
      .filter(Boolean)
    const warnings = []

    if (!records.length) warnings.push('No coordinate-like rows were identified in this sheet.')
    if (headerRow === null) {
      warnings.push('No recognizable header row was found; coordinate mapping remains unconfirmed.')
    } else if (!columnCandidates.x.length || !columnCandidates.y.length) {
      warnings.push('Coordinate columns were not fully identified; coordinate mapping remains unconfirmed.')
    }

    return {
      name,
      rowCount: rows.length,
      headerRow,
      columnCandidates,
      rows,
      records,
      warnings,
    }
  })

  return {
    documentType: 'spreadsheet',
    format: extension.slice(1),
    sheets,
    records: sheets.flatMap((sheet) => sheet.records),
    warnings: sheets.flatMap((sheet) => sheet.warnings.map((warning) => `${sheet.name}: ${warning}`)),
    requiresOcr: false,
    status: 'reading_complete',
  }
}
