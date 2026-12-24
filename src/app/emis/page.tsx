"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import type { ObligationWithPayment } from "@/lib/finance-engine";
import { formatDateShort, formatINR, ordinal } from "@/lib/utils";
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
  Select,
} from "@/components/ui";

interface AccountOption {
  id: string;
  name: string;
  balance: number;
  isEmiProtected: boolean;
}

export default function EmisPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<ObligationWithPayment[]>([]);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [meta, setMeta] = useState({
    cycleKey: "",
    salaryDay: 4,
    totalEmi: 0,
    totalBills: 0,
    paidTotal: 0,
    reservedTotal: 0,
    overdueCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [kind, setKind] = useState<"EMI" | "BILL" | "SUBSCRIPTION">("EMI");
  const [amount, setAmount] = useState("");
  const [dueDay, setDueDay] = useState("2");
  const [lender, setLender] = useState("");
  const [autoDebit, setAutoDebit] = useState(true);
  const [bounceFeeEstimate, setBounceFeeEstimate] = useState("590");
  const [remainingTenureMonths, setRemainingTenureMonths] = useState("");
  const [accountId, setAccountId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [obRes, accRes] = await Promise.all([
        apiFetch<ObligationWithPayment[]>("/api/obligations"),
        apiFetch<AccountOption[]>("/api/accounts"),
      ]);
      setItems(obRes.data);
      setAccounts(accRes.data);
      if (accRes.data[0] && !accountId) {
        const emiAcc =
          accRes.data.find((a) => a.isEmiProtected) ?? accRes.data[0];
        setAccountId(emiAcc.id);
      }
      setMeta({
        cycleKey: String(obRes.meta?.cycleKey ?? ""),
        salaryDay: Number(obRes.meta?.salaryDay ?? 4),
        totalEmi: Number(obRes.meta?.totalEmi ?? 0),
        totalBills: Number(obRes.meta?.totalBills ?? 0),
        paidTotal: Number(obRes.meta?.paidTotal ?? 0),
        reservedTotal: Number(obRes.meta?.reservedTotal ?? 0),
        overdueCount: Number(obRes.meta?.overdueCount ?? 0),
      });
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load EMIs", "error");
    } finally {
      setLoading(false);
    }
  }, [accountId, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/api/obligations", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          kind,
          amount: Number(amount),
          dueDay: Number(dueDay),
          lender: lender.trim() || null,
          autoDebit,
          bounceFeeEstimate: Number(bounceFeeEstimate) || 0,
          remainingTenureMonths: remainingTenureMonths
            ? Number(remainingTenureMonths)
            : null,
          accountId: accountId || null,
        }),
      });
      toast(`${name.trim()} added to your cycle shield.`);
      setName("");
      setAmount("");
      setLender("");
      setRemainingTenureMonths("");
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save obligation");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAction(
    id: string,
    obName: string,
    action: "RESERVE" | "UNRESERVE" | "MARK_PAID"
  ) {
    setBusyId(id);
    try {
      await apiFetch(`/api/obligations/${id}/action`, {
        method: "POST",
        body: JSON.stringify({ action, cycleKey: meta.cycleKey }),
      });
      toast(
        action === "MARK_PAID"
          ? `${obName} marked paid & debited.`
          : action === "RESERVE"
          ? `${obName} locked in reserve.`
          : `${obName} released.`
      );
      await loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id: string) {
    await apiFetch(`/api/obligations/${id}`, { method: "DELETE" });
    setConfirmDeleteId(null);
    toast("Recurring obligation removed.");
    await loadData();
  }

  const totalBounceExposure = items
    .filter((o) => o.kind === "EMI" && o.payment.status !== "PAID")
    .reduce((s, o) => s + o.bounceFeeEstimate, 0);

  return (
    <AppShell>
      <PageHeader
        eyebrow={`Salary day · ${ordinal(meta.salaryDay)}`}
        title="EMIs & Bills"
        subtitle="Obligations due earlier next month are locked inside this cycle automatically."
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Obligation
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl bg-neutral-950 p-4 text-white">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
            Monthly EMIs
          </p>
          <p className="font-money mt-1.5 text-xl font-bold">
            {formatINR(meta.totalEmi)}
          </p>
        </div>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
            Fixed Bills
          </p>
          <p className="font-money mt-1.5 text-xl font-bold text-neutral-950">
            {formatINR(meta.totalBills)}
          </p>
        </Card>
        <Card className="pattern-diagonal-light p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
            Locked / Paid
          </p>
          <p className="font-money mt-1.5 text-xl font-bold text-neutral-950">
            {formatINR(meta.reservedTotal + meta.paidTotal)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
            Bounce Risk
          </p>
          <p className="font-money mt-1.5 text-xl font-bold text-neutral-950">
            {formatINR(totalBounceExposure)}
          </p>
        </Card>
      </div>

      {meta.overdueCount > 0 && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl bg-neutral-950 p-4 text-xs text-white">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <p>
            <strong>{meta.overdueCount} obligation(s) overdue.</strong> Mark
            paid promptly to protect your credit score.
          </p>
        </div>
      )}

      {loading ? (
        <PageLoader label="Loading EMI shield..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-5 w-5" />}
          title="No recurring obligations"
          description="Add your 2nd-of-month EMIs, rent, and utilities to lock them every cycle."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add First EMI
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {items.map((ob) => {
            const st = ob.payment.status;
            const beforePayday = ob.dueDay < meta.salaryDay;
            return (
              <Card
                key={ob.id}
                className={`p-4 sm:p-5 ${
                  st === "RESERVED"
                    ? "pattern-diagonal-light border-neutral-300"
                    : st === "OVERDUE"
                    ? "border-neutral-950"
                    : ""
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-50 text-center">
                      <span className="font-mono text-sm font-bold leading-none text-neutral-950">
                        {ob.dueDay}
                      </span>
                      <span className="mt-0.5 text-[8px] font-semibold uppercase tracking-widest text-neutral-400">
                        day
                      </span>
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-neutral-950">
                          {ob.name}
                        </h3>
                        <Badge
                          variant={
                            st === "PAID"
                              ? "outline"
                              : st === "RESERVED" || st === "OVERDUE"
                              ? "solid"
                              : "subtle"
                          }
                        >
                          {st === "PAID" && <Check className="h-2.5 w-2.5" />}
                          {st === "RESERVED" && <Lock className="h-2.5 w-2.5" />}
                          {st}
                        </Badge>
                        {beforePayday && (
                          <Badge variant="dashed">
                            <ShieldCheck className="h-2.5 w-2.5" />
                            Pre-locked
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-neutral-500">
                        This cycle: <strong>{formatDateShort(ob.payment.dueDate)}</strong>
                        {ob.lender ? ` · ${ob.lender}` : ""}
                        {ob.autoDebit ? " · Auto-debit" : ""}
                        {ob.remainingTenureMonths
                          ? ` · ${ob.remainingTenureMonths}m left`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                    <span className="font-money mr-1 text-lg font-bold text-neutral-950">
                      {formatINR(ob.payment.amountDue)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {st !== "PAID" && (
                        <>
                          <Button
                            size="sm"
                            variant={st === "RESERVED" ? "outline" : "secondary"}
                            loading={busyId === ob.id}
                            onClick={() =>
                              handleAction(
                                ob.id,
                                ob.name,
                                st === "RESERVED" ? "UNRESERVE" : "RESERVE"
                              )
                            }
                          >
                            {st === "RESERVED" ? "Release" : "Lock"}
                          </Button>
                          <Button
                            size="sm"
                            loading={busyId === ob.id}
                            onClick={() =>
                              handleAction(ob.id, ob.name, "MARK_PAID")
                            }
                          >
                            Mark Paid
                          </Button>
                        </>
                      )}

                      {confirmDeleteId === ob.id ? (
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            className="h-8 px-2.5 text-[10px]"
                            onClick={() => handleDelete(ob.id)}
                          >
                            Confirm
                          </Button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 text-[10px] font-semibold text-neutral-500 cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(ob.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-neutral-400 hover:bg-neutral-100 hover:text-neutral-950 cursor-pointer"
                          aria-label="Delete obligation"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New obligation"
        description="Tracked automatically inside every future salary cycle."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="ob-name">Name</Label>
              <Input
                id="ob-name"
                placeholder="Car Loan EMI"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="ob-kind">Type</Label>
              <Select
                id="ob-kind"
                value={kind}
                onChange={(e) =>
                  setKind(e.target.value as "EMI" | "BILL" | "SUBSCRIPTION")
                }
              >
                <option value="EMI">EMI / Loan</option>
                <option value="BILL">Fixed Bill</option>
                <option value="SUBSCRIPTION">Subscription</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <Label htmlFor="ob-amount">Amount (₹)</Label>
              <Input
                id="ob-amount"
                type="number"
                inputMode="decimal"
                min="1"
                step="0.01"
                className="font-mono"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="ob-due">Due Day</Label>
              <Input
                id="ob-due"
                type="number"
                inputMode="numeric"
                min="1"
                max="31"
                className="font-mono"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="ob-bounce">Bounce (₹)</Label>
              <Input
                id="ob-bounce"
                type="number"
                inputMode="decimal"
                min="0"
                className="font-mono"
                value={bounceFeeEstimate}
                onChange={(e) => setBounceFeeEstimate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="ob-lender">Lender (optional)</Label>
              <Input
                id="ob-lender"
                placeholder="HDFC Bank"
                value={lender}
                onChange={(e) => setLender(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ob-account">Pay From</Label>
              <Select
                id="ob-account"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
              >
                <option value="">Default vault</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({formatINR(a.balance)})
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {kind === "EMI" && (
            <div>
              <Label htmlFor="ob-tenure">Remaining Tenure (months)</Label>
              <Input
                id="ob-tenure"
                type="number"
                inputMode="numeric"
                min="1"
                className="font-mono"
                placeholder="24"
                value={remainingTenureMonths}
                onChange={(e) => setRemainingTenureMonths(e.target.value)}
              />
            </div>
          )}

          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-xs font-medium text-neutral-800">
            <input
              type="checkbox"
              checked={autoDebit}
              onChange={(e) => setAutoDebit(e.target.checked)}
              className="h-4 w-4 accent-neutral-950"
            />
            Auto-debit enabled
          </label>

          {error && (
            <p className="rounded-xl bg-neutral-950 px-3.5 py-2.5 text-xs font-medium text-white">
              {error}
            </p>
          )}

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
              Save Obligation
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
