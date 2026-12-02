import { createFileRoute, Link } from "@tanstack/react-router";
import logo from "@/assets/aew-logo.jpg";

export const Route = createFileRoute("/privacy-policy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — ABJAD ERP" },
      {
        name: "description",
        content:
          "Learn how ABJAD Engineering Works collects, uses, stores, and protects information processed through ABJAD ERP.",
      },
      { property: "og:title", content: "Privacy Policy — ABJAD ERP" },
      {
        property: "og:description",
        content: "Privacy and data-handling information for ABJAD ERP.",
      },
      { name: "robots", content: "index, follow" },
    ],
  }),
  component: PrivacyPolicyPage,
});

const sections = [
  { id: "information-we-collect", label: "Information we collect" },
  { id: "how-we-use-information", label: "How we use information" },
  { id: "google-services", label: "Google authentication and Drive" },
  { id: "storage-infrastructure", label: "Storage and infrastructure" },
  { id: "third-party-services", label: "Third-party services" },
  { id: "sharing", label: "Information sharing" },
  { id: "retention-deletion", label: "Retention and deletion" },
  { id: "security", label: "Security" },
  { id: "rights", label: "Your rights and choices" },
  { id: "third-party-policies", label: "Third-party privacy policies" },
  { id: "children", label: "Children's privacy" },
  { id: "changes", label: "Policy changes" },
  { id: "contact", label: "Contact" },
];

