import cors from 'cors';
import express from 'express';
import multer from 'multer';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDocumentReadRouter } from './routes/documentReadRoutes.js';
import { createPreprocessingRouter } from './routes/preprocessingRoutes.js';
import { createUploadRouter } from './routes/uploadRoutes.js';

const defaultUploadDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'uploads');

export function createApp({
  uploadDirectory = defaultUploadDirectory,
  enableDeveloperTools = process.env.NODE_ENV !== 'production',
} = {}) {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use('/api', createUploadRouter(uploadDirectory));
  app.use('/api/uploads', createDocumentReadRouter(uploadDirectory));
  if (enableDeveloperTools) {
    app.use('/api/developer/preprocessing', createPreprocessingRouter());
  }

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      message: 'GeoExtract AI backend is running',
    });
  });

  app.use((error, request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE'
      const tooManyFiles = ['LIMIT_FILE_COUNT', 'LIMIT_PART_COUNT'].includes(error.code)
      const invalidField = error.code === 'LIMIT_UNEXPECTED_FILE'

      response.status(tooLarge ? 413 : 400).json({
        success: false,
        data: null,
        error: {
          code: tooLarge
            ? 'FILE_TOO_LARGE'
            : tooManyFiles
              ? 'TOO_MANY_FILES'
              : invalidField
                ? 'INVALID_UPLOAD_FIELD'
                : 'UPLOAD_FAILED',
          message: tooLarge
            ? 'Each file must be 25 MB or smaller.'
            : tooManyFiles
              ? 'Upload no more than 5 files at a time.'
              : invalidField
                ? 'Upload files using the "files" field.'
                : 'The upload could not be completed.',
        },
      });
      return;
    }

    const statusCode = error.statusCode ?? 500;
    if (statusCode >= 500) console.error('Upload request failed:', error);
    response.status(statusCode).json({
      success: false,
      data: null,
      error: {
        code: error.code ?? 'UPLOAD_FAILED',
        message: statusCode < 500 ? error.message : 'The upload could not be completed.',
      },
    });
  });

  return app;
}

const app = createApp();
export default app;
