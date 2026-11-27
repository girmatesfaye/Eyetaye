import { cn } from "cn";

export { cn };

export function formatEtb(santim: number, locale: "en" | "am"): string {
	const amount = new Intl.NumberFormat(locale === "am" ? "am-ET" : "en-ET", {
		maximumFractionDigits: 2,
	}).format(santim / 100);

	return `${amount} ${locale === "am" ? "ብር" : "ETB"}`;
}
