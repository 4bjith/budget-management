"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { BrandMark, Button, Card, Input, Label } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ user: { onboardingDone: boolean } }>(
        "/api/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ email, password }),
        }
      );
      router.push(res.data.user.onboardingDone ? "/dashboard" : "/onboarding");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-neutral-50 px-4 py-10">
      <Link href="/" className="mb-8 active:opacity-70">
        <BrandMark size="lg" showSubtitle />
      </Link>

      <Card className="animate-rise w-full max-w-md border-neutral-200 p-6 sm:p-8">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-400">
          Member Access
        </p>
        <h1 className="font-display mt-1 text-3xl tracking-tight text-neutral-950">
          Welcome back
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-neutral-500">
          Check your safe-to-spend allowance and upcoming EMI reserve.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <div className="rounded-xl bg-neutral-950 px-3.5 py-2.5 text-xs font-medium text-white">
              {error}
            </div>
          )}

          <Button type="submit" size="lg" className="w-full" loading={loading}>
            Sign in to vault
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-neutral-500">
          New to Kaval?{" "}
          <Link
            href="/register"
            className="font-semibold text-neutral-950 underline underline-offset-4"
          >
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}
