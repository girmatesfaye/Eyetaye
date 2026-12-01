import { ReconciliationView } from "@/components/admin/reconciliation-view";

export default function ReconciliationPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-copy-primary">
          Ledger Reconciliation
        </h1>
        <p className="mt-1 text-sm text-copy-muted">
          Review grouped ledger balances and export date-filtered CSVs for weekly bank and Telebirr accounting.
        </p>
      </div>
      <ReconciliationView />
    </div>
  );
}
