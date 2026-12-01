import { z } from 'zod';

export const DEFAULT_PAGE = 1;
export const DEFAULT_PER_PAGE = 20;
export const MAX_PER_PAGE = 100;

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(DEFAULT_PAGE),
  per_page: z.coerce.number().int().min(1).max(MAX_PER_PAGE).default(DEFAULT_PER_PAGE),
});

export interface PaginationParams {
  page: number;
  perPage: number;
  skip: number;
  take: number;
}

export function parsePagination(query: Record<string, unknown>): PaginationParams {
  const parsed = PaginationQuerySchema.parse(query);
  return {
    page: parsed.page,
    perPage: parsed.per_page,
    skip: (parsed.page - 1) * parsed.per_page,
    take: parsed.per_page,
  };
}
