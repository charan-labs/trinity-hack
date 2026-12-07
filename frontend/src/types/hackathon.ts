export type ProblemCategory = 'Software' | 'Hardware';

export type ThemeId =
  | 'smart-automation'
  | 'healthcare-biotech'
  | 'agritech-rural'
  | 'clean-energy'
  | 'cybersecurity'
  | 'edtech-skills'
  | 'fintech-inclusion'
  | 'smart-cities';

export interface Announcement {
  id: string;
  title: string;
  date: string;
  tag: 'Urgent' | 'Update' | 'Deadline' | 'New';
  summary: string;
}

export interface KeyHighlight {
  label: string;
  value: string;
  detail: string;
}

export interface ProcessStep {
  step: number;
  title: string;
  timeframe: string;
  description: string;
  deliverable: string;
}

export interface HackathonTheme {
  id: ThemeId;
  title: string;
  shortDesc: string;
  problemCount: number;
  iconName: string;
  accentColor: string;
}

export interface EditionAchievement {
  year: string;
  editionName: string;
  participants: string;
  teamsSelectedForSIH: number;
  nationalWinners: number;
  highlight: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  designation: string;
  department: string;
  responsibilities: string;
  email: string;
  phone?: string;
  category: 'Leadership' | 'Technical' | 'Operations' | 'Evaluation';
  initials: string;
}

export interface GuidelineItem {
  id: string;
  title: string;
  description: string;
  checkpoints: string[];
}

export interface PptSlideSpec {
  slideNumber: string;
  title: string;
  purpose: string;
}

export interface ProblemStatement {
  id: string;
  code: string;
  title: string;
  organization: string;
  category: ProblemCategory;
  theme: string;
  themeId: ThemeId;
  complexity: 'Intermediate' | 'Advanced' | 'Research-Grade';
  teamSize: string;
  summary: string;
  background: string;
  expectedSolution: string;
  techStackSuggestions: string[];
  evaluationWeightage: {
    criteria: string;
    weight: string;
  }[];
}

export interface SpocInfo {
  id: string;
  name: string;
  designation: string;
  institute: string;
  department: string;
  city: string;
  email: string;
  phone: string;
  officeHours: string;
  sihCode: string;
}

export interface ImplementationMilestone {
  phase: string;
  title: string;
  timeline: string;
  status: 'Completed' | 'Active' | 'Upcoming';
  guidelines: string[];
  deliverables: string[];
}

export interface FaqItem {
  id: string;
  category: 'Participation' | 'Registration' | 'Submission' | 'SIH Alignment';
  question: string;
  answer: string;
}

export interface NavItem {
  id: string;
  label: string;
  href: string;
}
