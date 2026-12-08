import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { createApp } from '../app.js'

const fixtures = {
  pdf: { name: 'survey.pdf', mimeType: 'application/pdf', content: Buffer.from('%PDF-1.7 sample') },
  xlsx: {
    name: 'survey.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    content: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  },
  xls: {
    name: 'survey.xls',
    mimeType: 'application/vnd.ms-excel',
    content: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  },
  jpg: { name: 'survey.jpg', mimeType: 'image/jpeg', content: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) },
  png: {
    name: 'survey.png',
    mimeType: 'image/png',
    content: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  },
}

let server
let uploadDirectory
let baseUrl

async function submitFiles(files) {
  const formData = new FormData()
  files.forEach((file) => {
    formData.append('files', new Blob([file.content], { type: file.mimeType }), file.name)
  })

  return fetch(`${baseUrl}/api/uploads`, { method: 'POST', body: formData })
}

before(async () => {
  uploadDirectory = await mkdtemp(path.join(tmpdir(), 'geoextract-uploads-'))
  server = createServer(createApp({ uploadDirectory }))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server?.listening) {
    server.close()
    await once(server, 'close')
  }
  if (uploadDirectory) await rm(uploadDirectory, { recursive: true, force: true })
})

for (const type of ['pdf', 'xlsx', 'xls', 'jpg', 'png']) {
  test(`accepts a valid ${type.toUpperCase()} upload`, async () => {
    const response = await submitFiles([fixtures[type]])
    const body = await response.json()

    assert.equal(response.status, 201)
    assert.equal(body.success, true)
    assert.equal(body.data.files[0].originalName, fixtures[type].name)
    assert.equal(body.data.files[0].status, 'awaiting_processing')
    assert.equal(body.data.files[0].mimeType, fixtures[type].mimeType)
    assert.equal(body.data.message, 'Documents received and awaiting processing.')
  })
}

test('rejects unsupported extensions and MIME types', async () => {
  const response = await submitFiles([
    { name: 'survey.csv', mimeType: 'text/csv', content: Buffer.from('P1,1,2') },
  ])
  const body = await response.json()

  assert.equal(response.status, 415)
  assert.equal(body.error.code, 'UNSUPPORTED_FILE_TYPE')
})

test('rejects files whose contents do not match their declared type', async () => {
  const filesBefore = await readdir(uploadDirectory)
  const response = await submitFiles([
    { ...fixtures.pdf, content: Buffer.from('not actually a PDF') },
  ])
  const body = await response.json()

  assert.equal(response.status, 415)
  assert.equal(body.error.code, 'INVALID_FILE_CONTENT')
  assert.deepEqual(await readdir(uploadDirectory), filesBefore)
})

test('rejects a file exceeding the 25 MB size limit', async () => {
  const oversized = {
    ...fixtures.pdf,
    content: Buffer.alloc(25 * 1024 * 1024 + 1, 0x41),
  }
  const response = await submitFiles([oversized])
  const body = await response.json()

  assert.equal(response.status, 413)
  assert.equal(body.error.code, 'FILE_TOO_LARGE')
})

test('rejects batches larger than five files', async () => {
  const filesBefore = await readdir(uploadDirectory)
  const response = await submitFiles(Array.from({ length: 6 }, () => fixtures.pdf))
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.error.code, 'TOO_MANY_FILES')
  assert.deepEqual(await readdir(uploadDirectory), filesBefore)
})

test('accepts multiple supported files and does not expose stored files publicly', async () => {
  const response = await submitFiles([fixtures.pdf, fixtures.xlsx, fixtures.png])
  const body = await response.json()

  assert.equal(response.status, 201)
  assert.equal(body.data.files.length, 3)
  assert.ok(body.data.files.every((file) => file.status === 'awaiting_processing'))

  const storedNames = await readdir(uploadDirectory)
  assert.equal(storedNames.length, 8)
  assert.ok(storedNames.every((name) => /^[0-9a-f-]{36}\.(pdf|xlsx|xls|jpg|png)$/.test(name)))

  const publicResponse = await fetch(`${baseUrl}/uploads/${storedNames[0]}`)
  assert.equal(publicResponse.status, 404)
})

test('returns a structured error when no files are submitted', async () => {
  const response = await fetch(`${baseUrl}/api/uploads`, { method: 'POST', body: new FormData() })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.error.code, 'NO_FILES')
})
