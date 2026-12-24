"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { formatDateShort, formatINR } from "@/lib/utils";
import { AppShell } from "@/components/AppShell";
import { QuickAddTransactionModal } from "@/components/QuickAddTransactionModal";
import { useToast } from "@/components/Toast";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  PageLoader,
} from "@/components/ui";

interface TxItem {
  id: string;
  title: string;
  notes: string | null;
  type: "CREDIT" | "DEBIT" | "TRANSFER";
  spendingType: string;
  amount: number;
  date: string;
  cycleKey: string;
  isImpulse: boolean;
  account: { id: string; name: string; color: string };
  toAccount: { id: string; name: string; color: string } | null;
  category: { id: string; name: string; color: string } | null;
}

const BUCKET_CHIPS = [
  { key: "", label: "All" },
  { key: "EMI", label: "EMIs" },
  { key: "BILL", label: "Bills" },
  { key: "NEED", label: "Needs" },
  { key: "WANT", label: "Wants" },
  { key: "SAVING", label: "Savings" },
  { key: "INCOME", label: "Income" },
];

export default function TransactionsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<TxItem[]>([]);
  const [meta, setMeta] = useState({ total: 0, totalCredit: 0, totalDebit: 0 });
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [spendingFilter, setSpendingFilter] = useState("");
  const [impulseOnly, setImpulseOnly] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadTransactions = useCallback(async () => {
    const params = new URLSearchParams();
    params.set("limit", "100");
    if (query.trim()) params.set("q", query.trim());
    if (typeFilter) params.set("type", typeFilter);
    if (spendingFilter) params.set("spendingType", spendingFilter);
    if (impulseOnly) params.set("impulse", "true");

    try {
      const res = await apiFetch<TxItem[]>(
        `/api/transactions?${params.toString()}`
      );
      setItems(res.data);
      setMeta({
        total: Number(res.meta?.total ?? 0),
        totalCredit: Number(res.meta?.totalCredit ?? 0),
        totalDebit: Number(res.meta?.totalDebit ?? 0),
      });
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load ledger", "error");
    } finally {
      setLoading(false);
    }
  }, [query, typeFilter, spendingFilter, impulseOnly, toast]);

  useEffect(() => {
    const t = setTimeout(loadTransactions, 180);
    return () => clearTimeout(t);
  }, [loadTransactions]);

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      await apiFetch(`/api/transactions/${id}`, { method: "DELETE" });
      setConfirmDeleteId(null);
      toast("Entry removed & vault balance reversed.");
      await loadTransactions();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not delete", "error");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <AppShell onQuickAdd={() => setModalOpen(true)}>
      <PageHeader
        eyebrow="Transactions"
        title="Ledger"
        subtitle="Every credit, debit, transfer, and flagged impulse spend."
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Log Entry
          </Button>
        }
      />

      {/* Monochrome Summary Strip */}
      <div className="mb-4 grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-2xl bg-neutral-950 p-3.5 text-white sm:p-4">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
            Credits
          </p>
          <p className="font-money mt-1 text-base font-bold sm:text-lg">
            {formatINR(meta.totalCredit)}
          </p>
        </div>
        <Card className="p-3.5 sm:p-4">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
            Debits
          </p>
          <p className="font-money mt-1 text-base font-bold text-neutral-950 sm:text-lg">
            {formatINR(meta.totalDebit)}
          </p>
        </Card>
        <Card className="p-3.5 sm:p-4">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
            Net
          </p>
          <p className="font-money mt-1 text-base font-bold text-neutral-950 sm:text-lg">
            {formatINR(meta.totalCredit - meta.totalDebit)}
          </p>
        </Card>
      </div>

      {/* Search + Type Segmented Bar */}
      <div className="mb-3 flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-neutral-400" />
          <Input
            className="pl-10"
            placeholder="Search entries..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-4 gap-1 rounded-xl border border-neutral-200 bg-neutral-100 p-1 sm:w-80">
          {[
            { v: "", l: "All" },
            { v: "DEBIT", l: "Out" },
            { v: "CREDIT", l: "In" },
            { v: "TRANSFER", l: "Move" },
          ].map((opt) => (
            <button
              key={opt.l}
              type="button"
              onClick={() => setTypeFilter(opt.v)}
              className={`h-9 rounded-lg text-[11px] font-semibold uppercase tracking-[0.06em] transition-all cursor-pointer ${
                typeFilter === opt.v
                  ? "bg-neutral-950 text-white"
                  : "text-neutral-500 hover:text-neutral-950"
              }`}
            >
              {opt.l}
            </button>
          ))}
        </div>
      </div>

      {/* Horizontally Scrollable Mobile Bucket Chips */}
      <div className="no-scrollbar mb-5 flex items-center gap-2 overflow-x-auto pb-1">
        {BUCKET_CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => setSpendingFilter(chip.key)}
            className={`h-8 shrink-0 rounded-full border px-3.5 text-[11px] font-semibold uppercase tracking-[0.06em] transition-all active:scale-95 cursor-pointer ${
              spendingFilter === chip.key
                ? "border-neutral-950 bg-neutral-950 text-white"
                : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400"
            }`}
          >
            {chip.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setImpulseOnly((prev) => !prev)}
          className={`h-8 shrink-0 rounded-full border border-dashed px-3.5 text-[11px] font-semibold uppercase tracking-[0.06em] transition-all active:scale-95 cursor-pointer ${
            impulseOnly
              ? "border-neutral-950 bg-neutral-950 text-white"
              : "border-neutral-400 bg-white text-neutral-700"
          }`}
        >
          Impulse only
        </button>
      </div>

      {loading ? (
        <PageLoader label="Loading ledger..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ArrowLeftRight className="h-5 w-5" />}
          title="No matching entries"
          description="Clear filters or log a new credit, debit, or vault transfer."
          action={
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Log Entry
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-neutral-100">
            {items.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-neutral-50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                      tx.type === "CREDIT"
                        ? "border-neutral-950 bg-neutral-950 text-white"
                        : tx.type === "TRANSFER"
                        ? "border-neutral-300 bg-neutral-100 text-neutral-950"
                        : "border-neutral-200 bg-white text-neutral-700"
                    }`}
                  >
                    {tx.type === "CREDIT" ? (
                      <ArrowDownLeft className="h-4 w-4" />
                    ) : tx.type === "TRANSFER" ? (
                      <ArrowLeftRight className="h-4 w-4" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-neutral-950">
                        {tx.title}
                      </p>
                      <Badge
                        variant={
                          tx.spendingType === "EMI"
                            ? "solid"
                            : tx.spendingType === "WANT"
                            ? "dashed"
                            : "subtle"
                        }
                      >
                        {tx.spendingType}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                      {tx.type === "TRANSFER"
                        ? `${tx.account.name} → ${tx.toAccount?.name ?? ""}`
                        : `${tx.category?.name ?? "Uncategorized"} · ${tx.account.name}`}{" "}
                      · {formatDateShort(tx.date)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`font-money text-sm font-bold ${
                      tx.type === "CREDIT"
                        ? "text-neutral-950"
                        : tx.type === "TRANSFER"
                        ? "text-neutral-500"
                        : "text-neutral-800"
                    }`}
                  >
                    {tx.type === "CREDIT" ? "+" : tx.type === "DEBIT" ? "−" : ""}
                    {formatINR(tx.amount)}
                  </span>

                  {confirmDeleteId === tx.id ? (
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        className="h-7 px-2.5 text-[10px]"
                        loading={deletingId === tx.id}
                        onClick={() => handleDelete(tx.id)}
                      >
                        Delete
                      </Button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg px-1.5 py-1 text-[10px] font-semibold text-neutral-500 cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(tx.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-950 cursor-pointer"
                      aria-label="Delete entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <QuickAddTransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadTransactions}
      />
    </AppShell>
  );
}
