import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchCustomers, fetchVendors, fetchBillsForDate, fetchDailyMeta, fetchPurchaseTotalsForDate,
  fetchCustomerBalance, fetchVendorBalance, type Customer, type BillingVendor, type DailyBill,
} from "@/lib/billing";
import { localDb as supabase } from "@/integrations/local-db/client";
import { useAuth } from "@/lib/auth";
import { fmtMoney } from "@/lib/format";
import { ERP_MODULE_KEYS, usePermissions } from "@/lib/permissions";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CalendarDays, UserPlus, Search } from "lucide-react";
import logoUrl from "@/assets/logo-premium.png";

import { toast } from "sonner";
function showVoucherCelebration(mode: "saved" | "updated"): void {
  if (typeof document === "undefined") return;

  document.getElementById("tps-voucher-celebration")?.remove();

  const host = document.createElement("div");
  host.id = "tps-voucher-celebration";

  const title =
    mode === "updated"
      ? "Voucher Updated"
      : "Voucher Saved";

  host.innerHTML = `
    <style>
      @keyframes tpsVoucherCard {
        0% {
          opacity: 0;
          transform: translate(-50%, -50%) scale(.70);
        }
        18% {
          opacity: 1;
          transform: translate(-50%, -50%) scale(1.07);
        }
        32% {
          transform: translate(-50%, -50%) scale(1);
        }
        78% {
          opacity: 1;
        }
        100% {
          opacity: 0;
          transform: translate(-50%, -50%) scale(.92);
        }
      }

      @keyframes tpsVoucherTick {
        0% {
          opacity: 0;
          transform: scale(.2) rotate(-18deg);
        }
        55% {
          opacity: 1;
          transform: scale(1.16) rotate(3deg);
        }
        100% {
          opacity: 1;
          transform: scale(1) rotate(0);
        }
      }

      @keyframes tpsC1 {
        to { opacity:0; transform:translate(-180px,-120px) rotate(210deg); }
      }
      @keyframes tpsC2 {
        to { opacity:0; transform:translate(180px,-120px) rotate(-210deg); }
      }
      @keyframes tpsC3 {
        to { opacity:0; transform:translate(-210px,-15px) rotate(190deg); }
      }
      @keyframes tpsC4 {
        to { opacity:0; transform:translate(210px,-15px) rotate(-190deg); }
      }
      @keyframes tpsC5 {
        to { opacity:0; transform:translate(-150px,125px) rotate(230deg); }
      }
      @keyframes tpsC6 {
        to { opacity:0; transform:translate(150px,125px) rotate(-230deg); }
      }
      @keyframes tpsC7 {
        to { opacity:0; transform:translate(-55px,-155px) rotate(190deg); }
      }
      @keyframes tpsC8 {
        to { opacity:0; transform:translate(65px,-155px) rotate(-190deg); }
      }

      #tps-voucher-celebration .tps-piece {
        position:absolute;
        left:50%;
        top:47%;
        width:10px;
        height:22px;
        border-radius:4px;
        opacity:1;
        pointer-events:none;
      }

      @media (prefers-reduced-motion: reduce) {
        #tps-voucher-celebration * {
          animation-duration: 0.01ms !important;
        }
      }
    </style>

    <div style="
      position:fixed;
      inset:0;
      z-index:999999;
      pointer-events:none;
    ">
      <span class="tps-piece"
        style="background:#22c55e;animation:tpsC1 900ms ease-out forwards;"></span>

      <span class="tps-piece"
        style="background:#f59e0b;animation:tpsC2 900ms ease-out forwards;"></span>

      <span class="tps-piece"
        style="background:#38bdf8;animation:tpsC3 900ms ease-out forwards;"></span>

      <span class="tps-piece"
        style="background:#a855f7;animation:tpsC4 900ms ease-out forwards;"></span>

      <span class="tps-piece"
        style="background:#ef4444;animation:tpsC5 900ms ease-out forwards;"></span>

      <span class="tps-piece"
        style="background:#14b8a6;animation:tpsC6 900ms ease-out forwards;"></span>

      <span class="tps-piece"
        style="background:#eab308;animation:tpsC7 900ms ease-out forwards;"></span>

      <span class="tps-piece"
        style="background:#0ea5e9;animation:tpsC8 900ms ease-out forwards;"></span>

      <div style="
        position:absolute;
        left:50%;
        top:47%;
        min-width:330px;
        padding:20px 30px 19px;
        border-radius:24px;
        border:1px solid rgba(16,185,129,.38);
        background:rgba(255,255,255,.97);
        box-shadow:
          0 30px 90px rgba(15,23,42,.26),
          0 0 0 5px rgba(16,185,129,.05);
        backdrop-filter:blur(18px);
        text-align:center;
        animation:tpsVoucherCard 1500ms cubic-bezier(.2,.9,.25,1) forwards;
      ">
        <div style="
          width:64px;
          height:64px;
          margin:0 auto 11px;
          border-radius:999px;
          display:flex;
          align-items:center;
          justify-content:center;
          border:1px solid #6ee7b7;
          background:linear-gradient(135deg,#d1fae5,#ecfdf5);
          box-shadow:0 9px 28px rgba(16,185,129,.22);
          animation:tpsVoucherTick 500ms cubic-bezier(.2,.9,.25,1.2);
        ">
          <svg
            width="36"
            height="36"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#059669"
            stroke-width="2.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M20 6 9 17l-5-5"></path>
          </svg>
        </div>

        <div style="
          font-size:18px;
          line-height:23px;
          font-weight:800;
          color:#0f172a;
        ">
          ${title}
        </div>

        <div style="
          margin-top:4px;
          font-size:12px;
          line-height:18px;
          font-weight:600;
          color:#64748b;
        ">
          Accounting completed successfully
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(host);

  window.setTimeout(() => {
    host.remove();
  }, 1550);
}

import { DesktopToolbar } from "@/components/DesktopToolbar";
import { useLogToolbarState } from "@/lib/toolbar-log";
import { VipConfirmDialog, playVipSound } from "@/components/VipConfirmDialog";
import {
  autoPostBill,
  deleteVoucher,
  ensureCustomerAccount,
  ensureVendorAccount,
  getControlByCode,
  updateVoucher,
  postVoucher,
  type PostVoucherInput,
} from "@/lib/accounts";

export const Route = createFileRoute("/_authenticated/billing")({
  component: BillingPage,
  ssr: false,
  head: () => ({ meta: [{ title: "Daily Billing - Tahseen Poultry Services" }] }),
});

interface Draft {
  editingId: string | null;
  customer_id: string | null;
  vendor_id: string | null;
  customer_name: string;
  weight: string;
  rate: string;
  remarks: string;
  previous_balance: number;
  cash_received: number;
}

interface PendingBill {
  id: string;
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
  pending: true;
}

interface BillingParty {
  key: string;
  id: string;
  kind: "CUSTOMER" | "VENDOR";
  name: string;
  phone: string | null;
  urdu_name: string | null;
  opening_balance: number;
}
const emptyDraft = (): Draft => ({
  editingId: null,
  customer_id: null,
  vendor_id: null,
  customer_name: "",
  weight: "",
  rate: "",
  remarks: "",
  previous_balance: 0,
  cash_received: 0,
});

const focusField = (name: "customer" | "weight" | "rate" | "remarks") => {
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLInputElement>(`[data-entry="${name}"]`);
    if (el) {
      el.focus();
      el.select?.();
    }
  });
};

function formatDateInputDDMMYYYY(value: string): string {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return "";
  return `${day}/${month}/${year}`;
}

function parseDateInputDDMMYYYY(value: string): string | null {
  const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;

  const [, day, month, year] = match;
  const iso = `${year}-${month}-${day}`;
  const dt = new Date(`${iso}T00:00:00`);

  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== Number(year) ||
    dt.getMonth() + 1 !== Number(month) ||
    dt.getDate() !== Number(day)
  ) {
    return null;
  }

  return iso;
}

const shiftDate = (d: string, days: number) => {
  const [year, month, day] = d.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
};

async function findBillingVoucherId(
  userId: string,
  billId: string,
): Promise<string | null> {
  const { data, error } = await (supabase as any)
    .from("voucher_details")
    .select("voucher_id")
    .eq("user_id", userId)
    .eq("reference_type", "daily_bill")
    .eq("reference_id", billId)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data?.voucher_id ? String(data.voucher_id) : null;
}

async function buildBillingAccountingInput(
  userId: string,
  billId: string,
): Promise<PostVoucherInput> {
  const { data: bill, error: billError } = await (supabase as any)
    .from("daily_bills")
    .select("*")
    .eq("user_id", userId)
    .eq("id", billId)
    .maybeSingle();

  if (billError) throw billError;
  if (!bill) throw new Error("Saved bill not found for accounting update.");

  if (!bill.customer_id && !bill.vendor_id) {
    throw new Error("Bill party is missing.");
  }

  const salesAccount = await getControlByCode(userId, "SALES");
  if (!salesAccount) throw new Error("Sales control account is missing.");

  const amount = Number(bill.amount || 0);
  if (amount <= 0) throw new Error("Bill amount must be greater than zero.");

  if (bill.customer_id) {
    const { data: customer, error: customerError } = await (supabase as any)
      .from("customers")
      .select("id,name,opening_balance")
      .eq("user_id", userId)
      .eq("id", bill.customer_id)
      .maybeSingle();

    if (customerError) throw customerError;
    if (!customer) throw new Error("Bill customer account was not found.");

    const customerAccountId = await ensureCustomerAccount(
      userId,
      String(customer.id),
      String(customer.name),
      Number(customer.opening_balance || 0),
    );

    if (!customerAccountId) {
      throw new Error("Unable to create customer receivable account.");
    }

    return {
      voucher_type: "AUTO_SALE",
      voucher_date: String(bill.date),
      narration: `Sale ${bill.bill_number} - ${bill.customer_name}`,
      reference: String(bill.bill_number),
      party_account_id: customerAccountId,
      source_type: "daily_bill",
      source_id: String(bill.id),
      lines: [
        { account_id: customerAccountId, debit: amount },
        { account_id: salesAccount.id, credit: amount },
      ],
      party_entries: [
        {
          party_type: "CUSTOMER",
          party_id: String(customer.id),
          account_id: customerAccountId,
          entry_date: String(bill.date),
          debit: amount,
          credit: 0,
          narration: `Sale ${bill.bill_number} - ${bill.customer_name}`,
          reference_type: "daily_bill",
          reference_id: String(bill.id),
          voucher_line_number: 1,
        },
      ],
    };
  }

  const { data: vendor, error: vendorError } = await (supabase as any)
    .from("vendors")
    .select("id,name,opening_balance")
    .eq("user_id", userId)
    .eq("id", bill.vendor_id)
    .maybeSingle();

  if (vendorError) throw vendorError;
  if (!vendor) throw new Error("Bill vendor account was not found.");

  const vendorAccountId = await ensureVendorAccount(
    userId,
    String(vendor.id),
    String(vendor.name),
    Number(vendor.opening_balance || 0),
  );

  if (!vendorAccountId) {
    throw new Error("Unable to resolve vendor payable account.");
  }

  return {
    voucher_type: "AUTO_SALE",
    voucher_date: String(bill.date),
    narration: `Sale ${bill.bill_number} - ${bill.customer_name}`,
    reference: String(bill.bill_number),
    party_account_id: vendorAccountId,
    source_type: "daily_bill",
    source_id: String(bill.id),
    lines: [
      { account_id: vendorAccountId, debit: amount },
      { account_id: salesAccount.id, credit: amount },
    ],
    party_entries: [
      {
        party_type: "VENDOR",
        party_id: String(vendor.id),
        account_id: vendorAccountId,
        entry_date: String(bill.date),
        debit: amount,
        credit: 0,
        narration: `Sale ${bill.bill_number} - ${bill.customer_name}`,
        reference_type: "daily_bill",
        reference_id: String(bill.id),
        voucher_line_number: 1,
      },
    ],
  };
}
async function updateBillingBillAccounting(
  userId: string,
  billId: string,
): Promise<void> {
  const linkedVoucherId = await findBillingVoucherId(userId, billId);
  if (!linkedVoucherId) {
    const accountingInput = await buildBillingAccountingInput(userId, billId);
    await postVoucher(userId, accountingInput);
    return;
  }

  const accountingInput = await buildBillingAccountingInput(userId, billId);
  await updateVoucher(userId, linkedVoucherId, accountingInput);
}

async function deleteBillingBillAccounting(
  userId: string,
  billId: string,
): Promise<void> {
  const linkedVoucherId = await findBillingVoucherId(userId, billId);
  if (!linkedVoucherId) return;

  await deleteVoucher(userId, linkedVoucherId, "daily_bill", billId);
}

const formatDisplayDate = (d: string) => {
  const [year, month, day] = d.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
};

function BillingPage() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);
  const allowCreate = can(ERP_MODULE_KEYS.BILLING, "create");
  const allowEdit = can(ERP_MODULE_KEYS.BILLING, "edit");
  const allowDelete = can(ERP_MODULE_KEYS.BILLING, "delete");
  const allowPrint = can(ERP_MODULE_KEYS.BILLING, "print");
  const allowBackdate = can(ERP_MODULE_KEYS.BILLING, "backdate");

  const denyAction = (action: string) => {
    toast.error(`You do not have permission to ${action}`);
  };
  const [activeDate, setActiveDate] = useState(today);
  const [dateInputText, setDateInputText] = useState(() => formatDateInputDDMMYYYY(today));
  const billingDatePickerRef = useRef<HTMLInputElement>(null);
  const previousVoucherDateRef = useRef<string | null>(null);
  const [newVoucherMode, setNewVoucherMode] = useState(false);

  useLogToolbarState("Daily Billing", activeDate);

  const [shortage, setShortage] = useState("0");
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [selection, setSelection] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DailyBill | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [draftResetSignal, setDraftResetSignal] = useState(0);
  const [pendingBills, setPendingBills] = useState<PendingBill[]>([]);
  const [editMode, setEditMode] = useState(false);

  const { data: customers = [] } = useQuery({
    queryKey: ["customers"],
    queryFn: fetchCustomers,
    staleTime: 5 * 60 * 1000,
  });

  const { data: vendors = [] } = useQuery({
    queryKey: ["billing-vendors"],
    queryFn: fetchVendors,
    staleTime: 5 * 60 * 1000,
  });

  const { data: purchaseDay = { netWeight: 0, amount: 0, avgRate: 0, entries: 0 } } = useQuery({
    queryKey: ["purchase-day", activeDate],
    queryFn: () => fetchPurchaseTotalsForDate(activeDate),
  });

  const { data: meta } = useQuery({
    queryKey: ["daily-meta", activeDate],
    queryFn: () => fetchDailyMeta(activeDate),
  });

  const { data: bills = [] } = useQuery({
    queryKey: ["daily-bills", activeDate],
    queryFn: () => fetchBillsForDate(activeDate),
  });

  useEffect(() => {
    setShortage(meta ? String(meta.shortage) : "0");
  }, [meta, activeDate]);

  useEffect(() => {
    setSelection({});
    setDraft(emptyDraft());
    setPendingBills([]);
    setEditMode(false);
  }, [activeDate]);

  const customerById = useMemo(() => {
    const m = new Map<string, Customer>();
    customers.forEach((c) => m.set(c.id, c));
    return m;
  }, [customers]);

  const vendorById = useMemo(() => {
    const m = new Map<string, BillingVendor>();
    vendors.forEach((v) => m.set(v.id, v));
    return m;
  }, [vendors]);

  const billingParties = useMemo<BillingParty[]>(
    () => [
      ...customers.map((c) => ({
        key: `CUSTOMER:${c.id}`,
        id: c.id,
        kind: "CUSTOMER" as const,
        name: c.name,
        phone: c.phone,
        urdu_name: c.urdu_name ?? null,
        opening_balance: c.opening_balance,
      })),
      ...vendors.map((v) => ({
        key: `VENDOR:${v.id}`,
        id: v.id,
        kind: "VENDOR" as const,
        name: v.name,
        phone: v.phone,
        urdu_name: v.urdu_name ?? null,
        opening_balance: v.opening_balance,
      })),
    ].sort((a, b) => a.name.localeCompare(b.name)),
    [customers, vendors],
  );

  const shortageN = Number(shortage) || 0;
  const purchaseWeight = purchaseDay.netWeight;
  const purchaseAmount = purchaseDay.amount;
  const avgPurchaseRate = purchaseDay.avgRate;
  const displayedBills = [...bills, ...pendingBills];
  // A saved voucher is immutable until the user explicitly enters Edit mode.
  // New-voucher/Add state must never unlock an already-saved voucher.
  const voucherLocked = bills.length > 0 && !editMode;
  const sold = displayedBills.reduce((s, b) => s + b.weight, 0);
  const totalAmount = displayedBills.reduce((s, b) => s + b.amount, 0);
  const shortExcessWeight = sold - purchaseWeight;
  const shortExcessAmount = shortExcessWeight * avgPurchaseRate;
  const recordedShortageAmount = -shortageN * avgPurchaseRate;
  const diffOfShortage = shortExcessAmount - recordedShortageAmount;
  const diffOk = Math.abs(diffOfShortage) < 0.5;
  const hasPrintable = bills.length > 0;
  const canPrint = diffOk && hasPrintable;

  const draftAmount = (Number(draft.weight) || 0) * (Number(draft.rate) || 0);
  const draftCurrent = draft.previous_balance + draftAmount - draft.cash_received;

  const selectParty = async (party: BillingParty) => {
    const isCustomer = party.kind === "CUSTOMER";

    const bal = isCustomer
      ? await fetchCustomerBalance(party.id, party.opening_balance)
      : await fetchVendorBalance(party.id, party.opening_balance);

    const pendingBalance = pendingBills
      .filter((b) =>
        isCustomer
          ? b.customer_id === party.id
          : b.vendor_id === party.id,
      )
      .reduce((sum, b) => sum + b.amount - b.cash_received, 0);

    let excludeSelf = 0;

    if (draft.editingId) {
      const editing = bills.find((b) => b.id === draft.editingId);

      if (
        editing &&
        (isCustomer
          ? editing.customer_id === party.id
          : editing.vendor_id === party.id)
      ) {
        excludeSelf = editing.amount - editing.cash_received;
      }
    }

    setDraft((d) => ({
      ...d,
      customer_id: isCustomer ? party.id : null,
      vendor_id: isCustomer ? null : party.id,
      customer_name: party.name,
      previous_balance: bal + pendingBalance - excludeSelf,
    }));
  };

  const resetDraft = (keepVoucherUnlocked = false) => {
    setDraft(emptyDraft());
    setSelection({});
    if (!keepVoucherUnlocked) {
      setEditMode(false);
    }
    setDraftResetSignal((n) => n + 1);
    focusField("customer");
  };

  const stageDraft = () => {
    if (voucherLocked) {
      toast.error("Click Edit to unlock this saved voucher");
      return;
    }

    if (draft.editingId) {
      void saveDraft();
      return;
    }

    const weight = Number(draft.weight);
    const rate = Number(draft.rate);

    if (!draft.customer_id && !draft.vendor_id) {
      toast.error("Select a customer/vendor");
      focusField("customer");
      return;
    }

    if (!(weight > 0)) {
      toast.error("Enter weight");
      focusField("weight");
      return;
    }

    if (!(rate > 0)) {
      toast.error("Enter rate");
      focusField("rate");
      return;
    }

    const amount = +(weight * rate).toFixed(2);

    setPendingBills((rows) => [
      ...rows,
      {
        id: `pending-${crypto.randomUUID()}`,
        bill_number: "PENDING",
        customer_id: draft.customer_id,
        vendor_id: draft.vendor_id,
        customer_name: draft.customer_name,
        weight,
        rate,
        amount,
        remarks: draft.remarks.trim() || null,
        previous_balance: draft.previous_balance,
        cash_received: draft.cash_received,
        current_balance: draft.previous_balance + amount - draft.cash_received,
        pending: true,
      },
    ]);

    resetDraft(editMode);
    
  };

  const saveVoucher = async () => {
    if (!user || pendingBills.length === 0 || saving) return;
    if (voucherLocked) {
      toast.error("Click Edit to unlock this saved voucher");
      return;
    }
    if (!allowCreate) {
      denyAction("create Daily Billing entries");
      return;
    }
    if (activeDate < today && !allowBackdate) {
      denyAction("save backdated Daily Billing entries");
      return;
    }

    setSaving(true);

    try {
      const { error: metaError } = await supabase.from("daily_billing_meta").upsert(
        {
          user_id: user.id,
          date: activeDate,
          deduction: 0,
          shortage: shortageN,
        },
        { onConflict: "user_id,date" },
      );

      if (metaError) throw metaError;

      const { data: countRows, error: countError } = await supabase
        .from("daily_bills")
        .select("id")
        .eq("date", activeDate);

      if (countError) throw countError;

      const start = countRows?.length ?? 0;
      const payload = pendingBills.map((b, index) => ({
        user_id: user.id,
        date: activeDate,
        bill_number: `${activeDate.replace(/-/g, "")}-${String(start + index + 1).padStart(3, "0")}`,
        customer_id: b.customer_id,
        vendor_id: b.vendor_id,
        customer_name: b.customer_name,
        weight: b.weight,
        rate: b.rate,
        amount: b.amount,
        remarks: b.remarks,
        previous_balance: b.previous_balance,
        cash_received: b.cash_received,
        current_balance: b.current_balance,
      }));

      const { data: savedBills, error } = await supabase
        .from("daily_bills")
        .insert(payload)
        .select("id");

      if (error) throw error;

      for (const savedBill of savedBills ?? []) {
      const accountingInput = await buildBillingAccountingInput(
        user.id,
        savedBill.id,
      );
      await postVoucher(user.id, accountingInput);
    }

      setPendingBills([]);
      setSelection({});
      setNewVoucherMode(false);
      setEditMode(false);
      playVipSound("success");
      showVoucherCelebration(editMode ? "updated" : "saved");

      await qc.invalidateQueries({ queryKey: ["daily-bills", activeDate] });
      void qc.invalidateQueries({ queryKey: ["daily-meta", activeDate] });
      void qc.invalidateQueries({ queryKey: ["daily_bills_all"] });
      void qc.invalidateQueries({ queryKey: ["dashboard-financial-audit"] });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      playVipSound("error");
      toast.error("Voucher save failed", { description: msg });
    } finally {
      setSaving(false);
    }
  };

  const saveDraft = async () => {
    if (!user) return;
    if (draft.editingId && !allowEdit) {
      denyAction("edit Daily Billing entries");
      return;
    }
    if (!draft.editingId && !allowCreate) {
      denyAction("create Daily Billing entries");
      return;
    }
    if (activeDate < today && !allowBackdate) {
      denyAction("save backdated Daily Billing entries");
      return;
    }

    const weightRaw = draft.weight.trim();
    const rateRaw = draft.rate.trim();

    if (!draft.customer_id && !weightRaw && !rateRaw && !draft.remarks.trim()) return;

    if (!draft.customer_id && !draft.vendor_id) {
      toast.error("Select a customer/vendor");
      focusField("customer");
      return;
    }

    const weight = Number(draft.weight);
    const rate = Number(draft.rate);

    if (!(weight > 0)) {
      toast.error("Enter weight");
      focusField("weight");
      return;
    }

    if (!(rate > 0)) {
      toast.error("Enter rate");
      focusField("rate");
      return;
    }

    const amount = +(weight * rate).toFixed(2);
    const current_balance = draft.previous_balance + amount - draft.cash_received;

    setSaving(true);

    try {
      await supabase.from("daily_billing_meta").upsert(
        {
          user_id: user.id,
          date: activeDate,
          deduction: 0,
          shortage: shortageN,
        },
        { onConflict: "user_id,date" },
      );

      if (draft.editingId) {
        const before = bills.find((b) => b.id === draft.editingId);

        const { error } = await supabase
          .from("daily_bills")
          .update({
            customer_id: draft.customer_id,
            vendor_id: draft.vendor_id,
            customer_name: draft.customer_name,
            weight,
            rate,
            amount,
            remarks: draft.remarks || null,
            previous_balance: draft.previous_balance,
            cash_received: draft.cash_received,
            current_balance,
          })
          .eq("id", draft.editingId);

        if (error) throw error;

        await updateBillingBillAccounting(user.id, draft.editingId);

        if (before) {
          void supabase.from("daily_bill_edits").insert({
            user_id: user.id,
            bill_id: draft.editingId,
            before_data: JSON.parse(JSON.stringify(before)),
            after_data: JSON.parse(
              JSON.stringify({
                customer_name: draft.customer_name,
                weight,
                rate,
                amount,
                remarks: draft.remarks,
                previous_balance: draft.previous_balance,
                cash_received: draft.cash_received,
                current_balance,
              }),
            ),
          });
        }

        setEditMode(false);
      } else {
        return;
      }

      void qc.invalidateQueries({ queryKey: ["daily-bills", activeDate] });
      void qc.invalidateQueries({ queryKey: ["daily-meta", activeDate] });
      void qc.invalidateQueries({ queryKey: ["daily_bills_all"] });
      resetDraft();
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : typeof e === "object"
            ? JSON.stringify(e)
            : String(e);

      toast.error("Save failed", { description: msg });
    } finally {
      setSaving(false);
    }
  };

  const editBill = async (b: DailyBill) => {
    if (!allowEdit) {
      denyAction("edit Daily Billing entries");
      return;
    }
    if (activeDate < today && !allowBackdate) {
      denyAction("edit backdated Daily Billing entries");
      return;
    }
    setEditMode(true);
    setDraft({
      editingId: b.id,
      customer_id: b.customer_id,
      vendor_id: b.vendor_id,
      customer_name: b.customer_name,
      weight: String(b.weight),
      rate: String(b.rate),
      remarks: b.remarks ?? "",
      previous_balance: b.previous_balance,
      cash_received: b.cash_received,
    });
    focusField("weight");
  };

  const deleteBill = (b: DailyBill) => {
    if (!allowDelete) {
      denyAction("delete Daily Billing entries");
      return;
    }
    if (activeDate < today && !allowBackdate) {
      denyAction("delete backdated Daily Billing entries");
      return;
    }
    setDeleteTarget(b);
  };

  const confirmDeleteBill = async () => {
    if (!deleteTarget || deleting) return;
    if (!allowDelete) {
      denyAction("delete Daily Billing entries");
      return;
    }
    if (activeDate < today && !allowBackdate) {
      denyAction("delete backdated Daily Billing entries");
      return;
    }

    setDeleting(true);

    try {
      const billToDelete = deleteTarget;

      await deleteBillingBillAccounting(user!.id, billToDelete.id);

      const { error } = await supabase
        .from("daily_bills")
        .delete()
        .eq("id", billToDelete.id);

      if (error) {
        await autoPostBill(user!.id, billToDelete.id).catch(() => {});
        playVipSound("error");
        toast.error("Delete failed", {
          description: error.message,
        });
        return;
      }

      playVipSound("success");
      toast.success("Bill deleted successfully");

      setDeleteTarget(null);
      setSelection({});

      if (draft.editingId === billToDelete.id) {
        resetDraft();
      }

      await qc.invalidateQueries({
        queryKey: ["daily-bills", activeDate],
      });

      void qc.invalidateQueries({
        queryKey: ["daily_bills_all"],
      });
    } finally {
      setDeleting(false);
    }
  };

  const openBillingDate = useCallback(
    async (targetDate: string) => {
      (document.activeElement as HTMLElement | null)?.blur();

      setActiveDate(targetDate);
      setDateInputText(formatDateInputDDMMYYYY(targetDate));
      setShortage("0");
      setDraft(emptyDraft());
      setDraftResetSignal((n) => n + 1);
      setSelection({});
      setEditMode(false);

      if (user) {
        const { data, error } = await supabase
          .from("daily_billing_meta")
          .select("id")
          .eq("user_id", user.id)
          .eq("date", targetDate)
          .maybeSingle();

        if (error) {
          toast.error("Could not open billing session", {
            description: error.message,
          });
          return;
        }

        if (
          !data &&
          allowCreate &&
          (targetDate >= today || allowBackdate)
        ) {
          const { error: insertError } = await supabase
            .from("daily_billing_meta")
            .insert({
              user_id: user.id,
              date: targetDate,
              deduction: 0,
              shortage: 0,
            });

          if (insertError) {
            toast.error("Could not create billing session", {
              description: insertError.message,
            });
            return;
          }
        }
      }

      void qc.invalidateQueries({ queryKey: ["daily-meta", targetDate] });
      void qc.invalidateQueries({ queryKey: ["daily-bills", targetDate] });
      void qc.invalidateQueries({ queryKey: ["purchase-day", targetDate] });
    },
    [allowBackdate, allowCreate, qc, today, user],
  );

  const startNewBilling = async () => {
    if (!allowCreate) {
      denyAction("create Daily Billing entries");
      return;
    }
    if (!newVoucherMode) previousVoucherDateRef.current = activeDate;
    setNewVoucherMode(true);
    await openBillingDate(shiftDate(activeDate, 1));
  };

  const openBillingBoundaryDate = async (direction: "first" | "last") => {
    if (!user) return;

    const ascending = direction === "first";

    const [metaResult, billResult] = await Promise.all([
      supabase
        .from("daily_billing_meta")
        .select("date")
        .eq("user_id", user.id)
        .order("date", { ascending })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("daily_bills")
        .select("date")
        .eq("user_id", user.id)
        .order("date", { ascending })
        .limit(1)
        .maybeSingle(),
    ]);

    const firstError = metaResult.error ?? billResult.error;

    if (firstError) {
      toast.error("Could not open saved billing date", {
        description: firstError.message,
      });
      return;
    }

    const dates = [metaResult.data?.date, billResult.data?.date]
      .filter((d): d is string => Boolean(d))
      .sort();

    const targetDate = ascending ? dates[0] : dates[dates.length - 1];

    if (targetDate) await openBillingDate(targetDate);
  };

  const openBillingSavedDate = async (direction: "previous" | "next") => {
    if (!user) return;
    const before = direction === "previous";
    const query = supabase
      .from("daily_bills")
      .select("date")
      .eq("user_id", user.id)
      .order("date", { ascending: !before })
      .limit(1);
    const { data, error } = before
      ? await query.lt("date", activeDate)
      : await query.gt("date", activeDate);
    if (error) {
      toast.error("Could not open saved billing date", { description: error.message });
      return;
    }
    const target = data?.[0]?.date;
    if (target) await openBillingDate(target);
    else toast.info(before ? "Already at first saved voucher" : "No later saved voucher");
  };

  const cancelBilling = async () => {
    if (!newVoucherMode) {
      setPendingBills([]);
      setDraft(emptyDraft());
      setSelection({});
      setEditMode(false);
      setDraftResetSignal((n) => n + 1);

      // Cancelling Edit must keep the same saved voucher/date open.
      // Only Add/New Voucher cancellation may navigate back.
      await Promise.all([
        qc.invalidateQueries({
          queryKey: ["daily-bills", activeDate],
        }),
        qc.invalidateQueries({
          queryKey: ["daily-meta", activeDate],
        }),
      ]);

      toast.success("Changes cancelled");
      return;
    }

    const previousDate = previousVoucherDateRef.current;

    if (user && bills.length === 0) {
      const { error } = await supabase
        .from("daily_billing_meta")
        .delete()
        .eq("user_id", user.id)
        .eq("date", activeDate);

      if (error) {
        toast.error("Could not cancel voucher", {
          description: error.message,
        });
        return;
      }
    }

    setNewVoucherMode(false);
    previousVoucherDateRef.current = null;
    resetDraft();

    if (previousDate) {
      await openBillingDate(previousDate);
    }
  };

  const allSelected =
    displayedBills.length > 0 &&
    displayedBills.every((b) => selection[b.id]);

  const selectedCount = bills.filter((b) => selection[b.id]).length;

  const printBills = useCallback(
    (onlySelected: boolean) => {
      if (!allowPrint) {
        denyAction("print Daily Bills");
        return;
      }
      if (!canPrint) return;

      const chosen = onlySelected
        ? bills.filter((b) => selection[b.id])
        : bills;

      if (chosen.length === 0) {
        toast.error(onlySelected ? "No rows selected" : "Nothing to print");
        return;
      }

      const billMarkup = (b: DailyBill): string => {
        const customer = customerById.get(b.customer_id ?? "") as
          | (Customer & {
              address?: string | null;
              area?: string | null;
              urdu_name?: string | null;
              name_urdu?: string | null;
            })
          | undefined;

        const vendor = vendorById.get(b.vendor_id ?? "");
        const printParty = customer ?? vendor;

        const phone = printParty?.phone?.trim() ?? "";
        const address =
          customer?.address?.trim() ?? customer?.area?.trim() ?? "";
        const urduName =
          printParty?.urdu_name?.trim() ??
          (customer as { name_urdu?: string | null } | undefined)?.name_urdu?.trim() ??
          "";
        const received = Number(b.cash_received) || 0;

        return `
      <article class="bill">
        <img class="watermark" src="${escapeHtml(logoUrl)}" alt="" />

        <div class="bill-content">
          <header class="brand">
            <img class="brand-logo" src="${escapeHtml(logoUrl)}" alt="Tahseen Poultry Services" />

            <div class="brand-copy">
              <h1>TAHSEEN POULTRY SERVICES</h1>
              <p>Fresh Poultry Supply</p>
            </div>

            <div class="bill-meta">
              <strong>SALES BILL</strong>
              <span>${escapeHtml(b.bill_number)}</span>
              <span>${escapeHtml(formatDisplayDate(b.date))}</span>
            </div>
          </header>

          <section class="customer">
            <div>
              <span class="eyebrow">CUSTOMER</span>
              <h2>${escapeHtml(b.customer_name)}</h2>
              ${
                address || phone
                  ? `<p>${[address, phone].filter(Boolean).map(escapeHtml).join(" &bull; ")}</p>`
                  : ""
              }
            </div>

            <div class="copy-side">
              <span class="copy-label">CUSTOMER COPY</span>
              ${
                urduName
                  ? `<div class="urdu-name" lang="ur">${escapeHtml(urduName)}</div>`
                  : ""
              }
            </div>
          </section>

          <table class="bill-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Weight</th>
                <th>Rate / KG</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Live Bird &middot; HEN</td>
                <td>${b.weight.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 3,
                })} KG</td>
                <td>${fmtPlain(b.rate)}</td>
                <td>${fmtPlain(b.amount)}</td>
              </tr>
            </tbody>
          </table>

          <section class="totals">
            <div class="total-row">
              <span>Previous Balance</span>
              <strong>${fmtPlain(b.previous_balance)}</strong>
            </div>

            <div class="total-row">
              <span>Current Bill</span>
              <strong>${fmtPlain(b.amount)}</strong>
            </div>

            ${
              received > 0
                ? `<div class="total-row received"><span>Received</span><strong>- ${fmtPlain(received)}</strong></div>`
                : ""
            }

            <div class="total-row net">
              <span>NET PAYABLE</span>
              <strong>PKR ${fmtPlain(b.current_balance)}</strong>
            </div>
          </section>

          ${
            b.remarks
              ? `<div class="remarks"><strong>Remarks:</strong> ${escapeHtml(b.remarks)}</div>`
              : ""
          }

          <footer class="bill-footer">
            <div class="manual">
              <span>Cash Received</span>
              <i></i>
              <span>Balance</span>
              <i></i>
            </div>

            <div class="signature">Receiver&apos;s Signature</div>
          </footer>
        </div>
      </article>`;
      };

      const html = `
