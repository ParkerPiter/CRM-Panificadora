const dateFormatter = new Intl.DateTimeFormat("es-VE", { dateStyle: "medium", timeZone: "America/Caracas" });
const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const bsFormatter = new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatDate = (iso: string) => dateFormatter.format(new Date(iso));
export const formatUsd = (value: string) => usdFormatter.format(Number(value));
export const formatBs = (value: string | null) => (value === null ? "—" : `Bs. ${bsFormatter.format(Number(value))}`);

// Los precios unitarios admiten hasta 4 decimales.
const usdPriceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 4,
});
export const formatUsdPrice = (value: string | number) => usdPriceFormatter.format(Number(value));

// "AAAA-MM-DD" en hora de Venezuela, comparable con el valor de un <input type="date">.
const dateInputFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Caracas" });
export const toDateInputValue = (iso: string) => dateInputFormatter.format(new Date(iso));
