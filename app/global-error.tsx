"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app/global-error]", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[#EDF1D6] px-6 py-16 text-center text-[#1a2218]">
        <h1 className="text-3xl font-bold tracking-tight">Something went wrong</h1>
        <p className="mt-3 max-w-md text-sm text-[#40513B]">
          A critical error occurred. Please reload or try again.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-[#40513B] px-5 text-sm font-semibold text-white"
        >
          Try again
        </button>
      </body>
    </html>
  );
}

