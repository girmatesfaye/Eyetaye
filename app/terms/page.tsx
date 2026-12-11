import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms of Service governing creators and businesses using the Eyetaye creator marketing marketplace.",
};

const TERMS_SECTIONS: LegalSection[] = [
  {
    id: "acceptance-and-eligibility",
    title: "Acceptance & Eligibility",
    content: (
      <p>
        By creating an account or using Eyetaye, you agree to these Terms of Service and our Privacy
        Policy. You must be legally able to enter into a binding agreement in your jurisdiction and
        provide accurate, up-to-date account information. You are responsible for safeguarding your
        login credentials and all activity under your account.
      </p>
    ),
  },
  {
    id: "creator-terms",
    title: "Creator Terms",
    content: (
      <>
        <p>As a Creator on Eyetaye, you agree to:</p>
        <ul>
          <li>
            <strong>Follow Campaign Briefs:</strong> Submit clips that meet the specific
            requirements, guidelines, and deadlines published on each campaign.
          </li>
          <li>
            <strong>Authentic Engagement Only:</strong> Never use bots, click farms, automated
            scripts, fake views, or artificial engagement to inflate metrics.
          </li>
          <li>
            <strong>Content Compliance:</strong> Ensure your clips do not infringe third-party
            copyrights, trademarks, or platform community guidelines.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "brand-terms",
    title: "Brand Terms",
    content: (
      <>
        <p>As a Business on Eyetaye, you agree to:</p>
        <ul>
          <li>
            Provide clear, lawful campaign briefs, rate structures, and asset permissions for
            creators.
          </li>
          <li>
            Fund campaigns as agreed and honor verified, approved creator payouts in ETB upon
            campaign settlement.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "verification-and-payouts",
    title: "View Verification & ETB Payouts",
    content: (
      <p>
        Eyetaye verifies eligible views through supported platform data and settles approved earnings
        in Ethiopian Birr (ETB) when a campaign closes. Eyetaye reserves the right to audit
        submissions, withhold or reverse payouts for suspected fraud or bot activity, and adjust
        metrics that fail verification checks.
      </p>
    ),
  },
  {
    id: "intellectual-property",
    title: "Intellectual Property",
    content: (
      <p>
        Creators retain ownership of their original edits, and Brands retain ownership of their
        source materials and trademarks. By submitting content to a campaign, you grant Eyetaye and
        the sponsoring Brand a non-exclusive license to review, display, and verify the submission
        for campaign administration and promotion.
      </p>
    ),
  },
  {
    id: "termination-and-liability",
    title: "Suspension, Termination & Liability",
    content: (
      <p>
        We may suspend or terminate accounts that violate these Terms, manipulate metrics, or harm
        the platform. To the maximum extent permitted by law, Eyetaye is provided &ldquo;as is&rdquo;
        without warranties of any kind, and Eyetaye is not liable for indirect, incidental, or
        consequential damages arising from your use of the service.
      </p>
    ),
  },
];

export default function TermsOfServicePage() {
  return (
    <LegalPage
      title="Terms of Service"
      subtitle="The rules and agreements that govern creators, businesses, view verification, and ETB payouts on Eyetaye."
      lastUpdated="December 4, 2026"
      otherDocHref="/privacy"
      otherDocLabel="Read Privacy Policy"
      sections={TERMS_SECTIONS}
    />
  );
}

