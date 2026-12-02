import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';
import { sendError } from '../utils/response';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): Response {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  if (err instanceof ZodError) {
    return sendError(
      res,
      422,
      'validation_error',
      'Request validation failed',
      err.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
        code: issue.code,
      }))
    );
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, 400, 'file_too_large', 'Uploaded file exceeds maximum allowed size');
    }
    return sendError(res, 400, 'upload_error', err.message);
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return sendError(res, 400, 'invalid_json', 'Malformed JSON request body');
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled server error:', err);
  }

  return sendError(res, 500, 'internal_error', 'An unexpected internal error occurred');
}
