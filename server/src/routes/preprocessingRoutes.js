import { Router } from 'express'
import { createPreprocessingController } from '../controllers/preprocessingController.js'
import { createPreprocessingUploadMiddleware } from '../middleware/preprocessingUploadMiddleware.js'

export function createPreprocessingRouter() {
  const router = Router()
  router.post('/', createPreprocessingUploadMiddleware(), createPreprocessingController())
  return router
}
