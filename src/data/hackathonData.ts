import {
  Announcement,
  EditionAchievement,
  FaqItem,
  GuidelineItem,
  HackathonTheme,
  ImplementationMilestone,
  KeyHighlight,
  NavItem,
  PptSlideSpec,
  ProblemStatement,
  ProcessStep,
  SpocInfo,
  TeamMember,
} from '../types/hackathon';

export const INSTITUTION_INFO = {
  name: 'Trinity College of Engineering and Technology',
  subtitle: 'An UGC Autonomous Institution • NAAC Grade B++ • ISO 9001:2015 Certified',
  address: 'Bandarikunta, Peddapalli - 505 172, Dist: Peddapalli (T.G.)',
  codes: 'JNTUH Code: UD • Counseling Code: TCEK • SBTET Code: 425',
  phones: ['7396903383', '8522954369'],
  email: 'office.tcek@gmail.com',
  website: 'https://www.tcek.ac.in',
  vision: 'To be the fountain head in producing highly skilled, globally competent engineers.',
};

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'about', label: 'About', href: '#process-flow' },
  { id: 'team', label: 'Team', href: '#team' },
  { id: 'guidelines', label: 'Guidelines', href: '#guidelines-institutes' },
  { id: 'problems', label: 'Problem Statement', href: '#problems' },
  { id: 'spoc', label: 'Know Your SPOC', href: '#spoc' },
  { id: 'implementation', label: 'Roadmap', href: '#implementation' },
  { id: 'faqs', label: 'FAQs', href: '#faqs' },
  { id: 'contact', label: 'Contact', href: '#contact' },
];

export const KEY_HIGHLIGHTS: KeyHighlight[] = [
  {
    label: 'Participation Base',
    value: '100–150',
    detail: 'Inter-college teams (3–6 members) across accredited institutions',
  },
  {
    label: 'Evaluation Domains',
    value: '3 Panels',
    detail: 'AI & Software, Hardware & IoT, and Social Impact & Sustainability',
  },
  {
    label: 'Development Window',
    value: '4 Weeks',
    detail: 'One-month solution incubation (Dec 15, 2026 – Jan 14, 2027)',
  },
  {
    label: 'Grand Finale',
    value: 'Top 20',
    detail: '24-hour offline prototype build & Tech Fest showcase at Peddapalli',
  },
];

export const ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann-1',
    title: 'Inauguration & Problem Statement Release',
    date: 'Dec 15, 2026',
    tag: 'Urgent',
    summary:
      'Original institutional and industry problem statements unveiled at Trinity College of Engineering & Technology, Peddapalli.',
  },
  {
    id: 'ann-2',
    title: 'Registration Phase & Team Roster Lock',
    date: 'Dec 15 – Jan',
    tag: 'New',
    summary:
      'Multidisciplinary teams of 3 to 6 members from accredited engineering institutions can register under one Team Leader.',
  },
  {
    id: 'ann-3',
    title: 'Hybrid Preliminary Screening (10-Min Pitch)',
    date: 'Mid Jan 2027',
    tag: 'Update',
    summary:
      '7-minute team presentation & demo followed by 3-minute Q&A across three parallel domain jury panels.',
  },
  {
    id: 'ann-4',
    title: '24-Hour Offline Grand Finale & Tech Fest',
    date: 'Late Jan 2027',
    tag: 'Deadline',
    summary:
      'Top 20 finalists compete in a 24-hour on-campus build sprint, followed by the Annual Technical Fest exhibition in February 2027.',
  },
];

