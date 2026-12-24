"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";
import { BrandMark, Button, Card, Input, Label } from "@/components/ui";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      router.push("/onboarding");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account");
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
          New Vault
        </p>
        <h1 className="font-display mt-1 text-3xl tracking-tight text-neutral-950">
          Create your account
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-neutral-500">
          Configure your salary cycle and EMI shield in 60 seconds.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              placeholder="e.g. Abhijith"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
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
            <Label htmlFor="password">Password (min 8 characters)</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="Create a strong password"
              minLength={8}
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
            Create vault & continue
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-neutral-500">
          Already have a vault?{" "}
          <Link
            href="/login"
            className="font-semibold text-neutral-950 underline underline-offset-4"
          >
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
