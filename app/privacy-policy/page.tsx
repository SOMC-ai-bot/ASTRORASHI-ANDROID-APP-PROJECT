import React from 'react';
import type { Metadata } from 'next';
import { CompanyPageLayout } from '@/components/company/CompanyPageLayout';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy — AstroRashi (AstroNex)',
  description:
    'Official Google Play & Web Privacy Policy for AstroRashi (com.astronex.app) by AstroNex. Covers Data Safety, AdMob, UMP consent, Play Billing, location permissions, AI processing, and account deletion.',
};

const cardSectionStyle: React.CSSProperties = {
  padding: '18px 20px',
  backgroundColor: 'rgba(255, 255, 255, 0.03)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: '12px',
};

const headingStyle: React.CSSProperties = {
  fontSize: '18px',
  fontWeight: 800,
  color: '#FFFFFF',
  margin: '0 0 10px',
};

const subheadingStyle: React.CSSProperties = {
  fontSize: '15px',
  fontWeight: 700,
  color: '#F8FAFC',
  margin: '14px 0 6px',
};

const listStyle: React.CSSProperties = {
  paddingLeft: '20px',
  margin: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: '7px',
  color: '#94A3B8',
};

const linkStyle: React.CSSProperties = {
  color: '#F97316',
  textDecoration: 'underline',
  fontWeight: 600,
};

