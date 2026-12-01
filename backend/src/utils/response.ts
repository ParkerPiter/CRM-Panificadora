import type { Request, Response } from 'express';
import type { ValidationFieldError } from './errors';

export interface PaginationMeta {
  total: number;
  page: number;
  per_page: number;
  total_pages: number;
}

export interface PaginationLinks {
  self: string;
  next: string | null;
  last: string;
}

export function sendSuccess<T>(res: Response, data: T, statusCode = 200): Response {
  return res.status(statusCode).json({ data });
}

export function sendCreated<T>(res: Response, data: T, locationPath: string): Response {
  res.setHeader('Location', locationPath);
  return res.status(201).json({ data });
}

export function sendNoContent(res: Response): Response {
  return res.status(204).send();
}

export function sendPaginated<T>(
  res: Response,
  req: Request,
  data: T[],
  total: number,
  page: number,
  perPage: number
): Response {
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const basePath = `${req.baseUrl}${req.path}`;
  const buildLink = (targetPage: number): string => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(req.query)) {
      if (key === 'page' || key === 'per_page' || value === undefined) continue;
      params.set(key, String(value));
    }
    params.set('page', String(targetPage));
    params.set('per_page', String(perPage));
    return `${basePath}?${params.toString()}`;
  };

  const meta: PaginationMeta = {
    total,
    page,
    per_page: perPage,
    total_pages: totalPages,
  };

  const links: PaginationLinks = {
    self: buildLink(page),
    next: page < totalPages ? buildLink(page + 1) : null,
    last: buildLink(totalPages),
  };

  return res.status(200).json({ data, meta, links });
}

export function sendError(
  res: Response,
  statusCode: number,
  code: string,
  message: string,
  details?: ValidationFieldError[]
): Response {
  return res.status(statusCode).json({
    error: {
      code,
      message,
      ...(details && details.length > 0 ? { details } : {}),
    },
  });
}
