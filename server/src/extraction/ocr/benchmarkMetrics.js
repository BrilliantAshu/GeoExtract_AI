function editDistance(left, right) {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index)

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    let diagonal = previous[0]
    previous[0] = leftIndex

    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const previousAbove = previous[rightIndex]
      previous[rightIndex] = Math.min(
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + 1,
        diagonal + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1),
      )
      diagonal = previousAbove
    }
  }

  return previous[right.length]
}

function accuracy(correct, total) {
  return total ? correct / total : null
}

function normalizeText(value) {
  return typeof value === 'string' ? value : ''
}

function sameValues(expected = [], actual = []) {
  return expected.length === actual.length
    && expected.every((value, index) => String(value) === String(actual[index]))
}

export function evaluateOcrResult({
  groundTruthRecords,
  recognizedRecords,
  processingTimeMs,
}) {
  if (!Array.isArray(groundTruthRecords) || !Array.isArray(recognizedRecords)) {
    throw new TypeError('Ground-truth and recognized records must be arrays.')
  }

  const actualById = new Map(recognizedRecords.map((record) => [record.recordId, record]))
  const expectedRecordIds = new Set(groundTruthRecords.map((record) => record.recordId))
  let totalCharacters = 0
  let characterErrors = 0
  let totalDigits = 0
  let digitErrors = 0
  let decimalValueCount = 0
  let decimalValueMatches = 0
  let pointNameCount = 0
  let pointNameMatches = 0
  let sequenceNumberCount = 0
  let sequenceNumberMatches = 0
  let coordinateRecordCount = 0
  let recognizedCoordinateRecordCount = 0
  let exactCoordinateRecordMatches = 0

  for (const expected of groundTruthRecords) {
    const actual = actualById.get(expected.recordId)
    const expectedText = normalizeText(expected.originalText)
    const actualText = normalizeText(actual?.originalText)

    totalCharacters += expectedText.length
    characterErrors += editDistance(expectedText, actualText)

    const expectedDigits = expectedText.replace(/\D/gu, '')
    const actualDigits = actualText.replace(/\D/gu, '')
    totalDigits += expectedDigits.length
    digitErrors += editDistance(expectedDigits, actualDigits)

    if (expected.pointName !== null && expected.pointName !== undefined) {
      pointNameCount += 1
      if (expected.pointName === actual?.pointName) pointNameMatches += 1
    }

    if (expected.sequenceNumber !== null && expected.sequenceNumber !== undefined) {
      sequenceNumberCount += 1
      if (expected.sequenceNumber === actual?.sequenceNumber) sequenceNumberMatches += 1
    }

    const expectedValues = expected.coordinateValues ?? []
    const actualValues = actual?.coordinateValues ?? []
    expectedValues.forEach((value, index) => {
      if (typeof value === 'string' && /[.,]\d/u.test(value)) {
        decimalValueCount += 1
        if (value === actualValues[index]) decimalValueMatches += 1
      }
    })

    if (expectedValues.length > 0) {
      coordinateRecordCount += 1
      const exactRecord = Boolean(actual)
        && expected.pointName === actual.pointName
        && expected.sequenceNumber === actual.sequenceNumber
        && sameValues(expectedValues, actual.coordinateValues ?? [])
      if (exactRecord) exactCoordinateRecordMatches += 1
    }
  }

  for (const actual of recognizedRecords) {
    if (!expectedRecordIds.has(actual.recordId)) {
      const unexpectedText = normalizeText(actual.originalText)
      const unexpectedDigits = unexpectedText.replace(/\D/gu, '')
      totalCharacters += unexpectedText.length
      characterErrors += unexpectedText.length
      totalDigits += unexpectedDigits.length
      digitErrors += unexpectedDigits.length
    }

    if ((actual.coordinateValues ?? []).length > 0) {
      recognizedCoordinateRecordCount += 1
    }
  }

  return {
    characterAccuracy: accuracy(Math.max(0, totalCharacters - characterErrors), totalCharacters),
    digitAccuracy: accuracy(Math.max(0, totalDigits - digitErrors), totalDigits),
    pointNameAccuracy: accuracy(pointNameMatches, pointNameCount),
    sequenceNumberAccuracy: accuracy(sequenceNumberMatches, sequenceNumberCount),
    decimalPreservationAccuracy: accuracy(decimalValueMatches, decimalValueCount),
    exactCoordinateRecordAccuracy: accuracy(
      exactCoordinateRecordMatches,
      Math.max(coordinateRecordCount, recognizedCoordinateRecordCount),
    ),
    processingTimeMs: Number.isFinite(processingTimeMs) && processingTimeMs >= 0
      ? processingTimeMs
      : null,
    counts: {
      referenceRecords: groundTruthRecords.length,
      recognizedRecords: recognizedRecords.length,
      characters: totalCharacters,
      digitCharacters: totalDigits,
      decimalValues: decimalValueCount,
      namedPoints: pointNameCount,
      sequenceNumbers: sequenceNumberCount,
      coordinateRecords: coordinateRecordCount,
      recognizedCoordinateRecords: recognizedCoordinateRecordCount,
    },
  }
}
