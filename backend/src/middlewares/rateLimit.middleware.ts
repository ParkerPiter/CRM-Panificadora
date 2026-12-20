import rateLimit from 'express-rate-limit';

import { env } from '../config/env';

const ONE_MINUTE_MS = 60 * 1000;
const AUTH_LIMIT_PER_MIN = env.AUTH_RATE_LIMIT_PER_MIN;
const STANDARD_LIMIT_PER_MIN = env.RATE_LIMIT_PER_MIN;

export const authRateLimiter = rateLimit({
  windowMs: ONE_MINUTE_MS,
  max: AUTH_LIMIT_PER_MIN,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    error: {
      code: 'rate_limit_exceeded',
      message: 'Too many authentication attempts. Please try again in 60 seconds.',
    },
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: ONE_MINUTE_MS,
  max: STANDARD_LIMIT_PER_MIN,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    error: {
      code: 'rate_limit_exceeded',
      message: 'Rate limit exceeded. Try again in 60 seconds.',
    },
  },
});
