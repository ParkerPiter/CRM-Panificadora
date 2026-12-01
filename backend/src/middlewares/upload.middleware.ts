import multer from 'multer';
import { env } from '../config/env';
import { BadRequestError } from '../utils/errors';

const ALLOWED_PROOF_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
]);

export const proofUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_UPLOAD_SIZE_BYTES,
  },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_PROOF_MIME_TYPES.has(file.mimetype)) {
      callback(
        new BadRequestError(
          'Invalid file format. Allowed formats: .jpg, .jpeg, .png, .pdf',
          'invalid_file_type'
        )
      );
      return;
    }
    callback(null, true);
  },
});