function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <a
            href="https://abjadengineeringworks.in"
            className="flex min-w-0 items-center gap-3"
          >
            <img
              src={logo}
              alt="ABJAD Engineering Works"
              className="h-11 w-auto max-w-28 object-contain"
            />
            <span className="hidden min-w-0 sm:block">
              <span className="block text-sm font-semibold tracking-tight">
                Abjad Engineering Works
              </span>
              <span className="block text-xs text-muted-foreground">
                ABJAD ERP
              </span>
            </span>
          </a>
          <Link
            to="/auth"
            className="inline-flex shrink-0 items-center justify-center rounded-md border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
          >
            ERP sign in
          </Link>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-14">
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            On this page
          </p>
          <nav
            aria-label="Privacy policy sections"
            className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 lg:grid-cols-1"
          >
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#${section.id}`}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {section.label}
              </a>
            ))}
          </nav>
        </aside>

        <article className="min-w-0">
          <div className="border-b border-border pb-8">
            <p className="text-sm font-medium text-primary">ABJAD ERP</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              Privacy Policy
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground">
              This policy explains how Abjad Engineering Works collects, uses,
              stores, processes, and protects information when you use ABJAD
              ERP, including Google account authentication and Google Drive
              backup functionality.
            </p>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <span>Effective date: November 30, 2026</span>
              <span>Last updated: November 30, 2026</span>
            </div>
          </div>

          <div className="prose-policy space-y-10 py-9">
            <section>
              <h2>1. Introduction</h2>
              <p>
                Abjad Engineering Works (“ABJAD”, “we”, “our”, or “us”) is
                committed to protecting the privacy and security of information
                processed through ABJAD ERP. This Privacy Policy explains our
                information-handling practices when users access or use the
                application and its integrations.
              </p>
              <p>
                <strong>Application:</strong> ABJAD ERP
                <br />
                <strong>Organization:</strong> Abjad Engineering Works
                <br />
                <strong>Website:</strong>{" "}
                <a href="https://abjadengineeringworks.in">
                  abjadengineeringworks.in
                </a>
                <br />
                <strong>Contact email:</strong>{" "}
                <a href="mailto:abjadenggworks@gmail.com">
                  abjadenggworks@gmail.com
                </a>
              </p>
            </section>

            <section id="information-we-collect">
              <h2>2. Information We Collect</h2>
              <p>
                Depending on the features used, ABJAD ERP may collect and
                process the following categories of information.
              </p>
              <h3>2.1 Account and authentication information</h3>
              <ul>
                <li>Name and email address.</li>
                <li>Account identifiers.</li>
                <li>Authentication and session information.</li>
                <li>User roles and access permissions.</li>
                <li>Account activity and security-related information.</li>
              </ul>
              <h3>2.2 Business information</h3>
              <p>Information entered by authorized users may include:</p>
              <ul>
                <li>Customer and supplier details.</li>
                <li>Product and inventory information.</li>
                <li>Purchase and sales records.</li>
                <li>Quotations and proforma invoices.</li>
                <li>Tax invoices and delivery challans.</li>
                <li>Payment and transaction records.</li>
                <li>Business reports and operational documents.</li>
              </ul>
              <h3>2.3 Technical information</h3>
              <ul>
                <li>Browser and device information.</li>
                <li>IP address, where collected.</li>
                <li>Application access logs.</li>
                <li>Error reports and diagnostic information.</li>
                <li>Security and usage-related information.</li>
              </ul>
            </section>

            <section id="how-we-use-information">
              <h2>3. How We Use Information</h2>
              <p>Information processed through ABJAD ERP is used to:</p>
              <ul>
                <li>Provide and maintain ERP functionality.</li>
                <li>Authenticate users and manage accounts.</li>
                <li>Manage business transactions and operational records.</li>
                <li>
                  Maintain customer, supplier, product, and inventory
                  information.
                </li>
                <li>Generate business documents and reports.</li>
                <li>Enforce role-based access permissions.</li>
                <li>Provide document backup and recovery functionality.</li>
                <li>Maintain application security.</li>
                <li>
                  Diagnose technical issues and improve system reliability.
                </li>
                <li>
                  Provide additional features, including AI-enabled
                  functionality where available.
                </li>
              </ul>
            </section>

            <section id="google-services">
              <h2>4. Google Account Authentication and Google Drive</h2>
              <h3>4.1 Google account authentication</h3>
              <p>
                Users may use their own Google accounts to authenticate or
                connect to ABJAD ERP. Google authentication is handled through
                Google's official OAuth authorization process. ABJAD ERP does
                not request or collect users' Google account passwords.
              </p>
              <h3>4.2 Google Drive document backup</h3>
              <p>
                ABJAD ERP allows users to back up business documents generated
                or maintained within the ERP to their respective connected
                Google Drive accounts. The backup functionality covers ERP
                documents and files. It does not include a complete database
                backup, database tables, or the underlying Supabase database.
              </p>
              <p>
                Depending on the functionality used and permissions granted,
                Google Drive access may be used to:
              </p>
              <ul>
                <li>Connect to the user's authorized Google Drive account.</li>
                <li>Create or upload ERP document backup files.</li>
                <li>
                  Access previously created backup files when restoration is
                  required.
                </li>
                <li>Manage application-related backup files.</li>
              </ul>
              <p>
                Each user connects their own Google account, and backups are
                associated with the respective connected account.
              </p>
              <h3>4.3 Google user data usage</h3>
              <p>
                ABJAD uses information received through Google APIs only for the
                functionality authorized by the user and in accordance with
                applicable Google API policies. Google user data is not sold or
                used for advertising. It will not be used for purposes unrelated
                to the authorized application functionality, except as expressly
                permitted by applicable Google policies.
              </p>
              <p>
                Human access to Google user data will be restricted to
                circumstances permitted by Google's policies, including user
                consent, security investigations, legal requirements, or other
                permitted operational purposes. ABJAD's use and transfer of
                information received from Google APIs will comply with the
                Google API Services User Data Policy, including its Limited Use
                requirements.
              </p>
              <h3>4.4 Google Drive backup retention and revocation</h3>
              <p>
                ERP document backups uploaded to Google Drive remain in the
                respective user's Google Drive folder indefinitely unless they
                are manually deleted. Revoking Google account access does not
                automatically delete previously uploaded backup files.
              </p>
              <p>
                Users can review or revoke ABJAD ERP's Google account
                permissions at{" "}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noreferrer"
                >
                  Google Account permissions
                </a>
                . Users should separately manage and delete backup files from
                their Google Drive account when they are no longer required.
              </p>
            </section>

            <section id="storage-infrastructure">
              <h2>5. Database Storage and Infrastructure</h2>
              <p>
                ABJAD ERP uses Supabase for database hosting and storage of
                application information. The database may contain account
                information, business records, application configuration, and
                other information required to operate the application.
              </p>
              <p>
                The application also uses supporting infrastructure and services
                for deployment, hosting, communication, scheduled operations,
                and application functionality. Access to information is
                controlled through applicable authentication, authorization, and
                database security mechanisms.
              </p>
              <p>
                ABJAD takes reasonable technical and organizational measures to
                protect stored information against unauthorized access,
                alteration, disclosure, or destruction.
              </p>
            </section>

            <section id="third-party-services">
              <h2>6. Third-Party Services</h2>
              <p>
                ABJAD ERP uses or may use third-party services to provide and
                maintain its functionality. These services include:
              </p>
              <ul>
                <li>
                  <strong>Supabase:</strong> Database hosting and related
                  infrastructure.
                </li>
                <li>
                  <strong>Vercel:</strong> Application hosting, deployment, and
                  infrastructure.
                </li>
                <li>
                  <strong>Render:</strong> Supporting application services and
                  infrastructure.
                </li>
                <li>
                  <strong>Resend:</strong> Email delivery and communication.
                </li>
                <li>
                  <strong>Google:</strong> Account authentication and Google
                  Drive integration.
                </li>
                <li>
                  <strong>Google Gemini:</strong> AI-enabled application
                  functionality.
                </li>
                <li>
                  <strong>Groq:</strong> AI-enabled application functionality.
                </li>
                <li>
                  <strong>OpenRouter:</strong> Access to AI models and related
                  functionality.
                </li>
                <li>
                  <strong>Scheduled job services (CRON):</strong> Automated and
                  scheduled application operations.
                </li>
              </ul>
              <p>
                Depending on the feature being used, relevant information may be
                processed by these providers to deliver the requested
                functionality. Where AI-enabled features are used, information
                submitted through those features may be processed by the
                applicable AI service provider to generate responses or perform
                requested operations. Third-party services operate under their
                respective terms and privacy policies.
              </p>
            </section>

            <section id="sharing">
              <h2>7. Information Sharing</h2>
              <p>
                ABJAD does not sell personal or business information.
                Information may be shared with or processed by service providers
                when necessary to:
              </p>
              <ul>
                <li>Operate and maintain ABJAD ERP.</li>
                <li>Provide database and hosting infrastructure.</li>
                <li>Deliver emails and notifications.</li>
                <li>Provide Google authentication and backup functionality.</li>
                <li>Process requests through AI-enabled features.</li>
                <li>Perform scheduled application operations.</li>
                <li>Maintain application security and reliability.</li>
              </ul>
              <p>
                Information may also be disclosed when required by applicable
                laws, regulations, or valid legal processes.
              </p>
            </section>

            <section id="retention-deletion">
              <h2>8. Data Retention and Deletion</h2>
              <p>
                ABJAD retains information for as long as necessary to provide
                ERP services, maintain business records, meet applicable legal
                obligations, and resolve disputes.
              </p>
              <h3>8.1 ERP account deletion</h3>
              <p>
                ERP users cannot independently delete their accounts through the
                application. Requests for account deletion must be submitted to
                the ABJAD administrator or Super Admin. The Super Admin is
                responsible for reviewing and carrying out account deletion
                requests in accordance with applicable requirements.
              </p>
              <h3>8.2 Business information</h3>
              <p>
                Business records may be retained for operational, accounting,
                legal, or other legitimate business purposes. Deletion requests
                will be reviewed in accordance with applicable laws and business
                record-retention obligations.
              </p>
              <h3>8.3 Google Drive backups</h3>
              <p>
                Document backups stored in a user's Google Drive remain there
                indefinitely unless manually deleted. Deleting an ERP account or
                revoking Google access does not necessarily remove previously
                uploaded Google Drive backups. Users should manage their Google
                Drive backup files separately.
              </p>
            </section>

            <section id="security">
              <h2>9. Security Measures</h2>
              <p>
                ABJAD takes reasonable steps to protect information processed
                through ABJAD ERP. Security measures may include:
              </p>
              <ul>
                <li>Secure HTTPS communication.</li>
                <li>Authentication and authorization controls.</li>
                <li>Role-based access permissions.</li>
                <li>Database-level security policies.</li>
                <li>Restricted access to application information.</li>
                <li>Backup and recovery procedures.</li>
                <li>Security monitoring and technical maintenance.</li>
              </ul>
              <p>
                No method of electronic storage or internet transmission can be
                guaranteed to be completely secure.
              </p>
            </section>

            <section id="rights">
              <h2>10. User Rights and Choices</h2>
              <p>Subject to applicable laws, users may:</p>
              <ul>
                <li>Request access to their personal information.</li>
                <li>Request correction of inaccurate information.</li>
                <li>Request deletion of eligible personal information.</li>
                <li>
                  Raise concerns about the processing of their information.
                </li>
                <li>Revoke optional third-party integrations.</li>
                <li>
                  Request clarification about how their information is used.
                </li>
              </ul>
              <p>
                Privacy-related requests can be submitted to{" "}
                <a href="mailto:abjadenggworks@gmail.com">
                  abjadenggworks@gmail.com
                </a>
                . Account deletion requests must be handled by the ABJAD Super
                Admin.
              </p>
            </section>

            <section id="third-party-policies">
              <h2>11. Third-Party Privacy Policies</h2>
              <p>
                The following third-party privacy policies may be relevant when
                using ABJAD ERP:
              </p>
              <ul>
                <li>
                  <a
                    href="https://policies.google.com/privacy"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Google Privacy Policy
                  </a>
                </li>
                <li>
                  <a
                    href="https://supabase.com/privacy"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Supabase Privacy Policy
                  </a>
                </li>
                <li>
                  <a
                    href="https://vercel.com/legal/privacy-policy"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Vercel Privacy Policy
                  </a>
                </li>
                <li>
                  <a
                    href="https://resend.com/legal/privacy-policy"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Resend Privacy Policy
                  </a>
                </li>
                <li>
                  <a
                    href="https://render.com/privacy"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Render Privacy Policy
                  </a>
                </li>
              </ul>
              <p>
                Other AI service providers may have their own applicable privacy
                policies and data-processing terms.
              </p>
            </section>

            <section id="children">
              <h2>12. Children's Privacy</h2>
              <p>
                ABJAD ERP is intended for business and organizational use and is
                not designed for children. We do not knowingly collect
                children's personal information in violation of applicable laws.
              </p>
            </section>

            <section id="changes">
              <h2>13. Changes to This Privacy Policy</h2>
              <p>
                ABJAD may update this Privacy Policy to reflect changes in
                application functionality, infrastructure, data processing
                practices, or applicable legal requirements. Updated versions
                will be published on this page with a revised effective date.
                Users are encouraged to review this page periodically.
              </p>
            </section>

            <section id="contact">
              <h2>14. Contact Information</h2>
              <p>
                For privacy-related questions, requests, or concerns, please
                contact:
              </p>
              <div className="rounded-xl border border-border bg-card p-5">
                <p className="font-semibold">ABJAD ENGINEERING WORKS</p>
                <p className="mt-1 text-sm text-muted-foreground">ABJAD ERP</p>
                <p className="mt-4 text-sm leading-6">
                  Unit 08, G-Wing, Udyog Bhavan-02,
                  <br />
                  MIDC, Ambarnath, Thane – 421506,
                  <br />
                  Maharashtra, India.
                </p>
                <p className="mt-4 text-sm">
                  <a href="mailto:abjadenggworks@gmail.com">
                    abjadenggworks@gmail.com
                  </a>
                </p>
                <p className="mt-1 text-sm">
                  <a
                    href="https://abjadengineerinworks.in"
                    target="_blank"
                    rel="noreferrer"
                  >
                    abjadengineerinworks.in
                  </a>
                </p>
              </div>
            </section>
          </div>

          <footer className="border-t border-border py-6 text-sm text-muted-foreground">
            © {new Date().getFullYear()} Abjad Engineering Works. All rights
            reserved.
          </footer>
        </article>
      </div>

      <style>{`
        .prose-policy h2 {
          margin: 0 0 1rem;
          font-size: 1.25rem;
          line-height: 1.75rem;
          font-weight: 650;
          letter-spacing: -0.02em;
        }
        .prose-policy h3 {
          margin: 1.5rem 0 0.6rem;
          font-size: 1rem;
          line-height: 1.5rem;
          font-weight: 600;
        }
        .prose-policy p {
          margin: 0.75rem 0;
          color: var(--muted-foreground);
          font-size: 0.9375rem;
          line-height: 1.8;
        }
        .prose-policy ul {
          margin: 0.75rem 0;
          padding-left: 1.35rem;
          color: var(--muted-foreground);
          font-size: 0.9375rem;
          line-height: 1.8;
          list-style: disc;
        }
        .prose-policy li {
          padding-left: 0.2rem;
          margin: 0.2rem 0;
        }
        .prose-policy a {
          color: var(--primary);
          text-decoration: underline;
          text-underline-offset: 3px;
        }
        .prose-policy a:hover {
          opacity: 0.8;
        }
        .prose-policy strong {
          color: var(--foreground);
          font-weight: 600;
        }
      `}</style>
    </main>
  );
}
