import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { UnprocessableEntityError, type ValidationFieldError } from '../utils/errors';

function formatZodIssues(issues: z.ZodIssue[]): ValidationFieldError[] {
  return issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : 'body',
    message: issue.message,
    code: issue.code,
  }));
}

export function validateBody<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(
        new UnprocessableEntityError(
          'Request validation failed',
          'validation_error',
          formatZodIssues(parsed.error.issues)
        )
      );
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function validateQuery<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      next(
        new UnprocessableEntityError(
          'Query parameter validation failed',
          'validation_error',
          formatZodIssues(parsed.error.issues)
        )
      );
      return;
    }
    req.query = parsed.data as Request['query'];
    next();
  };
}

export const UuidParamSchema = z.object({
  id: z.string().uuid('Invalid UUID parameter'),
});

export function validateUuidParam(paramName = 'id') {
  const schema = z.object({ [paramName]: z.string().uuid(`Invalid UUID for ${paramName}`) });
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      next(
        new UnprocessableEntityError(
          'Route parameter validation failed',
          'validation_error',
          formatZodIssues(parsed.error.issues)
        )
      );
      return;
    }
    next();
  };
}
