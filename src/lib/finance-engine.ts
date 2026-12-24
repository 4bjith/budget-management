import { ObligationStatus } from "@prisma/client";
import { prisma } from "./prisma";
import {
  getCurrentSalaryCycle,
  getDaysUntil,
  getObligationDueDateForCycle,
  getSalaryCycleByKey,
  type SalaryCycle,
} from "./cycle";
import { roundMoney, toNumber } from "./utils";

export type RiskLevel = "SAFE" | "CAUTION" | "CRITICAL" | "OVERDUE";

export interface ObligationWithPayment {
  id: string;
  name: string;
  kind: "EMI" | "BILL" | "SUBSCRIPTION";
  amount: number;
  dueDay: number;
  autoDebit: boolean;
  lender: string | null;
  bounceFeeEstimate: number;
  remainingTenureMonths: number | null;
  accountId: string | null;
  accountName: string | null;
  categoryId: string | null;
  notes: string | null;
  isActive: boolean;
  payment: {
    id: string;
    cycleKey: string;
    dueDate: string;
    amountDue: number;
    amountPaid: number;
    status: ObligationStatus;
    reservedAt: string | null;
    paidAt: string | null;
    transactionId: string | null;
    daysUntilDue: number;
    isOverdue: boolean;
  };
}

export interface CycleSnapshot {
  cycle: {
    cycleKey: string;
    label: string;
    startDate: string;
    endDate: string;
    nextSalaryDate: string;
    totalDays: number;
    daysElapsed: number;
    daysRemaining: number;
    salaryDay: number;
  };
  user: {
    id: string;
    name: string;
    email: string;
    currency: string;
    monthlySalary: number;
    salaryDay: number;
    savingsTargetPct: number;
    wantsCapPct: number;
    onboardingDone: boolean;
  };
  balances: {
    totalLiquid: number;
    emiReserveBalance: number;
    creditCardBalance: number;
    netWorth: number;
    accountCount: number;
  };
  protection: {
    riskLevel: RiskLevel;
    riskHeadline: string;
    riskMessage: string;
    totalEmiCommitment: number;
    paidEmiAmount: number;
    reservedEmiAmount: number;
    unpaidEmiAmount: number;
    unreservedEmiAmount: number;
    totalBillsCommitment: number;
    unpaidBillsAmount: number;
    totalBounceFeeExposure: number;
    nextEmi: {
      id: string;
      name: string;
      amount: number;
      dueDate: string;
      daysUntilDue: number;
      status: ObligationStatus;
      autoDebit: boolean;
    } | null;
    shortfallAmount: number;
    emiBufferGoal: {
      id: string;
      name: string;
      currentAmount: number;
      targetAmount: number;
      coveragePct: number;
    } | null;
  };
  cashflow: {
    cycleIncome: number;
    salaryReceivedInCycle: number;
    cycleExpenses: number;
    needsSpent: number;
    wantsSpent: number;
    emiSpent: number;
    billsSpent: number;
    savedInCycle: number;
    impulseSpent: number;
    impulseCount: number;
    netCycleCashflow: number;
    savingsTargetAmount: number;
    remainingSavingsTarget: number;
    wantsCapAmount: number;
    wantsRemaining: number;
    safeToSpendPool: number;
    safeDailySpend: number;
    currentDailyBurn: number;
    projectedEndBalance: number;
    projectedShortfallForNextEmi: number;
  };
  recommendedAllocation: {
    salaryBasis: number;
    emiReserve: number;
    billsReserve: number;
    savingsTarget: number;
    needsBudget: number;
    wantsBudget: number;
    hasSavedAllocation: boolean;
  };
  obligations: ObligationWithPayment[];
}

