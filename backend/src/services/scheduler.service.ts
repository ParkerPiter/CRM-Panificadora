import type { ExchangeRateService } from './exchange-rate.service';
import type { PaymentAlertsService } from './payment-alerts.service';
import type { SalesService } from './sales.service';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export class SchedulerService {
  private timer: NodeJS.Timeout | null = null;
  private lastMorningDate: string | null = null;
  private lastEveningDate: string | null = null;

  constructor(
    private readonly exchangeRates: ExchangeRateService,
    private readonly salesService: SalesService,
    private readonly paymentAlerts?: PaymentAlertsService,
    private readonly intervalMs: number = FIFTEEN_MINUTES_MS
  ) {}

  async runCycle(referenceDate: Date = new Date()): Promise<{
    exchangeRateBs: number;
    overdueUpdatedCount: number;
    paymentAlertsTriggered: number;
  }> {
    const rate = await this.exchangeRates.getTodayRate(referenceDate);
    const overdueUpdatedCount = await this.salesService.markOverdueCreditSales(referenceDate);

    let paymentAlertsTriggered = 0;
    if (this.paymentAlerts) {
      const config = await this.paymentAlerts.getConfig();
      const dateKey = `${referenceDate.getFullYear()}-${String(
        referenceDate.getMonth() + 1
      ).padStart(2, '0')}-${String(referenceDate.getDate()).padStart(2, '0')}`;
      const currentHour = referenceDate.getHours();

      const isMorningWindow =
        currentHour >= config.morningHour &&
        currentHour < 12 &&
        this.lastMorningDate !== dateKey;
      const isEveningWindow =
        currentHour >= config.eveningHour && this.lastEveningDate !== dateKey;

      if (isMorningWindow) {
        const res = await this.paymentAlerts.checkAndNotifyOverduePayments(referenceDate);
        paymentAlertsTriggered += res.alertedCount;
        this.lastMorningDate = dateKey;
      }

      if (isEveningWindow) {
        const res = await this.paymentAlerts.checkAndNotifyOverduePayments(referenceDate);
        paymentAlertsTriggered += res.alertedCount;
        this.lastEveningDate = dateKey;
      }
    }

    return {
      exchangeRateBs: rate.usdToBs,
      overdueUpdatedCount,
      paymentAlertsTriggered,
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
