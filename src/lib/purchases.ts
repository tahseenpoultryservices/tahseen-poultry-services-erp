import { localDb as supabase } from "@/integrations/local-db/client";

export type RateStatus = "confirmed" | "pending";

export interface Purchase {
  id: string;
  voucher_number: string;
  user_id: string;
  date: string;
  supplier: string;
  location: string | null;
  item_description: string | null;
  bridge_name: string | null;
  vehicle_number: string;
  driver_name: string | null;
  invoice_number: string | null;
  crates: number;
  num_birds: number;
  gross_weight: number;
  deduction: number;
  total_weight: number;
  rate_per_kg: number;
  total_amount: number;
  paid_amount: number;
  notes: string | null;
  rate_status: RateStatus;
  rate_confirmed_at: string | null;
  created_at: string;
  updated_at: string;
}

export type PaymentStatus = "Paid" | "Partial" | "Unpaid";

export function paymentStatus(
  p: Pick<Purchase, "total_amount" | "paid_amount">,
): PaymentStatus {
  const total = Number(p.total_amount) || 0;
  const paid = Number(p.paid_amount) || 0;
  if (paid <= 0) return "Unpaid";
  if (paid >= total) return "Paid";
  return "Partial";
}

export function remainingBalance(
  p: Pick<Purchase, "total_amount" | "paid_amount">,
): number {
  return (Number(p.total_amount) || 0) - (Number(p.paid_amount) || 0);
}

export async function fetchPurchases(): Promise<Purchase[]> {
  const { data, error } = await (supabase as any)
    .from("purchases")
    .select("*")
    .order("date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((p: any) => ({
    ...p,
    voucher_number: String(p.voucher_number ?? ""),
    crates: Number(p.crates ?? 0),
    num_birds: Number(p.num_birds ?? 0),
    gross_weight: Number(p.gross_weight ?? 0),
    deduction: Number(p.deduction ?? 0),
    total_weight: Number(p.total_weight),
    rate_per_kg: Number(p.rate_per_kg),
    total_amount: Number(p.total_amount),
    paid_amount: Number(p.paid_amount),
    rate_status: p.rate_status === "pending" ? "pending" : "confirmed",
    rate_confirmed_at: p.rate_confirmed_at ?? null,
  })) as Purchase[];
}

export interface PurchaseTotals {
  totalPurchases: number;
  totalAmount: number;
  totalWeight: number;
  totalGross: number;
  totalDeduction: number;
  averageRate: number;
  outstanding: number;
}

export function computePurchaseTotals(items: Purchase[]): PurchaseTotals {
  let totalAmount = 0;
  let totalWeight = 0;
  let totalGross = 0;
  let totalDeduction = 0;
  let outstanding = 0;
  for (const p of items) {
    totalAmount += Number(p.total_amount) || 0;
    totalWeight += Number(p.total_weight) || 0;
    totalGross += Number(p.gross_weight ?? p.total_weight) || 0;
    totalDeduction += Number(p.deduction) || 0;
    outstanding += remainingBalance(p);
  }
  const averageRate = totalWeight > 0 ? totalAmount / totalWeight : 0;
  return {
    totalPurchases: items.length,
    totalAmount,
    totalWeight,
    totalGross,
    totalDeduction,
    averageRate,
    outstanding,
  };
}
