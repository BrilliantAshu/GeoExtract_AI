import assert from 'node:assert/strict'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { after, test } from 'node:test'
import { createServer } from 'vite'

let viteServer

after(async () => {
  if (viteServer) await viteServer.close()
})

test('renders the preprocessing laboratory upload form and initial empty states', async () => {
  viteServer = await createServer({
    configFile: path.resolve('vite.config.js'),
    server: { middlewareMode: true },
    appType: 'custom',
  })
  const { default: PreprocessingPage } = await viteServer.ssrLoadModule('/src/pages/PreprocessingPage.jsx')
  const markup = renderToStaticMarkup(createElement(PreprocessingPage))

  assert.match(markup, /Preprocessing Laboratory/u)
  assert.match(markup, /Upload a test image/u)
  assert.match(markup, /Original image/u)
  assert.match(markup, /Enhanced image/u)
  assert.match(markup, /No OCR or handwriting recognition is performed/u)
})
