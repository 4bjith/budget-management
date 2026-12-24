import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEFAULT_CATEGORIES } from "../src/lib/defaults";
import { getCurrentSalaryCycle, getObligationDueDateForCycle } from "../src/lib/cycle";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_USER_EMAIL ?? "demo@payguard.local";
  const password = process.env.SEED_USER_PASSWORD ?? "PayGuard@2026";

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Seed user ${email} already exists — skipping.`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      name: "Abhi (Seed Account)",
      email,
      passwordHash,
      currency: "INR",
      monthlySalary: 65000,
      salaryDay: 4,
      savingsTargetPct: 20,
      wantsCapPct: 18,
      onboardingDone: true,
    },
  });

  await prisma.category.createMany({
    data: DEFAULT_CATEGORIES.map((c) => ({
      userId: user.id,
      name: c.name,
      kind: c.kind,
      defaultSpendingType: c.defaultSpendingType,
      icon: c.icon,
      color: c.color,
      isSystem: true,
    })),
  });

  const categories = await prisma.category.findMany({ where: { userId: user.id } });
  const catByName = new Map(categories.map((c) => [c.name, c.id]));

  const primaryBank = await prisma.account.create({
    data: {
      userId: user.id,
      name: "Primary Salary Bank",
      type: "BANK",
      balance: 28500,
      isDefault: true,
      color: "#0f766e",
    },
  });

  const emiVault = await prisma.account.create({
    data: {
      userId: user.id,
      name: "EMI Reserve Account",
      type: "EMI_RESERVE",
      balance: 18500,
      isEmiProtected: true,
      color: "#dc2626",
    },
  });

  const savingsAcc = await prisma.account.create({
    data: {
      userId: user.id,
      name: "Emergency Savings",
      type: "SAVINGS",
      balance: 22000,
      color: "#059669",
    },
  });

  const cycle = getCurrentSalaryCycle(4);

  const bikeEmi = await prisma.obligation.create({
    data: {
      userId: user.id,
      name: "Bike Loan EMI",
      kind: "EMI",
      amount: 6500,
      dueDay: 2,
      accountId: emiVault.id,
      categoryId: catByName.get("Loan EMI"),
      lender: "HDFC Bank",
      autoDebit: true,
      bounceFeeEstimate: 590,
      remainingTenureMonths: 18,
    },
  });

  const personalEmi = await prisma.obligation.create({
    data: {
      userId: user.id,
      name: "Personal Loan EMI",
      kind: "EMI",
      amount: 12000,
      dueDay: 2,
      accountId: emiVault.id,
      categoryId: catByName.get("Loan EMI"),
      lender: "ICICI Bank",
      autoDebit: true,
      bounceFeeEstimate: 750,
      remainingTenureMonths: 24,
    },
  });

  const rentBill = await prisma.obligation.create({
    data: {
      userId: user.id,
      name: "Apartment Rent",
      kind: "BILL",
      amount: 14000,
      dueDay: 10,
      accountId: primaryBank.id,
      categoryId: catByName.get("Rent & Housing"),
      autoDebit: false,
      bounceFeeEstimate: 0,
    },
  });

  await prisma.obligationPayment.createMany({
    data: [
      {
        userId: user.id,
        obligationId: bikeEmi.id,
        cycleKey: cycle.cycleKey,
        dueDate: getObligationDueDateForCycle(cycle.cycleKey, 2, 4),
        amountDue: 6500,
        status: "RESERVED",
        reservedAt: new Date(),
      },
      {
        userId: user.id,
        obligationId: personalEmi.id,
        cycleKey: cycle.cycleKey,
        dueDate: getObligationDueDateForCycle(cycle.cycleKey, 2, 4),
        amountDue: 12000,
        status: "RESERVED",
        reservedAt: new Date(),
      },
      {
        userId: user.id,
        obligationId: rentBill.id,
        cycleKey: cycle.cycleKey,
        dueDate: getObligationDueDateForCycle(cycle.cycleKey, 10, 4),
        amountDue: 14000,
        amountPaid: 14000,
        status: "PAID",
        paidAt: new Date(),
      },
    ],
  });

  await prisma.savingsGoal.createMany({
    data: [
      {
        userId: user.id,
        name: "1-Month EMI Buffer",
        description: "Keep one full month of EMIs pre-funded to eliminate the 4th vs 2nd timing gap forever.",
        targetAmount: 18500,
        currentAmount: 9000,
        monthlyTarget: 4000,
        priority: 1,
        isEmiBuffer: true,
        color: "#0f766e",
      },
      {
        userId: user.id,
        name: "Emergency Fund (3 Months)",
        targetAmount: 150000,
        currentAmount: 22000,
        monthlyTarget: 9000,
        priority: 2,
        isEmiBuffer: false,
        color: "#059669",
      },
    ],
  });

  const budgetDefaults: [string, number][] = [
    ["Groceries", 6000],
    ["Transport & Fuel", 3000],
    ["Dining & Food Delivery", 3500],
    ["Shopping & Gadgets", 3000],
    ["Entertainment & Outing", 2000],
    ["Utilities & Internet", 2500],
  ];
  for (const [name, limit] of budgetDefaults) {
    const categoryId = catByName.get(name);
    if (categoryId) {
      await prisma.budget.create({
        data: { userId: user.id, categoryId, monthlyLimit: limit },
      });
    }
  }

  await prisma.transaction.createMany({
    data: [
      {
        userId: user.id,
        accountId: primaryBank.id,
        categoryId: catByName.get("Monthly Salary"),
        type: "CREDIT",
        spendingType: "INCOME",
        amount: 65000,
        title: "December Salary Credited",
        date: cycle.startDate,
        cycleKey: cycle.cycleKey,
      },
      {
        userId: user.id,
        accountId: primaryBank.id,
        toAccountId: emiVault.id,
        type: "TRANSFER",
        spendingType: "EMI",
        amount: 18500,
        title: "Locked 2nd-of-Month EMI Reserve",
        date: cycle.startDate,
        cycleKey: cycle.cycleKey,
      },
      {
        userId: user.id,
        accountId: primaryBank.id,
        categoryId: catByName.get("Rent & Housing"),
        obligationId: rentBill.id,
        type: "DEBIT",
        spendingType: "BILL",
        amount: 14000,
        title: "Apartment Rent",
        date: cycle.startDate,
        cycleKey: cycle.cycleKey,
      },
      {
        userId: user.id,
        accountId: primaryBank.id,
        categoryId: catByName.get("Groceries"),
        type: "DEBIT",
        spendingType: "NEED",
        amount: 3200,
        title: "Monthly Groceries",
        date: new Date(),
        cycleKey: cycle.cycleKey,
      },
      {
        userId: user.id,
        accountId: primaryBank.id,
        categoryId: catByName.get("Dining & Food Delivery"),
        type: "DEBIT",
        spendingType: "WANT",
        amount: 1150,
        title: "Weekend Swiggy Order",
        date: new Date(),
        cycleKey: cycle.cycleKey,
        isImpulse: true,
      },
      {
        userId: user.id,
        accountId: savingsAcc.id,
        categoryId: catByName.get("Savings & SIP"),
        type: "DEBIT",
        spendingType: "SAVING",
        amount: 5000,
        title: "Monthly Buffer Contribution",
        date: new Date(),
        cycleKey: cycle.cycleKey,
      },
    ],
  });

  console.log(`Seed complete! Login: ${email} / ${password}`);
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