export const PROCESS_FLOW: ProcessStep[] = [
  {
    step: 1,
    title: 'Stage 1: Launch',
    timeframe: '15 Dec 2026',
    description:
      'Inauguration at Trinity College (Peddapalli). Original problem statements unveiled and multidisciplinary teams of 3–6 members formed.',
    deliverable: 'Confirmed Team Rosters',
  },
  {
    step: 2,
    title: 'Stage 2: Develop',
    timeframe: '15 Dec – 14 Jan',
    description:
      '4-week (30-day) solution incubation across Scoping, Architecture, Validation, and Submission readiness.',
    deliverable: '1-Month Build & Design Package',
  },
  {
    step: 3,
    title: 'Stage 3: Screen',
    timeframe: 'Mid–Late Jan 2027',
    description:
      'Hybrid 10-minute pitch (7 min demo + 3 min Q&A) evaluated across 3 parallel domain panels on a 100-mark rubric.',
    deliverable: 'Moderated Top 20 Shortlist',
  },
  {
    step: 4,
    title: 'Stage 4: Finale',
    timeframe: 'Late Jan – Early Feb',
    description:
      'Top 20 teams convene on campus for an intensive 24-hour offline build sprint with Hour 6, 12, and 18 mentor checkpoints.',
    deliverable: 'Working Prototype & Jury Demo',
  },
  {
    step: 5,
    title: 'Stage 5: Tech Fest Showcase',
    timeframe: 'February 2027',
    description:
      'Finalist prototypes are exhibited at the college Annual Technical Fest with awards, trophies, and institutional recognition.',
    deliverable: 'Public Exhibition & Awards',
  },
];

export const HACKATHON_THEMES: HackathonTheme[] = [
  {
    id: 'smart-automation',
    title: 'AI, Software & Digital Innovation',
    shortDesc:
      'Intelligent applications, automation, and data-driven services. Deliverable: Web or mobile app, model pipeline, or platform.',
    problemCount: 4,
    iconName: 'Cpu',
    accentColor: 'indigo',
  },
  {
    id: 'smart-cities',
    title: 'Hardware, IoT & Emerging Tech',
    shortDesc:
      'Embedded systems, connected devices, sensing, and robotics. Deliverable: Physical circuit, IoT testbed, or mechanism.',
    problemCount: 2,
    iconName: 'Zap',
    accentColor: 'amber',
  },
  {
    id: 'agritech-rural',
    title: 'Social Impact & Sustainability',
    shortDesc:
      'Environment, agriculture, health, and community solutions. Deliverable: Deployable device, social service, or field tool.',
    problemCount: 2,
    iconName: 'Sprout',
    accentColor: 'emerald',
  },
];

export const PREVIOUS_EDITIONS: EditionAchievement[] = [
  {
    year: '2026–27',
    editionName: 'TRINITY HACK 2.0',
    participants: '100–150 Teams',
    teamsSelectedForSIH: 20,
    nationalWinners: 3,
    highlight:
      'Hybrid preliminary screening across 3 jury panels culminating in a 24-hour offline Grand Finale & Annual Tech Fest showcase.',
  },
  {
    year: '2025',
    editionName: 'TRINITY HACK 1.0',
    participants: '85+ Teams',
    teamsSelectedForSIH: 15,
    nationalWinners: 3,
    highlight:
      'Inaugural institutional hackathon at Peddapalli establishing the multi-stage prototyping & SIH readiness pipeline.',
  },
  {
    year: '2024',
    editionName: 'TCEK INNOVATION CELL',
    participants: '60+ Teams',
    teamsSelectedForSIH: 10,
    nationalWinners: 2,
    highlight:
      'Campus-wide R&D and IIC project expo seeding student prototypes in AI, IoT, and rural sustainability.',
  },
];