<!doctype html><html><head><meta charset="utf-8"><title>Bills ${activeDate}</title>
<style>
  @page { size: A4 portrait; margin: 6mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; color: #17211c; }
  body {
    font-family: "Segoe UI", Arial, sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .sheet {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: 3mm;
    width: 198mm;
    height: 285mm;
    break-after: page;
    page-break-after: always;
  }
  .sheet:last-child {
    break-after: auto;
    page-break-after: auto;
  }
  .bill {
    position: relative;
    min-width: 0;
    overflow: hidden;
    border: .35mm solid #cfd8d2;
    border-radius: 3mm;
    background: #fff;
  }
  .blank-bill {
    visibility: hidden;
  }
  .bill-content {
    position: relative;
    z-index: 1;
    display: flex;
    min-height: 100%;
    flex-direction: column;
    padding: 5mm;
  }
  .watermark {
    position: absolute;
    left: 50%;
    bottom: -10mm;
    width: 65mm;
    height: 65mm;
    transform: translateX(-50%);
    object-fit: contain;
    opacity: .055;
    filter: grayscale(1);
    pointer-events: none;
  }
  .brand {
    display: grid;
    grid-template-columns: 14mm 1fr auto;
    align-items: center;
    gap: 3mm;
    padding-bottom: 3mm;
    border-bottom: .55mm solid #0b6b3a;
  }
  .brand-logo {
    width: 13mm;
    height: 13mm;
    object-fit: contain;
  }
  .brand-copy h1 {
    margin: 0;
    color: #123d2a;
    font-size: 11pt;
    line-height: 1.1;
    letter-spacing: .15mm;
  }
  .brand-copy p {
    margin: 1mm 0 0;
    color: #718078;
    font-size: 6.8pt;
    letter-spacing: .15mm;
    text-transform: uppercase;
  }
  .bill-meta {
    display: flex;
    align-items: flex-end;
    flex-direction: column;
    gap: .5mm;
    color: #66736c;
    font-size: 6.8pt;
    white-space: nowrap;
  }
  .bill-meta strong {
    color: #0b6b3a;
    font-size: 8.5pt;
    letter-spacing: .18mm;
  }
  .customer {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 3mm;
    padding: 3.2mm 0 2.6mm;
  }
  .eyebrow, .copy-label {
    color: #7b8780;
    font-size: 6.2pt;
    font-weight: 700;
    letter-spacing: .16mm;
  }
  .customer h2 {
    margin: .7mm 0 0;
    font-size: 10pt;
    line-height: 1.15;
    text-transform: uppercase;
  }
  .urdu-name {
    margin-top: .8mm;
    font-family: "Noto Naskh Arabic", "Segoe UI", serif;
    font-size: 10pt;
    font-weight: 700;
    line-height: 1.25;
    direction: rtl;
    text-align: left;
  }
  .customer p {
    margin: 1mm 0 0;
    color: #66736c;
    font-size: 6.8pt;
  }
  .copy-label {
    flex: none;
    padding-top: .3mm;
  }
  .copy-side {
    flex: none;
    text-align: right;
  }
  .copy-side .urdu-name {
    margin-top: .8mm;
    text-align: right;
    font-weight: 700;
  }
  .bill-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 7.4pt;
  }
  .bill-table th {
    padding: 2mm 1.5mm;
    border-bottom: .35mm solid #8ca096;
    background: #f1f6f3;
    color: #53625a;
    font-size: 6.3pt;
    letter-spacing: .08mm;
    text-align: left;
    text-transform: uppercase;
  }
  .bill-table td {
    padding: 2.4mm 1.5mm;
    border-bottom: .25mm solid #dce3df;
    font-weight: 600;
    text-align: left;
  }
  .bill-table th:not(:first-child),
  .bill-table td:not(:first-child) {
    text-align: right;
  }
  .totals {
    width: 64%;
    margin: 2.8mm 0 0 auto;
    font-size: 7.4pt;
  }
  .total-row {
    display: flex;
    justify-content: space-between;
    gap: 3mm;
    padding: 1.25mm 1.6mm;
    border-bottom: .2mm solid #e1e7e3;
    font-variant-numeric: tabular-nums;
  }
  .total-row.received {
    color: #0b6b3a;
  }
  .total-row.net {
    margin-top: 1mm;
    padding: 2mm 1.8mm;
    border: .4mm solid #0b6b3a;
    border-radius: 1.6mm;
    color: #0b6b3a;
    font-size: 8pt;
    letter-spacing: .05mm;
  }
  .remarks {
    margin-top: 2mm;
    color: #66736c;
    font-size: 6.8pt;
  }
  .bill-footer {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 5mm;
    margin-top: auto;
    padding-top: 3mm;
  }
  .manual {
    display: grid;
    grid-template-columns: auto 25mm;
    align-items: end;
    gap: 2mm 2.5mm;
    color: #67746d;
    font-size: 6.8pt;
  }
  .manual i {
    height: 3.5mm;
    border-bottom: .25mm solid #6c7771;
  }
  .signature {
    width: 35mm;
    padding-top: 1.4mm;
    border-top: .25mm solid #4f5b55;
    color: #67746d;
    font-size: 6.8pt;
    text-align: center;
  }
  @media screen {
    body { padding: 8mm; background: #e8ece9; }
    .sheet {
      margin: 0 auto 8mm;
      background: #fff;
      box-shadow: 0 3mm 10mm rgba(0, 0, 0, .16);
    }
  }
</style></head><body>
${chunk(chosen, 4)
  .map(
    (page) => `
  <div class="sheet">
    ${page.map(billMarkup).join("")}
    ${Array(4 - page.length)
      .fill(0)
      .map(() => `<div class="bill blank-bill"></div>`)
      .join("")}
  </div>
`,
  )
  .join("")}
<script>window.onload=()=>{window.print();};</script>
</body></html>`;

      const w = window.open("", "_blank", "width=900,height=1000");

      if (!w) {
        toast.error("Popup blocked");
        return;
      }

      w.document.write(html);
      w.document.close();
    },
    [
      allowPrint,
      bills,
      selection,
      activeDate,
      canPrint,
      customerById,
    ],
  );

  const hasSelectedParty = Boolean(draft.customer_id || draft.vendor_id);

const currentOutstanding =
  hasSelectedParty && draftAmount > 0
    ? draftCurrent
    : hasSelectedParty
      ? draft.previous_balance
      : 0;

  const selectedCustomerLimit = useMemo(() => {
    if (!draft.customer_id) return null;

    const selected = customerById.get(draft.customer_id) as
      | (Customer & {
          credit_limit?: number | string | null;
          warning_limit?: number | string | null;
          recovery_limit?: number | string | null;
        })
      | undefined;

    const rawLimit =
      selected?.credit_limit ??
      selected?.warning_limit ??
      selected?.recovery_limit ??
      null;

    if (rawLimit === null || rawLimit === undefined || rawLimit === "") {
      return null;
    }

    const parsed = Number(rawLimit);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [customerById, draft.customer_id]);

  const [itemDesc, setItemDesc] = useState("HEN");

  const totalReceivable = displayedBills.reduce(
    (s, b) => s + b.current_balance,
    0,
  );

  const estGrossMargin =
    totalAmount - purchaseAmount - recordedShortageAmount;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inField =
        tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void (draft.editingId ? saveDraft() : saveVoucher());
        return;
      }

      if (e.key === "F2") {
        e.preventDefault();
        void startNewBilling();
        return;
      }

      if (e.key === "F5") {
        e.preventDefault();
        void (draft.editingId ? saveDraft() : saveVoucher());
        return;
      }

      if (!inField) {
        if (e.key === "F3") {
          e.preventDefault();
          const b = bills.find((x) => selection[x.id]);

          if (b) void editBill(b);
          else toast.error("Select a saved bill first");
        }

        if (e.key === "F4" || e.key === "Delete") {
          e.preventDefault();
          const b = bills.find((x) => selection[x.id]);
          if (b) void deleteBill(b);
        }

        if (e.key === "Escape") {
          e.preventDefault();
          resetDraft();
        }
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bills, selection, draft]);

  return (
    <div
      className="billing-erp -mx-3 -my-3 flex h-dvh min-h-0 flex-col gap-2 overflow-hidden p-3 text-slate-900 sm:-mx-4 [&_input]:!border-white/80 [&_input]:!bg-white/55 [&_input]:!text-slate-900 [&_input]:shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_24px_rgba(59,130,246,0.10)] [&_input]:backdrop-blur-2xl [&_input]:placeholder:text-slate-400"
      style={{
        isolation: "isolate",
        fontFamily: '"Inter", "Segoe UI", Arial, sans-serif',
        background:
          "radial-gradient(circle at 12% 8%, rgba(255,255,255,0.95), transparent 28%), radial-gradient(circle at 88% 18%, rgba(167,139,250,0.18), transparent 30%), linear-gradient(135deg, #dff7ff 0%, #e9f3ff 48%, #ece8ff 100%)",
        backgroundAttachment: "fixed",
      }}
    >
      <div className="flex min-h-[76px] shrink-0 items-center justify-between gap-6 rounded-[28px] border border-white/90 bg-white/55 px-5 py-3 shadow-[0_24px_60px_rgba(59,130,246,0.14),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-3xl">
        <div className="grid grid-cols-[130px_1px_115px_1px_165px_240px] items-center gap-4">
          <div className="text-[24px] font-black uppercase tracking-[0.10em] text-slate-900">
            Billing
          </div>

          <div className="h-8 w-px bg-slate-900/10" />

          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-500">
              Billing Date
            </div>
            <div className="text-[14px] font-bold tabular-nums text-slate-900">
              {formatDisplayDate(activeDate)}
            </div>
          </div>

          <div className="h-8 w-px bg-slate-900/10" />

          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-500">
              Voucher No.
            </div>
            <div className="text-[14px] font-extrabold tabular-nums text-blue-700">
              BL-{activeDate.replace(/-/g, "")}
            </div>
          </div>

          <CustomerTrafficIndicator
            customerName={draft.customer_name}
            outstanding={currentOutstanding}
            limit={selectedCustomerLimit}
          />
        </div>

        <div className="min-w-[210px] rounded-2xl border border-white/90 bg-white/68 px-5 py-3 text-right shadow-[0_14px_34px_rgba(59,130,246,0.11),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-2xl">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Current Outstanding
          </div>
          <div className="text-[18px] font-black tabular-nums text-blue-700 drop-shadow-sm">
            {fmtMoney(currentOutstanding)}
          </div>
        </div>
      </div>

      <div className="relative z-30 m-0 min-w-0 shrink-0 rounded-[26px] border border-white/90 bg-white/52 px-5 py-3 shadow-[0_22px_55px_rgba(59,130,246,0.12),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-3xl">
        <div className="grid grid-cols-[92px_360px_150px_145px_58px_145px_minmax(155px,1fr)] items-center gap-x-4 gap-y-3 text-[13px]">
          <FormLabel>Date</FormLabel>
          <div className="relative w-[165px]">
            <Input
              type="text"
              inputMode="numeric"
              value={dateInputText}
              placeholder="DD/MM/YYYY"
              onChange={(e) => setDateInputText(e.target.value)}
              onBlur={() => {
                const parsed = parseDateInputDDMMYYYY(dateInputText);
                if (parsed) void openBillingDate(parsed);
                else setDateInputText(formatDateInputDDMMYYYY(activeDate));
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const parsed = parseDateInputDDMMYYYY(dateInputText);
                  if (parsed) void openBillingDate(parsed);
                  else setDateInputText(formatDateInputDDMMYYYY(activeDate));
                }
              }}
              className="h-9 rounded-lg px-2 pr-10 font-semibold tabular-nums"
            />
            <button
              type="button"
              aria-label="Open billing calendar"
              onClick={() => billingDatePickerRef.current?.showPicker()}
              className="absolute right-0 top-0 flex h-9 w-9 items-center justify-center rounded-r-lg text-slate-600 hover:bg-sky-100 disabled:cursor-not-allowed"
            >
              <CalendarDays className="h-4 w-4" />
            </button>
            <input
              ref={billingDatePickerRef}
              type="date"
              aria-label="Choose billing date"
              value={activeDate}
              onChange={(event) => {
                if (event.target.value) void openBillingDate(event.target.value);
              }}
              className="sr-only"
            />
          </div>

          <fieldset
            disabled={voucherLocked}
            className="contents [&:disabled>*]:cursor-not-allowed [&:disabled>*]:opacity-70"
          >
          <FormLabel className="whitespace-nowrap">
            Shortage / Excess
          </FormLabel>

          <div className="w-full">
            <Input
              type="number"
              step="0.01"
              value={shortage}
              onChange={(e) => setShortage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  focusField("customer");
                }
              }}
              className="h-9 rounded-lg px-2 text-right font-semibold tabular-nums"
            />
          </div>

          <FormLabel>Item</FormLabel>

          <div className="w-full">
            <div className="relative">
              <Input
                value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                className="h-9 rounded-lg px-2 pr-8 font-bold uppercase"
              />
              <Search className="absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-700/65" />
            </div>
          </div>

          <div className="pr-1 text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">
              Bill Amount
            </div>
            <div className="text-[17px] font-extrabold tabular-nums text-slate-900">
              {draftAmount > 0 ? fmtMoney(draftAmount) : "PKR 0"}
            </div>
          </div>

          <FormLabel>Customer</FormLabel>

          <div className="w-full">
            <CustomerAutocomplete
              customers={billingParties}
              value={draft.customer_id ?? draft.vendor_id}
              label={draft.customer_name}
              resetSignal={draftResetSignal}
              onClear={() =>
                setDraft((d) => ({
                  ...d,
                  customer_id: null,
                  vendor_id: null,
                  customer_name: "",
                  previous_balance: 0,
                }))
              }
              onSelect={(party) => {
                void selectParty(party);
              }}
            />
          </div>

          <FormLabel>Weight</FormLabel>

          <div className="w-full">
            <Input
              data-entry="weight"
              type="number"
              step="0.001"
              inputMode="decimal"
              value={draft.weight}
              onChange={(e) =>
                setDraft((d) => ({ ...d, weight: e.target.value }))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  focusField("rate");
                }
              }}
              className="h-9 rounded-lg px-2 text-right font-bold tabular-nums"
            />
          </div>

          <FormLabel>Rate</FormLabel>

          <div className="w-full">
            <Input
              data-entry="rate"
              type="number"
              step="0.01"
              inputMode="decimal"
              value={draft.rate}
              onChange={(e) =>
                setDraft((d) => ({ ...d, rate: e.target.value }))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  focusField("remarks");
                }
              }}
              className="h-9 rounded-lg px-2 text-right font-bold tabular-nums"
            />
          </div>

          <div className="w-full rounded-xl border border-white/75 bg-white/55 px-3 py-1.5 text-right shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">
              Total
            </div>
            <div className="text-[16px] font-extrabold tabular-nums text-slate-900">
              {draftAmount > 0 ? fmtMoney(draftAmount) : "PKR 0"}
            </div>
          </div>

          <FormLabel>Remarks</FormLabel>

          <div className="col-[2/8]">
            <Input
              data-entry="remarks"
              value={draft.remarks}
              onChange={(e) =>
                setDraft((d) => ({ ...d, remarks: e.target.value }))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  stageDraft();
                }
              }}
              className="h-9 rounded-lg px-2"
            />
          </div>
          </fieldset>
        </div>
      </div>

      <div className="relative z-0 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[26px] border border-white/90 bg-white/46 shadow-[0_24px_60px_rgba(59,130,246,0.13),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-3xl">
        <div className="min-h-0 flex-1 overscroll-contain overflow-auto">
          <table className="w-full border-collapse text-[14px]">
            <thead className="sticky top-0 z-10">
              <tr className="text-slate-800 [&_th]:h-12 [&_th]:border-b [&_th]:border-r [&_th]:border-white/70 [&_th]:!bg-white/70 [&_th]:backdrop-blur-2xl">
                <th className="w-10 px-2 text-center">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => {
                      const on = e.target.checked;
                      const next: Record<string, boolean> = {};
                      displayedBills.forEach((b) => {
                        next[b.id] = on;
                      });
                      setSelection(next);
                    }}
                    className="h-4 w-4 accent-blue-600"
                  />
                </th>

                <ThBlue>Name Of Client</ThBlue>
                <ThBlue>Remarks</ThBlue>
                <ThBlue className="w-28 text-right">Weight</ThBlue>
                <ThBlue className="w-24 text-right">Rate</ThBlue>
                <ThBlue className="w-32 text-right">Bill Amount</ThBlue>

                <th className="w-36 border-r border-white/70 !bg-white/75 px-2 text-center text-[13px] font-extrabold uppercase leading-tight text-slate-800">
                  Net
                  <br />
                  Receivable
                </th>
              </tr>
            </thead>

            <tbody>
              {displayedBills.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-3 py-16 text-center text-[13px] font-medium text-slate-500"
                  >
                    No entries yet. Enter customer details to add rows, then
                    press Save once for the full voucher.
                  </td>
                </tr>
              ) : (
                displayedBills.map((b) => {
                  const isPending = "pending" in b;
                  const editing = draft.editingId === b.id;
                  const bal = b.current_balance;
                  const drCr = bal > 0 ? "DR" : bal < 0 ? "CR" : "";

                  return (
                    <tr
                      key={b.id}
                      onDoubleClick={() => {
                        if (!editMode) {
                          toast.error("Click Edit to unlock this saved voucher");
                          return;
                        }

                        if (!isPending) {
                          setSelection({ [b.id]: true });
                          void editBill(b);
                        }
                      }}
                      className={cn(
                        "h-[36px] cursor-default border-b border-slate-200/60 bg-white/30 text-slate-900 odd:bg-blue-50/25 hover:bg-white/60",
                        editing
                          ? "bg-blue-100/45 ring-1 ring-blue-300/50"
                          : "",
                        isPending ? "bg-amber-50/70" : "",
                        selection[b.id] ? "bg-blue-100/35" : "",
                      )}
                    >
                      <td
                        className="border-r border-slate-200/60 px-2 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={!!selection[b.id]}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setSelection((prev) => ({ ...prev, [b.id]: checked }));
                          }}
                          className="h-4 w-4 accent-blue-600"
                        />
                      </td>

                      <td className="border-r border-slate-200/60 px-2 text-[14px] font-extrabold uppercase tracking-[0.01em]">
                        {b.customer_name}

                        {isPending ? (
                          <span className="ml-2 rounded border border-amber-300/60 bg-amber-100/70 px-1.5 py-0.5 text-[10px] text-slate-800">
                            PENDING
                          </span>
                        ) : null}
                      </td>

                      <td className="max-w-[240px] truncate border-r border-slate-200/60 px-2 text-[13.5px] text-slate-500">
                        {b.remarks}
                      </td>

                      <td className="border-r border-slate-200/60 px-2 text-right font-medium tabular-nums">
                        {b.weight.toFixed(3)}
                      </td>

                      <td className="border-r border-slate-200/60 px-2 text-right font-medium tabular-nums">
                        {b.rate.toFixed(2)}
                      </td>

                      <td className="border-r border-slate-200/60 px-2 text-right font-bold tabular-nums">
                        {b.amount.toLocaleString(undefined, {
                          minimumFractionDigits: 0,
                          maximumFractionDigits: 0,
                        })}
                      </td>

                      <td className="border-l border-white/70 bg-white/40 px-2 text-right text-[14px] font-extrabold tabular-nums text-slate-800 backdrop-blur-xl">
                        {bal === 0 ? (
                          "0"
                        ) : (
                          <>
                            {drCr}-
                            {Math.abs(bal).toLocaleString(undefined, {
                              maximumFractionDigits: 0,
                            })}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="shrink-0 rounded-[26px] border border-white/90 bg-white/58 px-4 py-2 shadow-[0_20px_50px_rgba(59,130,246,0.12),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-3xl">
        <div className="grid grid-cols-[minmax(260px,1fr)_minmax(260px,1fr)_minmax(220px,.72fr)] gap-x-3 text-[13.5px]">
          <CompactRow
            label="Total Sold Weight"
            value={`${sold.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })} KG`}
            bold
          />

          <CompactRow
            label="Total Billing Amount"
            value={fmtMoney(totalAmount)}
            bold
            right
          />

          <div />

          <CompactRow
            label="Purchase Weight"
            value={`${purchaseWeight.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })} KG`}
          />

          <CompactRow
            label="Purchase Amount"
            value={fmtMoney(purchaseAmount)}
            right
          />

          <div />

          <CompactRow
            label="Shortage / Excess Weight"
            value={`${shortExcessWeight.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })} KG`}
            tone={
              Math.abs(shortExcessWeight) < 0.005
                ? "green"
                : shortExcessWeight < 0
                  ? "red"
                  : "amber"
            }
          />

          <CompactRow
            label="Shortage / Excess Amount"
            value={fmtMoney(shortExcessAmount)}
            tone={
              Math.abs(shortExcessAmount) < 0.5
                ? "green"
                : shortExcessAmount < 0
                  ? "red"
                  : "amber"
            }
            right
          />

          <CompactRow
            label="Difference of Shortage"
            value={
              Math.abs(diffOfShortage) < 0.5
                ? "0.00"
                : diffOfShortage.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })
            }
            tone={diffOk ? "green" : "red"}
            bold
          />
        </div>

        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 border-t border-white/70 pt-1 text-[11px] leading-tight text-slate-500">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span className="text-[13px] font-bold text-slate-900">
              Avg Rate
              <b className="ml-1 text-[14px] font-extrabold tabular-nums text-slate-800">
                {sold > 0 ? (totalAmount / sold).toFixed(2) : "-"}
              </b>
            </span>

            <span>
              Receivable
              <b
                className={cn(
                  "ml-1 font-bold tabular-nums",
                  totalReceivable >= 0
                    ? "text-slate-900"
                    : "text-rose-600",
                )}
              >
                {fmtMoney(totalReceivable)}
              </b>
            </span>

            <span>
              Entries
              <b className="ml-1 font-semibold tabular-nums text-slate-900">
                {displayedBills.length}
              </b>
            </span>

            {pendingBills.length > 0 ? (
              <span className="font-semibold text-blue-700">
                Pending <b>{pendingBills.length}</b>
              </span>
            ) : null}

            <span>
              Billing vs Purchase Diff
              <b
                className={cn(
                  "ml-1 font-bold tabular-nums",
                  estGrossMargin >= 0
                    ? "text-slate-900"
                    : "text-rose-600",
                )}
              >
                {fmtMoney(estGrossMargin)}
              </b>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <AuditLineCompact
              bills={bills}
              userLabel={user?.email?.split("@")[0] ?? "papa"}
            />

            <span
              className={cn(
                "font-extrabold tabular-nums",
                diffOk ? "text-emerald-700" : "text-rose-600",
              )}
            >
              {diffOk ? "Balanced" : "Mismatch"}
            </span>

            {selectedCount > 0 ? (
              <span className="font-semibold text-blue-700">
                {selectedCount} selected
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <VipConfirmDialog
        open={deleteTarget !== null}
        title="Delete Bill?"
        message={
          deleteTarget
            ? `Bill ${deleteTarget.bill_number} for ${deleteTarget.customer_name} will be permanently deleted.`
            : ""
        }
        confirmLabel="Delete Bill"
        cancelLabel="Keep Bill"
        loading={deleting}
        onConfirm={() => void confirmDeleteBill()}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />

      <DesktopToolbar
        moduleName="Daily Billing"
        currentDate={activeDate}
        mode={draft.editingId ? "edit" : bills.length > 0 && !editMode ? "view" : "add"}
        saving={saving}
        onAdd={() => {
          void startNewBilling();
        }}
        onEdit={() => {
          const selectedBill = bills.find(
            (bill) => selection[bill.id],
          );

          if (bills.length === 0) {
            toast.error("No saved voucher to edit");
            return;
          }

          setEditMode(true);

          if (selectedBill) {
            void editBill(selectedBill);
          } else {
            setDraft(emptyDraft());
            setDraftResetSignal((n) => n + 1);
            setTimeout(() => focusField("customer"), 0);
            toast.success("Voucher unlocked for editing");
          }
        }}
        onDelete={() => {
          const pending = pendingBills.find((x) => selection[x.id]);

          if (pending) {
            setPendingBills((rows) =>
              rows.filter((row) => row.id !== pending.id),
            );
            setSelection({});
            return;
          }

          const b = bills.find((x) => selection[x.id]);

          if (b) void deleteBill(b);
          else toast.error("Select a row first");
        }}
        onSave={() => {
          void saveVoucher();
        }}
        onUpdate={() => {
      if (!draft.editingId) {
        toast.error("Select a saved row and click Edit first");
        return;
      }

      void saveDraft();
    }}
        onCancel={() => void cancelBilling()}
        onFirst={() => void openBillingBoundaryDate("first")}
        onPrevious={() => void openBillingSavedDate("previous")}
        onNext={() => void openBillingSavedDate("next")}
        onLast={() => void openBillingBoundaryDate("last")}
        onPrintPreview={() => printBills(selectedCount > 0)}
        onPrint={() => printBills(selectedCount > 0)}
        onClose={() => window.history.back()}
        allowNavigationOutsideView
        disabledKeys={[
          ...(!canPrint ? ["print", "preview"] : []),
          ...(pendingBills.length === 0 ? ["save"] : []),
        ]}
      />
    </div>
  );
}

function CustomerTrafficIndicator({
  customerName,
  outstanding,
  limit,
}: {
  customerName: string;
  outstanding: number;
  limit: number | null;
}) {
  const usedPercent =
    limit && limit > 0
      ? Math.max(0, (outstanding / limit) * 100)
      : null;

  const status =
    !customerName
      ? "idle"
      : !limit
        ? "unset"
        : outstanding > limit
          ? "action"
          : usedPercent !== null && usedPercent >= 80
            ? "watch"
            : "good";

  const config =
    status === "good"
      ? {
          label: "GOOD",
          text: "text-emerald-300",
          panel: "bg-emerald-50/80 border-emerald-200/80",
          activeLight: "green",
        }
      : status === "watch"
        ? {
            label: "WATCH",
            text: "text-blue-700",
            panel: "bg-amber-50/70 border-amber-300/25",
            activeLight: "amber",
          }
        : status === "action"
          ? {
              label: "ACTION",
              text: "text-rose-600",
              panel: "bg-rose-50/80 border-rose-200/80",
              activeLight: "red",
            }
          : status === "unset"
            ? {
                label: "LIMIT NOT SET",
                text: "text-slate-700",
                panel: "bg-white/55 border-white/80",
                activeLight: "none",
              }
            : {
                label: "SELECT CUSTOMER",
                text: "text-emerald-700/70",
                panel: "bg-white/55 border-white/80",
                activeLight: "none",
              };

  return (
    <div
      className={cn(
        "rounded-xl border px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_8px_20px_rgba(0,0,0,0.22)] backdrop-blur-xl",
        config.panel,
      )}
      title={
        !customerName
          ? "Select a customer to view status"
          : !limit
            ? "Set this customer's limit in Customer Master"
            : `${customerName}: ${fmtMoney(outstanding)} outstanding against ${fmtMoney(limit)} limit`
      }
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-emerald-700/50">
            Customer Traffic
          </div>

          <div
            className={cn(
              "truncate text-[11px] font-black uppercase",
              config.text,
            )}
          >
            {customerName || "No Customer"}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/70 bg-white/55 px-2 py-1 shadow-inner">
          <span
            className={cn(
              "h-2.5 w-2.5 rounded-full",
              config.activeLight === "green"
                ? "bg-emerald-400 ring-4 ring-emerald-400/20"
                : "bg-emerald-200",
            )}
          />

          <span
            className={cn(
              "h-2.5 w-2.5 rounded-full",
              config.activeLight === "amber"
                ? "bg-amber-400 ring-4 ring-amber-400/20"
                : "bg-amber-200",
            )}
          />

          <span
            className={cn(
              "h-2.5 w-2.5 rounded-full",
              config.activeLight === "red"
                ? "bg-rose-400 ring-4 ring-rose-400/20"
                : "bg-rose-200",
            )}
          />
        </div>
      </div>

      <div className="mt-1 flex items-center justify-between gap-2">
        <span
          className={cn(
            "text-[9px] font-black tracking-wider",
            config.text,
          )}
        >
          {config.label}
        </span>

        <span className="truncate text-[10px] font-extrabold tabular-nums text-slate-700/75">
          {limit
            ? `${Math.round(usedPercent ?? 0)}% | ${fmtMoney(limit)}`
            : "Customer Master"}
        </span>
      </div>
    </div>
  );
}

function FormLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "flex items-center justify-start gap-1.5 pr-1 text-[14px] font-bold text-slate-700",
        className,
      )}
    >
      <span>{children}</span>
      <span className="text-blue-700/65">:</span>
    </label>
  );
}

function ThBlue({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      className={cn(
        "px-2 py-2 text-left text-[14px] font-extrabold uppercase tracking-wide !text-slate-800",
        className,
      )}
    >
      {children}
    </th>
  );
}

function CompactRow({
  label,
  value,
  bold,
  tone,
  right,
}: {
  label: string;
  value: string;
  bold?: boolean;
  tone?: "red" | "green" | "amber";
  right?: boolean;
}) {
  const toneCls =
    tone === "red"
      ? "text-rose-600"
      : tone === "green"
        ? "text-emerald-700"
        : tone === "amber"
          ? "text-blue-700"
          : "text-slate-900";

  return (
    <div
      className={cn(
        "grid grid-cols-[max-content_max-content] items-baseline justify-start gap-4 border-b border-white/80 py-1.5",
        right && "text-left",
      )}
    >
      <span
        className={cn(
          "font-bold text-slate-700",
          bold ? "text-[14px]" : "text-[13px]",
        )}
      >
        {label}
      </span>

      <span
        className={cn(
          "font-extrabold tabular-nums",
          bold ? "text-[15px]" : "text-[14px]",
          toneCls,
        )}
      >
        {value}
      </span>
    </div>
  );
}

function AuditLineCompact({
  bills,
  userLabel,
}: {
  bills: DailyBill[];
  userLabel: string;
}) {
  if (bills.length === 0) {
    return <span className="italic">No entries yet</span>;
  }

  const sortedC = [...bills].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );

  const sortedU = [...bills].sort((a, b) =>
    b.updated_at.localeCompare(a.updated_at),
  );

  const fmtDT = (s: string) =>
    new Date(s).toLocaleString(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <span className="italic">
      Created{" "}
      <b className="not-italic font-semibold text-slate-700/80">
        {fmtDT(sortedC[0].created_at)}
      </b>{" "}
      by{" "}
      <b className="not-italic font-semibold text-blue-700">
        {userLabel}
      </b>
      {" | "} Modified{" "}
      <b className="not-italic font-semibold text-slate-700/80">
        {fmtDT(sortedU[0].updated_at)}
      </b>{" "}
      by{" "}
      <b className="not-italic font-semibold text-blue-700">
        {userLabel}
      </b>
    </span>
  );
}

function CustomerAutocomplete({
  customers,
  value,
  label,
  resetSignal,
  disabled = false,
  onClear,
  onSelect,
}: {
  customers: BillingParty[];
  value: string | null;
  label: string;
  resetSignal?: unknown;
  disabled?: boolean;
  onClear: () => void;
  onSelect: (party: BillingParty) => void;
}) {
  const [query, setQuery] = useState(label);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const [browserAutofillGuard, setBrowserAutofillGuard] = useState(true);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const typingRef = useRef(false);

  useEffect(() => {
    if (!typingRef.current) {
      setQuery(label.toUpperCase());
    }
  }, [label]);

  useEffect(() => {
    if (!value && !typingRef.current) {
      setQuery("");
      setOpen(false);
      setHighlight(-1);
    }
  }, [resetSignal, value]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();

    if (!q) return customers.slice(0, 50);

    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.phone ?? "").toLowerCase().includes(q),
      )
      .slice(0, 50);
  }, [customers, query]);

  useEffect(() => {
    if (!open) setHighlight(-1);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const pick = (c: BillingParty) => {
    typingRef.current = false;
    setQuery(c.name.toUpperCase());
    setOpen(false);
    setHighlight(-1);
    onSelect(c);
  };

  return (
    <div ref={wrapRef} className="relative">
      <Input
        data-entry="customer"
        type="search"
        name="erp-party-lookup"
        role="combobox"
        aria-autocomplete="list"
        autoComplete="one-time-code"
        autoCorrect="off"
        autoCapitalize="characters"
        spellCheck={false}
        data-lpignore="true"
        data-1p-ignore="true"
        data-form-type="other"
        disabled={disabled}
        readOnly={browserAutofillGuard}
        value={query}
        placeholder="TYPE NAME (E.G. 'WAL' TO 'WALI')..."
        onMouseDown={() => {
          if (browserAutofillGuard) setBrowserAutofillGuard(false);
        }}
        onFocus={(e) => {
          if (browserAutofillGuard) {
            const input = e.currentTarget;
            setBrowserAutofillGuard(false);
            requestAnimationFrame(() => input.focus());
          }
          setOpen(false);
          setHighlight(-1);
        }}
        onChange={(e) => {
          const nextQuery = e.target.value.toUpperCase();

          typingRef.current = true;
          setQuery(nextQuery);
          setOpen(nextQuery.trim().length > 0);
          setHighlight(-1);

          if (value) onClear();

          if (nextQuery.length === 0) {
            typingRef.current = false;
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();

            if (
              query.trim().length === 0 ||
              suggestions.length === 0
            ) {
              return;
            }

            setOpen(true);
            setHighlight((current) =>
              current < 0
                ? 0
                : Math.min(current + 1, suggestions.length - 1),
            );
          } else if (e.key === "ArrowUp") {
            e.preventDefault();

            if (!open || suggestions.length === 0) return;

            setHighlight((current) =>
              current <= 0 ? 0 : current - 1,
            );
          } else if (e.key === "Enter") {
            e.preventDefault();

            if (value && !open) {
              focusField("weight");
              return;
            }

            if (
              query.trim().length === 0 ||
              suggestions.length === 0
            ) {
              return;
            }

            if (!open || highlight < 0) {
              setOpen(true);
              setHighlight(0);
              return;
            }

            const selectedSuggestion = suggestions[highlight];

            if (selectedSuggestion) pick(selectedSuggestion);
          } else if (e.key === "Escape") {
            setOpen(false);
            setHighlight(-1);
          }
        }}
        className={cn(
          "h-9 rounded-lg px-2 text-[13px] font-semibold uppercase",
          value
            ? "border-amber-300/40 bg-blue-100/35 font-medium"
            : "",
        )}
      />

      {open && suggestions.length > 0 ? (
        <div className="absolute left-0 z-[100] mt-1 max-h-80 w-80 max-w-[95vw] overflow-auto rounded-xl border border-white/80 bg-white/95 shadow-2xl backdrop-blur-2xl">
          {suggestions.map((c, i) => (
            <button
              key={c.key}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                pick(c);
              }}
              onMouseEnter={() => setHighlight(i)}
              className={cn(
                "flex w-full items-center justify-between gap-2 border-b border-slate-200/60 px-2 py-1.5 text-left text-[12px] last:border-b-0",
                i === highlight
                  ? "bg-blue-100 text-blue-700"
                  : "text-slate-900 hover:bg-blue-50",
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate font-semibold uppercase">
                  {c.name}
                </span>
                {c.kind === "VENDOR" ? (
                  <span className="shrink-0 rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-700">
                    VENDOR
                  </span>
                ) : null}
              </span>

              {c.phone ? (
                <span className="shrink-0 text-[10px] text-emerald-700/50">
                  {c.phone}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      ) : open && suggestions.length === 0 ? (
        <div className="absolute left-0 z-[100] mt-1 w-80 rounded-xl border border-white/80 bg-white/95 p-2 text-[12px] shadow-2xl backdrop-blur-2xl">
          <div className="mb-1 text-slate-500">
            No customer/vendor found.
          </div>

          <a
            href="/customers"
            className="inline-flex items-center gap-1 text-[11px] text-blue-700 underline"
          >
            <UserPlus className="h-3 w-3" />
            Add in Customer Master
          </a>
        </div>
      ) : null}
    </div>
  );
}

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];

  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }

  return out.length ? out : [[]];
}

function escapeHtml(s: string) {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c]!,
  );
}

function fmtPlain(n: number) {
  const rounded = Math.floor(Number(n) + 0.5);

  return rounded.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}












