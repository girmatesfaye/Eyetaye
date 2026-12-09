import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How EYETAYE collects, uses, and protects personal information for creators and businesses.",
};

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: "information-we-collect",
    title: "Information We Collect",
    content: (
      <>
        <p>
          When you use EYETAYE as a creator or business, we collect information necessary to operate
          campaigns, verify eligible views, and settle payouts in ETB:
        </p>
        <ul>
          <li>
            <strong>Account &amp; Profile Information:</strong> Name, email address, password hash,
            account role (creator or brand), and connected social media handles or profile links.
          </li>
          <li>
            <strong>Campaign &amp; Submission Data:</strong> Clip URLs, campaign briefs, submission
            statuses, and performance metrics retrieved from supported platforms.
          </li>
          <li>
            <strong>Financial &amp; Payout Details:</strong> Payment or bank/mobile-money details
            required to process ETB payouts or brand campaign funding.
          </li>
          <li>
            <strong>Usage &amp; Technical Data:</strong> IP address, browser type, device
            identifiers, session cookies, and security logs.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "how-we-use-information",
    title: "How We Use Your Information",
    content: (
      <>
        <p>We use the information we collect to:</p>
        <ul>
          <li>Provide, maintain, and improve the EYETAYE platform and campaign workflows.</li>
          <li>
            Verify eligible clip views and engagement through supported platform data before
            settling approved earnings.
          </li>
          <li>Process ETB payouts to creators and manage campaign budgets for brands.</li>
          <li>
            Detect, prevent, and investigate fraud, bot traffic, fake engagement, or policy
            violations.
          </li>
          <li>
            Send transactional emails such as account verification, password resets, and campaign
            updates.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "third-party-integrations",
    title: "Third-Party Services & Platform APIs",
    content: (
      <>
        <p>
          EYETAYE integrates with third-party social platforms and infrastructure providers (such as
          video/social APIs for view verification, payment processors for ETB settlements, and
          email/hosting providers) strictly to deliver our core services.
        </p>
        <p>
          Your use of connected third-party platforms is also governed by their respective privacy
          policies and terms of service. We do not sell your personal information to third parties.
        </p>
      </>
    ),
  },
  {
    id: "data-retention-security",
    title: "Data Retention & Security",
    content: (
      <p>
        We retain your account and campaign records for as long as your account is active or as
        needed to fulfill legal, accounting, and dispute-resolution obligations. We apply
        industry-standard safeguards—including encrypted connections and hashed credentials—to
        protect your data, though no online system can guarantee absolute security.
      </p>
    ),
  },
  {
    id: "your-rights",
    title: "Your Rights & Choices",
    content: (
      <>
        <p>Depending on your jurisdiction, you may request to:</p>
        <ul>
          <li>Access, correct, or update your profile and payout information.</li>
          <li>Disconnect linked social accounts or request deletion of your EYETAYE account.</li>
          <li>Opt out of non-essential communications.</li>
        </ul>
      </>
    ),
  },
  {
    id: "changes-and-contact",
    title: "Changes & Contact",
    content: (
      <p>
        We may update this Privacy Policy from time to time. When we make material changes, we will
        update the &ldquo;Last updated&rdquo; date above. If you have questions about this policy
        or your data, please reach out through our support channels on EYETAYE.
      </p>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      subtitle="How EYETAYE collects, uses, and protects your information across creator and business accounts."
      lastUpdated="December 4, 2026"
      otherDocHref="/terms"
      otherDocLabel="Read Terms of Service"
      sections={PRIVACY_SECTIONS}
    />
  );
}