export const IMPLEMENTATION_TEAM: TeamMember[] = [
  {
    id: 'tm-1',
    name: 'Dr. Dasari Mamatha Reddy',
    role: 'Managing Director',
    designation: 'Institutional Leadership',
    department: 'Trinity College of Engineering & Technology',
    responsibilities:
      'Executive governance, institutional sanction, and strategic direction for Trinity Hack 2.0.',
    email: 'office.tcek@gmail.com',
    category: 'Leadership',
    initials: 'DM',
  },
  {
    id: 'tm-2',
    name: 'Dr. Ashok Kumar Vootla',
    role: 'Academic Director',
    designation: 'Academic Governance',
    department: 'Trinity College of Engineering & Technology',
    responsibilities:
      'Academic calendar alignment, HoD advisory coordination, and inter-college outreach.',
    email: 'office.tcek@gmail.com',
    category: 'Leadership',
    initials: 'AV',
  },
  {
    id: 'tm-3',
    name: 'Dr. M. Ganesh',
    role: 'Principal & Chief Patron',
    designation: 'Patron',
    department: 'Trinity College of Engineering & Technology',
    responsibilities:
      'Institutional leadership, infrastructure allocation, and Annual Technical Fest showcase approval.',
    email: 'office.tcek@gmail.com',
    category: 'Leadership',
    initials: 'MG',
  },
  {
    id: 'tm-4',
    name: 'Mr. Kasarapu Ashok',
    role: 'R&D Coordinator & Convener',
    designation: 'R&D Cell Lead',
    department: 'Research & Development',
    responsibilities:
      'Overall schedule management, problem statement vetting, jury moderation, and SIH alignment.',
    email: 'office.tcek@gmail.com',
    category: 'Evaluation',
    initials: 'KA',
  },
  {
    id: 'tm-5',
    name: 'Mr. Suresh',
    role: 'Administrative Officer',
    designation: 'Operations & Finance Lead',
    department: 'Administration & Finance',
    responsibilities:
      'Budget preparation, logistics & hospitality, 24-hour UPS/DG backup, and campus security.',
    email: 'office.tcek@gmail.com',
    category: 'Operations',
    initials: 'MS',
  },
  {
    id: 'tm-6',
    name: 'Technical & Student Committee',
    role: 'Infrastructure & Helpdesk',
    designation: 'Faculty & Student Coordinators',
    department: 'CSE, ECE & IIC Cell',
    responsibilities:
      'Portal setup, hardware labs, dedicated Wi-Fi, 10-minute pitch timekeeping, and participant support.',
    email: 'office.tcek@gmail.com',
    category: 'Technical',
    initials: 'TC',
  },
];

export const INSTITUTE_GUIDELINES: GuidelineItem[] = [
  {
    id: 'gl-1',
    title: 'Registration & Participation Framework',
    description: 'Eligibility and team composition rules for Trinity Hack 2.0.',
    checkpoints: [
      'Eligibility: Regular undergraduate and postgraduate students from accredited engineering institutions.',
      'Team Composition: Multidisciplinary teams of 3 to 6 members.',
      'Single-Team Rule: Each participant can belong to only one team.',
      'Team Leader: Nominated single point of contact for submission and official communication.',
    ],
  },
  {
    id: 'gl-2',
    title: 'Originality, Integrity & Roster Lock',
    description: 'Fair evaluation safeguards and submission compliance.',
    checkpoints: [
      'Originality: Submissions must be the team’s own work; open libraries and APIs must be acknowledged.',
      'Roster Lock: No member or track changes permitted after registration closes.',
      'Plagiarism Policy: Code repository integrity checks apply; malpractice results in immediate disqualification.',
      'Jury Safeguards: Calibrated 100-mark rubric with conflict-of-interest recusal and statistical moderation.',
    ],
  },
  {
    id: 'gl-3',
    title: '24-Hour Grand Finale & Welfare',
    description: 'On-campus rules for the Top 20 shortlisted finalist teams.',
    checkpoints: [
      'Environment: Round-the-clock lab access at Peddapalli with power stations, DG backup, and dedicated Wi-Fi.',
      'Periodic Mentorship: Mandatory progress checkpoints at Hour 6, Hour 12, and Hour 18.',
      'Student Welfare: Safe rest areas, meals, continuous refreshments, security, and medical first-aid on site.',
    ],
  },
];

export const PPT_SLIDE_SPECS: PptSlideSpec[] = [
  {
    slideNumber: 'Slide 01',
    title: 'Problem Understanding & Team Identity',
    purpose:
      'Problem Statement ID, Team Name, Institution, Team Leader, and clear definition of need, user personas, and operational gap (15 Marks).',
  },
  {
    slideNumber: 'Slide 02',
    title: 'Proposed Solution & Innovation',
    purpose:
      'Conceptual approach, novelty justification, differentiation, and distinct competitive value (20 Marks).',
  },
  {
    slideNumber: 'Slide 03',
    title: 'Technical Approach & Architecture',
    purpose:
      'System architecture, toolchains, hardware/software schematics, and feasibility analysis for the 24h finale (20 Marks).',
  },
  {
    slideNumber: 'Slide 04',
    title: 'Implementation Plan & Risk Mitigation',
    purpose:
      'Milestones, resource requirements, risk mitigation, and 24-hour finale build scope (15 Marks).',
  },
  {
    slideNumber: 'Slide 05',
    title: 'Real-World Impact & Scalability',
    purpose:
      'Benefit, reach across regional institutions/communities, scalability, and long-term sustainability (15 Marks).',
  },
  {
    slideNumber: 'Slide 06',
    title: 'Pitch Readiness & Demo Preview',
    purpose:
      'Slide deck suited for a 7-minute presentation & demo + 3-minute Q&A jury defense, with optional demo recording (15 Marks).',
  },
];

