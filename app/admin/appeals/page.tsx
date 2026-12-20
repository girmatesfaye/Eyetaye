import { AppealsQueue } from "@/components/admin/appeals-queue";

export default function AdminAppealsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-copy-primary">Appeals</h1>
      </div>
      <AppealsQueue />
    </div>
  );
}
