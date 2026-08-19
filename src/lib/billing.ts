import { localDb as supabase } from "@/integrations/local-db/client";

export interface Customer {
  id: string;
  user_id: string;
  name: string;
  urdu_name: string | null;
  phone: string | null;
  address: string | null;
  opening_balance: number;
  account_status: "active" | "hold" | "closed" | null;
  party_role: "customer" | "both";
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface BillingVendor {
  id: string;
  user_id: string;
  name: string;
  urdu_name: string | null;
  phone: string | null;
  opening_balance: number;
  account_status: "active" | "hold" | "closed" | null;
  party_role: "vendor" | "both";
}
export interface DailyBill {
  id: string;
  user_id: string;
  date: string;
  bill_number: string;
  customer_id: string | null;
  vendor_id: string | null;
  customer_name: string;
  weight: number;
  rate: number;
  amount: number;
  remarks: string | null;
  previous_balance: number;
  cash_received: number;
  current_balance: number;
  created_at: string;
  updated_at: string;
}

export interface DailyMeta {
  id: string;
  user_id: string;
  date: string;
  deduction: number;
  shortage: number;
  notes: string | null;
}

const db = supabase as any;

export async function fetchCustomers(): Promise<Customer[]> {
  const { data, error } = await db
    .from("customers")
    .select("*")
    .eq("account_status", "active")
    .in("party_role", ["customer", "both"])
    .order("name");

  if (error) throw error;

  return ((data ?? []) as Array<Record<string, unknown>>).map((customer) => ({
    id: String(customer.id ?? ""),
    user_id: String(customer.user_id ?? ""),
    name: String(customer.name ?? ""),
    urdu_name: customer.urdu_name ? String(customer.urdu_name) : null,
    phone: customer.phone ? String(customer.phone) : null,
    address: customer.address ? String(customer.address) : null,
    opening_balance: Number(customer.opening_balance ?? 0),
    account_status:
      customer.account_status === "hold" || customer.account_status === "closed"
        ? customer.account_status
        : "active",
    party_role: customer.party_role === "both" ? "both" : "customer",
    notes: customer.notes ? String(customer.notes) : null,
    created_at: String(customer.created_at ?? ""),
    updated_at: String(customer.updated_at ?? ""),
  }));
}

export async function fetchVendors(): Promise<BillingVendor[]> {
  const { data, error } = await db
    .from("vendors")
    .select("*")
    .eq("account_status", "active")
    .order("name");

  if (error) throw error;

  return ((data ?? []) as Array<Record<string, unknown>>).map((vendor) => ({
    id: String(vendor.id ?? ""),
    user_id: String(vendor.user_id ?? ""),
    name: String(vendor.name ?? ""),
    urdu_name: vendor.urdu_name ? String(vendor.urdu_name) : null,
    phone: vendor.phone ? String(vendor.phone) : null,
    opening_balance: Number(vendor.opening_balance ?? 0),
    account_status:
      vendor.account_status === "hold" || vendor.account_status === "closed"
        ? vendor.account_status
        : "active",
    party_role: vendor.party_role === "both" ? "both" : "vendor",
  }));
}
export async function fetchBillsForDate(date: string): Promise<DailyBill[]> {
  const { data, error } = await db
    .from("daily_bills")
    .select("*")
    .eq("date", date)
    .order("created_at", { ascending: true });

  if (error) throw error;

  const rawBills = (data ?? []) as Array<Record<string, unknown>>;

  return rawBills.map((bill) => {
    const storedPrevious = Number(bill.previous_balance ?? 0);
    const storedCurrent = Number(bill.current_balance ?? 0);

    return {
      ...bill,
      id: String(bill.id ?? ""),
      user_id: String(bill.user_id ?? ""),
      date: String(bill.date ?? ""),
      bill_number: String(bill.bill_number ?? ""),
      customer_id: bill.customer_id ? String(bill.customer_id) : null,
    vendor_id: bill.vendor_id ? String(bill.vendor_id) : null,
      customer_name: String(bill.customer_name ?? ""),
      weight: Number(bill.weight ?? 0),
      rate: Number(bill.rate ?? 0),
      amount: Number(bill.amount ?? 0),
      remarks: bill.remarks ? String(bill.remarks) : null,
      previous_balance: Number.isFinite(storedPrevious) ? storedPrevious : 0,
      cash_received: Number(bill.cash_received ?? 0),
      current_balance: Number.isFinite(storedCurrent) ? storedCurrent : 0,
      created_at: String(bill.created_at ?? ""),
      updated_at: String(bill.updated_at ?? ""),
    } as DailyBill;
  });
}

export async function fetchDailyMeta(date: string): Promise<DailyMeta | null> {
  const { data, error } = await db
    .from("daily_billing_meta")
    .select("*")
    .eq("date", date)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    ...data,
    deduction: Number(data.deduction),
    shortage: Number(data.shortage),
  } as DailyMeta;
}

export async function fetchPurchaseWeightForDate(date: string): Promise<number> {
  const { data, error } = await db
    .from("purchases")
    .select("total_weight")
    .eq("date", date);

  if (error) throw error;

  return (data ?? []).reduce(
    (sum: number, row: { total_weight?: number | string | null }) =>
      sum + Number(row.total_weight || 0),
    0,
  );
}

export interface PurchaseDayTotals {
  netWeight: number;
  amount: number;
  avgRate: number;
  entries: number;
}

export async function fetchPurchaseTotalsForDate(
  date: string,
): Promise<PurchaseDayTotals> {
  const { data, error } = await db
    .from("purchases")
    .select("total_weight,total_amount")
    .eq("date", date);

  if (error) throw error;

  const rows = (data ?? []) as Array<{
    total_weight?: number | string | null;
    total_amount?: number | string | null;
  }>;

  const netWeight = rows.reduce(
    (sum: number, row) => sum + Number(row.total_weight || 0),
    0,
  );

  const amount = rows.reduce(
    (sum: number, row) => sum + Number(row.total_amount || 0),
    0,
  );

  return {
    netWeight,
    amount,
    avgRate: netWeight > 0 ? amount / netWeight : 0,
    entries: rows.length,
  };
}

export async function fetchCustomerBalance(
  customerId: string,
  opening: number,
): Promise<number> {
  const safeOpening = Number.isFinite(Number(opening))
    ? Number(opening)
    : 0;

  const { data, error } = await db
    .from("party_balances")
    .select("party_type,party_id,debit_minus_credit")
    .eq("party_type", "CUSTOMER")
    .eq("party_id", customerId)
    .maybeSingle();

  if (error) throw error;

  if (data) {
    const balance = Number(data.debit_minus_credit ?? 0);
    if (Number.isFinite(balance)) return balance;
  }

  return safeOpening;
}

export async function fetchVendorBalance(
  vendorId: string,
  opening: number,
): Promise<number> {
  const safeOpening = Number.isFinite(Number(opening))
    ? Number(opening)
    : 0;

  const { data, error } = await db
    .from("party_balances")
    .select("party_type,party_id,debit_minus_credit")
    .eq("party_type", "VENDOR")
    .eq("party_id", vendorId)
    .maybeSingle();

  if (error) throw error;

  if (data) {
    const balance = Number(data.debit_minus_credit ?? 0);
    if (Number.isFinite(balance)) return balance;
  }

  return safeOpening;
}
export function nextBillNumber(existing: DailyBill[], date: string): string {
  const prefix = date.replace(/-/g, "");
  const sequence = existing.length + 1;
  return `${prefix}-${String(sequence).padStart(3, "0")}`;
}




