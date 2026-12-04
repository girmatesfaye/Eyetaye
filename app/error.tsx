"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app/error]", error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-base px-6 py-16 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-warning">
        Something went wrong
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-copy-primary sm:text-4xl">
        Unexpected error
      </h1>
      <p className="mt-3 max-w-md text-sm text-copy-secondary">
        We hit an unexpected issue while loading this page. Please try again.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex h-10 items-center justify-center rounded-lg bg-brand px-5 text-sm font-semibold text-on-brand transition-colors hover:bg-brand-hover"
        >
          Try again
        </button>
        <Link
          href="/discover"
          className="inline-flex h-10 items-center justify-center rounded-lg border border-surface-border bg-surface px-5 text-sm font-semibold text-copy-primary transition-colors hover:bg-subtle"
        >
          Browse campaigns
        </Link>
      </div>
    </main>
  );
}

