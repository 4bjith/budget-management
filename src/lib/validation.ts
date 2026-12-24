import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const onboardingSchema = z.object({
  monthlySalary: z.coerce.number().min(0).max(100000000),
  salaryDay: z.coerce.number().int().min(1).max(31),
  savingsTargetPct: z.coerce.number().int().min(0).max(90).default(20),
  wantsCapPct: z.coerce.number().int().min(0).max(90).default(20),
  primaryAccountName: z.string().trim().min(2).max(60).default("Salary Bank Account"),
  openingBalance: z.coerce.number().min(-100000000).max(100000000).default(0),
  createEmiReserveAccount: z.boolean().default(true),
  firstEmi: z
    .object({
      name: z.string().trim().min(2).max(80),
      amount: z.coerce.number().positive(),
      dueDay: z.coerce.number().int().min(1).max(31),
      lender: z.string().trim().max(80).optional(),
      autoDebit: z.boolean().default(true),
      bounceFeeEstimate: z.coerce.number().min(0).max(100000).default(500),
    })
    .optional(),
});

export const updateSettingsSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  currency: z.enum(["INR", "USD", "EUR"]).optional(),
  monthlySalary: z.coerce.number().min(0).max(100000000).optional(),
  salaryDay: z.coerce.number().int().min(1).max(31).optional(),
  savingsTargetPct: z.coerce.number().int().min(0).max(90).optional(),
  wantsCapPct: z.coerce.number().int().min(0).max(90).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters").max(128),
});

export const accountSchema = z.object({
  name: z.string().trim().min(2, "Account name is required").max(60),
  type: z.enum(["BANK", "EMI_RESERVE", "SAVINGS", "CASH", "CREDIT_CARD", "WALLET"]),
  balance: z.coerce.number().min(-100000000).max(100000000).default(0),
  isEmiProtected: z.boolean().default(false),
  isDefault: z.boolean().default(false),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default("#0f766e"),
});

export const accountUpdateSchema = accountSchema.partial().extend({
  archived: z.boolean().optional(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(40),
  kind: z.enum(["INCOME", "EXPENSE"]),
  defaultSpendingType: z.enum(["NEED", "WANT", "EMI", "BILL", "SAVING", "INCOME"]).default("NEED"),
  icon: z.string().trim().max(30).default("tag"),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default("#64748b"),
});

export const transactionSchema = z
  .object({
    accountId: z.string().min(1, "Account is required"),
    toAccountId: z.string().optional().nullable(),
    categoryId: z.string().optional().nullable(),
    obligationId: z.string().optional().nullable(),
    savingsGoalId: z.string().optional().nullable(),
    type: z.enum(["CREDIT", "DEBIT", "TRANSFER"]),
    spendingType: z.enum(["NEED", "WANT", "EMI", "BILL", "SAVING", "INCOME"]).optional(),
    amount: z.coerce.number().positive("Amount must be greater than zero").max(100000000),
    title: z.string().trim().min(1, "Title is required").max(120),
    notes: z.string().trim().max(400).optional().nullable(),
    date: z.string().optional(),
    isImpulse: z.boolean().default(false),
  })
  .refine(
    (data) => data.type !== "TRANSFER" || (Boolean(data.toAccountId) && data.toAccountId !== data.accountId),
    {
      message: "Choose a different destination account for a transfer",
      path: ["toAccountId"],
    }
  );

export const transactionUpdateSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  notes: z.string().trim().max(400).optional().nullable(),
  categoryId: z.string().optional().nullable(),
  spendingType: z.enum(["NEED", "WANT", "EMI", "BILL", "SAVING", "INCOME"]).optional(),
  amount: z.coerce.number().positive().max(100000000).optional(),
  date: z.string().optional(),
  isImpulse: z.boolean().optional(),
});

export const obligationSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  kind: z.enum(["EMI", "BILL", "SUBSCRIPTION"]).default("EMI"),
  amount: z.coerce.number().positive("Amount must be greater than zero").max(100000000),
  dueDay: z.coerce.number().int().min(1).max(31),
  accountId: z.string().optional().nullable(),
  categoryId: z.string().optional().nullable(),
  autoDebit: z.boolean().default(true),
  lender: z.string().trim().max(80).optional().nullable(),
  bounceFeeEstimate: z.coerce.number().min(0).max(100000).default(500),
  remainingTenureMonths: z.coerce.number().int().min(1).max(600).optional().nullable(),
  notes: z.string().trim().max(400).optional().nullable(),
});

export const obligationUpdateSchema = obligationSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const obligationActionSchema = z.object({
  action: z.enum(["RESERVE", "UNRESERVE", "MARK_PAID"]),
  cycleKey: z.string().regex(/^\d{4}-\d{2}$/),
  accountId: z.string().optional().nullable(),
  amountPaid: z.coerce.number().positive().optional(),
  paidDate: z.string().optional(),
  notes: z.string().trim().max(300).optional(),
});

export const budgetUpsertSchema = z.object({
  categoryId: z.string().min(1, "Category is required"),
  monthlyLimit: z.coerce.number().min(0).max(100000000),
});

export const savingsGoalSchema = z.object({
  name: z.string().trim().min(2, "Goal name is required").max(80),
  description: z.string().trim().max(300).optional().nullable(),
  targetAmount: z.coerce.number().positive("Target must be greater than zero").max(1000000000),
  currentAmount: z.coerce.number().min(0).max(1000000000).default(0),
  monthlyTarget: z.coerce.number().min(0).max(100000000).default(0),
  targetDate: z.string().optional().nullable(),
  priority: z.coerce.number().int().min(1).max(5).default(2),
  isEmiBuffer: z.boolean().default(false),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default("#059669"),
});

export const savingsGoalUpdateSchema = savingsGoalSchema.partial().extend({
  completed: z.boolean().optional(),
});

export const savingsContributeSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than zero").max(100000000),
  direction: z.enum(["CONTRIBUTE", "WITHDRAW"]).default("CONTRIBUTE"),
  accountId: z.string().optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
  date: z.string().optional(),
});

export const cycleAllocationSchema = z.object({
  cycleKey: z.string().regex(/^\d{4}-\d{2}$/),
  salaryAmount: z.coerce.number().positive().max(100000000),
  emiReserve: z.coerce.number().min(0).max(100000000),
  billsReserve: z.coerce.number().min(0).max(100000000),
  savingsTarget: z.coerce.number().min(0).max(100000000),
  needsBudget: z.coerce.number().min(0).max(100000000),
  wantsBudget: z.coerce.number().min(0).max(100000000),
  notes: z.string().trim().max(300).optional().nullable(),
});

