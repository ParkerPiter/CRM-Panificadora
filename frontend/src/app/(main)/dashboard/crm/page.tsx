import type { Metadata } from "next";

import { getClientsSummary, getDashboardSummary } from "@/server/data/dashboard";
import { listSales } from "@/server/data/sales";
import { requireAccess } from "@/server/session";

import { ClientsSummary } from "./_components/clients-summary";
import { KpiCards } from "./_components/kpi-cards";
import { LowStockAlerts } from "./_components/low-stock-alerts";
import { OperationalQueues } from "./_components/operational-queues";
import { RecentOrders } from "./_components/recent-orders";
import { TopProducts } from "./_components/top-products";

export const metadata: Metadata = { title: "Dashboard | Panificadora Santa Cruz" };

export default async function Page() {
  await requireAccess("/dashboard/crm");
  const [summary, sales, clients] = await Promise.all([getDashboardSummary(), listSales(), getClientsSummary()]);

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <KpiCards summary={summary} />
      <div className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-3">
        <TopProducts products={summary.topRequestedProducts} />
        <LowStockAlerts products={summary.lowStockAlerts} />
        <OperationalQueues queues={summary.operationalQueues} />
      </div>
      <ClientsSummary summary={clients} />
      <RecentOrders sales={sales.data} />
    </div>
  );
}
