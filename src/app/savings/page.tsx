"use client";

import React, { useCallback, useEffect, useState } from "react";
import { PiggyBank, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { formatDateShort, formatINR } from "@/lib/utils";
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

interface GoalItem {
  id: string;
  name: string;
  description: string | null;
  targetAmount: number;
  currentAmount: number;
  monthlyTarget: number;
  targetDate: string | null;
  isEmiBuffer: boolean;
  completed: boolean;
  pct: number;
}

interface AccountOption {
  id: string;
  name: string;
  balance: number;
}

export default function SavingsPage() {
  const { toast } = useToast();
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [meta, setMeta] = useState({ totalSaved: 0, totalTarget: 0 });
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [currentAmount, setCurrentAmount] = useState("0");
  const [monthlyTarget, setMonthlyTarget] = useState("0");
  const [isEmiBuffer, setIsEmiBuffer] = useState(false);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [activeGoal, setActiveGoal] = useState<GoalItem | null>(null);
  const [contribAmount, setContribAmount] = useState("");
  const [contribDir, setContribDir] = useState<"CONTRIBUTE" | "WITHDRAW">(
    "CONTRIBUTE"
  );
  const [contribAccountId, setContribAccountId] = useState("");
  const [contribBusy, setContribBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [gRes, aRes] = await Promise.all([
        apiFetch<GoalItem[]>("/api/savings"),
        apiFetch<AccountOption[]>("/api/accounts"),
      ]);
      setGoals(gRes.data);
      setAccounts(aRes.data);
      setMeta({
        totalSaved: Number(gRes.meta?.totalSaved ?? 0),
        totalTarget: Number(gRes.meta?.totalTarget ?? 0),
      });
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load goals", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateGoal(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/api/savings", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          targetAmount: Number(targetAmount),
          currentAmount: Number(currentAmount) || 0,
          monthlyTarget: Number(monthlyTarget) || 0,
          isEmiBuffer,
        }),
      });
      toast(`Goal "${name.trim()}" created.`);
      setName("");
      setDescription("");
      setTargetAmount("");
      setCurrentAmount("0");
      setMonthlyTarget("0");
      setIsEmiBuffer(false);
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not create goal", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleContribute(e: React.FormEvent) {
    e.preventDefault();
    if (!activeGoal) return;
    setContribBusy(true);
    try {
      await apiFetch(`/api/savings/${activeGoal.id}/contribute`, {
        method: "POST",
        body: JSON.stringify({
          amount: Number(contribAmount),
          direction: contribDir,
          accountId: contribAccountId || null,
        }),
      });
      toast(
        contribDir === "CONTRIBUTE"
          ? `Added ${formatINR(Number(contribAmount))} to ${activeGoal.name}.`
          : `Withdrew ${formatINR(Number(contribAmount))} from ${activeGoal.name}.`
      );
      setActiveGoal(null);
      setContribAmount("");
      await loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update goal", "error");
    } finally {
      setContribBusy(false);
    }
  }

  async function handleDelete(id: string) {
    await apiFetch(`/api/savings/${id}`, { method: "DELETE" });
    setConfirmDeleteId(null);
    toast("Savings goal removed.");
    await loadData();
  }

  const overallPct =
    meta.totalTarget > 0
      ? Math.min(100, Math.round((meta.totalSaved / meta.totalTarget) * 100))
      : 0;

  return (
    <AppShell>
      <PageHeader
        eyebrow="Cushion"
        title="Savings"
        subtitle="Build a 1-month EMI buffer to eliminate timing pressure forever."
        action={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New Goal
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-2xl bg-neutral-950 p-3.5 text-white sm:p-4">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
            Saved
          </p>
          <p className="font-money mt-1 text-base font-bold sm:text-xl">
            {formatINR(meta.totalSaved)}
          </p>
        </div>
        <Card className="p-3.5 sm:p-4">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
            Target
          </p>
          <p className="font-money mt-1 text-base font-bold text-neutral-950 sm:text-xl">
            {formatINR(meta.totalTarget)}
          </p>
        </Card>
        <Card className="p-3.5 sm:p-4">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
            Progress
          </p>
          <p className="font-money mt-1 text-base font-bold text-neutral-950 sm:text-xl">
            {overallPct}%
          </p>
        </Card>
      </div>

      {loading ? (
        <PageLoader label="Loading savings..." />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={<PiggyBank className="h-5 w-5" />}
          title="No savings goals"
          description="Create a 1-Month EMI Buffer equal to your monthly loan EMIs."
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Create EMI Buffer
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((g) => {
            const dark = g.isEmiBuffer;
            return (
              <div
                key={g.id}
                className={`rounded-2xl border p-5 transition-colors ${
                  dark
                    ? "pattern-diagonal border-neutral-900 bg-neutral-950 text-white"
                    : "border-neutral-200 bg-white text-neutral-950"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-2xl leading-none tracking-tight">
                        {g.name}
                      </h3>
                      {g.isEmiBuffer && (
                        <Badge variant="inverse">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          Buffer
                        </Badge>
                      )}
                      {g.completed && (
                        <Badge variant={dark ? "inverse" : "solid"}>Done</Badge>
                      )}
                    </div>
                    {g.description && (
                      <p
                        className={`mt-1.5 text-xs ${
                          dark ? "text-neutral-400" : "text-neutral-500"
                        }`}
                      >
                        {g.description}
                      </p>
                    )}
                  </div>

                  {confirmDeleteId === g.id ? (
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant={dark ? "inverse" : "primary"}
                        className="h-7 px-2 text-[10px]"
                        onClick={() => handleDelete(g.id)}
                      >
                        Delete
                      </Button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className={`px-1 text-[10px] font-semibold cursor-pointer ${
                          dark ? "text-neutral-400" : "text-neutral-500"
                        }`}
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(g.id)}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer ${
                        dark
                          ? "text-neutral-500 hover:bg-white/10 hover:text-white"
                          : "text-neutral-400 hover:bg-neutral-100 hover:text-neutral-950"
                      }`}
                      aria-label="Delete goal"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="mt-5">
                  <div className="mb-2 flex items-baseline justify-between">
                    <span className="font-money text-2xl font-bold">
                      {formatINR(g.currentAmount)}
                    </span>
                    <span
                      className={`font-money text-xs ${
                        dark ? "text-neutral-400" : "text-neutral-500"
                      }`}
                    >
                      / {formatINR(g.targetAmount)} · {g.pct}%
                    </span>
                  </div>
                  <ProgressBar pct={g.pct} inverted={dark} />
                  <div
                    className={`mt-2 flex items-center justify-between text-[11px] ${
                      dark ? "text-neutral-400" : "text-neutral-500"
                    }`}
                  >
                    <span>
                      {g.monthlyTarget > 0
                        ? `Plan: ${formatINR(g.monthlyTarget)}/mo`
                        : `${formatINR(Math.max(0, g.targetAmount - g.currentAmount))} left`}
                    </span>
                    {g.targetDate && <span>By {formatDateShort(g.targetDate)}</span>}
                  </div>
                </div>

                <div className="mt-5 flex gap-2">
                  <Button
                    size="sm"
                    variant={dark ? "inverse" : "primary"}
                    className="flex-1"
                    onClick={() => {
                      setActiveGoal(g);
                      setContribDir("CONTRIBUTE");
                      setContribAmount("");
                      setContribAccountId("");
                    }}
                  >
                    Add Money
                  </Button>
                  <Button
                    size="sm"
                    variant={dark ? "outline" : "secondary"}
                    className={
                      dark
                        ? "border-white/25 bg-transparent text-white hover:bg-white/10"
                        : ""
                    }
                    onClick={() => {
                      setActiveGoal(g);
                      setContribDir("WITHDRAW");
                      setContribAmount("");
                      setContribAccountId("");
                    }}
                  >
                    Withdraw
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New savings goal"
      >
        <form onSubmit={handleCreateGoal} className="space-y-4">
          <div>
            <Label htmlFor="g-name">Goal Name</Label>
            <Input
              id="g-name"
              placeholder="1-Month EMI Buffer"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="g-desc">Purpose (optional)</Label>
            <Input
              id="g-desc"
              placeholder="Eliminates late EMI charges permanently"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <Label htmlFor="g-target">Target (₹)</Label>
              <Input
                id="g-target"
                type="number"
                inputMode="decimal"
                min="1"
                className="font-mono"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="g-current">Saved (₹)</Label>
              <Input
                id="g-current"
                type="number"
                inputMode="decimal"
                min="0"
                className="font-mono"
                value={currentAmount}
                onChange={(e) => setCurrentAmount(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="g-monthly">Monthly (₹)</Label>
              <Input
                id="g-monthly"
                type="number"
                inputMode="decimal"
                min="0"
                className="font-mono"
                value={monthlyTarget}
                onChange={(e) => setMonthlyTarget(e.target.value)}
              />
            </div>
          </div>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-xs font-medium text-neutral-900">
            <input
              type="checkbox"
              checked={isEmiBuffer}
              onChange={(e) => setIsEmiBuffer(e.target.checked)}
              className="h-4 w-4 accent-neutral-950"
            />
            Flag as primary 1-Month EMI Buffer
          </label>
          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-[1.5]" loading={submitting}>
              Create Goal
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(activeGoal)}
        onClose={() => setActiveGoal(null)}
        title={
          contribDir === "CONTRIBUTE"
            ? `Fund ${activeGoal?.name ?? ""}`
            : `Withdraw from ${activeGoal?.name ?? ""}`
        }
      >
        <form onSubmit={handleContribute} className="space-y-4">
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-400">
              Amount (INR)
            </p>
            <div className="mt-1 flex items-center justify-center gap-1">
              <span className="font-money text-2xl text-neutral-400">₹</span>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                step="0.01"
                value={contribAmount}
                onChange={(e) => setContribAmount(e.target.value)}
                required
                autoFocus
                placeholder="0"
                className="font-money w-40 bg-transparent text-center text-4xl font-bold text-neutral-950 placeholder:text-neutral-300 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="c-acc">Link Bank Vault (optional)</Label>
            <Select
              id="c-acc"
              value={contribAccountId}
              onChange={(e) => setContribAccountId(e.target.value)}
            >
              <option value="">Update progress only</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({formatINR(a.balance)})
                </option>
              ))}
            </Select>
          </div>
          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setActiveGoal(null)}
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-[1.5]" loading={contribBusy}>
              {contribDir === "CONTRIBUTE" ? "Add Funds" : "Withdraw"}
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
