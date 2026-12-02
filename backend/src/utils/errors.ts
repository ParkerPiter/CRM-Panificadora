export interface ValidationFieldError {
  field: string;
  message: string;
  code: string;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ValidationFieldError[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: ValidationFieldError[]
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class BadRequestError extends AppError {
  constructor(message: string, code = 'bad_request', details?: ValidationFieldError[]) {
    super(400, code, message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required', code = 'unauthorized') {
    super(401, code, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Insufficient permissions', code = 'forbidden') {
    super(403, code, message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', code = 'not_found') {
    super(404, code, message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code = 'conflict') {
    super(409, code, message);
  }
}

export class UnprocessableEntityError extends AppError {
  constructor(
    message = 'Request validation failed',
    code = 'validation_error',
    details?: ValidationFieldError[]
  ) {
    super(422, code, message, details);
  }
}
