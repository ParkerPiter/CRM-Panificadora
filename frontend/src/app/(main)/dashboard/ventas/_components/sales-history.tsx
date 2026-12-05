"use client";

import { useRouter } from "next/navigation";

import { SalesTable } from "@/components/sales/sales-table";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ApiSaleListItem } from "@/types/api";

const ALL = "all";

interface SalesHistoryProps {
  sales: ApiSaleListItem[];
  showSeller: boolean;
  productId?: string;
  products: { id: string; name: string }[];
}

export function SalesHistory({ sales, showSeller, productId, products }: SalesHistoryProps) {
  const router = useRouter();

  return (
    <SalesTable
      // Otro producto es otra lista: la paginación y los filtros empiezan de nuevo.
      key={productId ?? ALL}
      sales={sales}
      showSeller={showSeller}
      toolbar={
        <Select
          value={productId ?? ALL}
          onValueChange={(value) =>
            router.replace(value === ALL ? "/dashboard/ventas" : `/dashboard/ventas?producto=${value}`)
          }
        >
          <SelectTrigger aria-label="Producto" className="w-full sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL}>Producto: todos</SelectItem>
              {products.map((product) => (
                <SelectItem key={product.id} value={product.id}>
                  {product.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      }
    />
  );
}
