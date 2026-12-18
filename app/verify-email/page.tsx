"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const [state, setState] = useState<"loading" | "success" | "error">(token ? "loading" : "error");
  const [message, setMessage] = useState(
    token ? "Verifying your email…" : "This verification link is missing its token.",
  );
  const [nextPath, setNextPath] = useState("/discover");

  useEffect(() => {
    if (!token) {
      setState("error");
      setMessage("This verification link is missing its token.");
      return;
    }

    void fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (response) => {
        const data = (await response.json()) as {
          message?: string;
          error?: string;
          next?: string;
        };
        if (!response.ok) {
          setState("error");
          setMessage(data.error ?? "Email verification failed.");
          return;
        }
        setState("success");
        setMessage(data.message ?? "Your email has been verified.");
        setNextPath(data.next ?? "/discover");
      })
      .catch(() => {
        setState("error");
        setMessage("Email verification could not reach the server. Please try again.");
      });
  }, [token]);

  return (
    <main className="grid min-h-screen place-items-center bg-base px-4 py-10 text-copy-primary">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{state === "success" ? "Email verified" : "Verify email"}</CardTitle>
          <CardDescription>{message}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href={state === "success" ? nextPath : "/sign-in"}
            className="inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-brand px-4 text-sm font-bold text-on-brand hover:bg-brand-hover"
          >
            {state === "success" ? "Continue" : "Back to sign in"}
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-base" />}>
      <VerifyEmailContent />
    </Suspense>
  );
}
