import React from 'react';
import { ArrowLeft, FileText, Scale, ShieldCheck } from 'lucide-react';
import { INSTITUTION_INFO } from '../data/hackathonData';

export type LegalPolicySlug =
  | 'terms'
  | 'privacy'
  | 'cookies'
  | 'code-of-conduct'
  | 'participation-policy'
  | 'submission-guidelines'
  | 'judging-policy'
  | 'ip-policy'
  | 'prize-policy'
  | 'cancellation-policy'
  | 'disclaimer'
  | 'accessibility';

interface PolicySection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

interface PolicyDoc {
  slug: LegalPolicySlug;
  number: string;
  title: string;
  summary: string;
  lastUpdated: string;
  sections: PolicySection[];
}

export const LEGAL_POLICIES: PolicyDoc[] = [
  {
    slug: 'terms',
    number: '01',
    title: 'Terms & Conditions',
    summary:
      'Comprehensive legal agreement governing portal access, account security, team registration, event conduct, and dispute resolution for TRINITY HACK 2026.',
    lastUpdated: 'December 13, 2026',
    sections: [
      {
        heading: '1. Scope & Binding Acceptance',
        paragraphs: [
          `These Terms & Conditions ("Terms") constitute a binding agreement between you ("Participant", "Team Leader", "Institute SPOC", or "User") and ${INSTITUTION_INFO.name} (Autonomous), Bandarikunta, Peddapalli, Telangana 505172 ("Organizer", "TCEK", or "We"), governing your use of the TRINITY HACK 2026 portal (https://trinity-hack.web.app), its backend APIs, and participation in all online and on-campus hackathon rounds.`,
          'By creating an account, registering a team, clicking "I have read and agree to the Privacy Policy and Terms & Conditions", or submitting any deliverable, you acknowledge that you have read, understood, and accepted these Terms along with all 12 official policy documents.',
        ],
      },
      {
        heading: '2. Definitions',
        paragraphs: [
          'For clarity across all TRINITY HACK 2026 policies, the following terms carry the meanings below:',
        ],
        bullets: [
          '"Portal" means the web application hosted at https://trinity-hack.web.app and its supporting API services.',
          '"Team Leader" means the authorized representative who registers a team, receives a unique Team ID (TCEK-TH-XXXX), manages the team roster, and submits official deliverables.',
          '"Organizing Committee" means authorized faculty coordinators, Developers, Co-ordinators, Institute SPOCs, and Operators appointed by TCEK Peddapalli.',
          '"Deliverables" means problem statement selections, abstracts, Idea PPTs, PDFs, prototypes, source code, and presentations submitted during the event.',
        ],
      },
      {
        heading: '3. Account Integrity & Role-Based Access',
        paragraphs: [
          'Portal dashboards are strictly segmented by role (Team Leader, Operator, SPOC, Co-ordinator, Developer). Authentication uses per-user salted scrypt password hashing, signed HMAC-SHA256 session tokens, and per-user AES-256-GCM encrypted dashboard URLs.',
        ],
        bullets: [
          'You must provide accurate, verifiable identity details matching your Aadhaar or official institutional ID card.',
          'Sharing passwords, transferring encrypted dashboard URLs (#dashboard/<token>), probing API endpoints without authorization, or attempting privilege escalation is strictly prohibited.',
          'Automated scraping, denial-of-service attempts, rate-limit circumvention, or uploading malformed/malicious files will result in immediate account termination and team disqualification.',
        ],
      },
      {
        heading: '4. Event Schedule, Format & Operational Rights',
        paragraphs: [
          'TRINITY HACK 2026 runs through a structured multi-stage lifecycle (Registration, Idea Submission, Attendance Verification, Pre-Final Evaluation, Shortlisting, and the 24-hour Grand Finale).',
          'TCEK reserves the right to adjust deadlines, problem statement availability, evaluation formats, or offline/online seat allocations whenever academic, technical, or safety considerations require.',
        ],
      },
      {
        heading: '5. Suspension, Disqualification & Governing Law',
        paragraphs: [
          'The Organizing Committee may disqualify any team or revoke portal access without prior notice if false information, plagiarism, proxy attendance, or Code of Conduct violations are detected.',
          'These Terms are governed by the laws of India, and any legal dispute shall fall under the exclusive jurisdiction of the competent courts in Peddapalli, Telangana.',
        ],
      },
    ],
  },
  {
    slug: 'privacy',
    number: '02',
    title: 'Privacy Policy',
    summary:
      'Detailed disclosure of personal, academic, technical, and operational data collected by TRINITY HACK 2026, cryptographic safeguards, retention, and user rights.',
    lastUpdated: 'December 13, 2026',
    sections: [
      {
        heading: '1. Data Controller & Contact Information',
        paragraphs: [
          `${INSTITUTION_INFO.name} (Autonomous), Bandarikunta, Peddapalli, Telangana 505172 serves as the data controller for all information collected through the TRINITY HACK 2026 portal. Privacy inquiries may be sent to ${INSTITUTION_INFO.email}.`,
        ],
      },
      {
        heading: '2. Categories of Personal & Technical Data Collected',
        paragraphs: [
          'We practice strict data minimization and collect only information necessary to operate the hackathon:',
        ],
        bullets: [
          'Team Leader & Member Identity: Full name (as per Aadhaar/ID), email/Gmail address, 10-digit mobile number (+91), gender, registration track (Student or Other), college/organization name, course type, department code, role/designation, and roll number.',
          'Authentication & Security Metadata: Salted scrypt password hashes (plaintext passwords are never stored), per-user dashboard salts, and immutable RBAC audit log entries.',
          'Submission Artifacts: Selected Problem Statement ID (TH2K26-PS-XXX), solution summary text, and uploaded PDF/PPTX files.',
          'Attendance & Shortlisting Records: Team attendance status (Present/Absent/Unmarked), individual member attendance status, timestamps, and round shortlisting records.',
          'Encrypted UTM & Inquiry Data: Inquiry form messages (name, email, topic, ticket ID) and anonymized SHA-256 truncated IP hashes with campaign tags from verified ?utm_enc= links.',
        ],
      },
      {
        heading: '3. How We Use Your Data',
        paragraphs: [
          'Your data is processed solely for legitimate academic and event-administration purposes:',
        ],
        bullets: [
          'Issuing unique Team IDs (TCEK-TH-XXXX) and authenticating Student/Admin dashboard sessions.',
          'Coordinating campus entry, lab/hall allocation, Online/Offline check-in, and Institute SPOC verification.',
          'Evaluating project submissions, shortlisting eligible teams, and publishing official announcements.',
          'Responding to support tickets and maintaining platform security against abuse or brute-force attacks.',
        ],
      },
      {
        heading: '4. Data Sharing & Third-Party Processors',
        paragraphs: [
          'We do not sell, rent, or monetize participant data. Data is accessible only to authorized TRINITY HACK 2026 Developers, Co-ordinators, Institute SPOCs (view-only), Operators (limited team/inquiry/attendance scope), and Jury members during evaluation.',
          'Infrastructure providers used to host the portal—Firebase Hosting (frontend), Render (backend API), and Turso LibSQL (database)—process data over encrypted HTTPS channels solely to deliver the service.',
        ],
      },
      {
        heading: '5. Cryptographic Safeguards & Retention',
        paragraphs: [
          'Passwords are protected with scrypt and unique 16-byte salts; session tokens use HMAC-SHA256; per-user dashboard URLs and UTM tracking tokens use AES-256-GCM authenticated encryption; and rate-limiting/exponential backoff protect authentication endpoints.',
          'Records are retained for the active hackathon cycle and institutional NAAC/UGC academic reporting, after which personal contact details may be archived or deleted upon request.',
        ],
      },
      {
        heading: '6. Your Rights',
        paragraphs: [
          `Team Leaders may update team member rosters directly in the Student Dashboard before roster lock. To request correction or removal of personal data after the event, email ${INSTITUTION_INFO.email} with your Team ID and registered Gmail.`,
        ],
      },
    ],
  },
  {
    slug: 'cookies',
    number: '03',
    title: 'Cookie Policy',
    summary:
      'Transparent breakdown of browser localStorage, sessionStorage, authentication state, and privacy-preserving encrypted UTM attribution.',
    lastUpdated: 'December 13, 2026',
    sections: [
      {
        heading: '1. Overview of Browser Storage Technologies',
        paragraphs: [
          'Unlike commercial websites that deploy third-party advertising cookies or cross-site trackers, TRINITY HACK 2026 relies exclusively on first-party browser storage (localStorage and sessionStorage) necessary for portal security, navigation, and encrypted campaign attribution.',
        ],
      },
      {
        heading: '2. Essential Storage Keys & Purposes',
        paragraphs: [
          'The portal stores the following strictly necessary items in your browser:',
        ],
        bullets: [
          'Authentication Session Token (localStorage): Holds your signed HMAC-SHA256 bearer token so your Student or Staff Dashboard remains authenticated across page reloads until sign-out or 12-hour expiration.',
          'Dashboard Navigation State (sessionStorage): Temporarily stores return-tab context (e.g., dashboard_return_tab) when navigating between Team Details and the main dashboard.',
          'Encrypted UTM Deduplication & Attribution (sessionStorage): When arriving via an AES-256-GCM encrypted link (?utm_enc=...), th_utm_tracked prevents duplicate counting on refresh and th_utm_attribution retains verified campaign tags for the session.',
        ],
      },
      {
        heading: '3. Third-Party Embeds',
        paragraphs: [
          'The footer includes an embedded Google Maps widget displaying the Trinity College of Engineering & Technology campus in Peddapalli, and pages load Google Fonts (DM Sans, Space Grotesk, JetBrains Mono). These providers may set standard functional cookies according to their own privacy policies.',
        ],
      },
      {
        heading: '4. Managing or Disabling Storage',
        paragraphs: [
          'You can inspect, block, or clear localStorage, sessionStorage, and cookies anytime in your browser settings. Please note that disabling localStorage will prevent you from staying signed in to the Student or Admin Dashboard.',
        ],
      },
    ],
  },
  {
    slug: 'code-of-conduct',
    number: '04',
    title: 'Code of Conduct',
    summary:
      'Zero-tolerance standards for harassment-free participation, academic honesty, campus discipline, and fair technical competition.',
    lastUpdated: 'December 13, 2026',
    sections: [
      {
        heading: '1. Purpose & Community Standards',
        paragraphs: [
          'TRINITY HACK 2026 brings together student innovators, mentors, faculty, and industry judges in a spirit of open learning and constructive competition. Every attendee—whether participating Offline at Peddapalli or Online—must treat peers, volunteers, and organizers with respect and professionalism.',
        ],
      },
      {
        heading: '2. Zero-Tolerance Harassment Policy',
        paragraphs: [
          'Harassment of any kind is strictly forbidden across all physical venues, online channels, team communications, and project submissions, including:',
        ],
        bullets: [
          'Verbal, written, or visual abuse, slurs, or demeaning comments related to gender, age, disability, appearance, religion, caste, region, or technical skill level.',
          'Unwelcome sexual attention, stalking, or non-consensual photography/recording.',
          'Intimidation, disruption of presentations, or disrespect toward campus security and faculty coordinators.',
        ],
      },
      {
        heading: '3. Technical Integrity & Fair Play',
        paragraphs: [
          'Hackathon integrity depends on authentic effort during the event window:',
        ],
        bullets: [
          'No plagiarism: Submitting existing open-source projects, past hackathon winners, or commercial products disguised as new hackathon work is prohibited.',
          'No unauthorized external assistance: Code and designs must be created by the registered team members.',
          'No sabotage: Interfering with another team’s hardware, network, power supply, or portal session is grounds for immediate expulsion.',
        ],
      },
      {
        heading: '4. Reporting & Disciplinary Consequences',
        paragraphs: [
          `Anyone experiencing or witnessing misconduct should immediately notify an Institute SPOC, Co-ordinator, campus security officer, or email ${INSTITUTION_INFO.email}.`,
          'Verified violations may result in immediate warning, removal from the campus/portal, team disqualification, forfeiture of prizes/shortlist status, and notification to the participant’s parent institution.',
        ],
      },
    ],
  },
  {
    slug: 'participation-policy',
    number: '05',
    title: 'Participation Policy',
    summary:
      'Detailed eligibility rules, Student vs. Other tracks, team size limits, Offline/Online rules, and attendance verification gates.',
    lastUpdated: 'December 13, 2026',
    sections: [
      {
        heading: '1. Participant Eligibility',
        paragraphs: [
          'TRINITY HACK 2026 is open to bona fide students enrolled in Diploma, B.Tech, M.Tech, MBA, or equivalent higher-education programs (Student Track), as well as eligible faculty mentors or industry/external innovators where permitted (Other Track).',
          'All participants must carry a valid college/organization ID card and government photo ID (Aadhaar) for verification.',
        ],
      },
      {
        heading: '2. Team Structure & Single-Team Rule',
        paragraphs: [
          'Participation is strictly team-based. Upon registration, the Team Leader receives a unique Team ID (TCEK-TH-XXXX).',
        ],
        bullets: [
          'Team Size: 1 Team Leader + up to 5 additional members (3 to 6 total members recommended).',
          'Single-Team Rule: No individual may register or compete as a member of more than one team.',
          'Roster Accuracy: Team Leaders must enter accurate full names, roll numbers, emails, 10-digit mobile numbers, departments, and roles in the Student Dashboard before roster lock.',
        ],
      },
      {
        heading: '3. Offline vs. Online Participation Mode',
        paragraphs: [
          'Teams select either Offline (in-person at Trinity College of Engineering & Technology, Peddapalli) or Online mode during registration. Teams must adhere to the reporting schedule and hardware/internet guidelines corresponding to their selected mode.',
        ],
      },
      {
        heading: '4. Attendance Tracking & Shortlisting Eligibility',
        paragraphs: [
          'Attendance is recorded independently at both the Team level (Team Present / Team Absent) and Individual Member level (Present / Absent) during active OPEN attendance windows.',
        ],
        bullets: [
          'Individual attendance controls are enabled only when overall Team Status is marked Team Present.',
          'Only teams marked Team Present are eligible to be shortlisted for the next round / Grand Finale.',
          'Unauthorized absence or proxy check-in will invalidate team eligibility.',
        ],
      },
    ],
  },
  {
    slug: 'submission-guidelines',
    number: '06',
    title: 'Submission Guidelines',
    summary:
      'Step-by-step instructions and technical rules for Problem Statement selection, official Idea PPT usage, and PDF/PPTX uploads.',
    lastUpdated: 'December 13, 2026',
    sections: [
      {
        heading: '1. Problem Statement Selection',
        paragraphs: [
          'Teams must review the published TRINITY HACK 2026 Problem Statements (identified by TH2K26-PS-XXX) and lock their chosen Problem Statement ID inside the Student Dashboard Project Submission tab.',
          'A team may submit a solution for only one Problem Statement per hackathon cycle.',
        ],
      },
      {
        heading: '2. Official Idea PPT & Formatting Standards',
        paragraphs: [
          'All teams must download the official Idea PPT template and Institute Guidelines provided on the portal and structure their presentation accordingly:',
        ],
        bullets: [
          'Include Team ID, Team Name, Problem Statement ID, and Problem Title on the cover slide.',
          'Clearly cover: Problem Analysis, Proposed Solution, System Architecture / Flow, Technology Stack, Novelty/USP, Feasibility & Challenges, and Expected Impact.',
          'Keep slides concise, legible, and free of copied third-party watermarks.',
        ],
      },
      {
        heading: '3. Portal Upload Specifications & Validation',
        paragraphs: [
          'Submissions are uploaded directly through the Student Dashboard. The backend enforces strict file extension, size, and magic-byte validation to prevent corrupted or unsafe uploads.',
        ],
        bullets: [
          'Upload clean PDF (and/or PPTX where specified) deliverables within the permitted file-size limit.',
          'Verify that your uploaded PDF opens cleanly in the Student Dashboard viewer before the deadline.',
          'Submissions made after the official cutoff or sent only via informal channels (WhatsApp/personal email) will not be accepted.',
        ],
      },
    ],
  },
  {
    slug: 'judging-policy',
    number: '07',
    title: 'Judging & Evaluation Policy',
    summary:
      'Transparent evaluation workflow, weighted scoring rubric, live demonstration requirements, and jury finality.',
    lastUpdated: 'December 13, 2026',
    sections: [
      {
        heading: '1. Evaluation Stages',
        paragraphs: [
          'TRINITY HACK 2026 follows a multi-stage evaluation funnel: (a) Initial Idea & PPT Screening based on portal submissions, (b) Attendance-verified Team Shortlisting for advancing teams, and (c) Grand Finale Jury Evaluation featuring live prototype demonstrations and Q&A.',
        ],
      },
      {
        heading: '2. Standardized Judging Rubric',
        paragraphs: [
          'Evaluators score teams across four primary dimensions:',
        ],
        bullets: [
          'Problem Alignment & Clarity (20%): Depth of understanding of the chosen Problem Statement and target users.',
          'Innovation & Creativity (25%): Originality of the concept, engineering approach, and differentiation from existing tools.',
          'Technical Implementation & Feasibility (35%): Working prototype/code quality, system architecture, security, and scalability.',
          'Impact, Design & Presentation (20%): Real-world applicability, UI/UX polish, pitch clarity, and responses to jury questions.',
        ],
      },
      {
        heading: '3. Live Demo & Integrity Checks',
        paragraphs: [
          'During Grand Finale judging, teams must demonstrate a working prototype or live software/hardware build created during the hackathon. Judges may inspect source repositories, commit history, or architecture diagrams to verify original team effort.',
        ],
      },
      {
        heading: '4. Conflict of Interest & Finality of Results',
        paragraphs: [
          'Judges with any direct academic or personal conflict of interest with a team must recuse themselves from scoring that team. All shortlisting lists, scores, and final winner announcements ratified by the Organizing Committee are final and binding.',
        ],
      },
    ],
  },
  {
    slug: 'ip-policy',
    number: '08',
    title: 'Intellectual Property Policy',
    summary:
      'Full legal clarity on team IP ownership, open-source compliance, third-party APIs, and academic showcase permissions.',
    lastUpdated: 'December 13, 2026',
    sections: [
      {
        heading: '1. Retention of Participant Intellectual Property',
        paragraphs: [
          'Unless otherwise specified in writing for a specific industry-sponsored Problem Statement prior to selection, participating teams retain 100% ownership of all original source code, algorithms, UI designs, hardware schematics, and inventions developed during TRINITY HACK 2026.',
        ],
      },
      {
        heading: '2. Open-Source & Third-Party Licensing',
        paragraphs: [
          'Teams are encouraged to build upon legitimate open-source libraries, frameworks, and public datasets, provided they:',
        ],
        bullets: [
          'Comply with all applicable open-source licenses (MIT, Apache 2.0, BSD, GPL, etc.).',
          'Do not include pirated software, leaked datasets, or confidential proprietary code belonging to an employer or third party.',
          'Clearly distinguish pre-existing open-source dependencies from newly built hackathon code during judging.',
        ],
      },
      {
        heading: '3. Academic & Promotional Showcase Rights',
        paragraphs: [
          `By submitting a project, teams grant ${INSTITUTION_INFO.name} (Autonomous) a non-exclusive, worldwide, royalty-free license to display project titles, team names, non-confidential abstracts, demo screenshots, and event photographs on the official portal, institutional reports, and social media.`,
        ],
      },
    ],
  },
  {
    slug: 'prize-policy',
    number: '09',
    title: 'Prize & Rewards Policy',
    summary:
      'Detailed terms on prize eligibility, ID verification, disbursement mechanics, certificates/recognition, and tax responsibilities.',
    lastUpdated: 'December 13, 2026',
    sections: [
      {
        heading: '1. Eligibility Conditions for Rewards',
        paragraphs: [
          'Winning teams qualify for prizes, trophies, incubation support, or goodies only if all of the following conditions are satisfied:',
        ],
        bullets: [
          'All claiming members are officially registered in the winning team’s roster.',
          'The team holds verified Team Present attendance status and completed all required portal submissions.',
          'No Code of Conduct, plagiarism, or eligibility violations are found during post-finale verification.',
        ],
      },
      {
        heading: '2. Verification & Disbursement Process',
        paragraphs: [
          'Before prize release, organizers will verify original college/organization ID cards and government photo IDs (Aadhaar/PAN where applicable). Cash prizes are disbursed in Indian Rupees (INR) via bank transfer/cheque to the verified Team Leader or split as officially documented.',
        ],
      },
      {
        heading: '3. Non-Transferability & Statutory Compliance',
        paragraphs: [
          'Non-cash awards, incubation seats, and trophies are non-transferable and non-redeemable for cash. Any applicable statutory taxes or bank compliance requirements on monetary awards are the responsibility of the recipient(s) under Indian law.',
        ],
      },
    ],
  },
  {
    slug: 'cancellation-policy',
    number: '10',
    title: 'Cancellation Policy',
    summary:
      'Procedures for voluntary team withdrawal, registration closure, mode transitions, and force majeure rescheduling.',
    lastUpdated: 'December 13, 2026',
    sections: [
      {
        heading: '1. Zero Registration Fee & Voluntary Withdrawal',
        paragraphs: [
          'TRINITY HACK 2026 does not charge any portal registration fee (INR 0). Therefore, no fee refunds apply.',
          `If a registered team cannot participate, the Team Leader must notify ${INSTITUTION_INFO.email} at least 48 hours before check-in with their Team ID (TCEK-TH-XXXX) so the slot can be allocated to waitlisted teams.`,
        ],
      },
      {
        heading: '2. Schedule Adjustments & Force Majeure',
        paragraphs: [
          `${INSTITUTION_INFO.name} reserves the right to postpone, shorten, convert between Offline and Online modes, or cancel any round due to university examination schedules, government directives, public health advisories, severe weather, power/network emergencies, or other force majeure events.`,
        ],
      },
      {
        heading: '3. Official Notification',
        paragraphs: [
          'Any rescheduling or cancellation notice will be published in the Hero Hackathon Pulse banner on https://trinity-hack.web.app and communicated to registered Team Leaders via their registered Gmail.',
        ],
      },
    ],
  },
  {
    slug: 'disclaimer',
    number: '11',
    title: 'Disclaimer',
    summary:
      'Legal disclaimers regarding portal uptime, technical accuracy, participant hardware, and external third-party links.',
    lastUpdated: 'December 13, 2026',
    sections: [
      {
        heading: '1. Portal "As-Is" & "As-Available" Provision',
        paragraphs: [
          'The TRINITY HACK 2026 portal, APIs, and associated services are provided on an "as-is" and "as-available" basis without warranties of any kind, whether express or implied. While we engineer for high availability and performance, TCEK does not guarantee uninterrupted or error-free access at all times.',
        ],
      },
      {
        heading: '2. Limitation of Liability',
        paragraphs: [
          `To the fullest extent permitted by applicable law, ${INSTITUTION_INFO.name}, its management, faculty coordinators, SPOCs, operators, and student volunteers shall not be liable for any direct, indirect, incidental, or consequential damages—including missed submission cutoffs caused by client-side internet failures, browser issues, or personal hardware/laptop damage during the event.`,
        ],
      },
      {
        heading: '3. External Links & Third-Party Services',
        paragraphs: [
          'The portal contains links to external websites (such as tcek.ac.in and Google Maps) and teams may integrate third-party APIs in their prototypes. TCEK has no control over and assumes no responsibility for the content, uptime, or privacy practices of third-party services.',
        ],
      },
    ],
  },
  {
    slug: 'accessibility',
    number: '12',
    title: 'Accessibility Statement',
    summary:
      'Our ongoing commitment to WCAG-aligned web accessibility, keyboard navigation, mobile responsiveness, and participant support.',
    lastUpdated: 'December 13, 2026',
    sections: [
      {
        heading: '1. Accessibility Standards & Design Principles',
        paragraphs: [
          `${INSTITUTION_INFO.name} (Autonomous), Peddapalli is committed to ensuring that the TRINITY HACK 2026 portal is usable by people of all abilities. We strive to align our interface with Web Content Accessibility Guidelines (WCAG) 2.1 Level AA principles.`,
        ],
        bullets: [
          'High-contrast typography and warm editorial surfaces designed for clear readability.',
          'Full keyboard operability across navigation links, forms, OTP-style PS ID inputs, modals, and custom select dropdowns (Arrow keys, Enter, Space, Escape).',
          'Semantic HTML landmarks, ARIA roles/labels (listbox, option, aria-expanded), and descriptive button labels.',
          'Responsive mobile-first layouts across smartphones, tablets, and desktops without horizontal scrolling.',
        ],
      },
      {
        heading: '2. Requesting Assistance or Accommodations',
        paragraphs: [
          `If you encounter an accessibility barrier on the portal or need physical/technical accommodations during the hackathon, please contact our support team at ${INSTITUTION_INFO.email} or call +91 73969 03383 / +91 85229 54369. We welcome feedback to continuously improve accessibility.`,
        ],
      },
    ],
  },
];

