import { createFileRoute } from "@tanstack/react-router";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  computePurchaseTotals,
  fetchPurchases,
  remainingBalance,
  type Purchase,
  type RateStatus,
} from "@/lib/purchases";
import { localDb as supabase } from "@/integrations/local-db/client";
import { fmtMoney } from "@/lib/format";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { ERP_MODULE_KEYS, usePermissions } from "@/lib/permissions";
import { CalendarDays, ChevronDown, Search } from "lucide-react";
import { toast } from "sonner";
import { DesktopToolbar } from "@/components/DesktopToolbar";
import { useLogToolbarState } from "@/lib/toolbar-log";
import { VipConfirmDialog, playVipSound } from "@/components/VipConfirmDialog";
import {
  deleteVoucher,
  ensureCustomerAccount,
  ensureVendorAccount,
  getControlByCode,
  postVoucher,
  updateVoucher,
  type PostVoucherInput,
} from "@/lib/accounts";
export const Route = createFileRoute("/_authenticated/purchases")({
  component: PurchasesPage,
  ssr: false,
  head: () => ({
    meta: [{ title: "Purchase Inventory — Tahseen Poultry Services" }],
  }),
});

const db = supabase as any;

type VendorMasterOption = {
  id: string;
  name: string;
  supplier_code: string | null;
  party_type: "VENDOR" | "CUSTOMER";
  role_label: "VENDOR" | "CUSTOMER" | "BOTH";
};

type Draft = {
  editingId: string | null;
  vendor_id: string | null;
  party_type: "VENDOR" | "CUSTOMER" | null;
  date: string;
  location: string;
  supplier: string;
  item_description: string;
  bridge_name: string;
  vehicle_number: string;
  crates: string;
  num_birds: string;
  gross_weight: string;
  rate: string;
  rate_status: RateStatus;
  remarks: string;
};
type PendingRow = Draft & { tempId: string };
const today = () => new Date().toISOString().slice(0, 10);
const blank = (date = today()): Draft => ({
  editingId: null,
  vendor_id: null,
  party_type: null,
  date,
  location: "Sindh / Outstation",
  supplier: "",
  item_description: "HEN",
  bridge_name: "",
  vehicle_number: "",
  crates: "",
  num_birds: "",
  gross_weight: "",
  rate: "",
  rate_status: "confirmed",
  remarks: "",
});
const n = (v: string | number) => Number(v) || 0;
const deductionFor = (crates: string | number, location: string) =>
  +(
    n(crates) * (location.trim().toLowerCase() === "local" ? 0.75 : 0.5)
  ).toFixed(3);
const values = (d: Draft) => {
  const gross = n(d.gross_weight),
    deduction = deductionFor(d.crates, d.location),
    net = Math.max(gross - deduction, 0),
    rate = n(d.rate);
  return { gross, deduction, net, rate, amount: +(net * rate).toFixed(2) };
};
const shiftDate = (d: string, days: number) => {
  const [year, month, day] = d.split("-").map(Number);
  const x = new Date(Date.UTC(year, month - 1, day + days));
  return x.toISOString().slice(0, 10);
};
function formatDateInputDDMMYYYY(value: string): string {
  const [year, month, day] = value.split("-");
  return year && month && day ? `${day}/${month}/${year}` : "";
}

