import { describe, expect, it, vi } from 'vitest';
import { ExchangeRateService } from '../../src/services/exchange-rate.service';
import { createInMemoryPrisma } from '../helpers/in-memory-prisma';

describe('ExchangeRateService', () => {
  it('fetches external rate, caches it for the day, and avoids duplicate external calls', async () => {
    const prisma = createInMemoryPrisma();
    const fetcher = vi.fn().mockResolvedValue({ rate: 53.25, source: 'DolarAPI' });
    const service = new ExchangeRateService(prisma, fetcher);

    const fixedDate = new Date('2026-12-01T14:00:00.000Z');
    const first = await service.getTodayRate(fixedDate);
    const second = await service.getTodayRate(fixedDate);

    expect(first.usdToBs).toBe(53.25);
    expect(second.usdToBs).toBe(53.25);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('falls back to last stored DB rate when external API fails', async () => {
    const prisma = createInMemoryPrisma();
    await prisma.exchangeRate.upsert({
      where: { rateDate: new Date('2026-11-30T00:00:00.000Z') },
      update: {},
      create: {
        rateDate: new Date('2026-11-30T00:00:00.000Z'),
        usdToBs: 51.75,
        sourceApi: 'BCV',
      },
    });

    const failingFetcher = vi.fn().mockResolvedValue(null);
    const service = new ExchangeRateService(prisma, failingFetcher);

    const result = await service.getTodayRate(new Date('2026-12-01T14:00:00.000Z'));

    expect(result.usdToBs).toBe(51.75);
    expect(result.sourceApi).toContain('FALLBACK_CACHED');
  });

  it('supports manual contingency override for today', async () => {
    const prisma = createInMemoryPrisma();
    const service = new ExchangeRateService(prisma, vi.fn().mockResolvedValue(null));

    const fixedDate = new Date('2026-12-01T14:00:00.000Z');
    const overridden = await service.overrideTodayRate(55.1234, 'MANUAL_ADMIN', fixedDate);
    const fetched = await service.getTodayRate(fixedDate);

    expect(overridden.usdToBs).toBe(55.1234);
    expect(fetched.usdToBs).toBe(55.1234);
    expect(fetched.sourceApi).toBe('MANUAL_ADMIN');
  });
});
