import { ReconciliationView } from "@/components/admin/reconciliation-view";

export default function ReconciliationPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-copy-primary">
          Ledger Reconciliation
        </h1>
      </div>
      <ReconciliationView />
    </div>
  );
}
