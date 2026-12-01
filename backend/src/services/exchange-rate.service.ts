import type { PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import { toUtcDateOnly } from '../utils/dates';
import { roundRate } from '../utils/money';

export interface ExchangeRateResult {
  rateDate: Date;
  usdToBs: number;
  sourceApi: string;
  fetchedAt: Date;
}

export type ExternalRateFetcher = (url: string) => Promise<{ rate: number; source: string } | null>;

const REQUEST_TIMEOUT_MS = 5000;

async function defaultExternalRateFetcher(
  url: string
): Promise<{ rate: number; source: string } | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      return null;
    }

    const body = (await response.json()) as Record<string, unknown>;
    const rawCandidate =
      body.promedio ?? body.usd_to_bs ?? body.rate ?? body.price ?? body.valor;

    const numeric = Number(rawCandidate);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      return null;
    }

    return {
      rate: roundRate(numeric),
      source: typeof body.fuente === 'string' ? body.fuente : url,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export class ExchangeRateService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly fetcher: ExternalRateFetcher = defaultExternalRateFetcher
  ) {}

  async getTodayRate(referenceDate: Date = new Date()): Promise<ExchangeRateResult> {
    const rateDate = toUtcDateOnly(referenceDate);

    const cachedToday = await this.prisma.exchangeRate.findUnique({
      where: { rateDate },
    });
    if (cachedToday) {
      return {
        rateDate: cachedToday.rateDate,
        usdToBs: Number(cachedToday.usdToBs),
        sourceApi: cachedToday.sourceApi,
        fetchedAt: cachedToday.fetchedAt,
      };
    }

    const external = await this.fetcher(env.EXCHANGE_RATE_API_URL);
    if (external) {
      const saved = await this.prisma.exchangeRate.upsert({
        where: { rateDate },
        update: {
          usdToBs: external.rate,
          sourceApi: external.source,
          fetchedAt: new Date(),
        },
        create: {
          rateDate,
          usdToBs: external.rate,
          sourceApi: external.source,
        },
      });
      return {
        rateDate: saved.rateDate,
        usdToBs: Number(saved.usdToBs),
        sourceApi: saved.sourceApi,
        fetchedAt: saved.fetchedAt,
      };
    }

    const latestStored = await this.prisma.exchangeRate.findFirst({
      orderBy: { rateDate: 'desc' },
    });

    const fallbackRate = latestStored
      ? Number(latestStored.usdToBs)
      : roundRate(env.EXCHANGE_RATE_FALLBACK_BS);
    const fallbackSource = latestStored
      ? `FALLBACK_CACHED (${latestStored.sourceApi})`
      : 'FALLBACK_ENV_DEFAULT';

    const savedFallback = await this.prisma.exchangeRate.upsert({
      where: { rateDate },
      update: {},
      create: {
        rateDate,
        usdToBs: fallbackRate,
        sourceApi: fallbackSource,
      },
    });

    return {
      rateDate: savedFallback.rateDate,
      usdToBs: Number(savedFallback.usdToBs),
      sourceApi: savedFallback.sourceApi,
      fetchedAt: savedFallback.fetchedAt,
    };
  }

  async overrideTodayRate(
    usdToBs: number,
    sourceLabel = 'MANUAL_CONTINGENCY_OVERRIDE',
    referenceDate: Date = new Date()
  ): Promise<ExchangeRateResult> {
    const rateDate = toUtcDateOnly(referenceDate);
    const normalized = roundRate(usdToBs);

    const saved = await this.prisma.exchangeRate.upsert({
      where: { rateDate },
      update: {
        usdToBs: normalized,
        sourceApi: sourceLabel,
        fetchedAt: new Date(),
      },
      create: {
        rateDate,
        usdToBs: normalized,
        sourceApi: sourceLabel,
      },
    });

    return {
      rateDate: saved.rateDate,
      usdToBs: Number(saved.usdToBs),
      sourceApi: saved.sourceApi,
      fetchedAt: saved.fetchedAt,
    };
  }
}