export const PROBLEM_STATEMENTS: ProblemStatement[] = [
  {
    id: 'ps-1',
    code: 'TH-AI-01',
    title: 'AI-Driven Predictive Maintenance for Campus & Smart Grid Transformers',
    organization: 'Domain 1: AI, Software & Digital Innovation',
    category: 'Software',
    theme: 'AI, Software & Digital Innovation',
    themeId: 'smart-automation',
    complexity: 'Advanced',
    teamSize: '3–6 Members',
    summary:
      'Build an anomaly detection and remaining-useful-life (RUL) forecasting dashboard using multi-sensor time-series telemetry.',
    background:
      'Unplanned distribution transformer failures cause prolonged outages across institutional campuses and semi-urban microgrids.',
    expectedSolution:
      'A web or mobile application ingesting temperature and load telemetry to predict faults in advance with explainable alerts.',
    techStackSuggestions: ['Python', 'PyTorch / Scikit-Learn', 'FastAPI', 'React + TypeScript'],
    evaluationWeightage: [
      { criteria: 'Innovation & Technical Feasibility', weight: '40%' },
      { criteria: 'Problem Understanding & Impact', weight: '30%' },
      { criteria: 'Implementation Strategy', weight: '15%' },
      { criteria: 'Presentation & Q&A', weight: '15%' },
    ],
  },
  {
    id: 'ps-2',
    code: 'TH-SI-02',
    title: 'Multilingual Voice-First Triage Assistant for Rural Primary Health Centers',
    organization: 'Domain 3: Social Impact & Sustainability',
    category: 'Software',
    theme: 'Social Impact & Sustainability',
    themeId: 'agritech-rural',
    complexity: 'Advanced',
    teamSize: '3–6 Members',
    summary:
      'Develop an offline-capable voice triage app supporting regional languages to assist rural health workers.',
    background:
      'Rural health workers face high patient-to-doctor ratios and language barriers when documenting symptoms.',
    expectedSolution:
      'Deployable social service / mobile tool capturing structured symptoms with red-flag severity alerts and low-bandwidth sync.',
    techStackSuggestions: ['Whisper / IndicASR', 'React Native / PWA', 'Node.js', 'SQLite'],
    evaluationWeightage: [
      { criteria: 'Innovation & Technical Feasibility', weight: '40%' },
      { criteria: 'Problem Understanding & Impact', weight: '30%' },
      { criteria: 'Implementation Strategy', weight: '15%' },
      { criteria: 'Presentation & Q&A', weight: '15%' },
    ],
  },
  {
    id: 'ps-3',
    code: 'TH-SI-03',
    title: 'Low-Cost Autonomous Soil NPK & Moisture Rover for Smallholder Farms',
    organization: 'Domain 3: Social Impact & Sustainability',
    category: 'Hardware',
    theme: 'Social Impact & Sustainability',
    themeId: 'agritech-rural',
    complexity: 'Research-Grade',
    teamSize: '3–6 Members',
    summary:
      'Design a solar-assisted compact rover that maps soil nutrients and moisture across plots and recommends fertilizer dosage.',
    background:
      'Lab soil testing takes weeks and leads to over-application of fertilizers. Farmers need affordable on-field diagnostics.',
    expectedSolution:
      'Deployable field device using ESP32/Raspberry Pi with NPK & moisture probes and a companion advisory app.',
    techStackSuggestions: ['ESP32 / RPi', 'NPK & Moisture Sensors', 'LoRaWAN', 'React'],
    evaluationWeightage: [
      { criteria: 'Innovation & Technical Feasibility', weight: '40%' },
      { criteria: 'Problem Understanding & Impact', weight: '30%' },
      { criteria: 'Implementation Strategy', weight: '15%' },
      { criteria: 'Presentation & Q&A', weight: '15%' },
    ],
  },
  {
    id: 'ps-4',
    code: 'TH-AI-04',
    title: 'Real-Time Deepfake & Synthetic Voice Fraud Shield for Helplines',
    organization: 'Domain 1: AI, Software & Digital Innovation',
    category: 'Software',
    theme: 'AI, Software & Digital Innovation',
    themeId: 'smart-automation',
    complexity: 'Research-Grade',
    teamSize: '3–6 Members',
    summary:
      'Create a low-latency audio and video stream analyzer to flag AI-cloned voices and synthetic KYC attempts.',
    background:
      'Social-engineering attacks using cloned voices have surged, bypassing traditional verification.',
    expectedSolution:
      'Model pipeline & browser/API service detecting spectral artifacts with real-time confidence scoring.',
    techStackSuggestions: ['ONNX Runtime', 'WebRTC', 'Python', 'TypeScript'],
    evaluationWeightage: [
      { criteria: 'Innovation & Technical Feasibility', weight: '40%' },
      { criteria: 'Problem Understanding & Impact', weight: '30%' },
      { criteria: 'Implementation Strategy', weight: '15%' },
      { criteria: 'Presentation & Q&A', weight: '15%' },
    ],
  },
  {
    id: 'ps-5',
    code: 'TH-HW-05',
    title: 'Smart Urban Storm-Drain Blockage & Flash Flood Early Warning Node',
    organization: 'Domain 2: Hardware, IoT & Emerging Tech',
    category: 'Hardware',
    theme: 'Hardware, IoT & Emerging Tech',
    themeId: 'smart-cities',
    complexity: 'Intermediate',
    teamSize: '3–6 Members',
    summary:
      'Build an ultrasonic + flow-rate IoT sensor node that detects drain clogging before monsoon waterlogging occurs.',
    background:
      'Localized urban flooding is triggered by unmonitored silt and plastic blockages in critical stormwater culverts.',
    expectedSolution:
      'Physical circuit & IoT testbed with low-power LoRa telemetry and a ward-level alert dashboard.',
    techStackSuggestions: ['STM32 / ESP32', 'Ultrasonic Sensors', 'MQTT', 'React'],
    evaluationWeightage: [
      { criteria: 'Innovation & Technical Feasibility', weight: '40%' },
      { criteria: 'Problem Understanding & Impact', weight: '30%' },
      { criteria: 'Implementation Strategy', weight: '15%' },
      { criteria: 'Presentation & Q&A', weight: '15%' },
    ],
  },
  {
    id: 'ps-6',
    code: 'TH-AI-06',
    title: 'Adaptive Sign-Language to Speech & Captioning Classroom Engine',
    organization: 'Domain 1: AI, Software & Digital Innovation',
    category: 'Software',
    theme: 'AI, Software & Digital Innovation',
    themeId: 'smart-automation',
    complexity: 'Intermediate',
    teamSize: '3–6 Members',
    summary:
      'Enable two-way inclusive classrooms by translating sign-language gestures into live speech and subtitles.',
    background:
      'Hearing-impaired students in engineering institutions lack real-time interpreters for technical lectures.',
    expectedSolution:
      'Browser-based pose & hand-landmark recognition platform using standard webcams with STEM vocabulary support.',
    techStackSuggestions: ['MediaPipe', 'TensorFlow.js', 'React', 'TypeScript'],
    evaluationWeightage: [
      { criteria: 'Innovation & Technical Feasibility', weight: '40%' },
      { criteria: 'Problem Understanding & Impact', weight: '30%' },
      { criteria: 'Implementation Strategy', weight: '15%' },
      { criteria: 'Presentation & Q&A', weight: '15%' },
    ],
  },
  {
    id: 'ps-7',
    code: 'TH-AI-07',
    title: 'Autonomous Document Verification & Workflow Copilot for Campus Audits',
    organization: 'Domain 1: AI, Software & Digital Innovation',
    category: 'Software',
    theme: 'AI, Software & Digital Innovation',
    themeId: 'smart-automation',
    complexity: 'Intermediate',
    teamSize: '3–6 Members',
    summary:
      'Streamline institutional accreditation and scholarship verification with OCR + rule-engine validation.',
    background:
      'Administrative offices process thousands of scanned certificates manually each semester, causing delays.',
    expectedSolution:
      'Automated document ingestion platform with QR/hash verification and exportable audit logs.',
    techStackSuggestions: ['PaddleOCR / Tesseract', 'TypeScript', 'PostgreSQL', 'FastAPI'],
    evaluationWeightage: [
      { criteria: 'Innovation & Technical Feasibility', weight: '40%' },
      { criteria: 'Problem Understanding & Impact', weight: '30%' },
      { criteria: 'Implementation Strategy', weight: '15%' },
      { criteria: 'Presentation & Q&A', weight: '15%' },
    ],
  },
  {
    id: 'ps-8',
    code: 'TH-HW-08',
    title: 'Smart Campus Energy Microgrid & Automated Load Balancing Controller',
    organization: 'Domain 2: Hardware, IoT & Emerging Tech',
    category: 'Hardware',
    theme: 'Hardware, IoT & Emerging Tech',
    themeId: 'smart-cities',
    complexity: 'Advanced',
    teamSize: '3–6 Members',
    summary:
      'Engineer an embedded relay & current-sensing testbed that optimizes solar, UPS, and grid power across labs.',
    background:
      'Engineering campuses run high-load compute labs and require intelligent peak-shaving and backup switching.',
    expectedSolution:
      'IoT testbed with real-time power factor monitoring, automated load shedding, and web telemetry.',
    techStackSuggestions: ['ESP32 / Arduino', 'Current/Voltage Sensors', 'MQTT', 'TypeScript'],
    evaluationWeightage: [
      { criteria: 'Innovation & Technical Feasibility', weight: '40%' },
      { criteria: 'Problem Understanding & Impact', weight: '30%' },
      { criteria: 'Implementation Strategy', weight: '15%' },
      { criteria: 'Presentation & Q&A', weight: '15%' },
    ],
  },
];

