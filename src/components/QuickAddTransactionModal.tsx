"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { formatINR, toInputDate } from "@/lib/utils";
import { useToast } from "./Toast";
import { Button, Input, Label, Modal, Select } from "./ui";

export interface SimpleAccount {
  id: string;
  name: string;
  balance: number;
  type: string;
  isDefault?: boolean;
  isEmiProtected?: boolean;
}

export interface SimpleCategory {
  id: string;
  name: string;
  kind: "INCOME" | "EXPENSE";
  defaultSpendingType: "NEED" | "WANT" | "EMI" | "BILL" | "SAVING" | "INCOME";
  color: string;
}

export function QuickAddTransactionModal({
  open,
  onClose,
  onSaved,
  safeToSpendPool,
  safeDailySpend,
  daysRemaining,
  unpaidEmiAmount,
  totalLiquid,
  defaultDate,
  defaultType,
  defaultSpendingType,
  defaultAmount,
  defaultTitle,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  safeToSpendPool?: number;
  safeDailySpend?: number;
  daysRemaining?: number;
  unpaidEmiAmount?: number;
  totalLiquid?: number;
  defaultDate?: string;
  defaultType?: "DEBIT" | "CREDIT" | "TRANSFER";
  defaultSpendingType?: "NEED" | "WANT" | "EMI" | "BILL" | "SAVING";
  defaultAmount?: string;
  defaultTitle?: string;
}) {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<SimpleAccount[]>([]);
  const [categories, setCategories] = useState<SimpleCategory[]>([]);
  const [type, setType] = useState<"DEBIT" | "CREDIT" | "TRANSFER">(
    defaultType ?? "DEBIT"
  );
  const [amount, setAmount] = useState(defaultAmount ?? "");
  const [title, setTitle] = useState(defaultTitle ?? "");
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [spendingType, setSpendingType] = useState<
    "NEED" | "WANT" | "EMI" | "BILL" | "SAVING"
  >(defaultSpendingType ?? "WANT");
  const [date, setDate] = useState(defaultDate ?? toInputDate(new Date()));
  const [isImpulse, setIsImpulse] = useState(false);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDate(defaultDate ?? toInputDate(new Date()));
    setType(defaultType ?? "DEBIT");
    if (defaultSpendingType) setSpendingType(defaultSpendingType);
    setAmount(defaultAmount ?? "");
    setTitle(defaultTitle ?? "");
    setIsImpulse(false);
    setNotes("");
    setCategoryId("");
    Promise.all([
      apiFetch<SimpleAccount[]>("/api/accounts"),
      apiFetch<SimpleCategory[]>("/api/categories"),
    ])
      .then(([accRes, catRes]) => {
        setAccounts(accRes.data);
        setCategories(catRes.data);
        const defAcc = accRes.data.find((a) => a.isDefault) ?? accRes.data[0];
        if (defAcc) setAccountId(defAcc.id);
        const altAcc = accRes.data.find((a) => a.id !== defAcc?.id);
        if (altAcc) setToAccountId(altAcc.id);
      })
      .catch((err) => setError(err.message));
  }, [open, defaultDate, defaultType, defaultSpendingType, defaultAmount, defaultTitle]);

  const filteredCategories = useMemo(() => {
    if (type === "TRANSFER") return [];
    const targetKind = type === "CREDIT" ? "INCOME" : "EXPENSE";
    return categories.filter((c) => c.kind === targetKind);
  }, [categories, type]);

  useEffect(() => {
    if (!open || type === "TRANSFER") return;
    const match = filteredCategories.find((c) => c.id === categoryId);
    if (!match && filteredCategories.length > 0) {
      // Prefer a category matching defaultSpendingType when opening with an explicit bucket (e.g. SAVING)
      const preferred =
        type === "DEBIT" && defaultSpendingType
          ? filteredCategories.find(
              (c) => c.defaultSpendingType === defaultSpendingType
            ) ?? filteredCategories[0]
          : filteredCategories[0];
      setCategoryId(preferred.id);
      if (
        type === "DEBIT" &&
        !defaultSpendingType &&
        preferred.defaultSpendingType !== "INCOME"
      ) {
        setSpendingType(preferred.defaultSpendingType);
      }
    }
  }, [open, type, filteredCategories, categoryId, defaultSpendingType]);

  const numericAmount = Number(amount) || 0;
  const impact = useMemo(() => {
    if (type !== "DEBIT" || numericAmount <= 0) return null;
    if (safeToSpendPool === undefined || totalLiquid === undefined) return null;
    // Saving debits reduce remainingSavingsTarget alongside totalLiquid; don't warn as overspending
    if (spendingType === "SAVING") {
      return {
        isSaving: true,
        newPool: safeToSpendPool,
        newDaily: safeDailySpend ?? 0,
        dipsIntoEmi: false,
        exceedsDaily: false,
      };
    }
    const newPool = safeToSpendPool - numericAmount;
    const newDaily =
      daysRemaining && daysRemaining > 0 && newPool > 0
        ? newPool / daysRemaining
        : 0;
    const dipsIntoEmi =
      unpaidEmiAmount !== undefined &&
      totalLiquid - numericAmount < unpaidEmiAmount;
    const exceedsDaily =
      safeDailySpend !== undefined &&
      safeDailySpend > 0 &&
      numericAmount > safeDailySpend;
    return {
      isSaving: false,
      newPool,
      newDaily,
      dipsIntoEmi,
      exceedsDaily,
    };
  }, [
    type,
    spendingType,
    numericAmount,
    safeToSpendPool,
    safeDailySpend,
    daysRemaining,
    unpaidEmiAmount,
    totalLiquid,
  ]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!accountId) {
      setError("Please create an account first in Vaults.");
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch("/api/transactions", {
        method: "POST",
        body: JSON.stringify({
          type,
          amount: numericAmount,
          title: title.trim(),
          accountId,
          toAccountId: type === "TRANSFER" ? toAccountId : null,
          categoryId: type === "TRANSFER" ? null : categoryId || null,
          spendingType: type === "CREDIT" ? "INCOME" : spendingType,
          date: new Date(`${date}T12:00:00`).toISOString(),
          isImpulse: type === "DEBIT" ? isImpulse : false,
          notes: notes.trim() || null,
        }),
      });
      toast(
        `${type === "CREDIT" ? "Credit" : type === "TRANSFER" ? "Transfer" : "Expense"} of ${formatINR(numericAmount)} logged.`
      );
      setAmount("");
      setTitle("");
      setNotes("");
      setIsImpulse(false);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save entry");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log entry"
      description="Record credits, debits, or EMI reserve transfers instantly."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Tactile monochrome segmented switcher */}
        <div className="grid grid-cols-3 gap-1 rounded-2xl border border-neutral-200 bg-neutral-100 p-1">
          {(["DEBIT", "CREDIT", "TRANSFER"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`h-9 rounded-xl text-[11px] font-semibold uppercase tracking-[0.08em] transition-all active:scale-95 cursor-pointer ${
                type === t
                  ? "bg-neutral-950 text-white shadow-sm"
                  : "text-neutral-500 hover:text-neutral-950"
              }`}
            >
              {t === "DEBIT" ? "Expense" : t === "CREDIT" ? "Income" : "Transfer"}
            </button>
          ))}
        </div>

        {/* Hero Amount Field */}
        <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3.5 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-400">
            Amount (INR)
          </p>
          <div className="mt-1 flex items-center justify-center gap-1">
            <span className="font-money text-2xl text-neutral-400">₹</span>
            <input
              id="tx-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              autoFocus
              className="font-money w-44 bg-transparent text-center text-4xl font-bold text-neutral-950 placeholder:text-neutral-300 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="tx-title">Title</Label>
            <Input
              id="tx-title"
              placeholder={
                type === "CREDIT"
                  ? "Monthly Salary"
                  : type === "TRANSFER"
                  ? "Lock EMI Reserve"
                  : "Coffee / Groceries"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="tx-date">Date</Label>
            <Input
              id="tx-date"
              type="date"
              className="font-mono"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="tx-account">
              {type === "CREDIT" ? "Deposit Into" : "From Vault"}
            </Label>
            <Select
              id="tx-account"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              required
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatINR(a.balance)})
                </option>
              ))}
            </Select>
          </div>

          {type === "TRANSFER" ? (
            <div>
              <Label htmlFor="tx-to-account">To Vault</Label>
              <Select
                id="tx-to-account"
                value={toAccountId}
                onChange={(e) => setToAccountId(e.target.value)}
                required
              >
                {accounts
                  .filter((a) => a.id !== accountId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatINR(a.balance)})
                    </option>
                  ))}
              </Select>
            </div>
          ) : (
            <div>
              <Label htmlFor="tx-category">Category</Label>
              <Select
                id="tx-category"
                value={categoryId}
                onChange={(e) => {
                  const id = e.target.value;
                  setCategoryId(id);
                  const cat = filteredCategories.find((c) => c.id === id);
                  if (
                    cat &&
                    type === "DEBIT" &&
                    cat.defaultSpendingType !== "INCOME"
                  ) {
                    setSpendingType(cat.defaultSpendingType);
                  }
                }}
              >
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>

        {type === "DEBIT" && (
          <div className="space-y-3">
            <div>
              <Label>Spending Bucket</Label>
              <div className="grid grid-cols-5 gap-1.5">
                {(["NEED", "WANT", "EMI", "BILL", "SAVING"] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setSpendingType(st)}
                      className={`h-9 rounded-xl border text-[10px] font-semibold uppercase tracking-[0.06em] transition-all active:scale-95 cursor-pointer ${
                        spendingType === st
                          ? "border-neutral-950 bg-neutral-950 text-white"
                          : "border-neutral-200 bg-white text-neutral-500 hover:border-neutral-400 hover:text-neutral-950"
                      }`}
                    >
                      {st === "SAVING"
                        ? "Save"
                        : st}
                    </button>
                  )
                )}
              </div>
            </div>

            {(spendingType === "NEED" || spendingType === "WANT") && (
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-neutral-400 bg-neutral-50 px-3.5 py-2 text-xs text-neutral-800">
                <input
                  type="checkbox"
                  checked={isImpulse}
                  onChange={(e) => setIsImpulse(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-400 accent-neutral-950"
                />
                Flag as impulse / unwanted spend
              </label>
            )}
          </div>
        )}

        {/* Monochrome Impulse Guard / Savings Live Preview */}
        {impact && impact.isSaving && (
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5 text-xs text-neutral-800">
            <p className="font-semibold text-neutral-950">
              Counts toward your daily &amp; cycle savings target.
            </p>
            <p className="mt-0.5 text-neutral-600">
              Saving directly from your goal keeps your Safe-to-Spend allowance intact.
            </p>
          </div>
        )}
        {impact &&
          !impact.isSaving &&
          (spendingType === "WANT" ||
            impact.dipsIntoEmi ||
            impact.exceedsDaily) && (
            <div
              className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs ${
                impact.dipsIntoEmi
                  ? "border-neutral-950 bg-neutral-950 text-white"
                  : "border-neutral-300 bg-neutral-100 text-neutral-900"
              }`}
            >
              {impact.dipsIntoEmi ? (
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div>
                <p className="font-semibold">
                  {impact.dipsIntoEmi
                    ? "Alert: dips into your locked EMI reserve."
                    : impact.exceedsDaily
                    ? `Above daily allowance (${formatINR(safeDailySpend ?? 0)}/day).`
                    : "Safe-to-Spend Impact"}
                </p>
                <p className="mt-0.5 opacity-80">
                  Remaining pool:{" "}
                  <strong className="font-money">
                    {formatINR(impact.newPool)}
                  </strong>{" "}
                  ·{" "}
                  <span className="font-money">
                    {formatINR(impact.newDaily)}/day
                  </span>
                </p>
              </div>
            </div>
          )}

        <div>
          <Label htmlFor="tx-notes">Note (optional)</Label>
          <Input
            id="tx-notes"
            placeholder="Short context..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {error && (
          <p className="rounded-xl border border-neutral-950 bg-neutral-950 px-3.5 py-2.5 text-xs font-medium text-white">
            {error}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" className="flex-[1.5]" loading={submitting}>
            Save Entry
          </Button>
        </div>
      </form>
    </Modal>
  );
}
