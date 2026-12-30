import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { linksColumn, textLink } from "@/lib/ui";
import { venueConfig } from "@/lib/venue.config";

// INTERIM text, written from what the app really stores. To be replaced by the lawyer's version.
// When it changes, bump PRIVACY_POLICY_VERSION in lib/privacy.ts and UPDATED here.
const UPDATED = "29 December 2026";

export const metadata: Metadata = { title: "Privacy Policy", robots: { index: false } };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-display text-h2 font-extrabold text-cream">{title}</h2>
      <div className="mt-3 space-y-3 text-body text-cream/90 [&_li]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  const { legalEntity, postalAddress, contactEmail } = venueConfig;
  return (
    <main className={`${linksColumn} max-w-form py-12`}>
      <p>
        <Link href="/" className={`${textLink} text-small text-sage`}>
          Back
        </Link>
      </p>
      <h1 className="mt-6 font-display text-h1 font-extrabold text-cream">Privacy Policy</h1>
      <p className="mt-3 text-small text-sage">Last updated {UPDATED}</p>
      <p className="mt-6 text-body-l text-cream/90">
        This explains what Crobar, the sports bar in Lagos, does with your details when you use this website or join the squad.
        {legalEntity ? ` Crobar is run by ${legalEntity}${postalAddress ? `, ${postalAddress}` : ""}.` : ""}
      </p>

      <Section title="What we collect">
        <ul>
          <li>Your full name, email address, phone number and the team you support.</li>
          <li>If you join at Crobar: the nickname and number for your jersey, and the Crobar code we make from them.</li>
          <li>The date and time of your visits, when you join or scan our QR code at the bar, or when our staff log a visit for you.</li>
          <li>What you agreed to and when, your email choices, and which emails we’ve sent you.</li>
        </ul>
        <p>You must be 18 or older to join. We don’t knowingly keep details of anyone younger.</p>
      </Section>

      <Section title="How we use it">
        <ul>
          <li>To run your membership, recognise you when you come back, and give you the Wi-Fi password.</li>
          <li>To send your welcome email and messages about your membership.</li>
          <li>To email you when your team plays, or about our events, but only if you asked for those emails.</li>
          <li>To contact you if you’re chosen for a jersey.</li>
          <li>To see how busy we are on match days and other days, and to stop misuse of the site.</li>
        </ul>
        <p>
          We send match-day and event emails with your consent, which you can take back at any time. We use the rest because we need it to run your
          membership, or have a fair reason to run and protect our business.
        </p>
      </Section>

      <Section title="On your phone or computer">
        <p>
          When you join, we save a small code in your browser so we can recognise you next time. We also remember if you’ve seen our pop-up message.
          Clearing your browser’s data removes both. We don’t use advertising or tracking cookies.
        </p>
        <p>To prevent misuse, we briefly count requests from each internet connection. The address is scrambled first, and the count is deleted automatically.</p>
      </Section>

      <Section title="Who sees it">
        <p>Our staff can see members’ details. We don’t sell your details.</p>
        <p>
          Companies that run our website hosting, our database and our emails handle your details for us. Some of them may store information outside
          Nigeria. We may also share details if the law requires it.
        </p>
        <p>Links to other sites, such as Google for reviews, follow those sites’ own privacy policies.</p>
      </Section>

      <Section title="How long we keep it">
        <p>
          We keep your details while you’re a member, until you ask us to delete them. After that we keep only a scrambled record that shows the
          deletion was done, and email records that no longer point to you.
        </p>
      </Section>

      <Section title="Your choices and rights">
        <ul>
          <li>Stop emails or change your team with the link at the bottom of any email from us.</li>
          <li>Ask for a copy of your details, or ask us to correct or delete them.</li>
          <li>Object to how we use your details, or ask us to limit it.</li>
        </ul>
        <p>
          These rights come from the Nigeria Data Protection Act 2023. If you’re unhappy with how we handle your details, you can complain to the
          Nigeria Data Protection Commission.
        </p>
      </Section>

      <Section title="Contact us">
        <p>
          {contactEmail ? (
            <>
              Email{" "}
              <a href={`mailto:${contactEmail}`} className={textLink}>
                {contactEmail}
              </a>
              , reply to any email from us, or speak to our staff at Crobar.
            </>
          ) : (
            "Reply to any email from us, or speak to our staff at Crobar."
          )}
        </p>
        <p>If we change this policy, we’ll post the new version here with a new date.</p>
      </Section>
    </main>
  );
}
