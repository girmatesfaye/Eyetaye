// Renders the audited wallet top-up queue for combined campaign and payment review.
import { BrandWalletTopUpsQueue } from "@/components/admin/brand-wallet-top-ups-queue";

export const instant = false;

export default function AdminBrandWalletTopUpsPage() {
  return <BrandWalletTopUpsQueue />;
}
