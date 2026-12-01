import { WithdrawalQueue } from "@/components/admin/withdrawal-queue";

export default function AdminWithdrawalsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-copy-primary">
          Telebirr Withdrawals
        </h1>
        <p className="mt-1 text-sm text-copy-muted">
          Fulfill pending creator Telebirr payouts, record provider references, or reverse failed transfers.
        </p>
      </div>
      <WithdrawalQueue />
    </div>
  );
}
