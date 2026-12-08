const pointNamePattern = /(^|[^A-Za-z0-9])([A-Za-z][A-Za-z_-]*\d+[A-Za-z0-9_-]*)(?=$|[^A-Za-z0-9])/u
const numericValuePattern = /(?<![A-Za-z0-9_])[-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?![A-Za-z0-9_])/g
const allowedValueFields = new Set(['value1', 'value2', 'value3'])
const coordinateMappingWarning = 'Coordinate order is unconfirmed; X, Y and Z have not been assigned.'

export function parseCoordinateCandidate(originalText, source = {}) {
  const text = String(originalText ?? '')
  let remainder = text.trim()
  let sequenceNumber = null

  const sequenceMatch = remainder.match(/^(\d+)\s*[.)](?=\s|$)\s*/u)
  if (sequenceMatch) {
    sequenceNumber = sequenceMatch[1]
    remainder = remainder.slice(sequenceMatch[0].length)
  }

  const pointNameMatch = remainder.match(pointNamePattern)
  let pointName = null
  if (pointNameMatch) {
    pointName = pointNameMatch[2]
    const pointNameStart = pointNameMatch.index + pointNameMatch[1].length
    remainder = `${remainder.slice(0, pointNameStart)}${remainder.slice(pointNameStart + pointName.length)}`
  }

  const values = remainder.match(numericValuePattern) ?? []
  if (!pointName && sequenceNumber === null && values.length < 2) return null

  const record = {
    id: `${source.sourceSheet ?? 'document'}:${source.sourcePage ?? 0}:${source.sourceRow ?? 0}`,
    sequenceNumber,
    pointName,
    value1: values[0] ?? null,
    value2: values[1] ?? null,
    value3: values[2] ?? null,
    coordinateMappingStatus: 'unconfirmed',
    confidence: null,
    sourcePage: source.sourcePage ?? null,
    sourceRow: source.sourceRow ?? null,
    sourceSheet: source.sourceSheet ?? null,
    originalText: text,
    warnings: [coordinateMappingWarning],
  }

  if (!pointName) record.warnings.push('Point name was not identified.')
  if (values.length < 2) record.warnings.push('Fewer than two coordinate values were found.')
  if (values.length > 3) {
    record.unmappedValues = values.slice(3)
    record.warnings.push('Additional numeric values were retained but not assigned to coordinate fields.')
  }

  return record
}

export function confirmCoordinateMapping(record, mapping) {
  if (!mapping || !allowedValueFields.has(mapping.x) || !allowedValueFields.has(mapping.y)) {
    throw new TypeError('A confirmed mapping must identify value fields for both X and Y.')
  }

  const mappedFields = [mapping.x, mapping.y, mapping.z].filter(Boolean)
  if (mappedFields.some((field) => !allowedValueFields.has(field)) || new Set(mappedFields).size !== mappedFields.length) {
    throw new TypeError('Coordinate mappings must use distinct value1, value2 or value3 fields.')
  }

  const { x, y, z, ...unmappedRecord } = record
  const confirmedRecord = {
    ...unmappedRecord,
    coordinateMappingStatus: 'confirmed',
    x: record[mapping.x],
    y: record[mapping.y],
    warnings: record.warnings.filter((warning) => warning !== coordinateMappingWarning),
  }

  if (mapping.z) confirmedRecord.z = record[mapping.z]
  return confirmedRecord
}
