import type { ExchangeRateService } from './exchange-rate.service';
import type { SalesService } from './sales.service';

const ONE_HOUR_MS = 60 * 60 * 1000;

export class SchedulerService {
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly exchangeRates: ExchangeRateService,
    private readonly salesService: SalesService,
    private readonly intervalMs: number = ONE_HOUR_MS
  ) {}

  async runCycle(referenceDate: Date = new Date()): Promise<{
    exchangeRateBs: number;
    overdueUpdatedCount: number;
  }> {
    const rate = await this.exchangeRates.getTodayRate(referenceDate);
    const overdueUpdatedCount = await this.salesService.markOverdueCreditSales(referenceDate);
    return {
      exchangeRateBs: rate.usdToBs,
      overdueUpdatedCount,
    };
  }

  start(): void {
    if (this.timer) return;

    void this.runCycle().catch((err) => {
      if (process.env.NODE_ENV !== 'test') {
        console.error('Initial scheduler cycle failed:', err);
      }
    });

    this.timer = setInterval(() => {
      void this.runCycle().catch((err) => {
        if (process.env.NODE_ENV !== 'test') {
          console.error('Periodic scheduler cycle failed:', err);
        }
      });
    }, this.intervalMs);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