export const SPOC_DIRECTORY: SpocInfo[] = [
  {
    id: 'spoc-1',
    name: 'Mr. Kasarapu Ashok',
    designation: 'R&D Coordinator & Nodal SPOC',
    institute: 'Trinity College of Engineering & Technology (Autonomous)',
    department: 'Research & Development Cell',
    city: 'Peddapalli',
    email: 'office.tcek@gmail.com',
    phone: '+91 73969 03383',
    officeHours: 'Mon–Sat, 9:30 AM – 4:30 PM (R&D Cell, Peddapalli Campus)',
    sihCode: 'TCEK / JNTUH: UD',
  },
  {
    id: 'spoc-2',
    name: 'Dr. M. Ganesh',
    designation: 'Principal & Institutional Patron',
    institute: 'Trinity College of Engineering & Technology (Autonomous)',
    department: 'Institutional Administration',
    city: 'Peddapalli',
    email: 'office.tcek@gmail.com',
    phone: '+91 85229 54369',
    officeHours: 'Mon–Fri, 10:00 AM – 4:00 PM (Principal Office)',
    sihCode: 'SBTET Code: 425',
  },
  {
    id: 'spoc-3',
    name: 'Mr. Suresh',
    designation: 'Administrative Officer & Logistics SPOC',
    institute: 'Trinity College of Engineering & Technology (Autonomous)',
    department: 'Administration & Finance',
    city: 'Peddapalli',
    email: 'office.tcek@gmail.com',
    phone: '+91 73969 03383',
    officeHours: 'Mon–Sat, 9:30 AM – 5:00 PM (Admin Block)',
    sihCode: 'TCEK-OPS-2026',
  },
  {
    id: 'spoc-4',
    name: 'Programme & Registration Desk',
    designation: 'Inter-College Team Verification Cell',
    institute: 'Trinity College of Engineering & Technology (Autonomous)',
    department: 'CSE & ECE Coordination Desk',
    city: 'Peddapalli',
    email: 'office.tcek@gmail.com',
    phone: '+91 85229 54369',
    officeHours: 'Mon–Sat, 10:00 AM – 4:30 PM (Portal Helpdesk)',
    sihCode: 'TCEK-REG-2026',
  },
];

