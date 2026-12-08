import { Router } from 'express'
import { createDocumentReadController } from '../controllers/documentReadController.js'

export function createDocumentReadRouter(uploadDirectory) {
  const router = Router()
  router.post('/:id/read', createDocumentReadController(uploadDirectory))
  return router
}
