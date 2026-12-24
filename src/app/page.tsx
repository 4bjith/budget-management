import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CalendarClock,
  Lock,
  PiggyBank,
  Smartphone,
  TrendingDown,
} from "lucide-react";
import { getAuthSession } from "@/lib/auth";

export default async function HomePage() {
  const session = await getAuthSession();
  if (session) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-950">
      <header className="sticky top-0 z-20 border-b border-neutral-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="inline-flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-950 font-display text-lg italic text-white">
              K
            </div>
            <div className="leading-none">
              <p className="font-display text-2xl tracking-tight leading-none">
                Kosh
              </p>
              <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-neutral-500">
                Salary Vault
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-xl px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.08em] text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-950"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-neutral-950 px-4 text-xs font-semibold uppercase tracking-[0.08em] text-white transition-all hover:bg-neutral-800 active:scale-95"
            >
              Start
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="animate-rise lg:col-span-7">
            <p className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-3.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-700">
              <Lock className="h-3 w-3" />
              4th Salary · 2nd EMI Cycle
            </p>

            <h1 className="font-display mt-5 text-[3.1rem] leading-[0.98] tracking-tight text-neutral-950 sm:text-6xl lg:text-[4.5rem]">
              Lock your EMIs first.
              <span className="block italic text-neutral-500">
                Spend what remains.
              </span>
            </h1>

            <p className="mt-5 max-w-lg text-sm leading-relaxed text-neutral-600 sm:text-base">
              A quiet, high-discipline treasury for mobile browsers. Kosh anchors
              every month to your <span className="font-mono font-semibold text-neutral-950">4th</span>{" "}
              salary date, reserves next month&apos;s{" "}
              <span className="font-mono font-semibold text-neutral-950">2nd</span>{" "}
              EMI before you spend, and surfaces one number that matters — your{" "}
              <strong className="text-neutral-950">Safe Daily Spend</strong>.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-neutral-950 px-7 text-xs font-semibold uppercase tracking-[0.1em] text-white transition-all hover:bg-neutral-800 active:scale-[0.98]"
              >
                Open your vault
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex h-12 items-center justify-center rounded-2xl border border-neutral-300 bg-white px-7 text-xs font-semibold uppercase tracking-[0.1em] text-neutral-900 transition-all hover:border-neutral-950 active:scale-[0.98]"
              >
                Sign in to Kosh
              </Link>
            </div>
          </div>

          {/* Monochrome Preview Card */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-[28px] border border-neutral-900 bg-neutral-950 p-6 text-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-400">
                    Active Cycle
                  </p>
                  <p className="font-mono mt-0.5 text-sm font-medium text-white">
                    04 Dec — 03 Jan
                  </p>
                </div>
                <span className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]">
                  EMI Protected
                </span>
              </div>

              <div className="py-6">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-400">
                  Safe-to-Spend Pool
                </p>
                <p className="font-money mt-1.5 text-5xl font-bold tracking-tight text-white">
                  ₹14,200
                </p>
                <p className="mt-2 text-xs text-neutral-400">
                  Allowance:{" "}
                  <span className="font-money font-semibold text-white">
                    ₹710 / day
                  </span>{" "}
                  for 20 days remaining
                </p>
              </div>

              <div className="space-y-2 border-t border-white/10 pt-4 text-xs">
                <div className="pattern-diagonal flex items-center justify-between rounded-xl border border-white/10 px-3.5 py-2.5">
                  <span className="text-neutral-300">Reserved EMI · Due 2nd</span>
                  <span className="font-money font-semibold text-white">
                    ₹18,500
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/10 px-3.5 py-2.5">
                  <span className="text-neutral-300">Fixed Bills</span>
                  <span className="font-money font-semibold text-white">
                    ₹16,500
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-neutral-950">
                  <span className="font-semibold">1-Month EMI Buffer</span>
                  <span className="font-money font-bold">65%</span>
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-[10px] uppercase tracking-[0.14em] text-neutral-400">
              Preview only · Live PostgreSQL vault
            </p>
          </div>
        </div>

        <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: CalendarClock,
              title: "Cycle-Aware EMIs",
              desc: "Your 2nd-of-month EMI sits inside the prior 4th-of-month salary cycle so funds are locked before spending.",
            },
            {
              icon: TrendingDown,
              title: "Impulse Guard",
              desc: "Live Safe-to-Spend impact before you save any unnecessary Want purchase.",
            },
            {
              icon: PiggyBank,
              title: "EMI Buffer Vault",
              desc: "Build a full 1-month EMI cushion to eliminate payday timing stress forever.",
            },
            {
              icon: Smartphone,
              title: "Mobile API Ready",
              desc: "Bearer JWT + CORS endpoints built right in for your future Capacitor mobile app.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-neutral-200 bg-white p-5 transition-colors hover:border-neutral-950"
              >
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-950">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <h3 className="font-display text-2xl tracking-tight text-neutral-950">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
