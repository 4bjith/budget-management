"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Plus, Target, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import type { CycleSnapshot } from "@/lib/finance-engine";
import { formatINR } from "@/lib/utils";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/Toast";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Modal,
  PageHeader,
  PageLoader,
  ProgressBar,
  Select,
} from "@/components/ui";

interface BudgetItem {
  id: string;
  categoryId: string;
  category: {
    id: string;
    name: string;
    color: string;
    defaultSpendingType: string;
  };
  monthlyLimit: number;
  spent: number;
  remaining: number;
  pct: number;
}

interface ExpenseCategory {
  id: string;
  name: string;
  defaultSpendingType: string;
}

export default function BudgetsPage() {
  const { toast } = useToast();
  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [snapshot, setSnapshot] = useState<CycleSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const [salaryAmount, setSalaryAmount] = useState("");
  const [emiReserve, setEmiReserve] = useState("");
  const [billsReserve, setBillsReserve] = useState("");
  const [savingsTarget, setSavingsTarget] = useState("");
  const [wantsBudget, setWantsBudget] = useState("");
  const [savingSplit, setSavingSplit] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [monthlyLimit, setMonthlyLimit] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [bRes, dashRes] = await Promise.all([
        apiFetch<BudgetItem[]>("/api/budgets"),
        apiFetch<CycleSnapshot>("/api/dashboard"),
      ]);
      setBudgets(bRes.data);
      const cats = (bRes.meta?.expenseCategories as ExpenseCategory[]) ?? [];
      setCategories(cats);
      if (cats[0] && !categoryId) setCategoryId(cats[0].id);

      setSnapshot(dashRes.data);
      const rec = dashRes.data.recommendedAllocation;
      setSalaryAmount(String(rec.salaryBasis || ""));
      setEmiReserve(String(rec.emiReserve || 0));
      setBillsReserve(String(rec.billsReserve || 0));
      setSavingsTarget(String(rec.savingsTarget || 0));
      setWantsBudget(String(rec.wantsBudget || 0));
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load budgets", "error");
    } finally {
      setLoading(false);
    }
  }, [categoryId, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sNum = Number(salaryAmount) || 0;
  const eNum = Number(emiReserve) || 0;
  const bNum = Number(billsReserve) || 0;
  const savNum = Number(savingsTarget) || 0;
  const wNum = Number(wantsBudget) || 0;
  const needsBudget = Math.max(0, sNum - eNum - bNum - savNum - wNum);
  const overAllocated = eNum + bNum + savNum + wNum > sNum && sNum > 0;

  async function handleSaveSplit(e: React.FormEvent) {
    e.preventDefault();
    if (!snapshot) return;
    setSavingSplit(true);
    try {
      await apiFetch("/api/allocations", {
        method: "POST",
        body: JSON.stringify({
          cycleKey: snapshot.cycle.cycleKey,
          salaryAmount: sNum,
          emiReserve: eNum,
          billsReserve: bNum,
          savingsTarget: savNum,
          needsBudget,
          wantsBudget: wNum,
        }),
      });
      toast("Salary cycle split saved.");
      await loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save split", "error");
    } finally {
      setSavingSplit(false);
    }
  }

  async function handleUpsertBudget(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/api/budgets", {
        method: "POST",
        body: JSON.stringify({
          categoryId,
          monthlyLimit: Number(monthlyLimit),
        }),
      });
      toast("Category cap saved.");
      setMonthlyLimit("");
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not save budget", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteBudget(id: string) {
    await apiFetch(`/api/budgets/${id}`, { method: "DELETE" });
    toast("Category cap removed.");
    await loadData();
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Discipline"
        title="Budgets & Split"
        subtitle="Assign every rupee on payday before spending begins."
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Set Cap
          </Button>
        }
      />

      {loading ? (
        <PageLoader label="Loading budgets..." />
      ) : (
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl tracking-tight text-neutral-950">
                  Cycle Split Plan
                </h2>
                <p className="font-mono text-[11px] text-neutral-500">
                  {snapshot?.cycle.label}
                </p>
              </div>
              {snapshot?.recommendedAllocation.hasSavedAllocation && (
                <Badge variant="solid">
                  <Check className="h-2.5 w-2.5" /> Saved
                </Badge>
              )}
            </div>

            <form onSubmit={handleSaveSplit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <div>
                  <Label htmlFor="sp-salary">Salary (₹)</Label>
                  <Input
                    id="sp-salary"
                    type="number"
                    inputMode="decimal"
                    min="1"
                    className="font-mono"
                    value={salaryAmount}
                    onChange={(e) => setSalaryAmount(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="sp-emi">EMI Lock (₹)</Label>
                  <Input
                    id="sp-emi"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    className="font-mono"
                    value={emiReserve}
                    onChange={(e) => setEmiReserve(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="sp-bills">Bills (₹)</Label>
                  <Input
                    id="sp-bills"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    className="font-mono"
                    value={billsReserve}
                    onChange={(e) => setBillsReserve(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="sp-savings">Savings (₹)</Label>
                  <Input
                    id="sp-savings"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    className="font-mono"
                    value={savingsTarget}
                    onChange={(e) => setSavingsTarget(e.target.value)}
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <Label htmlFor="sp-wants">Wants Cap (₹)</Label>
                  <Input
                    id="sp-wants"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    className="font-mono"
                    value={wantsBudget}
                    onChange={(e) => setWantsBudget(e.target.value)}
                  />
                </div>
              </div>

              <div
                className={`flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between ${
                  overAllocated
                    ? "bg-neutral-950 text-white"
                    : "border border-neutral-200 bg-neutral-50 text-neutral-950"
                }`}
              >
                <div className="text-xs">
                  <span className={overAllocated ? "text-neutral-300" : "text-neutral-500"}>
                    Remaining for Daily Needs:{" "}
                  </span>
                  <strong className="font-money text-sm">
                    {overAllocated
                      ? `Over by ${formatINR(eNum + bNum + savNum + wNum - sNum)}`
                      : formatINR(needsBudget)}
                  </strong>
                </div>
                <Button
                  type="submit"
                  variant={overAllocated ? "inverse" : "primary"}
                  loading={savingSplit}
                  disabled={overAllocated}
                >
                  Save Split
                </Button>
              </div>
            </form>
          </Card>

          <div>
            <h2 className="font-display mb-3 text-2xl tracking-tight text-neutral-950">
              Category Caps
            </h2>
            {budgets.length === 0 ? (
              <EmptyState
                icon={<Target className="h-5 w-5" />}
                title="No spending caps yet"
                description="Cap Dining, Shopping & Entertainment to catch overspending early."
                action={
                  <Button size="sm" onClick={() => setModalOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Add First Cap
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {budgets.map((b) => (
                  <Card key={b.id} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-neutral-950">
                          {b.category.name}
                        </p>
                        <Badge
                          variant={
                            b.category.defaultSpendingType === "WANT"
                              ? "dashed"
                              : "subtle"
                          }
                          className="mt-1"
                        >
                          {b.category.defaultSpendingType}
                        </Badge>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteBudget(b.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-950 cursor-pointer"
                        aria-label="Delete cap"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-4">
                      <div className="mb-1.5 flex items-baseline justify-between">
                        <span className="font-money text-lg font-bold text-neutral-950">
                          {formatINR(b.spent)}
                        </span>
                        <span className="font-money text-[11px] text-neutral-500">
                          / {formatINR(b.monthlyLimit)} ({b.pct}%)
                        </span>
                      </div>
                      <ProgressBar pct={b.pct} />
                      <p className="font-money mt-1.5 text-[11px] font-medium text-neutral-600">
                        {b.remaining < 0
                          ? `Over by ${formatINR(Math.abs(b.remaining))}`
                          : `${formatINR(b.remaining)} left`}
                      </p>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Set category cap"
        description="Applies to every salary cycle until updated."
      >
        <form onSubmit={handleUpsertBudget} className="space-y-4">
          <div>
            <Label htmlFor="b-cat">Category</Label>
            <Select
              id="b-cat"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.defaultSpendingType})
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="b-limit">Monthly Limit (₹)</Label>
            <Input
              id="b-limit"
              type="number"
              inputMode="decimal"
              min="1"
              className="font-mono"
              placeholder="3000"
              value={monthlyLimit}
              onChange={(e) => setMonthlyLimit(e.target.value)}
              required
            />
          </div>
          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-[1.5]" loading={submitting}>
              Save Cap
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
