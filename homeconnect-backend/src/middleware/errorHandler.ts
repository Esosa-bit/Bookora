import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';
import { sendError } from '../utils/apiResponse';
import multer from 'multer';

export const notFoundHandler: RequestHandler = (req, res) => {
  sendError(res, 404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`);
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    sendError(
      res,
      400,
      'VALIDATION_ERROR',
      'Some fields are invalid',
      err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    );
    return;
  }

  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }
  if (err instanceof multer.MulterError) {
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    sendError(
      res,
      tooBig ? 413 : 400,
      tooBig ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR',
            tooBig ? 'That file is too large.' : 'The upload could not be processed.',
    );
    return;
  }
  // Malformed JSON bodies from body-parser
  if (typeof err === 'object' && err !== null && (err as { type?: string }).type === 'entity.parse.failed') {
    sendError(res, 400, 'INVALID_JSON', 'Request body contains invalid JSON');
    return;
  }

  // Unknown errors: log full detail server-side, expose nothing to the client.
  req.log.error({ err }, 'Unhandled error');
  sendError(res, 500, 'INTERNAL_ERROR', 'Something went wrong on our side. Please try again.');
};