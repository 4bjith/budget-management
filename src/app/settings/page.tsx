"use client";

import React, { useEffect, useState } from "react";
import { Smartphone, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { AppShell } from "@/components/AppShell";
import { useToast } from "@/components/Toast";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  PageHeader,
  PageLoader,
  Select,
} from "@/components/ui";

interface UserProfile {
  id: string;
  name: string;
  email: string;
  currency: "INR" | "USD" | "EUR";
  monthlySalary: number;
  salaryDay: number;
  savingsTargetPct: number;
  wantsCapPct: number;
}

interface CategoryItem {
  id: string;
  name: string;
  kind: "INCOME" | "EXPENSE";
  defaultSpendingType: string;
  color: string;
  isSystem: boolean;
}

export default function SettingsPage() {
  const { toast } = useToast();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwBusy, setPwBusy] = useState(false);

  const [catName, setCatName] = useState("");
  const [catKind, setCatKind] = useState<"INCOME" | "EXPENSE">("EXPENSE");
  const [catType, setCatType] = useState<
    "NEED" | "WANT" | "BILL" | "EMI" | "SAVING"
  >("WANT");

  useEffect(() => {
    Promise.all([
      apiFetch<{ user: UserProfile }>("/api/auth/me"),
      apiFetch<CategoryItem[]>("/api/categories"),
    ])
      .then(([uRes, cRes]) => {
        setUser(uRes.data.user);
        setCategories(cRes.data);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          name: user.name,
          currency: user.currency,
          monthlySalary: Number(user.monthlySalary),
          salaryDay: Number(user.salaryDay),
          savingsTargetPct: Number(user.savingsTargetPct),
          wantsCapPct: Number(user.wantsCapPct),
        }),
      });
      setUser(res.data.user);
      toast("Vault settings updated.");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to save", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwBusy(true);
    try {
      await apiFetch("/api/auth/password", {
        method: "PATCH",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      toast("Password updated.");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Password change failed", "error");
    } finally {
      setPwBusy(false);
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      const res = await apiFetch<CategoryItem>("/api/categories", {
        method: "POST",
        body: JSON.stringify({
          name: catName.trim(),
          kind: catKind,
          defaultSpendingType: catKind === "INCOME" ? "INCOME" : catType,
          color: "#0a0a0a",
        }),
      });
      setCategories((prev) => [...prev, res.data]);
      setCatName("");
      toast(`Category "${res.data.name}" added.`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not add category", "error");
    }
  }

  async function handleDeleteCategory(id: string) {
    await apiFetch(`/api/categories/${id}`, { method: "DELETE" });
    setCategories((prev) => prev.filter((c) => c.id !== id));
    toast("Category removed.");
  }

  return (
    <AppShell userName={user?.name}>
      <PageHeader
        eyebrow="Preferences"
        title="Settings"
        subtitle="Manage salary rules, custom categories, security, and API access."
      />

      {loading || !user ? (
        <PageLoader label="Loading settings..." />
      ) : (
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <h2 className="font-display mb-4 text-2xl tracking-tight text-neutral-950">
              Profile & Cycle Rules
            </h2>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="s-name">Name</Label>
                  <Input
                    id="s-name"
                    value={user.name}
                    onChange={(e) => setUser({ ...user, name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="s-email">Email</Label>
                  <Input id="s-email" value={user.email} disabled />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                <div>
                  <Label htmlFor="s-sal">Salary</Label>
                  <Input
                    id="s-sal"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    className="font-mono"
                    value={user.monthlySalary}
                    onChange={(e) =>
                      setUser({ ...user, monthlySalary: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="s-day">Payday</Label>
                  <Input
                    id="s-day"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="31"
                    className="font-mono"
                    value={user.salaryDay}
                    onChange={(e) =>
                      setUser({ ...user, salaryDay: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="s-sav">Savings %</Label>
                  <Input
                    id="s-sav"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max="90"
                    className="font-mono"
                    value={user.savingsTargetPct}
                    onChange={(e) =>
                      setUser({
                        ...user,
                        savingsTargetPct: Number(e.target.value),
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="s-wants">Wants %</Label>
                  <Input
                    id="s-wants"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max="90"
                    className="font-mono"
                    value={user.wantsCapPct}
                    onChange={(e) =>
                      setUser({ ...user, wantsCapPct: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
                <div className="w-36">
                  <Label htmlFor="s-curr">Currency</Label>
                  <Select
                    id="s-curr"
                    value={user.currency}
                    onChange={(e) =>
                      setUser({
                        ...user,
                        currency: e.target.value as "INR" | "USD" | "EUR",
                      })
                    }
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </Select>
                </div>
                <Button type="submit" loading={saving}>
                  Save Changes
                </Button>
              </div>
            </form>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="font-display mb-4 text-2xl tracking-tight text-neutral-950">
              Categories
            </h2>
            <form
              onSubmit={handleAddCategory}
              className="mb-4 grid gap-2 sm:grid-cols-4"
            >
              <Input
                placeholder="New category (e.g. Gym)"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                required
              />
              <Select
                value={catKind}
                onChange={(e) =>
                  setCatKind(e.target.value as "INCOME" | "EXPENSE")
                }
              >
                <option value="EXPENSE">Expense</option>
                <option value="INCOME">Income</option>
              </Select>
              <Select
                value={catType}
                disabled={catKind === "INCOME"}
                onChange={(e) =>
                  setCatType(
                    e.target.value as "NEED" | "WANT" | "BILL" | "EMI" | "SAVING"
                  )
                }
              >
                <option value="NEED">Need</option>
                <option value="WANT">Want</option>
                <option value="BILL">Bill</option>
                <option value="EMI">EMI</option>
                <option value="SAVING">Saving</option>
              </Select>
              <Button type="submit">Add</Button>
            </form>

            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-800"
                >
                  {c.name}
                  <span className="font-mono text-[10px] text-neutral-400">
                    {c.defaultSpendingType}
                  </span>
                  {!c.isSystem && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(c.id)}
                      className="ml-0.5 text-neutral-400 hover:text-neutral-950 cursor-pointer"
                      aria-label={`Remove ${c.name}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="font-display mb-4 text-2xl tracking-tight text-neutral-950">
                Security
              </h2>
              <form onSubmit={handlePasswordChange} className="space-y-3">
                <div>
                  <Label htmlFor="pw-cur">Current Password</Label>
                  <Input
                    id="pw-cur"
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="pw-new">New Password</Label>
                  <Input
                    id="pw-new"
                    type="password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" variant="outline" loading={pwBusy}>
                  Update Password
                </Button>
              </form>
            </Card>

            <div className="pattern-diagonal rounded-2xl border border-neutral-900 bg-neutral-950 p-5 text-white">
              <div className="mb-3 flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-white" />
                <h2 className="font-display text-2xl tracking-tight">
                  Mobile API
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-neutral-400">
                Kaval&apos;s REST API supports CORS for{" "}
                <code className="font-mono text-white">capacitor://localhost</code>{" "}
                and authenticates via{" "}
                <code className="font-mono text-white">Authorization: Bearer</code>.
              </p>
              <div className="font-mono mt-4 space-y-1.5 rounded-xl border border-white/10 bg-white/5 p-3 text-[11px] text-neutral-200">
                <p>POST /api/auth/login</p>
                <p>GET  /api/dashboard</p>
                <p>POST /api/transactions</p>
                <p>GET  /api/obligations</p>
                <p>POST /api/obligations/:id/action</p>
              </div>
              <div className="mt-4">
                <Badge variant="inverse">Capacitor Ready</Badge>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