export const IMPLEMENTATION_MILESTONES: ImplementationMilestone[] = [
  {
    phase: 'Phase 01',
    title: 'One-Month Solution Development',
    timeline: '15 Dec 2026 – 14 Jan 2027',
    status: 'Active',
    guidelines: [
      'Week 1 (Scoping): Define problem need, user personas, and operational gap.',
      'Week 2 (Architecture): Finalize tech stack, schematics, and feasibility analysis.',
      'Week 3–4 (Validation & Submission): Pilot test and assemble final pitch package.',
    ],
    deliverables: ['Problem & Solution Brief', 'System Architecture', '7-Min Pitch Deck'],
  },
  {
    phase: 'Phase 02',
    title: 'Hybrid Screening & Top 20 Selection',
    timeline: 'Mid – Late January 2027',
    status: 'Upcoming',
    guidelines: [
      'Present a strict 10-minute pitch (7-minute demo + 3-minute jury Q&A).',
      'Evaluated across 3 parallel domain panels on a calibrated 100-mark rubric.',
      'Statistical moderation normalizes inter-panel scores to rank the Top 20 finalists.',
    ],
    deliverables: ['10-Min Jury Pitch', 'Consolidated Score', 'Top 20 Finalist Slot'],
  },
  {
    phase: 'Phase 03',
    title: '24-Hour Grand Finale & Tech Fest',
    timeline: 'Late Jan – February 2027',
    status: 'Upcoming',
    guidelines: [
      'Top 20 teams build working prototypes on campus with 24/7 power, DG backup, and Wi-Fi.',
      'Complete mandatory mentor checkpoints at Hour 6, Hour 12, and Hour 18.',
      'Exhibit winning prototypes at the Annual Technical Fest Showcase in February 2027.',
    ],
    deliverables: ['Working Prototype', 'Tech Fest Exhibition', 'Awards & Trophies'],
  },
];