function parseDateInputDDMMYYYY(value: string): string | null {
  const match = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const [, day, month, year] = match;
  const iso = `${year}-${month}-${day}`;
  const parsed = new Date(`${iso}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== Number(year) ||
    parsed.getMonth() + 1 !== Number(month) ||
    parsed.getDate() !== Number(day)
    ? null
    : iso;
}
const formatDisplayDate = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  if (!year || !month || !day || !monthNames[month - 1]) return date;

  return `${String(day).padStart(2, "0")}-${monthNames[month - 1]}-${year}`;
};
const focus = (name: string) =>
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(`[data-pentry="${name}"]`);
    el?.focus();
    if (el instanceof HTMLInputElement) el.select();
  });
const enterTo = (name: string) => (e: KeyboardEvent) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  focus(name);
};

type PurchaseAccountingSource = {
  id: string;
  party_id?: string | null;
  party_type?: "VENDOR" | "CUSTOMER" | null;
  date: string;
  supplier: string;
  total_amount: number;
  vehicle_number: string | null;
  notes: string | null;
};

async function buildPurchaseAccountingInput(
  userId: string,
  purchase: PurchaseAccountingSource,
): Promise<PostVoucherInput> {
  const purchasesAccount = await getControlByCode(userId, "PURCHASES");
  if (!purchasesAccount) {
    throw new Error("Purchases control account is missing");
  }

  let party:
    | {
        id: string;
        name: string;
        opening_balance: number | null;
        party_type: "VENDOR" | "CUSTOMER";
      }
    | null = null;

  if (purchase.party_id && purchase.party_type) {
    const table =
      purchase.party_type === "CUSTOMER" ? "customers" : "vendors";

    const { data, error } = await db
      .from(table)
      .select("id,name,opening_balance")
      .eq("user_id", userId)
      .eq("id", purchase.party_id)
      .maybeSingle();

    if (error) throw error;

    party = data
      ? {
          id: String(data.id),
          name: String(data.name),
          opening_balance:
            data.opening_balance === null
              ? null
              : Number(data.opening_balance || 0),
          party_type: purchase.party_type,
        }
      : null;
  } else {
    const { data, error } = await db
      .from("vendors")
      .select("id,name,opening_balance")
      .eq("user_id", userId)
      .ilike("name", purchase.supplier.trim())
      .limit(2);

    if (error) throw error;

    if ((data?.length ?? 0) > 1) {
      throw new Error(
        `More than one vendor is named "${purchase.supplier}". Select the party from autocomplete.`,
      );
    }

    const firstVendor = data?.[0];
    party = firstVendor
      ? {
          id: String(firstVendor.id),
          name: String(firstVendor.name),
          opening_balance:
            firstVendor.opening_balance === null
              ? null
              : Number(firstVendor.opening_balance || 0),
          party_type: "VENDOR",
        }
      : null;
  }

  if (!party) {
    throw new Error(`Purchase party account not found: ${purchase.supplier}`);
  }

  const partyAccountId =
    party.party_type === "CUSTOMER"
      ? await ensureCustomerAccount(
          userId,
          party.id,
          party.name,
          Number(party.opening_balance || 0),
        )
      : await ensureVendorAccount(
          userId,
          party.id,
          party.name,
          Number(party.opening_balance || 0),
        );

  if (!partyAccountId) {
    throw new Error(`Unable to create party ledger: ${purchase.supplier}`);
  }

  const amount = Number(purchase.total_amount || 0);
  if (amount <= 0) {
    throw new Error("Purchase amount must be greater than zero");
  }

  const supplySuffix =
    party.party_type === "CUSTOMER" ? " (Customer Supply)" : "";

  return {
    voucher_type: "AUTO_PURCHASE",
    voucher_date: purchase.date,
    narration: `Purchase from ${purchase.supplier}${supplySuffix}${
      purchase.vehicle_number ? ` (${purchase.vehicle_number})` : ""
    }`,
    reference: purchase.vehicle_number ?? undefined,
    party_account_id: partyAccountId,
    source_type: "purchase",
    source_id: purchase.id,
    lines: [
      {
        account_id: purchasesAccount.id,
        debit: amount,
        description: purchase.notes ?? undefined,
      },
      {
        account_id: partyAccountId,
        credit: amount,
        description: purchase.notes ?? undefined,
      },
    ],
    party_entries: [
      {
        party_type: party.party_type,
        party_id: party.id,
        account_id: partyAccountId,
        entry_date: purchase.date,
        credit: amount,
        narration: `Purchase from ${purchase.supplier}${supplySuffix}`,
        reference_type: "purchase",
        reference_id: purchase.id,
        voucher_line_number: 2,
      },
    ],
  };
}

async function findPurchaseVoucherId(
  userId: string,
  purchaseId: string,
): Promise<string | null> {
  const { data, error } = await (supabase as any)
    .from("voucher_details")
    .select("voucher_id")
    .eq("user_id", userId)
    .eq("reference_type", "purchase")
    .eq("reference_id", purchaseId)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data?.voucher_id ? String(data.voucher_id) : null;
}

function PurchasesPage() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const qc = useQueryClient();
  const canCreate = can(ERP_MODULE_KEYS.PURCHASES, "create");
  const canEdit = can(ERP_MODULE_KEYS.PURCHASES, "edit");
  const canDelete = can(ERP_MODULE_KEYS.PURCHASES, "delete");
  const canPrint = can(ERP_MODULE_KEYS.PURCHASES, "print");
  const canBackdate = can(ERP_MODULE_KEYS.PURCHASES, "backdate");

  const denyAction = (action: string) => {
    toast.error(`You do not have permission to ${action}`);
  };
  const { data: items = [], isFetched: purchasesFetched } = useQuery({
    queryKey: ["purchases"],
    queryFn: fetchPurchases,
  });

  const { data: vendorMaster = [] } = useQuery({
    queryKey: ["purchase-vendor-master", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      if (!user?.id) return [] as VendorMasterOption[];

      const [vendorsResult, customersResult] = await Promise.all([
        db
          .from("vendors")
          .select("id,name,supplier_code,account_status,party_role")
          .eq("user_id", user.id)
          .neq("account_status", "closed")
          .order("name", { ascending: true }),
        db
          .from("customers")
          .select("id,name,customer_code,account_status,party_role")
          .eq("user_id", user.id)
          .neq("account_status", "closed")
          .eq("party_role", "customer")
          .order("name", { ascending: true }),
      ]);

      if (vendorsResult.error) throw vendorsResult.error;
      if (customersResult.error) throw customersResult.error;

      const vendors = ((vendorsResult.data ?? []) as Array<{
        id: string;
        name: string;
        supplier_code: string | null;
        party_role: string | null;
      }>).map((vendor) => ({
        id: vendor.id,
        name: vendor.name,
        supplier_code: vendor.supplier_code,
        party_type: "VENDOR" as const,
        role_label:
          vendor.party_role === "both" ? ("BOTH" as const) : ("VENDOR" as const),
      }));

      const customers = ((customersResult.data ?? []) as Array<{
        id: string;
        name: string;
        customer_code: string | null;
      }>).map((customer) => ({
        id: customer.id,
        name: customer.name,
        supplier_code: customer.customer_code,
        party_type: "CUSTOMER" as const,
        role_label: "CUSTOMER" as const,
      }));

      return [...vendors, ...customers].sort((a, b) =>
        a.name.localeCompare(b.name),
      );
    },
  });
  const { data: purchasePartyBalances = [] } = useQuery({
    queryKey: [
      "purchase-party-balances",
      user?.id,
      items.map((purchase) => purchase.updated_at).join("|"),
    ],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await db
        .from("party_balances")
        .select("party_type,party_id,debit_minus_credit");

      if (error) throw error;
      return (data ?? []) as Array<{
        party_type: "VENDOR" | "CUSTOMER";
        party_id: string;
        debit_minus_credit: number | string | null;
      }>;
    },
  });
  const [activeDate, setActiveDate] = useState(today());
  const purchaseDatePickerRef = useRef<HTMLInputElement>(null);
  const [dateInputText, setDateInputText] = useState(() =>
    formatDateInputDDMMYYYY(today()),
  );
  const [draft, setDraft] = useState<Draft>(blank());
  const [pending, setPending] = useState<PendingRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const selectAllRef = useRef<HTMLInputElement>(null);
  const clearSelection = () => {
    setSelectedId(null);
    setSelectedIds(new Set());
  };
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const initializedDateRef = useRef(false);
  const previousVoucherDateRef = useRef<string | null>(null);
  const [newVoucherMode, setNewVoucherMode] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [pendingRatesExpanded, setPendingRatesExpanded] = useState(false);
  const filtered = useMemo(
    () => items.filter((p) => p.date === activeDate),
    [items, activeDate],
  );
  const pendingForDate = useMemo(
    () => pending.filter((p) => p.date === activeDate),
    [pending, activeDate],
  );
  const suppliers = useMemo(
    () => vendorMaster,
    [vendorMaster],
  );
  const weighbridges = useMemo(
    () => [...new Set(items.map((p) => p.bridge_name).filter((name): name is string => Boolean(name?.trim())))]
      .sort((a, b) => a.localeCompare(b)),
    [items],
  );
  const savedDates = useMemo(
    () => [...new Set(items.map((p) => p.date))].sort(),
    [items],
  );
  const voucherLocked = filtered.length > 0 && !editMode;
  const ticker = useMemo(
    () => items.filter((p) => p.rate_status === "pending"),
    [items],
  );
  const displayRows = useMemo<Purchase[]>(
    () => [
      ...filtered,
      ...pendingForDate.map((p) => {
        const v = values(p);
        return {
          id: p.tempId,
          voucher_number: "UNSAVED",
          user_id: user?.id ?? "",
          date: p.date,
          supplier: p.supplier,
          location: p.location,
          item_description: p.item_description,
          bridge_name: p.bridge_name,
          vehicle_number: p.vehicle_number,
          driver_name: null,
          invoice_number: null,
          crates: n(p.crates),
          num_birds: n(p.num_birds),
          gross_weight: v.gross,
          deduction: v.deduction,
          total_weight: v.net,
          rate_per_kg: v.rate,
          total_amount: v.amount,
          paid_amount: 0,
          notes: p.remarks || null,
          rate_status: p.rate_status,
          rate_confirmed_at: null,
          created_at: "",
          updated_at: "",
        };
      }),
    ],
    [filtered, pendingForDate, user?.id],
  );
  const totals = useMemo(
    () => computePurchaseTotals(displayRows),
    [displayRows],
  );
  const visibleRowIds = useMemo(
    () => displayRows.map((row) => row.id),
    [displayRows],
  );
  const selectedVisibleCount = visibleRowIds.filter((id) =>
    selectedIds.has(id),
  ).length;
  const allVisibleSelected =
    visibleRowIds.length > 0 && selectedVisibleCount === visibleRowIds.length;
  const someVisibleSelected =
    selectedVisibleCount > 0 && !allVisibleSelected;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  const partyBalanceByKey = useMemo(() => {
    const balances = new Map<string, number>();
    for (const row of purchasePartyBalances) {
      balances.set(
        `${row.party_type}:${row.party_id}`,
        Number(row.debit_minus_credit || 0),
      );
    }
    return balances;
  }, [purchasePartyBalances]);

  const purchaseNetPayable = (purchase: Purchase) => {
    const linkedPurchase = purchase as Purchase & {
      party_id?: string | null;
      party_type?: "VENDOR" | "CUSTOMER" | null;
    };
    const matchedParty = linkedPurchase.party_id
      ? {
          id: linkedPurchase.party_id,
          party_type: linkedPurchase.party_type ?? "VENDOR",
        }
      : vendorMaster.find(
          (party) =>
            party.name.trim().toLocaleUpperCase() ===
            purchase.supplier.trim().toLocaleUpperCase(),
        );

    if (matchedParty) {
      const signedBalance = partyBalanceByKey.get(
        `${matchedParty.party_type}:${matchedParty.id}`,
      );
      if (signedBalance !== undefined) {
        // Party balances are debit-minus-credit. A vendor payable is the
        // credit-side amount, therefore payable = credit minus debit.
        return Math.max(0, -signedBalance);
      }
    }

    // Legacy/unlinked rows remain usable until their party link is repaired.
    return remainingBalance(purchase);
  };

  const calc = values(draft);
  const birdAverage =
    n(draft.num_birds) > 0 ? calc.net / n(draft.num_birds) : 0;
  const selectedPurchase = items.find((p) => p.id === selectedId) ?? null;
  const visibleVoucherNo = newVoucherMode
    ? `PUR-${activeDate.replace(/-/g, "")}-NEW`
    : selectedPurchase?.voucher_number ?? "SELECT A ROW";
  const currentOutstanding = selectedPurchase
    ? purchaseNetPayable(selectedPurchase)
    : draft.supplier.trim()
      ? calc.amount
      : 0;
  useLogToolbarState(
    "Purchase Inventory",
    activeDate,
    `${displayRows.length} row(s)`,
  );

  const openDate = (date?: string) => {
    if (!date) return;
    setActiveDate(date);
    setDateInputText(formatDateInputDDMMYYYY(date));
    setDraft(blank(date));
    clearSelection();
    setEditMode(false);
  };

  useEffect(() => {
    if (!purchasesFetched || initializedDateRef.current) return;
    initializedDateRef.current = true;
    const lastSavedDate = savedDates.at(-1);
    if (lastSavedDate) {
      setActiveDate(lastSavedDate);
      setDraft(blank(lastSavedDate));
      setEditMode(false);
    }
  }, [purchasesFetched, savedDates]);

  const startNewVoucher = () => {
    if (!canCreate) {
      denyAction("create Purchase Vouchers");
      return;
    }
    const baseDate = activeDate || savedDates.at(-1) || today();
    const nextDate = shiftDate(baseDate, 1);
    previousVoucherDateRef.current = activeDate;
    setNewVoucherMode(true);
    setEditMode(false);
    setActiveDate(nextDate);
    setDraft(blank(nextDate));
    clearSelection();
    requestAnimationFrame(() => focus("supplier"));
  };

  const cancelVoucher = () => {
    if (newVoucherMode) {
      const previousDate = previousVoucherDateRef.current ?? savedDates.at(-1);
      setPending((rows) => rows.filter((row) => row.date !== activeDate));
      setNewVoucherMode(false);
      setEditMode(false);
      previousVoucherDateRef.current = null;
      if (previousDate) {
        setActiveDate(previousDate);
        setDraft(blank(previousDate));
      } else {
        const fallback = today();
        setActiveDate(fallback);
        setDraft(blank(fallback));
      }
      clearSelection();
      return;
    }
    setPending((rows) => rows.filter((row) => row.date !== activeDate));
    setDraft(blank(activeDate));
    clearSelection();
    setEditMode(false);
    toast.success("Changes cancelled");
  };

  const openFirstSavedDate = () => {
    const first = savedDates[0];
    if (!first) return toast.error("No saved purchase voucher");
    setNewVoucherMode(false);
    previousVoucherDateRef.current = null;
    openDate(first);
  };

  const openLastSavedDate = () => {
    const last = savedDates.at(-1);
    if (!last) return toast.error("No saved purchase voucher");
    setNewVoucherMode(false);
    previousVoucherDateRef.current = null;
    openDate(last);
  };

  const openPreviousSavedDate = () => {
    const previous = [...savedDates].reverse().find((date) => date < activeDate);
    if (!previous) return toast.info("Already at first saved voucher");
    setNewVoucherMode(false);
    previousVoucherDateRef.current = null;
    openDate(previous);
  };

  const openNextSavedDate = () => {
    const next = savedDates.find((date) => date > activeDate);
    if (!next) return toast.info("Already at last saved voucher");
    setNewVoucherMode(false);
    previousVoucherDateRef.current = null;
    openDate(next);
  };
  const validate = () => {
    if (!draft.supplier.trim()) {
      toast.error("Enter vendor / farm");
      focus("supplier");
      return false;
    }
    if (calc.net <= 0) {
      toast.error("Net weight must be greater than zero");
      focus("gross_weight");
      return false;
    }
    if (calc.rate <= 0) {
      toast.error(
        draft.rate_status === "pending"
          ? "Enter a temporary / dummy rate"
          : "Enter confirmed rate",
      );
      focus("rate");
      return false;
    }
    return true;
  };
  const payload = (d: Draft) => {
    const v = values(d);
    return {
      date: d.date,
      supplier: d.supplier.trim(),
      location: d.location,
      item_description: d.item_description.trim() || null,
      bridge_name: d.bridge_name.trim() || null,
      vehicle_number: d.vehicle_number.trim(),
      crates: n(d.crates),
      num_birds: n(d.num_birds),
      gross_weight: v.gross,
      deduction: v.deduction,
      total_weight: v.net,
      rate_per_kg: v.rate,
      total_amount: v.amount,
      paid_amount: 0,
      notes: d.remarks.trim() || null,
      rate_status: d.rate_status,
      rate_confirmed_at:
        d.rate_status === "confirmed" ? new Date().toISOString() : null,
    } as const;
  };

  const stageDraft = () => {
    if (voucherLocked) {
      toast.error("Click Edit to unlock this saved voucher");
      return;
    }
    if (!canCreate && !draft.editingId) {
      denyAction("create Purchase Voucher entries");
      return;
    }
    if (draft.editingId) {
      void updateRow();
      return;
    }
    if (!validate()) return;
    setPending((rows) => [
      ...rows,
      { ...draft, date: activeDate, tempId: `pending-${crypto.randomUUID()}` },
    ]);
    setDraft(blank(activeDate));
    clearSelection();
    requestAnimationFrame(() => focus("supplier"));
    toast.success("Purchase entry added to voucher");
  };

  const finalSave = async () => {
    if (!user) return;
    if (voucherLocked) {
      toast.error("Click Edit to unlock this saved voucher");
      return;
    }
    if (!canCreate) {
      denyAction("create Purchase Vouchers");
      return;
    }
    if (activeDate < today() && !canBackdate) {
      denyAction("save backdated Purchase Vouchers");
      return;
    }

    let rows = pendingForDate;
    if (draft.supplier.trim() && !draft.editingId) {
      if (!validate()) return;
      rows = [
        ...rows,
        { ...draft, date: activeDate, tempId: `pending-${crypto.randomUUID()}` },
      ];
    }

    if (!rows.length) {
      toast.error("No UNSAVED entries");
      return;
    }

    setSaving(true);
    const insertedPurchaseIds: string[] = [];
    const postedPostings: Array<{ voucherId: string; sourceId: string }> = [];

    try {
      const records = rows.map((d) => ({ ...payload(d), user_id: user.id }));

      const { data: inserted, error } = await (supabase as any)
        .from("purchases")
        .insert(records)
        .select("*");

      if (error) throw error;
      if (!inserted?.length) {
        throw new Error("Purchase rows were not returned after save");
      }

      insertedPurchaseIds.push(...inserted.map((row: Purchase) => row.id));

      const vendorNames = [
        ...new Set(
          rows
            .filter((row) => row.party_type !== "CUSTOMER")
            .map((row) => row.supplier.trim()),
        ),
      ];
      const { ensureVendor } = await import("@/lib/sync");
      await Promise.all(
        vendorNames.map((name) => ensureVendor(user.id, name)),
      );

      const rowBySupplier = new Map(
        rows.map((row) => [row.supplier.trim().toLowerCase(), row]),
      );
      const accountingJobs = await Promise.all(
        (inserted as Purchase[]).map(async (purchase) => {
          const sourceRow = rowBySupplier.get(
            purchase.supplier.trim().toLowerCase(),
          );

          return buildPurchaseAccountingInput(user.id, {
            id: purchase.id,
            party_id: sourceRow?.vendor_id ?? null,
            party_type: sourceRow?.party_type ?? null,
            date: purchase.date,
            supplier: purchase.supplier,
            total_amount: purchase.total_amount,
            vehicle_number: purchase.vehicle_number || null,
            notes: purchase.notes,
          });
        }),
      );

      // Sequential posting preserves collision-safe voucher numbering.
      for (const accountingInput of accountingJobs) {
        const voucher = await postVoucher(user.id, accountingInput);
        postedPostings.push({
          voucherId: voucher.id,
          sourceId: String(accountingInput.source_id ?? ""),
        });
      }

      setPending((existing) =>
        existing.filter((row) => row.date !== activeDate),
      );
      setDraft(blank(activeDate));
      clearSelection();
      setNewVoucherMode(false);
      setEditMode(false);
      previousVoucherDateRef.current = null;

      await qc.invalidateQueries({ queryKey: ["purchases"] });
      void qc.invalidateQueries({ queryKey: ["vendors"] });
      void qc.invalidateQueries({ queryKey: ["purchase-vendor-master"] });
      void qc.invalidateQueries({ queryKey: ["vouchers"] });
      void qc.invalidateQueries({ queryKey: ["accounts"] });

      playVipSound("success");
      toast.success(
        `${inserted.length} purchase entries saved with accounting`,
      );
    } catch (e) {
      await Promise.allSettled(
        postedPostings
          .filter((posting) => posting.sourceId)
          .map((posting) =>
            deleteVoucher(
              user.id,
              posting.voucherId,
              "purchase",
              posting.sourceId,
            ),
          ),
      );

      if (insertedPurchaseIds.length) {
        await (supabase as any)
          .from("purchases")
          .delete()
          .in("id", insertedPurchaseIds);
      }

      playVipSound("error");
      toast.error("Purchase save rolled back", {
        description: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setSaving(false);
    }
  };

  const loadRow = (p: Purchase) => {
    setSelectedId(p.id);
    setSelectedIds(new Set([p.id]));
    setDraft({
      editingId: p.id,
      vendor_id:
        vendorMaster.find(
          (party) =>
            party.name.trim().toLowerCase() ===
            p.supplier.trim().toLowerCase(),
        )?.id ?? null,
      party_type:
        vendorMaster.find(
          (party) =>
            party.name.trim().toLowerCase() ===
            p.supplier.trim().toLowerCase(),
        )?.party_type ?? null,
      date: p.date,
      location: p.location ?? "Sindh / Outstation",
      supplier: p.supplier,
      item_description: p.item_description ?? "HEN",
      bridge_name: p.bridge_name ?? "",
      vehicle_number: p.vehicle_number,
      crates: String(p.crates || ""),
      num_birds: String(p.num_birds || ""),
      gross_weight: String(p.gross_weight || ""),
      rate: String(p.rate_per_kg || ""),
      rate_status: p.rate_status,
      remarks: p.notes ?? "",
    });
  };

  const loadPendingRow = (row: PendingRow) => {
    setSelectedId(row.tempId);
    setSelectedIds(new Set([row.tempId]));
    setDraft({ ...row, editingId: row.tempId });
    requestAnimationFrame(() => focus("supplier"));
  };

  const updateRow = async () => {
    if (!draft.editingId || !validate()) return;

    const pendingRow = pending.find((row) => row.tempId === draft.editingId);
    if (pendingRow) {
      if (!canCreate) {
        denyAction("change unsaved Purchase Voucher entries");
        return;
      }
      setPending((rows) =>
        rows.map((row) =>
          row.tempId === pendingRow.tempId
            ? { ...draft, editingId: null, tempId: pendingRow.tempId }
            : row,
        ),
      );
      setDraft(blank(activeDate));
      clearSelection();
      toast.success("Unsaved purchase entry updated");
      return;
    }

    if (!user) return;
    if (!canEdit) {
      denyAction("edit Purchase Vouchers");
      return;
    }
    if (activeDate < today() && !canBackdate) {
      denyAction("edit backdated Purchase Vouchers");
      return;
    }

    const old = items.find((p) => p.id === draft.editingId);
    if (!old) {
      toast.error("Saved purchase row not found");
      return;
    }

    setSaving(true);
    try {
      const next = payload(draft);

      if (draft.party_type !== "CUSTOMER") {
        const { ensureVendor } = await import("@/lib/sync");
        await ensureVendor(user.id, next.supplier);
      }

      const { error } = await (supabase as any)
        .from("purchases")
        .update(next)
        .eq("id", old.id);

      if (error) throw error;

      const accountingInput = await buildPurchaseAccountingInput(user.id, {
        id: old.id,
        party_id: draft.vendor_id,
        party_type: draft.party_type,
        date: next.date,
        supplier: next.supplier,
        total_amount: next.total_amount,
        vehicle_number: next.vehicle_number || null,
        notes: next.notes,
      });

      const linkedVoucherId = await findPurchaseVoucherId(user.id, old.id);

      if (linkedVoucherId) {
        await updateVoucher(user.id, linkedVoucherId, accountingInput);
      } else {
        await postVoucher(user.id, accountingInput);
      }

      if (
        old.rate_per_kg !== next.rate_per_kg ||
        old.rate_status !== next.rate_status
      ) {
        const { error: historyError } = await (supabase as any)
          .from("purchase_rate_history")
          .insert({
            user_id: user.id,
            purchase_id: old.id,
            old_rate: old.rate_per_kg,
            new_rate: next.rate_per_kg,
            old_status: old.rate_status,
            new_status: next.rate_status,
          });

        if (historyError) throw historyError;
      }

      setDraft(blank(activeDate));
      clearSelection();
      setEditMode(false);

      await qc.invalidateQueries({ queryKey: ["purchases"] });
      void qc.invalidateQueries({ queryKey: ["vouchers"] });
      void qc.invalidateQueries({ queryKey: ["accounts"] });
      void qc.invalidateQueries({ queryKey: ["vendors"] });

      playVipSound("success");
      toast.success("Purchase and accounting updated");
    } catch (e) {
      playVipSound("error");
      toast.error("Update failed", {
        description: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setSaving(false);
    }
  };
  const requestDeleteSelected = () => {
    if (!selectedId) {
      toast.error("Select a row first");
      return;
    }
    const isPending =
      selectedId.startsWith("pending-") ||
      pending.some((row) => row.tempId === selectedId);
    if (!isPending && !canDelete) {
      denyAction("delete Purchase Vouchers");
      return;
    }
    if (!isPending && activeDate < today() && !canBackdate) {
      denyAction("delete backdated Purchase Vouchers");
      return;
    }
    setDeleteTargetId(selectedId);
  };

  const confirmDeleteSelected = async () => {
    if (!deleteTargetId || deleting) return;

    setDeleting(true);
    try {
      const isPending =
        deleteTargetId.startsWith("pending-") ||
        pending.some((row) => row.tempId === deleteTargetId);

      if (isPending) {
        setPending((rows) =>
          rows.filter((row) => row.tempId !== deleteTargetId),
        );
        clearSelection();
        setDeleteTargetId(null);
        playVipSound("success");
        toast.success("Unsaved purchase entry deleted");
        return;
      }

      if (!canDelete) {
        denyAction("delete Purchase Vouchers");
        return;
      }
      if (activeDate < today() && !canBackdate) {
        denyAction("delete backdated Purchase Vouchers");
        return;
      }

      if (!user) throw new Error("User session is missing");

      const linkedVoucherId = await findPurchaseVoucherId(
        user.id,
        deleteTargetId,
      );

      if (linkedVoucherId) {
        await deleteVoucher(
          user.id,
          linkedVoucherId,
          "purchase",
          deleteTargetId,
        );
      }

      const { error } = await (supabase as any)
        .from("purchases")
        .delete()
        .eq("id", deleteTargetId);

      if (error) throw error;

      await qc.invalidateQueries({ queryKey: ["purchases"] });
      void qc.invalidateQueries({ queryKey: ["vouchers"] });
      void qc.invalidateQueries({ queryKey: ["accounts"] });
      void qc.invalidateQueries({ queryKey: ["vendors"] });

      clearSelection();
      setDeleteTargetId(null);
      setDraft(blank(activeDate));

      playVipSound("success");
      toast.success("Purchase and accounting deleted");
    } catch (error) {
      playVipSound("error");
      toast.error("Delete failed", {
        description:
          error instanceof Error ? error.message : String(error),
      });
    } finally {
      setDeleting(false);
    }
  };

  const openPurchasePrintView = (autoPrint: boolean) => {
    if (!canPrint) {
      denyAction("print Purchase Vouchers");
      return;
    }
    if (!filtered.length) {
      toast.error("No saved entries to print");
      return;
    }
    const rows = filtered.map((purchase) => `
      <tr>
        <td>${escapeHtml(purchase.voucher_number)}</td>
        <td>${escapeHtml(purchase.supplier)}</td>
        <td>${escapeHtml(purchase.vehicle_number || "—")}</td>
        <td class="num">${purchase.crates}</td>
        <td class="num">${purchase.num_birds}</td>
        <td class="num">${purchase.gross_weight.toFixed(3)}</td>
        <td class="num">${purchase.deduction.toFixed(3)}</td>
        <td class="num">${purchase.total_weight.toFixed(3)}</td>
        <td>${purchase.rate_status.toUpperCase()}</td>
        <td class="num">${purchase.rate_per_kg.toFixed(2)}</td>
        <td class="num">${purchase.total_amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
      </tr>`).join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Purchase Voucher ${activeDate}</title>
      <style>@page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{font-family:Segoe UI,Arial,sans-serif;color:#0f172a;margin:0;padding:18px}.head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #2563eb;padding-bottom:10px;margin-bottom:14px}h1{margin:0;font-size:22px;letter-spacing:1px}.sub{margin-top:4px;color:#475569}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #cbd5e1;padding:7px}th{background:#e0f2fe;text-align:left}.num{text-align:right;font-variant-numeric:tabular-nums}.totals{margin-top:14px;display:grid;grid-template-columns:repeat(6,1fr);gap:8px}.box{border:1px solid #bfdbfe;border-radius:8px;padding:8px;background:#eff6ff}.box b{display:block;margin-top:4px;font-size:14px}.actions{margin:0 0 14px}@media print{.actions{display:none}body{padding:0}}</style></head><body>
      <div class="actions"><button onclick="window.print()">Print</button></div>
      <div class="head"><div><h1>TAHSEEN POULTRY SERVICES</h1><div class="sub">Purchase Inventory Voucher</div></div><div><b>Date:</b> ${escapeHtml(activeDate)}</div></div>
      <table><thead><tr><th>Voucher No.</th><th>Supplier</th><th>Vehicle</th><th>Crates</th><th>Birds</th><th>Gross</th><th>Deduction</th><th>Net</th><th>Status</th><th>Rate</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="totals"><div class="box">Vehicles<b>${totals.totalPurchases}</b></div><div class="box">Gross<b>${totals.totalGross.toFixed(3)}</b></div><div class="box">Deduction<b>${totals.totalDeduction.toFixed(3)}</b></div><div class="box">Net Weight<b>${totals.totalWeight.toFixed(3)}</b></div><div class="box">Avg Rate<b>${totals.averageRate.toFixed(2)}</b></div><div class="box">Total Amount<b>${totals.totalAmount.toLocaleString(undefined,{maximumFractionDigits:2})}</b></div></div>
      ${autoPrint ? '<script>window.onload=()=>window.print();<\/script>' : ''}</body></html>`;
    const popup = window.open("", "_blank", "width=1200,height=800");
    if (!popup) return toast.error("Popup blocked by browser");
    popup.document.write(html);
    popup.document.close();
  };
  useEffect(() => {
    const f = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void finalSave();
      }
      if (e.key === "F5") {
        e.preventDefault();
        void finalSave();
      }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  });

  return (
    <div
      className="purchase-erp -mx-3 -my-3 flex min-h-[calc(100vh-3rem)] flex-col gap-3 p-3 text-slate-900 sm:-mx-4 sm:p-4 [&_input]:!border-sky-200/90 [&_input]:!bg-white/78 [&_input]:!text-slate-900 [&_input]:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_8px_22px_rgba(59,130,246,0.08)] [&_input]:backdrop-blur-xl [&_select]:!border-sky-200/90 [&_select]:!bg-white/78 [&_select]:!text-slate-900 [&_select]:shadow-[inset_0_1px_0_rgba(255,255,255,1),0_8px_22px_rgba(59,130,246,0.08)]"
      style={{
        background:
          "radial-gradient(circle at 9% 8%, rgba(255,255,255,0.96), transparent 26%), radial-gradient(circle at 86% 14%, rgba(168,85,247,0.14), transparent 29%), radial-gradient(circle at 55% 100%, rgba(45,212,191,0.14), transparent 32%), linear-gradient(135deg, #e3f8ff 0%, #edf5ff 48%, #eeeaff 100%)",
        backgroundAttachment: "fixed",
        isolation: "isolate",
        fontFamily: '"Inter", "Segoe UI", Arial, sans-serif',
      }}
    >
      <div className="flex min-h-[106px] items-center justify-between gap-5 rounded-[26px] border border-white/90 bg-white/58 px-6 py-4 shadow-[0_22px_55px_rgba(59,130,246,0.13),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-3xl">
        <div>
          <div className="text-[24px] font-black uppercase tracking-[0.10em] text-slate-900">
            Purchase Inventory
          </div>
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
            Daily live-bird purchase voucher
          </div>
          <div className="mt-1.5 text-[13px] font-black uppercase tracking-wide text-blue-700">
            Voucher No: {visibleVoucherNo}
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2.5">
          <SummaryCard
            label="Purchase Average Rate"
            value={totals.averageRate ? totals.averageRate.toFixed(2) : "0.00"}
          />
          <SummaryCard
            label="Bird Average Weight"
            value={`${birdAverage.toFixed(3)} KG`}
          />
          <SummaryCard label="Bill Amount" value={fmtMoney(calc.amount)} />
          <SummaryCard
            label="Current Outstanding"
            value={fmtMoney(currentOutstanding)}
          />
        </div>
      </div>

      <div
        className={cn(
          "overflow-hidden rounded-2xl border bg-white/68 backdrop-blur-2xl",
          ticker.length
            ? "border-red-300/90 shadow-[0_14px_34px_rgba(239,68,68,0.10),inset_0_1px_0_rgba(255,255,255,1)]"
            : "border-emerald-300/90 shadow-[0_14px_34px_rgba(16,185,129,0.10),inset_0_1px_0_rgba(255,255,255,1)]",
        )}
      >
        <div className="relative flex min-h-10 items-center px-12 py-2.5">
          <div
            className={cn(
              "pending-rate-ticker min-w-0 flex-1 overflow-hidden whitespace-nowrap text-center text-[14px] font-black uppercase tracking-[0.08em]",
              ticker.length ? "text-red-700" : "text-emerald-700",
            )}
          >
            {ticker.length
              ? ticker
                  .map(
                    (p) =>
                      `${formatDisplayDate(p.date)} • ${p.supplier} • ${p.vehicle_number || "NO VEHICLE"} • TEMPORARY RATE ${p.rate_per_kg.toFixed(2)}`,
                  )
                  .join("     ★     ")
              : "NO PENDING PURCHASE RATES"}
          </div>

          <button
            type="button"
            aria-label={
              pendingRatesExpanded
                ? "Collapse pending rates"
                : "Expand pending rates"
            }
            aria-expanded={pendingRatesExpanded}
            disabled={!ticker.length}
            onClick={() => setPendingRatesExpanded((expanded) => !expanded)}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg border border-red-200 bg-white/90 text-red-700 shadow-sm transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronDown
              className={cn(
                "h-5 w-5 transition-transform",
                pendingRatesExpanded && "rotate-180",
              )}
            />
          </button>
        </div>

        {pendingRatesExpanded && ticker.length > 0 ? (
          <div className="max-h-52 overflow-y-auto border-t border-red-200/80 bg-white/82 px-4 py-2">
            {ticker.map((purchase, index) => (
              <div
                key={purchase.id}
                className="grid grid-cols-[42px_120px_minmax(180px,1fr)_150px_180px] items-center gap-3 border-b border-red-100 py-2 text-[13px] font-black uppercase text-slate-900 last:border-b-0"
              >
                <span className="text-center text-red-700">{index + 1}</span>
                <span>{formatDisplayDate(purchase.date)}</span>
                <span>{purchase.supplier}</span>
                <span>{purchase.vehicle_number || "NO VEHICLE"}</span>
                <span className="text-right text-red-700">
                  Temporary Rate {purchase.rate_per_kg.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="relative z-30 m-0 min-w-0 rounded-[24px] border border-white/90 bg-white/55 px-4 py-4 shadow-[0_20px_50px_rgba(59,130,246,0.12),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-3xl">
        <div className="grid grid-cols-12 gap-x-3 gap-y-3">
          <Field label="Date" className="col-span-4">
            <div className="relative w-[180px]">
              <Input
                type="text"
                inputMode="numeric"
                value={dateInputText}
                placeholder="DD/MM/YYYY"
                onChange={(event) => setDateInputText(event.target.value)}
                onBlur={() => {
                  const parsed = parseDateInputDDMMYYYY(dateInputText);
                  if (parsed) openDate(parsed);
                  else setDateInputText(formatDateInputDDMMYYYY(activeDate));
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    const parsed = parseDateInputDDMMYYYY(dateInputText);
                    if (parsed) openDate(parsed);
                    else setDateInputText(formatDateInputDDMMYYYY(activeDate));
                  }
                }}
                className="h-9 rounded-lg pr-10 font-semibold tabular-nums"
              />
              <button
                type="button"
                aria-label="Open purchase calendar"
                onClick={() => purchaseDatePickerRef.current?.showPicker()}
                className="absolute right-0 top-0 flex h-9 w-9 items-center justify-center rounded-r-lg text-slate-600 hover:bg-sky-100 disabled:cursor-not-allowed"
              >
                <CalendarDays className="h-4 w-4" />
              </button>
              <input
                ref={purchaseDatePickerRef}
                type="date"
                aria-label="Choose purchase date"
                value={activeDate}
                onChange={(event) => openDate(event.target.value)}
                className="sr-only"
              />
            </div>
          </Field>
          <fieldset
            disabled={voucherLocked}
            className="contents [&:disabled>*]:cursor-not-allowed [&:disabled>*]:opacity-70"
          >
          <Field label="Location" className="col-span-4">
            <select
              value={draft.location}
              onChange={(e) =>
                setDraft((d) => ({ ...d, location: e.target.value }))
              }
              className="h-9 w-full rounded-lg border px-2 font-semibold"
            >
              <option>Sindh / Outstation</option>
              <option>Local</option>
            </select>
          </Field>
          <Field label="Item" className="col-span-4">
            <Input
              value={draft.item_description}
              onChange={(e) =>
                setDraft((d) => ({ ...d, item_description: e.target.value }))
              }
              className="h-9 rounded-lg uppercase font-bold"
            />
          </Field>

          <Field label="Vendor / Farm" className="col-span-12">
            <VendorAutocomplete
              suppliers={suppliers}
              value={draft.supplier}
              onChange={(supplier) =>
                setDraft((d) => ({
                  ...d,
                  supplier,
                  vendor_id: null,
                  party_type: null,
                }))
              }
              onPick={(vendor) =>
                setDraft((d) => ({
                  ...d,
                  supplier: vendor.name.toUpperCase(),
                  vendor_id: vendor.id,
                  party_type: vendor.party_type,
                }))
              }
              onSelected={() => focus("bridge_name")}
            />
          </Field>

          <Field label="Weighbridge" className="col-span-3">
            <SavedTextAutocomplete
              entryName="bridge_name"
              options={weighbridges}
              value={draft.bridge_name}
              placeholder="TYPE WEIGHBRIDGE"
              onChange={(bridgeName) =>
                setDraft((d) => ({ ...d, bridge_name: bridgeName }))
              }
              onSelected={() => focus("vehicle_number")}
            />
          </Field>
          <Field label="Vehicle No." className="col-span-3">
            <Input
              data-pentry="vehicle_number"
              value={draft.vehicle_number}
              onChange={(e) =>
                setDraft((d) => ({ ...d, vehicle_number: e.target.value }))
              }
              onKeyDown={enterTo("crates")}
              className="h-9 rounded-lg uppercase font-bold"
            />
          </Field>
          <Field label="Crates" className="col-span-2">
            <Num
              data-pentry="crates"
              value={draft.crates}
              onChange={(v) => setDraft((d) => ({ ...d, crates: v }))}
              onKeyDown={enterTo("num_birds")}
            />
          </Field>
          <Field label="Birds" className="col-span-2">
            <Num
              data-pentry="num_birds"
              value={draft.num_birds}
              onChange={(v) => setDraft((d) => ({ ...d, num_birds: v }))}
              onKeyDown={enterTo("gross_weight")}
            />
          </Field>
          <Field label="Gross Weight (KG)" className="col-span-2">
            <Num
              data-pentry="gross_weight"
              value={draft.gross_weight}
              onChange={(v) => setDraft((d) => ({ ...d, gross_weight: v }))}
              onKeyDown={enterTo("rate")}
            />
          </Field>
          <Field
            label={draft.rate_status === "pending" ? "Temporary Rate" : "Rate"}
            className="col-span-3"
          >
            <Num
              data-pentry="rate"
              value={draft.rate}
              onChange={(v) => setDraft((d) => ({ ...d, rate: v }))}
              onKeyDown={enterTo("rate_status")}
            />
          </Field>
          <Field label="Deduction (KG)" className="col-span-2">
            <div className="flex h-9 items-center justify-end rounded-lg border border-white/60 bg-blue-50/25 px-3 font-extrabold tabular-nums shadow-sm">
              {calc.deduction.toFixed(3)}
            </div>
          </Field>
          <Field label="Rate Status" className="col-span-2">
            <select
              data-pentry="rate_status"
              value={draft.rate_status}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  rate_status: e.target.value as RateStatus,
                }))
              }
              className={cn(
                "h-9 w-full rounded-lg border px-2 font-extrabold",
                draft.rate_status === "pending" && "text-red-700",
              )}
              onKeyDown={enterTo("remarks")}
            >
              <option value="confirmed">CONFIRMED</option>
              <option value="pending">PENDING</option>
            </select>
          </Field>
          <Field label="Remarks" className="col-span-5">
            <Input
              data-pentry="remarks"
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
              className="h-9 rounded-lg"
            />
          </Field>
          </fieldset>
        </div>
      </div>
      <div
        ref={listRef}
        className="min-h-[280px] flex-1 overflow-auto rounded-[24px] border border-white/90 bg-white/48 shadow-[0_22px_55px_rgba(59,130,246,0.12),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-3xl"
      >
        <table className="w-full border-collapse text-[15px]">
          <thead className="sticky top-0 z-10 bg-gradient-to-r from-sky-100/95 via-blue-100/95 to-violet-100/95 backdrop-blur-2xl">
            <tr>
              <th className="h-11 w-12 border-r border-white/40 px-2 py-2 text-center">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  aria-label="Select all visible purchases"
                  checked={allVisibleSelected}
                  disabled={visibleRowIds.length === 0}
                  onChange={(event) => {
                    if (event.target.checked) {
                      setSelectedIds(new Set(visibleRowIds));
                    } else {
                      setSelectedIds(new Set());
                    }
                    setSelectedId(null);
                  }}
                  className="h-4 w-4 cursor-pointer accent-primary disabled:cursor-not-allowed"
                />
              </th>
              {[
                "NAME OF SUPPLIER",
                "VEHICLE NO.",
                "WEIGHBRIDGE NAME",
                "CRATES",
                "NO. OF BIRDS",
                "GROSS WEIGHT",
                "AVG",
                "DEDUCTION",
                "NET WEIGHT",
                "RATE STATUS",
                "RATE",
                "BILL AMOUNT",
                "NET PAYABLE",
              ].map((x) => (
                <th
                  key={x}
                  className={cn(
                    "h-11 whitespace-nowrap border-r border-white/40 px-3 py-2 text-[14px] font-extrabold uppercase tracking-wide text-slate-900",
                    x === "NAME OF SUPPLIER" && "min-w-[165px]",
                    x === "WEIGHBRIDGE NAME" && "min-w-[220px]",
                  )}
                >
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayRows.map((p) => {
              const unsaved = pending.some((x) => x.tempId === p.id);
              return (
                <tr
                  key={p.id}
                  onClick={() => {
                    if (voucherLocked) return;

                    if (unsaved) {
                      const pendingRow = pending.find(
                        (row) => row.tempId === p.id,
                      );
                      if (pendingRow) loadPendingRow(pendingRow);
                      return;
                    }

                    loadRow(p);
                  }}
                  onDoubleClick={() => {
                    if (voucherLocked) return;

                    if (unsaved) {
                      const pendingRow = pending.find(
                        (row) => row.tempId === p.id,
                      );
                      if (pendingRow) loadPendingRow(pendingRow);
                      return;
                    }

                    loadRow(p);
                  }}
                  className={cn(
                    "h-11 border-b border-sky-100 bg-white/72 hover:bg-blue-50/90 odd:bg-sky-50/65",
                    !voucherLocked && "cursor-pointer",
                    selectedId === p.id && "ring-2 ring-primary",
                  )}
                >
                  <Td>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(p.id)}
                      onChange={(e) => {
                        setSelectedIds((current) => {
                          const next = new Set(current);
                          if (e.target.checked) next.add(p.id);
                          else next.delete(p.id);
                          return next;
                        });

                        if (!e.target.checked) {
                          if (selectedId === p.id) setSelectedId(null);
                          return;
                        }

                        setSelectedId(p.id);

                        if (voucherLocked) return;

                        if (unsaved) {
                          const pendingRow = pending.find(
                            (row) => row.tempId === p.id,
                          );
                          if (pendingRow) loadPendingRow(pendingRow);
                          return;
                        }

                        loadRow(p);
                      }}
                      onClick={(event) => event.stopPropagation()}
                      className="h-4 w-4 accent-primary"
                    />
                  </Td>
                  <Td><span className="text-[14px] font-extrabold uppercase">{p.supplier}</span></Td>
                  <Td>{p.vehicle_number || "—"}</Td>
                  <Td>{p.bridge_name || "—"}</Td>
                  <Td n>{p.crates}</Td>
                  <Td n>{p.num_birds}</Td>
                  <Td n>{p.gross_weight.toFixed(3)}</Td>
                  <Td n>
                    {p.num_birds > 0
                      ? (p.total_weight / p.num_birds).toFixed(3)
                      : "0.000"}
                  </Td>
                  <Td n>{p.deduction.toFixed(3)}</Td>
                  <Td n>{p.total_weight.toFixed(3)}</Td>
                  <Td>
                    <span
                      className={cn(
                        "font-bold",
                        p.rate_status === "pending"
                          ? "text-amber-700"
                          : "text-emerald-700",
                      )}
                    >
                      {p.rate_status.toUpperCase()}
                    </span>
                  </Td>
                  <Td n>{p.rate_per_kg.toFixed(2)}</Td>
                  <Td n>{fmtMoney(p.total_amount)}</Td>
                  <Td n>{fmtMoney(purchaseNetPayable(p))}</Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="grid grid-cols-6 gap-3 rounded-2xl border border-white/90 bg-white/58 px-4 py-3 shadow-[0_16px_38px_rgba(59,130,246,0.10),inset_0_1px_0_rgba(255,255,255,1)] backdrop-blur-2xl">
        <Total label="Vehicles" value={String(totals.totalPurchases)} />
        <Total label="Gross" value={totals.totalGross.toFixed(3)} />
        <Total label="Deduction" value={totals.totalDeduction.toFixed(3)} />
        <Total label="Net Weight" value={totals.totalWeight.toFixed(3)} />
        <Total label="Avg Rate" value={totals.averageRate.toFixed(2)} />
        <Total label="Total Amount" value={fmtMoney(totals.totalAmount)} />
      </div>
      <DesktopToolbar
        moduleName="Purchase Inventory"
        currentDate={activeDate}
        mode={
          draft.editingId
            ? "edit"
            : voucherLocked
              ? "view"
              : "add"
        }
        saving={saving}
        onAdd={startNewVoucher}
        onEdit={() => {
          const savedRow = items.find((x) => x.id === selectedId);
          if (savedRow) {
            if (!canEdit) {
              denyAction("edit Purchase Vouchers");
              return;
            }
            if (activeDate < today() && !canBackdate) {
              denyAction("edit backdated Purchase Vouchers");
              return;
            }
            setEditMode(true);
            loadRow(savedRow);
            return;
          }
          const pendingRow = pending.find((x) => x.tempId === selectedId);
          if (pendingRow) {
            loadPendingRow(pendingRow);
            return;
          }
          if (filtered.length > 0) {
            if (!canEdit) {
              denyAction("edit Purchase Vouchers");
              return;
            }
            if (activeDate < today() && !canBackdate) {
              denyAction("edit backdated Purchase Vouchers");
              return;
            }
            setEditMode(true);
            setDraft(blank(activeDate));
            clearSelection();
            requestAnimationFrame(() => focus("supplier"));
            toast.success("Voucher unlocked for editing");
            return;
          }
          toast.error("No saved voucher to edit");
        }}
        onDelete={requestDeleteSelected}
        onSave={() => void finalSave()}
        onUpdate={() => void updateRow()}
        onCancel={cancelVoucher}
        onFirst={openFirstSavedDate}
        onPrevious={openPreviousSavedDate}
        onNext={openNextSavedDate}
        onLast={openLastSavedDate}
        onPrintPreview={() => openPurchasePrintView(false)}
        onPrint={() => openPurchasePrintView(true)}
        onClose={() => window.history.back()}
        allowNavigationOutsideView
        disabledKeys={[
          ...(!pendingForDate.length && !draft.supplier.trim() ? ["save"] : []),
          ...(selectedIds.size !== 1 ? ["edit", "delete"] : []),
          ...(voucherLocked ? ["cancel"] : []),
          ...(!filtered.length ? ["print", "preview"] : []),
        ]}
      />

      <VipConfirmDialog
        open={deleteTargetId !== null}
        title="Delete Purchase Entry?"
        message="The selected purchase entry will be permanently deleted."
        confirmLabel="Delete"
        cancelLabel="Keep"
        loading={deleting}
        onConfirm={() => void confirmDeleteSelected()}
        onCancel={() => {
          if (!deleting) setDeleteTargetId(null);
        }}
      />
    </div>
  );
}


function SavedTextAutocomplete({
  entryName,
  options,
  value,
  placeholder,
  onChange,
  onSelected,
}: {
  entryName: string;
  options: string[];
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
  onSelected: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const wrapRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(() => {
    const query = value.trim().toLowerCase();
    if (!query) return [];
    return options
      .filter((option) => option.toLowerCase().includes(query))
      .slice(0, 50);
  }, [options, value]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setHighlight(-1);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const pick = (option: string) => {
    onChange(option.toUpperCase());
    setOpen(false);
    setHighlight(-1);
    requestAnimationFrame(onSelected);
  };

  return (
    <div ref={wrapRef} className="relative">
      <Input
        data-pentry={entryName}
        value={value}
        placeholder={placeholder}
        onFocus={() => {
          setOpen(false);
          setHighlight(-1);
        }}
        onChange={(e) => {
          const next = e.target.value.toUpperCase();
          onChange(next);
          setOpen(next.trim().length > 0);
          setHighlight(-1);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!suggestions.length) return;
            setOpen(true);
            setHighlight((current) =>
              current < 0 ? 0 : Math.min(current + 1, suggestions.length - 1),
            );
            return;
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            if (!open || !suggestions.length) return;
            setHighlight((current) => (current <= 0 ? 0 : current - 1));
            return;
          }
          if (e.key === "Enter") {
            e.preventDefault();
            if (!value.trim()) return;
            if (!open) {
              if (suggestions.length) {
                setOpen(true);
                setHighlight(0);
              } else {
                onSelected();
              }
              return;
            }
            if (!suggestions.length) {
              setOpen(false);
              setHighlight(-1);
              onSelected();
              return;
            }
            if (highlight < 0) {
              setHighlight(0);
              return;
            }
            const selected = suggestions[highlight];
            if (selected) pick(selected);
            return;
          }
          if (e.key === "Escape") {
            setOpen(false);
            setHighlight(-1);
          }
        }}
        className="h-9 rounded-lg pr-8 font-semibold uppercase"
      />
      <Search className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      {open && suggestions.length > 0 ? (
        <div className="absolute left-0 z-[100] mt-1 max-h-72 w-full min-w-[260px] overflow-auto rounded-xl border border-sky-200 bg-white/95 shadow-2xl backdrop-blur-xl">
          {suggestions.map((option, index) => (
            <button
              key={option}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                pick(option);
              }}
              onMouseEnter={() => setHighlight(index)}
              className={cn(
                "block w-full border-b border-border/40 px-3 py-2 text-left text-[13px] font-semibold uppercase last:border-b-0",
                index === highlight
                  ? "bg-blue-100 text-blue-700"
                  : "hover:bg-sky-50",
              )}
            >
              {option}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function VendorAutocomplete({
  suppliers,
  value,
  onChange,
  onPick,
  onSelected,
}: {
  suppliers: VendorMasterOption[];
  value: string;
  onChange: (value: string) => void;
  onPick: (vendor: VendorMasterOption) => void;
  onSelected: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const wrapRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(() => {
    const query = value.trim().toLowerCase();
    if (!query) return [];
    return suppliers
      .filter((supplier) =>
        `${supplier.name} ${supplier.supplier_code ?? ""} ${supplier.role_label}`
          .toLowerCase()
          .includes(query),
      )
      .slice(0, 50);
  }, [suppliers, value]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setHighlight(-1);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const pick = (supplier: VendorMasterOption) => {
    onPick(supplier);
    setOpen(false);
    setHighlight(-1);
    requestAnimationFrame(onSelected);
  };

  return (
    <div ref={wrapRef} className="relative">
      <Input
        data-pentry="supplier"
        value={value}
        onFocus={() => {
          setOpen(false);
          setHighlight(-1);
        }}
        onChange={(e) => {
          const next = e.target.value.toUpperCase();
          onChange(next);
          setOpen(next.trim().length > 0);
          setHighlight(-1);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!suggestions.length) return;
            setOpen(true);
            setHighlight((current) =>
              current < 0 ? 0 : Math.min(current + 1, suggestions.length - 1),
            );
            return;
          }

          if (e.key === "ArrowUp") {
            e.preventDefault();
            if (!open || !suggestions.length) return;
            setHighlight((current) => (current <= 0 ? 0 : current - 1));
            return;
          }

          if (e.key === "Enter") {
            e.preventDefault();

            if (!value.trim()) return;

            if (!open) {
              if (suggestions.length) {
                setOpen(true);
                setHighlight(0);
              } else {
                onSelected();
              }
              return;
            }

            if (!suggestions.length) {
              onSelected();
              setOpen(false);
              setHighlight(-1);
              return;
            }

            if (highlight < 0) {
              setHighlight(0);
              return;
            }

            const selected = suggestions[highlight];
            if (selected) pick(selected);
            return;
          }

          if (e.key === "Escape") {
            setOpen(false);
            setHighlight(-1);
          }
        }}
        className="h-9 rounded-lg pr-8 font-semibold uppercase"
      />
      <Search className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

      {open && suggestions.length > 0 ? (
        <div className="absolute left-0 z-[100] mt-1 max-h-72 w-full min-w-[320px] overflow-auto rounded-xl border border-sky-200 bg-white/95 shadow-2xl backdrop-blur-xl">
          {suggestions.map((supplier, index) => (
            <button
              key={supplier.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                pick(supplier);
              }}
              onMouseEnter={() => setHighlight(index)}
              className={cn(
                "block w-full border-b border-border/40 px-3 py-2 text-left text-[13px] font-semibold uppercase last:border-b-0",
                index === highlight
                  ? "bg-blue-100 text-blue-700"
                  : "hover:bg-sky-50",
              )}
            >
              <span className="text-[14px] font-extrabold uppercase">{supplier.name}</span>
              {supplier.supplier_code ? (
                <span className="ml-2 text-[11px] font-bold text-slate-500">
                  {supplier.supplier_code}
                </span>
              ) : null}
              <span className="ml-2 rounded-md bg-sky-100 px-1.5 py-0.5 text-[10px] font-black text-blue-700">
                {supplier.role_label}
              </span>
            </button>
          ))}
        </div>
      ) : open && value.trim() ? (
        <div className="absolute left-0 z-[100] mt-1 w-full min-w-[320px] rounded-lg border border-border bg-popover px-3 py-2 text-[12px] text-muted-foreground shadow-xl">
          No matching party. Press Enter again to use the typed vendor name.
        </div>
      ) : null}
    </div>
  );
}

function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <label className="mb-1.5 block text-[11px] font-black uppercase tracking-[0.06em] text-slate-800">
        {label} <span className="text-slate-500">:</span>
      </label>
      {children}
    </div>
  );
}
function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-[188px] rounded-2xl border border-white/80 bg-slate-900/82 px-4 py-3 text-right shadow-[0_14px_34px_rgba(15,23,42,0.20),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-2xl">
      <div className="text-[10px] font-black uppercase tracking-[0.08em] text-blue-100">
        {label}
      </div>
      <div className="text-[20px] font-black tabular-nums text-amber-300">
        {value}
      </div>
    </div>
  );
}
function Num({
  value,
  onChange,
  className,
  ...props
}: { value: string; onChange: (v: string) => void; className?: string } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange"
>) {
  return (
    <Input
      {...props}
      type="number"
      step="0.001"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn("h-9 rounded-lg text-right text-[14px] font-bold", className)}
    />
  );
}
function Td({ children, n: _numeric }: { children: ReactNode; n?: boolean }) {
  return (
    <td className="border-b border-r border-sky-100 px-3 py-2.5 text-center text-[13.5px] font-medium tabular-nums">
      {children}
    </td>
  );
}
function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between rounded-xl border border-sky-100 bg-white/65 px-3 py-2 font-black shadow-sm">
      <span>{label}:</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}


function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character] ?? character));
}
