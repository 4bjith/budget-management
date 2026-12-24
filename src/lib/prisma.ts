import { PrismaClient } from "@prisma/client";

/**
 * Shared transaction options for remote Supabase + PgBouncer pooler connections.
 * Default Prisma interactive transaction timeout is 5000ms, which can expire under
 * cross-region latency (e.g. India -> EU/US) or serverless cold starts (P2028).
 */
export const TX_OPTIONS = {
  maxWait: 10_000, // wait up to 10s to acquire a connection from the pool
  timeout: 25_000, // allow up to 25s for multi-step atomic transactions
} as const;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    transactionOptions: TX_OPTIONS,
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
