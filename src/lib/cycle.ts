import {
  addMonths,
  differenceInCalendarDays,
  format,
  getDaysInMonth,
  startOfDay,
  subMonths,
} from "date-fns";

export interface SalaryCycle {
  cycleKey: string; // "YYYY-MM" corresponding to the month the salary lands
  label: string; // e.g., "4 Dec – 3 Jan"
  startDate: Date; // Inclusive, start of day
  endDate: Date; // Inclusive, start of last day of cycle
  nextSalaryDate: Date; // Start of day of next payday
  totalDays: number;
  daysElapsed: number;
  daysRemaining: number; // Including today when inside cycle, minimum 1 for daily allowance
  salaryDay: number;
}

function clampDay(year: number, monthIndex: number, day: number): number {
  const maxDay = getDaysInMonth(new Date(year, monthIndex, 1));
  return Math.max(1, Math.min(day, maxDay));
}

function makeLocalDate(year: number, monthIndex: number, day: number): Date {
  // Store calendar dates at UTC noon so they render as the exact same calendar day
  // in every timezone (IST +05:30, UTC on Vercel, and PostgreSQL).
  return new Date(Date.UTC(year, monthIndex, clampDay(year, monthIndex, day), 12, 0, 0));
}

export function getCycleKeyFromDate(date: Date, salaryDay = 4): string {
  const d = startOfDay(date);
  const effectiveSalaryDay = clampDay(d.getFullYear(), d.getMonth(), salaryDay);
  const cycleAnchor =
    d.getDate() >= effectiveSalaryDay
      ? new Date(d.getFullYear(), d.getMonth(), 1)
      : subMonths(new Date(d.getFullYear(), d.getMonth(), 1), 1);

  return format(cycleAnchor, "yyyy-MM");
}

export function getSalaryCycleByKey(
  cycleKey: string,
  salaryDay = 4,
  referenceDate: Date = new Date()
): SalaryCycle {
  const match = /^(\d{4})-(\d{2})$/.exec(cycleKey);
  let year: number;
  let monthIndex: number;

  if (match) {
    year = Number(match[1]);
    monthIndex = Number(match[2]) - 1;
  } else {
    const fallback = getCycleKeyFromDate(referenceDate, salaryDay);
    const [y, m] = fallback.split("-").map(Number);
    year = y;
    monthIndex = m - 1;
  }

  const startDate = makeLocalDate(year, monthIndex, salaryDay);
  const nextMonth = addMonths(new Date(year, monthIndex, 1), 1);
  const nextSalaryDate = makeLocalDate(
    nextMonth.getFullYear(),
    nextMonth.getMonth(),
    salaryDay
  );
  const endDate = new Date(nextSalaryDate.getTime() - 86_400_000);
  const totalDays = Math.max(
    1,
    differenceInCalendarDays(nextSalaryDate, startDate)
  );

  const today = startOfDay(referenceDate);
  let daysElapsed = 0;
  let daysRemaining = totalDays;

  if (today < startDate) {
    daysElapsed = 0;
    daysRemaining = totalDays;
  } else if (today >= nextSalaryDate) {
    daysElapsed = totalDays;
    daysRemaining = 0;
  } else {
    daysElapsed = differenceInCalendarDays(today, startDate) + 1;
    daysRemaining = Math.max(
      1,
      differenceInCalendarDays(nextSalaryDate, today)
    );
  }

  const label = `${format(startDate, "d MMM")} – ${format(endDate, "d MMM")}`;

  return {
    cycleKey: `${year}-${String(monthIndex + 1).padStart(2, "0")}`,
    label,
    startDate,
    endDate,
    nextSalaryDate,
    totalDays,
    daysElapsed,
    daysRemaining,
    salaryDay,
  };
}

export function getCurrentSalaryCycle(
  salaryDay = 4,
  referenceDate: Date = new Date()
): SalaryCycle {
  const cycleKey = getCycleKeyFromDate(referenceDate, salaryDay);
  return getSalaryCycleByKey(cycleKey, salaryDay, referenceDate);
}

/**
 * Given a salary cycle (e.g., 4 Dec 2026 -> 3 Jan 2027) and an obligation dueDay:
 * - If dueDay >= salaryDay (e.g., 15th), due date is in the cycle's start month (15 Dec 2026).
 * - If dueDay < salaryDay (e.g., 2nd), due date is in the following month (2 Jan 2027),
 *   so the user reserves money from the 4 Dec salary BEFORE spending!
 */
export function getObligationDueDateForCycle(
  cycleKey: string,
  dueDay: number,
  salaryDay = 4
): Date {
  const [year, month] = cycleKey.split("-").map(Number);
  const startMonthIndex = month - 1;
  const startMonthDay = clampDay(year, startMonthIndex, salaryDay);

  if (dueDay >= startMonthDay) {
    return makeLocalDate(year, startMonthIndex, dueDay);
  }
  const nextMonth = addMonths(new Date(year, startMonthIndex, 1), 1);
  return makeLocalDate(nextMonth.getFullYear(), nextMonth.getMonth(), dueDay);
}

export function getRecentCycleKeys(
  count = 6,
  salaryDay = 4,
  referenceDate: Date = new Date()
): string[] {
  const currentKey = getCycleKeyFromDate(referenceDate, salaryDay);
  const [year, month] = currentKey.split("-").map(Number);
  const anchor = new Date(year, month - 1, 1);
  const keys: string[] = [];

  for (let i = count - 1; i >= 0; i--) {
    keys.push(format(subMonths(anchor, i), "yyyy-MM"));
  }
  return keys;
}

export function shiftCycleKey(cycleKey: string, deltaMonths: number): string {
  const [year, month] = cycleKey.split("-").map(Number);
  const next = addMonths(new Date(year, month - 1, 1), deltaMonths);
  return format(next, "yyyy-MM");
}

export function getDaysUntil(targetDate: Date, fromDate: Date = new Date()): number {
  return differenceInCalendarDays(startOfDay(targetDate), startOfDay(fromDate));
}

