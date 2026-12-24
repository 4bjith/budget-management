import type { CategoryKind, SpendingType } from "@prisma/client";

export interface DefaultCategory {
  name: string;
  kind: CategoryKind;
  defaultSpendingType: SpendingType;
  icon: string;
  color: string;
}

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  // Income
  { name: "Monthly Salary", kind: "INCOME", defaultSpendingType: "INCOME", icon: "wallet", color: "#059669" },
  { name: "Bonus / Incentive", kind: "INCOME", defaultSpendingType: "INCOME", icon: "sparkles", color: "#0d9488" },
  { name: "Freelance / Side Income", kind: "INCOME", defaultSpendingType: "INCOME", icon: "briefcase", color: "#0284c7" },
  { name: "Refund / Cashback", kind: "INCOME", defaultSpendingType: "INCOME", icon: "rotate-ccw", color: "#65a30d" },
  { name: "Other Income", kind: "INCOME", defaultSpendingType: "INCOME", icon: "plus-circle", color: "#64748b" },

  // Protected / Fixed
  { name: "Loan EMI", kind: "EXPENSE", defaultSpendingType: "EMI", icon: "landmark", color: "#dc2626" },
  { name: "Rent & Housing", kind: "EXPENSE", defaultSpendingType: "BILL", icon: "home", color: "#ea580c" },
  { name: "Utilities & Internet", kind: "EXPENSE", defaultSpendingType: "BILL", icon: "zap", color: "#d97706" },
  { name: "Subscriptions", kind: "EXPENSE", defaultSpendingType: "BILL", icon: "repeat", color: "#9333ea" },

  // Needs
  { name: "Groceries", kind: "EXPENSE", defaultSpendingType: "NEED", icon: "shopping-basket", color: "#0f766e" },
  { name: "Transport & Fuel", kind: "EXPENSE", defaultSpendingType: "NEED", icon: "car", color: "#0284c7" },
  { name: "Health & Medical", kind: "EXPENSE", defaultSpendingType: "NEED", icon: "heart-pulse", color: "#e11d48" },
  { name: "Family & Essentials", kind: "EXPENSE", defaultSpendingType: "NEED", icon: "users", color: "#4f46e5" },

  // Wants (monitored closely to prevent uncontrolled spending!)
  { name: "Dining & Food Delivery", kind: "EXPENSE", defaultSpendingType: "WANT", icon: "utensils", color: "#f97316" },
  { name: "Shopping & Gadgets", kind: "EXPENSE", defaultSpendingType: "WANT", icon: "shopping-bag", color: "#ec4899" },
  { name: "Entertainment & Outing", kind: "EXPENSE", defaultSpendingType: "WANT", icon: "film", color: "#8b5cf6" },
  { name: "Travel & Leisure", kind: "EXPENSE", defaultSpendingType: "WANT", icon: "plane", color: "#06b6d4" },
  { name: "Miscellaneous", kind: "EXPENSE", defaultSpendingType: "WANT", icon: "tag", color: "#64748b" },

  // Savings
  { name: "Savings & SIP", kind: "EXPENSE", defaultSpendingType: "SAVING", icon: "piggy-bank", color: "#10b981" },
];

