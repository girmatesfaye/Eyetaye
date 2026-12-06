// Admin page hosting the Brand Cash Refunds manual payout queue.

import { BrandRefundsQueue } from "@/components/admin/brand-refunds-queue";

export default function AdminBrandRefundsPage() {
  return (
    <div className="p-6">
      <BrandRefundsQueue />
    </div>
  );
}

