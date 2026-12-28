"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { ordinal } from "@/lib/utils";
import { BrandMark, Button, Card, Input, Label } from "@/components/ui";

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [monthlySalary, setMonthlySalary] = useState("");
  const [salaryDay, setSalaryDay] = useState("4");
  const [savingsTargetPct, setSavingsTargetPct] = useState("20");
  const [wantsCapPct, setWantsCapPct] = useState("18");
  const [primaryAccountName, setPrimaryAccountName] = useState(
    "Primary Salary Bank"
  );
  const [openingBalance, setOpeningBalance] = useState("");
  const [createEmiReserveAccount, setCreateEmiReserveAccount] = useState(true);

  const [addFirstEmi, setAddFirstEmi] = useState(true);
  const [emiName, setEmiName] = useState("");
  const [emiAmount, setEmiAmount] = useState("");
  const [emiDueDay, setEmiDueDay] = useState("2");
  const [emiLender, setEmiLender] = useState("");
  const [bounceFee, setBounceFee] = useState("590");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFinish(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/api/onboarding", {
        method: "POST",
        body: JSON.stringify({
          monthlySalary: Number(monthlySalary) || 0,
          salaryDay: Number(salaryDay) || 4,
          savingsTargetPct: Number(savingsTargetPct) || 20,
          wantsCapPct: Number(wantsCapPct) || 18,
          primaryAccountName:
            primaryAccountName.trim() || "Primary Salary Bank",
          openingBalance: Number(openingBalance) || 0,
          createEmiReserveAccount,
          firstEmi:
            addFirstEmi && emiName.trim() && Number(emiAmount) > 0
              ? {
                  name: emiName.trim(),
                  amount: Number(emiAmount),
                  dueDay: Number(emiDueDay) || 2,
                  lender: emiLender.trim() || undefined,
                  autoDebit: true,
                  bounceFeeEstimate: Number(bounceFee) || 500,
                }
              : undefined,
        }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save setup");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] bg-neutral-50 px-4 py-10">
      <div className="mx-auto max-w-lg">
        <div className="mb-6 flex flex-col items-center gap-3">
          <BrandMark size="md" showSubtitle />
          <div className="flex w-32 gap-1.5">
            <div className="h-1 flex-1 rounded-full bg-neutral-950" />
            <div
              className={`h-1 flex-1 rounded-full transition-colors ${
                step === 2 ? "bg-neutral-950" : "bg-neutral-200"
              }`}
            />
          </div>
        </div>

        <Card className="animate-rise p-6 sm:p-8">
          <form onSubmit={handleFinish}>
            {step === 1 ? (
              <div className="space-y-5">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-400">
                    Step 01 / 02
                  </p>
                  <h1 className="font-display mt-1 text-3xl tracking-tight text-neutral-950">
                    Salary & starting balance
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                    Every cycle runs from your payday through the day before next
                    payday.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="salary">Take-Home Salary (₹)</Label>
                    <Input
                      id="salary"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      className="font-mono"
                      placeholder="50000"
                      value={monthlySalary}
                      onChange={(e) => setMonthlySalary(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="salaryDay">Credit Day (1–31)</Label>
                    <Input
                      id="salaryDay"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="31"
                      className="font-mono"
                      value={salaryDay}
                      onChange={(e) => setSalaryDay(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="accName">Primary Bank Vault</Label>
                    <Input
                      id="accName"
                      value={primaryAccountName}
                      onChange={(e) => setPrimaryAccountName(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="balance">Current Balance (₹)</Label>
                    <Input
                      id="balance"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      className="font-mono"
                      placeholder="25000"
                      value={openingBalance}
                      onChange={(e) => setOpeningBalance(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <Label htmlFor="savePct">Savings Target %</Label>
                    <Input
                      id="savePct"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="90"
                      className="font-mono"
                      value={savingsTargetPct}
                      onChange={(e) => setSavingsTargetPct(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="wantsPct">Max Wants Cap %</Label>
                    <Input
                      id="wantsPct"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="90"
                      className="font-mono"
                      value={wantsCapPct}
                      onChange={(e) => setWantsCapPct(e.target.value)}
                    />
                  </div>
                </div>

                <label className="pattern-diagonal-light flex min-h-12 cursor-pointer items-start gap-2.5 rounded-2xl border border-neutral-300 px-3.5 py-3 text-xs text-neutral-800">
                  <input
                    type="checkbox"
                    checked={createEmiReserveAccount}
                    onChange={(e) =>
                      setCreateEmiReserveAccount(e.target.checked)
                    }
                    className="mt-0.5 h-4 w-4 accent-neutral-950"
                  />
                  <span>
                    Create a dedicated <strong>EMI Reserve Vault</strong> to
                    quarantine funds on the {ordinal(Number(salaryDay) || 4)}.
                  </span>
                </label>

                <Button
                  type="button"
                  size="lg"
                  className="w-full"
                  onClick={() => {
                    if (!monthlySalary) {
                      setError("Enter your monthly salary to continue.");
                      return;
                    }
                    setError(null);
                    setStep(2);
                  }}
                >
                  Continue to EMI Shield
                  <ArrowRight className="h-4 w-4" />
                </Button>
                {error && (
                  <p className="text-xs font-medium text-neutral-950">{error}</p>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-400">
                    Step 02 / 02
                  </p>
                  <h1 className="font-display mt-1 text-3xl tracking-tight text-neutral-950">
                    Protect your first EMI
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                    Salary on the{" "}
                    <span className="font-mono font-semibold text-neutral-950">
                      {ordinal(Number(salaryDay) || 4)}
                    </span>{" "}
                    locks EMIs due on the{" "}
                    <span className="font-mono font-semibold text-neutral-950">
                      {ordinal(Number(emiDueDay) || 2)}
                    </span>{" "}
                    automatically.
                  </p>
                </div>

                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-xs font-semibold text-neutral-900">
                  <input
                    type="checkbox"
                    checked={addFirstEmi}
                    onChange={(e) => setAddFirstEmi(e.target.checked)}
                    className="h-4 w-4 accent-neutral-950"
                  />
                  Configure my primary EMI now
                </label>

                {addFirstEmi && (
                  <div className="space-y-3.5 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="emiName">EMI Name</Label>
                        <Input
                          id="emiName"
                          placeholder="Personal Loan EMI"
                          value={emiName}
                          onChange={(e) => setEmiName(e.target.value)}
                          required={addFirstEmi}
                        />
                      </div>
                      <div>
                        <Label htmlFor="emiLender">Lender</Label>
                        <Input
                          id="emiLender"
                          placeholder="HDFC Bank"
                          value={emiLender}
                          onChange={(e) => setEmiLender(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <Label htmlFor="emiAmount">Amount (₹)</Label>
                        <Input
                          id="emiAmount"
                          type="number"
                          inputMode="decimal"
                          min="1"
                          className="font-mono"
                          placeholder="12000"
                          value={emiAmount}
                          onChange={(e) => setEmiAmount(e.target.value)}
                          required={addFirstEmi}
                        />
                      </div>
                      <div>
                        <Label htmlFor="emiDueDay">Due Day</Label>
                        <Input
                          id="emiDueDay"
                          type="number"
                          inputMode="numeric"
                          min="1"
                          max="31"
                          className="font-mono"
                          value={emiDueDay}
                          onChange={(e) => setEmiDueDay(e.target.value)}
                          required={addFirstEmi}
                        />
                      </div>
                      <div>
                        <Label htmlFor="bounceFee">Bounce (₹)</Label>
                        <Input
                          id="bounceFee"
                          type="number"
                          inputMode="decimal"
                          min="0"
                          className="font-mono"
                          value={bounceFee}
                          onChange={(e) => setBounceFee(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {error && (
                  <p className="rounded-xl bg-neutral-950 px-3.5 py-2.5 text-xs font-medium text-white">
                    {error}
                  </p>
                )}

                <div className="flex gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => setStep(1)}
                  >
                    Back
                  </Button>
                  <Button
                    type="submit"
                    size="lg"
                    className="flex-1"
                    loading={loading}
                  >
                    Enter Kaval
                  </Button>
                </div>
              </div>
            )}
          </form>
        </Card>
      </div>
    </div>
  );
}
