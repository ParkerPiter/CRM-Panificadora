"use client";

import * as React from "react";

import type { ColumnDef } from "@tanstack/react-table";

import { DataTable, type DataTableFilter } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS } from "@/lib/auth/roles";
import type { DataTableFeatures } from "@/lib/data-table-features";
import { formatDate } from "@/lib/format";
import type { ApiUser } from "@/types/api";

import { DeactivateUserButton } from "./deactivate-user-button";
import { EditUserDialog } from "./edit-user-dialog";
import { ReactivateUserButton } from "./reactivate-user-button";
import { ResetPasswordButton } from "./reset-password-button";

const filters: DataTableFilter[] = [
  {
    columnId: "role",
    label: "Rol",
    options: Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label })),
  },
  {
    columnId: "status",
    label: "Estado",
    options: [
      { value: "activo", label: "Activos" },
      { value: "inactivo", label: "Dados de baja" },
    ],
  },
];

function getColumns(currentUserId: string): ColumnDef<DataTableFeatures, ApiUser>[] {
  return [
    {
      id: "name",
      // Incluye el usuario para que la búsqueda también lo encuentre.
      accessorFn: (user) => `${user.fullName} ${user.username}`,
      header: "Nombre",
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-medium">{row.original.fullName}</span>
          <span className="text-muted-foreground text-xs">@{row.original.username}</span>
        </div>
      ),
    },
    { accessorKey: "email", header: "Correo" },
    {
      accessorKey: "role",
      header: "Rol",
      filterFn: "equalsString",
      cell: ({ row }) => ROLE_LABELS[row.original.role],
    },
    {
      id: "status",
      accessorFn: (user) => (user.isActive ? "activo" : "inactivo"),
      header: "Estado",
      filterFn: "equalsString",
      enableGlobalFilter: false,
      cell: ({ row }) => {
        const { isActive, deletedAt } = row.original;
        if (isActive) return <Badge variant="secondary">Activo</Badge>;
        return <Badge variant="outline">{deletedAt ? `Baja el ${formatDate(deletedAt)}` : "Inactivo"}</Badge>;
      },
    },
    {
      accessorKey: "createdAt",
      header: "Registrado",
      enableGlobalFilter: false,
      cell: ({ row }) => <span className="text-muted-foreground">{formatDate(row.original.createdAt)}</span>,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Acciones</span>,
      cell: ({ row }) => {
        const user = row.original;
        const isSelf = user.id === currentUserId;
        if (!user.isActive) {
          return (
            <div className="flex justify-end">
              <ReactivateUserButton userId={user.id} fullName={user.fullName} />
            </div>
          );
        }
        return (
          <div className="flex flex-wrap justify-end gap-2">
            <EditUserDialog user={user} isSelf={isSelf} />
            {!isSelf && <ResetPasswordButton userId={user.id} fullName={user.fullName} />}
            {!isSelf && <DeactivateUserButton userId={user.id} fullName={user.fullName} />}
          </div>
        );
      },
    },
  ];
}

export function UsersTable({ users, currentUserId }: { users: ApiUser[]; currentUserId: string }) {
  const columns = React.useMemo(() => getColumns(currentUserId), [currentUserId]);

  return (
    <DataTable
      columns={columns}
      data={users}
      getRowId={(row) => row.id}
      filters={filters}
      searchPlaceholder="Buscar por nombre, usuario o correo"
      emptyMessage="Ningún usuario coincide. Cambia la búsqueda o los filtros."
    />
  );
}
