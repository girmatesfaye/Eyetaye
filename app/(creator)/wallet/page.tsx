import { Suspense } from "react";
import { WalletDashboard } from "@/components/wallet/wallet-dashboard";
import { getSession } from "@/lib/auth/server";
import { getCreatorWalletSnapshot } from "@/lib/ledger/wallet";

export default function WalletPage() {
  return (
    <Suspense fallback={<p className="py-12 text-sm text-copy-muted">Loading wallet…</p>}>
      <WalletContent />
    </Suspense>
  );
}

async function WalletContent() {
  const session = await getSession();
  const snapshot =
    session?.role === "CREATOR" ? await getCreatorWalletSnapshot(session.userId) : null;
  return <WalletDashboard initialSnapshot={snapshot} />;
}