interface LegalPolicyPageProps {
  activeSlug: LegalPolicySlug;
  onSelectPolicy: (slug: LegalPolicySlug) => void;
}

export const LegalPolicyPage: React.FC<LegalPolicyPageProps> = ({
  activeSlug,
  onSelectPolicy,
}) => {
  const current =
    LEGAL_POLICIES.find((doc) => doc.slug === activeSlug) ?? LEGAL_POLICIES[0];

  return (
    <section className="relative overflow-hidden py-10 lg:py-14 bg-[#F9F6F0] text-[#171412]">
      <div className="absolute inset-0 bg-paper-dots opacity-45 pointer-events-none" />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 font-mono-code text-[11px] font-bold uppercase tracking-widest text-[#B83B20]">
              <Scale className="w-3.5 h-3.5 text-[#E85D3F]" />
              Legal &amp; Policies
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#171412]">
              {current.title}
            </h1>
            <p className="text-sm text-[#635B52] max-w-2xl">{current.summary}</p>
          </div>
          <a
            href="#home"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFFDF9] border border-[#E4DDD0] hover:border-[#171412] text-xs font-semibold text-[#171412] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Home
          </a>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Policy Index */}
          <aside className="lg:col-span-4 paper-card rounded-2xl p-3 space-y-1">
            <div className="px-3 py-2 font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#8C8275]">
              All Policy Documents (12)
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-1 gap-1">
              {LEGAL_POLICIES.map((doc) => {
                const isActive = doc.slug === current.slug;
                return (
                  <button
                    key={doc.slug}
                    type="button"
                    onClick={() => onSelectPolicy(doc.slug)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#171412] text-[#FFFDF9]'
                        : 'text-[#635B52] hover:text-[#171412] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <span
                      className={`font-mono-code text-[10px] px-1.5 py-0.5 rounded-md ${
                        isActive
                          ? 'bg-[#E85D3F] text-[#FFFDF9]'
                          : 'bg-[#EFE9DE] text-[#635B52]'
                      }`}
                    >
                      {doc.number}
                    </span>
                    <span className="truncate">{doc.title}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Policy Content */}
          <article className="lg:col-span-8 paper-card rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFE9DE]">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#215747] bg-[#E9F3EF] border border-[#CBE2D8] px-3 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" />
                TRINITY HACK 2026 Official Policy
              </div>
              <span className="font-mono-code text-[11px] text-[#8C8275]">
                Last Updated: {current.lastUpdated}
              </span>
            </div>

            <div className="space-y-6">
              {current.sections.map((sec) => (
                <div key={sec.heading} className="space-y-2.5">
                  <h2 className="font-display text-lg font-bold text-[#171412] flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#E85D3F] shrink-0" />
                    {sec.heading}
                  </h2>
                  {sec.paragraphs.map((p, idx) => (
                    <p key={idx} className="text-sm text-[#4A433B] leading-relaxed">
                      {p}
                    </p>
                  ))}
                  {sec.bullets && (
                    <ul className="space-y-1.5 pl-4 text-sm text-[#4A433B] list-disc marker:text-[#E85D3F]">
                      {sec.bullets.map((b, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[#EFE9DE] flex flex-wrap items-center justify-between gap-3 text-xs text-[#635B52]">
              <span>
                Issued by <strong className="text-[#171412]">{INSTITUTION_INFO.name}</strong>
              </span>
              <a
                href="#contact"
                className="font-semibold text-[#E85D3F] hover:text-[#B83B20]"
              >
                Questions? Contact Organizing Committee &rarr;
              </a>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
};