export async function ensureCycleObligationPayments(
  userId: string,
  cycleKey: string,
  salaryDay: number
) {
  const obligations = await prisma.obligation.findMany({
    where: { userId, isActive: true },
    include: {
      account: { select: { name: true } },
      payments: { where: { cycleKey } },
    },
    orderBy: [{ dueDay: "asc" }, { amount: "desc" }],
  });

  const now = new Date();
  const result: ObligationWithPayment[] = [];

  for (const ob of obligations) {
    const dueDate = getObligationDueDateForCycle(cycleKey, ob.dueDay, salaryDay);
    let payment = ob.payments[0];

    if (!payment) {
      const daysUntilDue = getDaysUntil(dueDate, now);
      const initialStatus: ObligationStatus =
        daysUntilDue < 0 ? "OVERDUE" : "UPCOMING";

      payment = await prisma.obligationPayment.create({
        data: {
          userId,
          obligationId: ob.id,
          cycleKey,
          dueDate,
          amountDue: ob.amount,
          status: initialStatus,
        },
      });
    } else if (
      payment.status !== "PAID" &&
      getDaysUntil(payment.dueDate, now) < 0 &&
      payment.status !== "OVERDUE"
    ) {
      payment = await prisma.obligationPayment.update({
        where: { id: payment.id },
        data: { status: "OVERDUE" },
      });
    }

    const daysUntilDue = getDaysUntil(payment.dueDate, now);

    result.push({
      id: ob.id,
      name: ob.name,
      kind: ob.kind,
      amount: roundMoney(toNumber(ob.amount)),
      dueDay: ob.dueDay,
      autoDebit: ob.autoDebit,
      lender: ob.lender,
      bounceFeeEstimate: roundMoney(toNumber(ob.bounceFeeEstimate)),
      remainingTenureMonths: ob.remainingTenureMonths,
      accountId: ob.accountId,
      accountName: ob.account?.name ?? null,
      categoryId: ob.categoryId,
      notes: ob.notes,
      isActive: ob.isActive,
      payment: {
        id: payment.id,
        cycleKey: payment.cycleKey,
        dueDate: payment.dueDate.toISOString(),
        amountDue: roundMoney(toNumber(payment.amountDue)),
        amountPaid: roundMoney(toNumber(payment.amountPaid)),
        status: payment.status,
        reservedAt: payment.reservedAt?.toISOString() ?? null,
        paidAt: payment.paidAt?.toISOString() ?? null,
        transactionId: payment.transactionId,
        daysUntilDue,
        isOverdue: payment.status !== "PAID" && daysUntilDue < 0,
      },
    });
  }

  return result.sort(
    (a, b) =>
      new Date(a.payment.dueDate).getTime() -
      new Date(b.payment.dueDate).getTime()
  );
}

