import { Router } from 'express'
import { createUploadController } from '../controllers/uploadController.js'
import { createUploadMiddleware } from '../middleware/uploadMiddleware.js'

export function createUploadRouter(uploadDirectory) {
  const router = Router()
  router.post(
    '/uploads',
    createUploadMiddleware(uploadDirectory),
    createUploadController(),
  )
  return router
}