export default function PrivacyPolicyPage() {
  return (
    <CompanyPageLayout
      badge="GOOGLE PLAY &amp; WEB PRIVACY POLICY"
      title="Privacy Policy"
      subtitle="Applies to the AstroRashi / AstroNex Android application (Package ID: com.astronex.app) and web platform operated by AstroNex."
      effectiveDate="29-11-2026"
    >
      <article
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '28px',
          color: '#CBD5E1',
          fontSize: '14.5px',
          lineHeight: 1.75,
        }}
      >
        {/* Developer & Static HTML Link Banner */}
        <section style={cardSectionStyle}>
          <p style={{ margin: 0 }}>
            <strong>App Name:</strong> AstroRashi (Android Package:{' '}
            <code>com.astronex.app</code>) &nbsp;|&nbsp;{' '}
            <strong>Developer / Entity:</strong> AstroNex &nbsp;|&nbsp;{' '}
            <strong>Last Updated:</strong> November 29, 2026
          </p>
          <p style={{ margin: '8px 0 0', fontSize: '13.5px', color: '#94A3B8' }}>
            A standalone static HTML copy of this policy for Google Play Console crawlers and external verification is also available at{' '}
            <a href="/privacy-policy.html" style={linkStyle}>
              /privacy-policy.html
            </a>
            .
          </p>
        </section>

        {/* 1. Overview & Scope */}
        <section>
          <h2 style={headingStyle}>1. Overview &amp; Scope</h2>
          <p style={{ margin: 0 }}>
            Welcome to <strong>AstroRashi</strong>. This Privacy Policy describes how{' '}
            <strong>AstroNex</strong> (&quot;AstroRashi&quot;, &quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) collects, uses, stores, shares, and protects your information when you use our Android mobile application distributed on the Google Play Store (<code>com.astronex.app</code>) and our associated web services.
          </p>
          <p style={{ margin: '10px 0 0' }}>
            By downloading, accessing, or using AstroRashi, you acknowledge the data practices described in this Privacy Policy. If you do not agree with these practices, please discontinue use of the application and website.
          </p>
        </section>

        {/* 2. Data Collection & Google Play Data Safety Summary */}
        <section>
          <h2 style={headingStyle}>2. Information We Collect (Google Play Data Safety)</h2>
          <p style={{ margin: '0 0 12px' }}>
            We collect only the categories of personal and technical data necessary to deliver astrology calculations, AI consultations, account synchronization, subscription management, and advertising (for Free-tier users):
          </p>

          <div style={{ overflowX: 'auto', borderRadius: '10px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '13px',
                textAlign: 'left',
              }}
            >
              <thead>
                <tr style={{ backgroundColor: 'rgba(249, 115, 22, 0.12)', color: '#FDBA74' }}>
                  <th style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Data Category</th>
                  <th style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Examples Collected</th>
                  <th style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>Primary Purpose</th>
                  <th style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>User Choice</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)', color: '#FFFFFF', fontWeight: 600 }}>Personal Info</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Name, email address, user ID</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Account creation, authentication, support</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Optional for guest browsing; required for account sync</td>
                </tr>
                <tr>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)', color: '#FFFFFF', fontWeight: 600 }}>Birth Details</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Date, time, and city/coordinates of birth</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Natal chart (Kundli), dasha, transit &amp; compatibility calculations</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Provided directly by user</td>
                </tr>
                <tr>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)', color: '#FFFFFF', fontWeight: 600 }}>Location</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Approximate &amp; precise coordinates (when granted)</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Local Panchang, sunrise/sunset, birthplace lookup</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Optional; runtime permission prompt</td>
                </tr>
                <tr>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)', color: '#FFFFFF', fontWeight: 600 }}>Messages &amp; Content</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>AI astrologer prompts, contact &amp; privacy request messages</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Delivering AI interpretations &amp; customer support</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Provided directly by user</td>
                </tr>
                <tr>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)', color: '#FFFFFF', fontWeight: 600 }}>Purchase &amp; Subscription Info</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Subscription plan tier, status, Play purchase token</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Google Play Billing verification, entitlement &amp; fraud prevention</td>
                  <td style={{ padding: '10px 12px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>Required only for paid subscriptions</td>
                </tr>
                <tr>
                  <td style={{ padding: '10px 12px', color: '#FFFFFF', fontWeight: 600 }}>Device &amp; Ad Identifiers</td>
                  <td style={{ padding: '10px 12px' }}>Google Advertising ID (AD_ID), IP address, basic diagnostics</td>
                  <td style={{ padding: '10px 12px' }}>Serving &amp; capping AdMob ads for Free users only; security</td>
                  <td style={{ padding: '10px 12px' }}>Controlled via UMP consent &amp; Android Ad settings; disabled for Premium</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Android App Permissions */}
        <section>
          <h2 style={headingStyle}>3. Android Device Permissions We Request</h2>
          <p style={{ margin: '0 0 10px' }}>
            The Android application declares only the following permissions in <code>AndroidManifest.xml</code>:
          </p>
          <ul style={listStyle}>
            <li>
              <strong><code>INTERNET</code> &amp; <code>ACCESS_NETWORK_STATE</code>:</strong> Required to connect to AstroRashi backend APIs, calculate planetary ephemeris/charts, process AI astrologer requests, verify subscriptions, and load consent/ad configurations when online.
            </li>
            <li>
              <strong><code>ACCESS_COARSE_LOCATION</code> &amp; <code>ACCESS_FINE_LOCATION</code> (Optional):</strong> Used only if you choose to detect your current city/coordinates for local Panchang timings or birth location lookup. We do <strong>not</strong> track device location continuously in the background.
            </li>
            <li>
              <strong><code>com.google.android.gms.permission.AD_ID</code>:</strong> Used by Google AdMob exclusively for <strong>Free-tier users</strong> in compliance with UMP consent choices and Google Play Developer policies. Users can reset or delete their Advertising ID at any time in Android system settings.
            </li>
          </ul>
        </section>

        {/* 4. How We Use Information */}
        <section>
          <h2 style={headingStyle}>4. How We Use Your Information</h2>
          <ul style={listStyle}>
            <li>Create, authenticate, and maintain user accounts and saved birth profiles.</li>
            <li>Compute Vedic (Sidereal/Lahiri) and Western (Tropical) horoscopes, Lagna charts, Kundli matching scores, Panchang calendars, and downloadable reports.</li>
            <li>Generate personalized AI astrologer responses based on user-submitted questions and chart metadata.</li>
            <li>Verify paid in-app purchases (including one-time ad removal) and subscriptions via Google Play Billing and enforce ad-free access for verified purchasers and Premium subscribers.</li>
            <li>Display frequency-capped advertisements via Google AdMob strictly to eligible Free-tier users (never on excluded screens such as AI chat, specialist chat, login, checkout, or PDF export).</li>
            <li>Respond to customer support enquiries, privacy requests, and account deletion requests.</li>
            <li>Detect abuse, prevent fraud, enforce our Terms of Service, and satisfy legal obligations.</li>
          </ul>
        </section>

        {/* 5. Advertising & Google UMP Consent */}
        <section>
          <h2 style={headingStyle}>5. Advertising, Google AdMob &amp; User Consent (UMP)</h2>
          <p style={{ margin: 0 }}>
            To support free access to core astrology tools, AstroRashi displays <strong>Google AdMob</strong> Interstitial and Inline Adaptive Banner advertisements strictly to <strong>Free-tier users</strong>.
          </p>
          <ul style={{ ...listStyle, marginTop: '10px' }}>
            <li>
              <strong>Ad-Free Experience for Premium &amp; Remove Ads Buyers:</strong> Once a Premium subscription or Remove Ads one-time purchase entitlement is verified active, all AdMob ad requests, banners, and interstitials are disabled immediately.
            </li>
            <li>
              <strong>Google User Messaging Platform (UMP):</strong> Where required by law (such as the EEA, UK, Switzerland, and applicable US states), we request and honor your consent preferences through Google&apos;s UMP SDK before requesting ads.
            </li>
            <li>
              <strong>Managing Consent &amp; Ad Personalization:</strong> You can update your privacy and ad consent preferences at any time via <strong>Profile &rarr; Privacy &amp; Ad Consent Preferences</strong> (when applicable in your region), via our{' '}
              <Link href="/your-data-privacy" style={linkStyle}>
                Your Data &amp; Privacy
              </Link>{' '}
              page, or through Android&apos;s <em>Settings &rarr; Google &rarr; Ads</em> controls.
            </li>
          </ul>
        </section>

        {/* 6. Third-Party SDKs & Service Providers */}
        <section>
          <h2 style={headingStyle}>6. Third-Party SDKs &amp; Service Providers</h2>
          <p style={{ margin: '0 0 10px' }}>
            We do not sell your personal information or birth chart details. We share limited data only with vetted infrastructure and SDK providers strictly to operate the service:
          </p>
          <ul style={listStyle}>
            <li>
              <strong>Google AdMob &amp; User Messaging Platform (UMP) SDK:</strong> Ad delivery (Free users only), frequency capping, and consent management.{' '}
              <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" style={linkStyle}>
                Google Privacy Policy
              </a>
            </li>
            <li>
              <strong>Google Play Billing Library:</strong> In-app one-time purchases (such as Remove Ads), subscription purchases, renewal validation, and purchase restoration.{' '}
              <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" style={linkStyle}>
                Google Play &amp; Payments Privacy
              </a>
            </li>
            <li>
              <strong>Google Firebase (Authentication &amp; Cloud Firestore, where configured):</strong> Secure user sign-in, session tokens, and synchronized profile storage.{' '}
              <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noopener noreferrer" style={linkStyle}>
                Firebase Privacy &amp; Security
              </a>
            </li>
            <li>
              <strong>Google Gemini AI API (Server-Side):</strong> Processes submitted astrology prompts over encrypted TLS connections without exposing API credentials to the client or using private birth details to train public foundation models.
            </li>
            <li>
              <strong>Geocoding &amp; Hosting Infrastructure:</strong> Converts city/place names into latitude, longitude, and timezone coordinates for accurate chart calculations and hosts application APIs.
            </li>
          </ul>
          <div
            style={{
              marginTop: '14px',
              padding: '12px 14px',
              backgroundColor: 'rgba(249, 115, 22, 0.1)',
              border: '1px solid rgba(249, 115, 22, 0.3)',
              borderRadius: '8px',
              color: '#FDBA74',
              fontWeight: 700,
            }}
          >
            We do NOT sell users&apos; personal information or birth details to data brokers.
          </div>
        </section>

        {/* 7. Payments & Billing */}
        <section>
          <h2 style={headingStyle}>7. Subscriptions, Payments &amp; Billing</h2>
          <p style={{ margin: 0 }}>
            Android in-app subscriptions are processed securely through <strong>Google Play Billing</strong>. AstroNex does <strong>not</strong> collect, view, or store your full payment card numbers or bank account credentials on our servers. We store only subscription status, plan tier, expiry timestamp, and Google Play verification tokens needed to grant or revoke Premium access.
          </p>
        </section>

        {/* 8. Data Security & Encryption */}
        <section>
          <h2 style={headingStyle}>8. Data Security &amp; Encryption in Transit</h2>
          <p style={{ margin: 0 }}>
            All network communications between the AstroRashi Android app, our web frontend, backend API routes, and third-party services are encrypted in transit using industry-standard <strong>HTTPS / TLS</strong>. Authentication secrets and AI API keys remain isolated on secure servers and are never embedded in client builds. While we enforce strong technical and organizational safeguards, no digital transmission or storage system is 100% immune from risk.
          </p>
        </section>

        {/* 9. Data Retention & Account Deletion (Google Play Account Deletion Compliance) */}
        <section id="account-deletion">
          <h2 style={headingStyle}>9. Data Retention &amp; Account Deletion</h2>
          <h3 style={subheadingStyle}>Retention Periods</h3>
          <p style={{ margin: 0 }}>
            We retain account profile details, saved birth profiles, and preferences for as long as your account remains active or as required to provide the service. Support tickets and consent/billing verification logs are retained only as long as reasonably necessary for fraud prevention, tax/accounting compliance, or dispute resolution.
          </p>

          <h3 style={subheadingStyle}>How to Delete Your Account &amp; Data</h3>
          <p style={{ margin: '0 0 8px' }}>
            You may permanently delete your AstroRashi account and associated personal data (profile, saved birth charts, calculations, and AI chat preferences) at any time using any of the options below—including after uninstalling the app:
          </p>
          <ul style={listStyle}>
            <li>
              <strong>In-App Deletion (Instant):</strong> Open the AstroRashi app, go to{' '}
              <strong>Profile &rarr; Account &amp; Data Deletion &rarr; Delete Account</strong>, type{' '}
              <code>DELETE</code>, and confirm permanent deletion.
            </li>
            <li>
              <strong>Online Self-Service Request Portal:</strong> Visit{' '}
              <Link href="/your-data-privacy" style={linkStyle}>
                /your-data-privacy
              </Link>{' '}
              and select <em>&quot;Delete Your Account &amp; Erase Birth Data&quot;</em>.
            </li>
            <li>
              <strong>Email Request:</strong> Send an email from your registered address to{' '}
              <a href="mailto:soumick.com@gmail.com?subject=AstroRashi%20Account%20Deletion%20Request" style={linkStyle}>
                soumick.com@gmail.com
              </a>{' '}
              with the subject <em>&quot;Account Deletion Request&quot;</em>.
            </li>
          </ul>
          <p style={{ margin: '10px 0 0', fontSize: '13.5px', color: '#94A3B8' }}>
            Verified deletion requests are processed within <strong>30 days</strong>. Limited financial/transaction records required by law or Google Play accounting obligations may be retained in anonymized or restricted form for the statutory period.
          </p>
        </section>

        {/* 10. Children's Privacy */}
        <section>
          <h2 style={headingStyle}>10. Children&apos;s Privacy</h2>
          <p style={{ margin: 0 }}>
            AstroRashi is intended for a general audience aged <strong>13 years and older</strong> (or the higher minimum age of digital consent in your jurisdiction, such as 16 in certain EEA member states). We do not knowingly collect personal information from children under the applicable minimum age. If you believe a child has provided personal data to us, please contact{' '}
            <a href="mailto:soumick.com@gmail.com" style={linkStyle}>
              soumick.com@gmail.com
            </a>{' '}
            and we will promptly delete it.
          </p>
        </section>

        {/* 11. Regional Privacy Rights */}
        <section>
          <h2 style={headingStyle}>11. Your Privacy Rights (GDPR, UK GDPR, US State Laws &amp; India DPDP)</h2>
          <p style={{ margin: '0 0 8px' }}>
            Depending on your jurisdiction, you have the right to:
          </p>
          <ul style={listStyle}>
            <li>Access and obtain a copy of personal data we hold about you.</li>
            <li>Correct inaccurate or incomplete personal or birth details.</li>
            <li>Request deletion/erasure of your account and personal information.</li>
            <li>Withdraw consent for optional processing, cookies, location access, or personalized advertising at any time.</li>
            <li>Lodge a complaint with your local data protection authority.</li>
          </ul>
          <p style={{ margin: '10px 0 0' }}>
            Submit any rights request through{' '}
            <Link href="/your-data-privacy" style={linkStyle}>
              Your Data &amp; Privacy
            </Link>{' '}
            or by emailing{' '}
            <a href="mailto:soumick.com@gmail.com" style={linkStyle}>
              soumick.com@gmail.com
            </a>
            .
          </p>
        </section>

        {/* 12. International Data Transfers */}
        <section>
          <h2 style={headingStyle}>12. International Data Transfers</h2>
          <p style={{ margin: 0 }}>
            Our cloud hosting, authentication, AI, and Google Play/AdMob partners may process data on servers located in countries outside your state or country of residence (including India, the United States, and the European Economic Area). Where required, we rely on appropriate contractual safeguards such as Standard Contractual Clauses or statutory adequacy mechanisms.
          </p>
        </section>

        {/* 13. Changes to This Policy */}
        <section>
          <h2 style={headingStyle}>13. Updates to This Privacy Policy</h2>
          <p style={{ margin: 0 }}>
            We may update this Privacy Policy periodically to reflect new features, SDK updates, or regulatory changes. Any updates will be published at this URL and at{' '}
            <a href="/privacy-policy.html" style={linkStyle}>
              /privacy-policy.html
            </a>{' '}
            with a revised Effective Date.
          </p>
        </section>

        {/* 14. Developer Contact Information */}
        <section style={cardSectionStyle}>
          <h2 style={headingStyle}>14. Contact Information (Data Controller)</h2>
          <p style={{ margin: '0 0 10px' }}>
            If you have questions, concerns, or requests regarding this Privacy Policy or Google Play Data Safety disclosures, please contact:
          </p>
          <address style={{ fontStyle: 'normal', display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '13.5px' }}>
            <div>
              <strong>Developer / Publisher:</strong> AstroNex (Application: AstroRashi — <code>com.astronex.app</code>)
            </div>
            <div>
              <strong>Privacy &amp; Support Email:</strong>{' '}
              <a href="mailto:soumick.com@gmail.com" style={linkStyle}>
                soumick.com@gmail.com
              </a>
            </div>
            <div>
              <strong>Data Deletion &amp; Privacy Portal:</strong>{' '}
              <Link href="/your-data-privacy" style={linkStyle}>
                /your-data-privacy
              </Link>
            </div>
            <div>
              <strong>Jurisdiction:</strong> India
            </div>
          </address>
        </section>
      </article>
    </CompanyPageLayout>
  );
}