export async function buildCycleSnapshot(
  userId: string,
  requestedCycleKey?: string
): Promise<CycleSnapshot> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      currency: true,
      monthlySalary: true,
      salaryDay: true,
      savingsTargetPct: true,
      wantsCapPct: true,
      onboardingDone: true,
    },
  });

  const cycle: SalaryCycle = requestedCycleKey
    ? getSalaryCycleByKey(requestedCycleKey, user.salaryDay)
    : getCurrentSalaryCycle(user.salaryDay);

  const [accounts, transactions, obligations, savingsGoals, savedAllocation] =
    await Promise.all([
      prisma.account.findMany({
        where: { userId, archived: false },
      }),
      prisma.transaction.findMany({
        where: { userId, cycleKey: cycle.cycleKey },
        include: {
          category: { select: { id: true, name: true, color: true } },
        },
        orderBy: { date: "desc" },
      }),
      ensureCycleObligationPayments(userId, cycle.cycleKey, user.salaryDay),
      prisma.savingsGoal.findMany({
        where: { userId },
        orderBy: [{ isEmiBuffer: "desc" }, { priority: "asc" }],
      }),
      prisma.cycleAllocation.findUnique({
        where: {
          userId_cycleKey: { userId, cycleKey: cycle.cycleKey },
        },
      }),
    ]);

  // Account balance rollups
  let totalLiquid = 0;
  let emiReserveBalance = 0;
  let creditCardBalance = 0;
  let netWorth = 0;

  for (const acc of accounts) {
    const bal = toNumber(acc.balance);
    netWorth += bal;
    if (acc.type === "CREDIT_CARD") {
      creditCardBalance += bal;
    } else {
      totalLiquid += bal;
    }
    if (acc.type === "EMI_RESERVE" || acc.isEmiProtected) {
      emiReserveBalance += bal;
    }
  }

  // Cashflow rollups for the salary cycle
  let cycleIncome = 0;
  let salaryReceivedInCycle = 0;
  let cycleExpenses = 0;
  let needsSpent = 0;
  let wantsSpent = 0;
  let emiSpent = 0;
  let billsSpent = 0;
  let savedInCycle = 0;
  let impulseSpent = 0;
  let impulseCount = 0;

  for (const tx of transactions) {
    const amt = toNumber(tx.amount);
    if (tx.type === "CREDIT") {
      cycleIncome += amt;
      if (tx.category?.name.toLowerCase().includes("salary")) {
        salaryReceivedInCycle += amt;
      }
    } else if (tx.type === "DEBIT") {
      if (tx.spendingType === "SAVING") {
        savedInCycle += amt;
      } else {
        cycleExpenses += amt;
        if (tx.spendingType === "NEED") needsSpent += amt;
        else if (tx.spendingType === "WANT") wantsSpent += amt;
        else if (tx.spendingType === "EMI") emiSpent += amt;
        else if (tx.spendingType === "BILL") billsSpent += amt;
      }
      if (tx.isImpulse) {
        impulseSpent += amt;
        impulseCount += 1;
      }
    }
  }

  // Obligations & EMI shield calculations
  const emiItems = obligations.filter((o) => o.kind === "EMI");
  const billItems = obligations.filter((o) => o.kind !== "EMI");

  const totalEmiCommitment = emiItems.reduce(
    (sum, o) => sum + o.payment.amountDue,
    0
  );
  const paidEmiAmount = emiItems
    .filter((o) => o.payment.status === "PAID")
    .reduce((sum, o) => sum + (o.payment.amountPaid || o.payment.amountDue), 0);
  const reservedEmiAmount = emiItems
    .filter((o) => o.payment.status === "RESERVED")
    .reduce((sum, o) => sum + o.payment.amountDue, 0);
  const unpaidEmiAmount = emiItems
    .filter((o) => o.payment.status !== "PAID")
    .reduce((sum, o) => sum + o.payment.amountDue, 0);
  const unreservedEmiAmount = emiItems
    .filter(
      (o) => o.payment.status !== "PAID" && o.payment.status !== "RESERVED"
    )
    .reduce((sum, o) => sum + o.payment.amountDue, 0);
  const totalBounceFeeExposure = emiItems
    .filter((o) => o.payment.status !== "PAID")
    .reduce((sum, o) => sum + o.bounceFeeEstimate, 0);

  const totalBillsCommitment = billItems.reduce(
    (sum, o) => sum + o.payment.amountDue,
    0
  );
  const unpaidBillsAmount = billItems
    .filter((o) => o.payment.status !== "PAID")
    .reduce((sum, o) => sum + o.payment.amountDue, 0);

  const unpaidEmis = emiItems
    .filter((o) => o.payment.status !== "PAID")
    .sort(
      (a, b) =>
        new Date(a.payment.dueDate).getTime() -
        new Date(b.payment.dueDate).getTime()
    );
  const nextEmiObj = unpaidEmis[0] ?? null;

  const overdueEmis = emiItems.filter((o) => o.payment.status === "OVERDUE");
  const shortfallAmount = Math.max(0, roundMoney(unpaidEmiAmount - totalLiquid));

  // Safe-to-Spend & Projection
  const monthlySalary = toNumber(user.monthlySalary);
  const salaryBasis =
    salaryReceivedInCycle > 0
      ? salaryReceivedInCycle
      : monthlySalary > 0
      ? monthlySalary
      : cycleIncome;

  const savingsTargetAmount = savedAllocation
    ? toNumber(savedAllocation.savingsTarget)
    : roundMoney((salaryBasis * user.savingsTargetPct) / 100);
  const remainingSavingsTarget = Math.max(
    0,
    roundMoney(savingsTargetAmount - savedInCycle)
  );

  const wantsCapAmount = savedAllocation
    ? toNumber(savedAllocation.wantsBudget)
    : roundMoney((salaryBasis * user.wantsCapPct) / 100);
  const wantsRemaining = roundMoney(wantsCapAmount - wantsSpent);

  const safeToSpendPool = roundMoney(
    totalLiquid - unpaidEmiAmount - unpaidBillsAmount - remainingSavingsTarget
  );
  const divisorDays = Math.max(1, cycle.daysRemaining);
  const safeDailySpend =
    safeToSpendPool > 0 ? roundMoney(safeToSpendPool / divisorDays) : 0;

  // Daily burn rate from variable spending (Needs + Wants)
  const variableSpent = needsSpent + wantsSpent;
  const elapsedForRate = Math.max(1, cycle.daysElapsed);
  const currentDailyBurn = roundMoney(variableSpent / elapsedForRate);

  const projectedAdditionalSpend =
    currentDailyBurn * Math.max(0, cycle.daysRemaining);
  const projectedEndBalance = roundMoney(
    totalLiquid - unpaidEmiAmount - unpaidBillsAmount - projectedAdditionalSpend
  );
  const projectedShortfallForNextEmi =
    projectedEndBalance < 0 ? roundMoney(Math.abs(projectedEndBalance)) : 0;

  // Risk assessment
  let riskLevel: RiskLevel = "SAFE";
  let riskHeadline = "EMI Shield Active";
  let riskMessage =
    totalEmiCommitment === 0
      ? "Add your EMIs and fixed bills to lock them safely before spending."
      : unpaidEmiAmount === 0
      ? "All EMIs for this salary cycle are paid on time. Zero bounce risk."
      : "Your current balance covers all upcoming EMIs for this cycle.";

  if (overdueEmis.length > 0) {
    riskLevel = "OVERDUE";
    riskHeadline = `${overdueEmis.length} Overdue EMI${overdueEmis.length > 1 ? "s" : ""}`;
    riskMessage = `Immediate action needed to avoid credit score drop and bounce charges (~₹${Math.round(totalBounceFeeExposure).toLocaleString("en-IN")}).`;
  } else if (shortfallAmount > 0) {
    riskLevel = "CRITICAL";
    riskHeadline = "EMI Shortfall Detected";
    riskMessage = `Your liquid balance is ₹${Math.round(shortfallAmount).toLocaleString("en-IN")} short of upcoming EMIs. Pause all non-essential wants spending now.`;
  } else if (
    nextEmiObj &&
    nextEmiObj.payment.daysUntilDue <= 3 &&
    nextEmiObj.payment.status !== "RESERVED"
  ) {
    riskLevel = "CRITICAL";
    riskHeadline = `EMI Due in ${nextEmiObj.payment.daysUntilDue === 0 ? "Today" : `${nextEmiObj.payment.daysUntilDue}d`}`;
    riskMessage = `${nextEmiObj.name} (₹${Math.round(nextEmiObj.payment.amountDue).toLocaleString("en-IN")}) is not yet marked Reserved or Paid.`;
  } else if (
    (nextEmiObj &&
      nextEmiObj.payment.daysUntilDue <= 7 &&
      nextEmiObj.payment.status !== "RESERVED") ||
    safeToSpendPool < 0 ||
    projectedShortfallForNextEmi > 0
  ) {
    riskLevel = "CAUTION";
    riskHeadline =
      safeToSpendPool < 0
        ? "Spending Tight — Commitments Exceed Buffer"
        : "Upcoming EMI Needs Reservation";
    riskMessage =
      safeToSpendPool < 0
        ? "Your balance covers EMIs right now, but bills + savings leave no extra buffer. Slow down wants spending."
        : projectedShortfallForNextEmi > 0
        ? `At your current daily burn (₹${Math.round(currentDailyBurn).toLocaleString("en-IN")}/day), you may fall short before next payday.`
        : `Lock funds for ${nextEmiObj?.name} before the due date to stay bounce-free.`;
  }

  // Recommended Salary Split
  const rawAfterFixed = Math.max(
    0,
    salaryBasis - totalEmiCommitment - totalBillsCommitment - savingsTargetAmount
  );
  const recommendedWants = Math.min(wantsCapAmount, rawAfterFixed);
  const recommendedNeeds = Math.max(0, roundMoney(rawAfterFixed - recommendedWants));

  // EMI Buffer goal
  const bufferGoal = savingsGoals.find((g) => g.isEmiBuffer) ?? null;

  return {
    cycle: {
      cycleKey: cycle.cycleKey,
      label: cycle.label,
      startDate: cycle.startDate.toISOString(),
      endDate: cycle.endDate.toISOString(),
      nextSalaryDate: cycle.nextSalaryDate.toISOString(),
      totalDays: cycle.totalDays,
      daysElapsed: cycle.daysElapsed,
      daysRemaining: cycle.daysRemaining,
      salaryDay: cycle.salaryDay,
    },
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      currency: user.currency,
      monthlySalary: roundMoney(monthlySalary),
      salaryDay: user.salaryDay,
      savingsTargetPct: user.savingsTargetPct,
      wantsCapPct: user.wantsCapPct,
      onboardingDone: user.onboardingDone,
    },
    balances: {
      totalLiquid: roundMoney(totalLiquid),
      emiReserveBalance: roundMoney(emiReserveBalance),
      creditCardBalance: roundMoney(creditCardBalance),
      netWorth: roundMoney(netWorth),
      accountCount: accounts.length,
    },
    protection: {
      riskLevel,
      riskHeadline,
      riskMessage,
      totalEmiCommitment: roundMoney(totalEmiCommitment),
      paidEmiAmount: roundMoney(paidEmiAmount),
      reservedEmiAmount: roundMoney(reservedEmiAmount),
      unpaidEmiAmount: roundMoney(unpaidEmiAmount),
      unreservedEmiAmount: roundMoney(unreservedEmiAmount),
      totalBillsCommitment: roundMoney(totalBillsCommitment),
      unpaidBillsAmount: roundMoney(unpaidBillsAmount),
      totalBounceFeeExposure: roundMoney(totalBounceFeeExposure),
      nextEmi: nextEmiObj
        ? {
            id: nextEmiObj.id,
            name: nextEmiObj.name,
            amount: nextEmiObj.payment.amountDue,
            dueDate: nextEmiObj.payment.dueDate,
            daysUntilDue: nextEmiObj.payment.daysUntilDue,
            status: nextEmiObj.payment.status,
            autoDebit: nextEmiObj.autoDebit,
          }
        : null,
      shortfallAmount,
      emiBufferGoal: bufferGoal
        ? {
            id: bufferGoal.id,
            name: bufferGoal.name,
            currentAmount: roundMoney(toNumber(bufferGoal.currentAmount)),
            targetAmount: roundMoney(toNumber(bufferGoal.targetAmount)),
            coveragePct:
              toNumber(bufferGoal.targetAmount) > 0
                ? Math.min(
                    100,
                    Math.round(
                      (toNumber(bufferGoal.currentAmount) /
                        toNumber(bufferGoal.targetAmount)) *
                        100
                    )
                  )
                : 0,
          }
        : null,
    },
    cashflow: {
      cycleIncome: roundMoney(cycleIncome),
      salaryReceivedInCycle: roundMoney(salaryReceivedInCycle),
      cycleExpenses: roundMoney(cycleExpenses),
      needsSpent: roundMoney(needsSpent),
      wantsSpent: roundMoney(wantsSpent),
      emiSpent: roundMoney(emiSpent),
      billsSpent: roundMoney(billsSpent),
      savedInCycle: roundMoney(savedInCycle),
      impulseSpent: roundMoney(impulseSpent),
      impulseCount,
      netCycleCashflow: roundMoney(cycleIncome - cycleExpenses - savedInCycle),
      savingsTargetAmount: roundMoney(savingsTargetAmount),
      remainingSavingsTarget,
      wantsCapAmount: roundMoney(wantsCapAmount),
      wantsRemaining,
      safeToSpendPool,
      safeDailySpend,
      currentDailyBurn,
      projectedEndBalance,
      projectedShortfallForNextEmi,
    },
    recommendedAllocation: {
      salaryBasis: roundMoney(salaryBasis),
      emiReserve: roundMoney(
        savedAllocation ? toNumber(savedAllocation.emiReserve) : totalEmiCommitment
      ),
      billsReserve: roundMoney(
        savedAllocation ? toNumber(savedAllocation.billsReserve) : totalBillsCommitment
      ),
      savingsTarget: roundMoney(savingsTargetAmount),
      needsBudget: roundMoney(
        savedAllocation ? toNumber(savedAllocation.needsBudget) : recommendedNeeds
      ),
      wantsBudget: roundMoney(
        savedAllocation ? toNumber(savedAllocation.wantsBudget) : recommendedWants
      ),
      hasSavedAllocation: Boolean(savedAllocation),
    },
    obligations,
  };
}

