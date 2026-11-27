import { cn } from "cn";

export { cn };

export function formatEtb(santim: number): string {
	const amount = new Intl.NumberFormat("en-ET", {
		maximumFractionDigits: 2,
	}).format(santim / 100);

	return `${amount} ETB`;
}
