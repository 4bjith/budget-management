"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Landmark, Lock, Plus, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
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
  Select,
} from "@/components/ui";

interface AccountItem {
  id: string;
  name: string;
  type: "BANK" | "EMI_RESERVE" | "SAVINGS" | "CASH" | "CREDIT_CARD" | "WALLET";
  balance: number;
  isEmiProtected: boolean;
  isDefault: boolean;
  color: string;
}

const TYPE_LABELS: Record<AccountItem["type"], string> = {
  BANK: "Bank Account",
  EMI_RESERVE: "EMI Reserve Vault",
  SAVINGS: "Savings Account",
  CASH: "Cash",
  CREDIT_CARD: "Credit Card",
  WALLET: "Wallet / UPI",
};

export default function AccountsPage() {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState("");
  const [type, setType] = useState<AccountItem["type"]>("BANK");
  const [balance, setBalance] = useState("0");
  const [isEmiProtected, setIsEmiProtected] = useState(false);
  const [isDefault, setIsDefault] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [adjustAccount, setAdjustAccount] = useState<AccountItem | null>(null);
  const [adjustValue, setAdjustValue] = useState("");
  const [adjustBusy, setAdjustBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    try {
      const res = await apiFetch<AccountItem[]>("/api/accounts");
      setAccounts(res.data);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to load vaults", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/api/accounts", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          type,
          balance: Number(balance) || 0,
          isEmiProtected: type === "EMI_RESERVE" ? true : isEmiProtected,
          isDefault,
          color: "#0a0a0a",
        }),
      });
      toast(`Vault "${name.trim()}" created.`);
      setName("");
      setBalance("0");
      setIsEmiProtected(false);
      setIsDefault(false);
      setModalOpen(false);
      await loadAccounts();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not create vault", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdjustSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustAccount) return;
    setAdjustBusy(true);
    try {
      await apiFetch(`/api/accounts/${adjustAccount.id}`, {
        method: "PATCH",
        body: JSON.stringify({ balance: Number(adjustValue) }),
      });
      toast(`${adjustAccount.name} balance updated.`);
      setAdjustAccount(null);
      await loadAccounts();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update balance", "error");
    } finally {
      setAdjustBusy(false);
    }
  }

  async function handleDelete(id: string) {
    await apiFetch(`/api/accounts/${id}`, { method: "DELETE" });
    setConfirmDeleteId(null);
    toast("Vault removed or archived safely.");
    await loadAccounts();
  }

  const totalLiquid = accounts
    .filter((a) => a.type !== "CREDIT_CARD")
    .reduce((s, a) => s + a.balance, 0);
  const emiProtected = accounts
    .filter((a) => a.isEmiProtected || a.type === "EMI_RESERVE")
    .reduce((s, a) => s + a.balance, 0);
  const netBalance = accounts.reduce((s, a) => s + a.balance, 0);

  return (
    <AppShell>
      <PageHeader
        eyebrow="Accounts"
        title="Vaults"
        subtitle="Separate daily spending balances from locked EMI reserve money."
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Vault
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="rounded-2xl bg-neutral-950 p-3.5 text-white sm:p-4">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
            Liquid
          </p>
          <p className="font-money mt-1 text-base font-bold sm:text-xl">
            {formatINR(totalLiquid)}
          </p>
        </div>
        <Card className="pattern-diagonal-light p-3.5 sm:p-4">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
            EMI Locked
          </p>
          <p className="font-money mt-1 text-base font-bold text-neutral-950 sm:text-xl">
            {formatINR(emiProtected)}
          </p>
        </Card>
        <Card className="p-3.5 sm:p-4">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
            Net Total
          </p>
          <p className="font-money mt-1 text-base font-bold text-neutral-950 sm:text-xl">
            {formatINR(netBalance)}
          </p>
        </Card>
      </div>

      {loading ? (
        <PageLoader label="Loading vaults..." />
      ) : accounts.length === 0 ? (
        <EmptyState
          icon={<Landmark className="h-5 w-5" />}
          title="No vaults yet"
          description="Add your salary bank account and an EMI Reserve Vault."
          action={
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add First Vault
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((acc) => {
            const isProtected = acc.isEmiProtected || acc.type === "EMI_RESERVE";
            return (
              <div
                key={acc.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition-all ${
                  isProtected
                    ? "pattern-diagonal border-neutral-900 bg-neutral-950 text-white"
                    : "border-neutral-200 bg-white text-neutral-950"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                          isProtected
                            ? "border-white/20 bg-white/10 text-white"
                            : "border-neutral-200 bg-neutral-50 text-neutral-950"
                        }`}
                      >
                        {isProtected ? (
                          <Lock className="h-4 w-4" />
                        ) : (
                          <Landmark className="h-4 w-4" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-bold">{acc.name}</p>
                        <p
                          className={`text-[11px] ${
                            isProtected ? "text-neutral-400" : "text-neutral-500"
                          }`}
                        >
                          {TYPE_LABELS[acc.type]}
                        </p>
                      </div>
                    </div>

                    {confirmDeleteId === acc.id ? (
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant={isProtected ? "inverse" : "primary"}
                          className="h-7 px-2 text-[10px]"
                          onClick={() => handleDelete(acc.id)}
                        >
                          Remove
                        </Button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className={`px-1 text-[10px] font-semibold cursor-pointer ${
                            isProtected ? "text-neutral-400" : "text-neutral-500"
                          }`}
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(acc.id)}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer ${
                          isProtected
                            ? "text-neutral-500 hover:bg-white/10 hover:text-white"
                            : "text-neutral-400 hover:bg-neutral-100 hover:text-neutral-950"
                        }`}
                        aria-label="Delete vault"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {acc.isDefault && (
                      <Badge variant={isProtected ? "inverse" : "solid"}>
                        Default
                      </Badge>
                    )}
                    {isProtected && <Badge variant="inverse">EMI Vault</Badge>}
                  </div>

                  <p className="font-money mt-4 text-3xl font-bold tracking-tight">
                    {formatINR(acc.balance)}
                  </p>
                </div>

                <Button
                  variant={isProtected ? "inverse" : "outline"}
                  size="sm"
                  className="mt-5 w-full"
                  onClick={() => {
                    setAdjustAccount(acc);
                    setAdjustValue(String(acc.balance));
                  }}
                >
                  Adjust Balance
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Vault Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add vault"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label htmlFor="a-name">Vault Name</Label>
            <Input
              id="a-name"
              placeholder="HDFC Salary Account"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="a-type">Type</Label>
              <Select
                id="a-type"
                value={type}
                onChange={(e) => setType(e.target.value as AccountItem["type"])}
              >
                <option value="BANK">Bank Account</option>
                <option value="EMI_RESERVE">EMI Reserve Vault</option>
                <option value="SAVINGS">Savings Account</option>
                <option value="CASH">Cash</option>
                <option value="WALLET">Wallet / UPI</option>
                <option value="CREDIT_CARD">Credit Card</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="a-bal">Balance (₹)</Label>
              <Input
                id="a-bal"
                type="number"
                inputMode="decimal"
                step="0.01"
                className="font-mono"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                required
              />
            </div>
          </div>

          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-xs font-medium text-neutral-800">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 accent-neutral-950"
            />
            Default vault for new entries
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-xs font-medium text-neutral-800">
            <input
              type="checkbox"
              checked={type === "EMI_RESERVE" || isEmiProtected}
              disabled={type === "EMI_RESERVE"}
              onChange={(e) => setIsEmiProtected(e.target.checked)}
              className="h-4 w-4 accent-neutral-950"
            />
            Mark as EMI-Protected Reserve
          </label>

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
              Save Vault
            </Button>
          </div>
        </form>
      </Modal>

      {/* Adjust Balance Sheet (replaces native browser prompt) */}
      <Modal
        open={Boolean(adjustAccount)}
        onClose={() => setAdjustAccount(null)}
        title={`Adjust ${adjustAccount?.name ?? ""}`}
        description="Sync this vault with your real bank balance."
        size="sm"
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-400">
              Current Balance (INR)
            </p>
            <div className="mt-1 flex items-center justify-center gap-1">
              <span className="font-money text-2xl text-neutral-400">₹</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={adjustValue}
                onChange={(e) => setAdjustValue(e.target.value)}
                required
                autoFocus
                className="font-money w-44 bg-transparent text-center text-4xl font-bold text-neutral-950 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => setAdjustAccount(null)}
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-[1.5]" loading={adjustBusy}>
              Update Balance
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