export const FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'Participation',
    question: 'Who is eligible to participate in Trinity Hack 2.0?',
    answer:
      'Regular undergraduate and postgraduate students from accredited engineering institutions are eligible to participate in this inter-college innovation challenge.',
  },
  {
    id: 'faq-2',
    category: 'Participation',
    question: 'What is the allowed team size and single-team rule?',
    answer:
      'Teams must consist of 3 to 6 multidisciplinary members with one nominated Team Leader. Each participant can belong to only one team, and no member or track changes are allowed after registration closes.',
  },
  {
    id: 'faq-3',
    category: 'Registration',
    question: 'When do registrations and solution development begin?',
    answer:
      'Inauguration and problem statement release take place on 15 December 2026. Registrations run from 15 December 2026 to early January 2027, alongside the 4-week solution development window (15 Dec 2026 – 14 Jan 2027).',
  },
  {
    id: 'faq-4',
    category: 'Submission',
    question: 'How does the Hybrid Preliminary Screening pitch work?',
    answer:
      'Eligible submissions are split across 3 parallel domain panels (AI/Software, Hardware/IoT, Social Impact). Each team delivers a strict 10-minute pitch: 7 minutes for presentation & demo, followed by 3 minutes of jury Q&A.',
  },
  {
    id: 'faq-5',
    category: 'Submission',
    question: 'How are teams scored and selected for the Top 20 Grand Finale?',
    answer:
      'Panels score teams out of 100 marks (Problem Understanding 15, Innovation 20, Technical Feasibility 20, Real-World Impact 15, Implementation Strategy 15, Presentation & Q&A 15). Statistical moderation normalizes panel variance to select the Top 20 finalists.',
  },
  {
    id: 'faq-6',
    category: 'SIH Alignment',
    question: 'What facilities are provided during the 24-Hour Offline Grand Finale?',
    answer:
      'The Top 20 teams receive round-the-clock lab access at Trinity College of Engineering & Technology (Peddapalli) with power stations, DG backup, dedicated Wi-Fi, Hour 6/12/18 mentorship checkpoints, rest areas, meals, and medical first-aid.',
  },
];
