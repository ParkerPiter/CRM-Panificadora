import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { ApiDashboardSummary } from "@/types/api";

export function OperationalQueues({ queues }: { queues: ApiDashboardSummary["operationalQueues"] }) {
  const rows = [
    ["Ventas por aprobar", queues.pendingApprovalsCount],
    ["Solicitudes de edición", queues.pendingEditRequestsCount],
    ["Devoluciones sin revisar", queues.unreviewedReturnsCount],
    ["Clientes sin nivel de crédito", queues.clientsWithoutCreditCount],
  ] as const;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pendientes</CardTitle>
        <CardDescription>Lo que espera una revisión.</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="flex flex-col gap-3">
          {rows.map(([label, count]) => (
            <div key={label} className="flex items-center justify-between gap-3 text-sm">
              <dt>{label}</dt>
              <dd className="font-medium tabular-nums">{count}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
