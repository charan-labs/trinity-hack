import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  ShieldCheck,
  Sprout,
  Users,
  Zap,
} from 'lucide-react';
import { DEFAULT_HERO_PULSE, INSTITUTION_INFO, PROCESS_FLOW } from '../data/hackathonData';
import { fetchSiteContent, HeroPulseContent } from '../lib/api';
import { CustomArrowRight, CustomCurvedArrow, CustomDiagonalArrow } from './CustomArrows';

const tagStyles: Record<string, { pill: string; dot: string; href: string }> = {
  Urgent: {
    pill: 'bg-[#FCEEE9] text-[#B83B20] border-[#F3D2C9]',
    dot: 'bg-[#E85D3F]',
    href: '#problems',
  },
  New: {
    pill: 'bg-[#E9F3EF] text-[#215747] border-[#CBE2D8]',
    dot: 'bg-[#2A6F5B]',
    href: '#guidelines-institutes',
  },
  Update: {
    pill: 'bg-[#EBF0FA] text-[#1E4193] border-[#D4DFEE]',
    dot: 'bg-[#2B59C3]',
    href: '#process-flow',
  },
  Deadline: {
    pill: 'bg-[#FDF4E7] text-[#9A5212] border-[#F0D3B4]',
    dot: 'bg-[#D9822B]',
    href: '#implementation',
  },
};

const LANDING_DOMAINS = [
  {
    panel: 'Panel 01',
    title: 'AI, Software & Digital Innovation',
    desc: 'Intelligent applications, automation pipelines, and data-driven platforms.',
    deliverable: 'Web / Mobile App or ML Pipeline',
    icon: <Cpu className="w-5 h-5" />,
    badge: 'bg-[#EBF0FA] text-[#2B59C3] border-[#D4DFEE]',
  },
  {
    panel: 'Panel 02',
    title: 'Hardware, IoT & Emerging Tech',
    desc: 'Embedded systems, connected sensing devices, and robotics mechanisms.',
    deliverable: 'Physical Circuit or IoT Testbed',
    icon: <Zap className="w-5 h-5" />,
    badge: 'bg-[#FDF4E7] text-[#D9822B] border-[#F0D3B4]',
  },
  {
    panel: 'Panel 03',
    title: 'Social Impact & Sustainability',
    desc: 'Practical solutions for agriculture, healthcare, environment, and communities.',
    deliverable: 'Deployable Device or Field Tool',
    icon: <Sprout className="w-5 h-5" />,
    badge: 'bg-[#E9F3EF] text-[#2A6F5B] border-[#CBE2D8]',
  },
];

const MASTER_DATES = [
  { date: '15 Dec 2026', label: 'Inauguration & Problem Release' },
  { date: '15 Dec – Early Jan', label: 'Registration & Roster Lock' },
  { date: '15 Dec – 14 Jan', label: '4-Week Solution Incubation' },
  { date: 'Mid–Late Jan 2027', label: 'Hybrid Screening (10-Min Pitch)' },
  { date: 'Late Jan – Feb 2027', label: 'Top 20 24h Finale & Tech Fest' },
];

const PATRONS = [
  { name: 'Dr. Dasari Mamatha Reddy', role: 'Managing Director' },
  { name: 'Dr. Ashok Kumar Vootla', role: 'Academic Director' },
  { name: 'Dr. M. Ganesh', role: 'Principal & Patron' },
  { name: 'Mr. Kasarapu Ashok', role: 'R&D Coordinator' },
];

interface CountdownState {
  days: number;
  hours: number;
  minutes: number;
}

function getTimeRemaining(targetIso: string): CountdownState {
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
  };
}

export const HeroSection: React.FC = () => {
  const [pulse, setPulse] = useState<HeroPulseContent>(DEFAULT_HERO_PULSE);
  const [countdown, setCountdown] = useState<CountdownState>(() =>
    getTimeRemaining(DEFAULT_HERO_PULSE.countdownTargetIso)
  );

  useEffect(() => {
    void fetchSiteContent<HeroPulseContent>('HERO_PULSE')
      .then((res) => {
        if (res.found && res.content) {
          setPulse({
            ...DEFAULT_HERO_PULSE,
            ...res.content,
            items:
              Array.isArray(res.content.items) && res.content.items.length > 0
                ? res.content.items
                : DEFAULT_HERO_PULSE.items,
          });
        }
      })
      .catch(() => {
        // Keep default pulse content when offline
      });
  }, []);

  useEffect(() => {
    const targetIso = pulse.countdownTargetIso || DEFAULT_HERO_PULSE.countdownTargetIso;
    setCountdown(getTimeRemaining(targetIso));
    const timer = setInterval(() => {
      setCountdown(getTimeRemaining(targetIso));
    }, 60000);
    return () => clearInterval(timer);
  }, [pulse.countdownTargetIso]);

  return (
    <div id="home" className="bg-[#F9F6F0] text-[#171412]">
      {/* BAND 1: Hero Section */}
      <section className="relative overflow-hidden pt-6 pb-10 sm:pt-8 sm:pb-14 lg:pt-10 lg:pb-16 border-b border-[#E4DDD0]">
        <div className="absolute inset-0 bg-paper-dots opacity-55 pointer-events-none" />
        <div className="absolute -top-24 -left-24 w-120 h-120 rounded-full bg-[#F9DDD5]/45 blur-3xl pointer-events-none" />
        <div className="absolute top-12 -right-24 w-115 h-115 rounded-full bg-[#F0DEC0]/45 blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-14">
          <div className="grid lg:grid-cols-12 gap-7 lg:gap-12 items-center">
            {/* Left: Editorial Hero Copy */}
            <div className="lg:col-span-6 min-w-0 space-y-4 sm:space-y-6">
              <div className="inline-flex items-start sm:items-center gap-2 sm:px-3.5 sm:py-1.5 sm:rounded-full sm:bg-[#FFFDF9] sm:border sm:border-[#E4DDD0] text-[#635B52] text-[11px] sm:text-xs font-medium sm:shadow-2xs max-w-full">
                <span className="leading-snug">{INSTITUTION_INFO.name} (Autonomous), Peddapalli</span>
              </div>

              <h1 className="font-display text-[2rem] sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.08] sm:leading-[1.06] text-[#171412]">
                TRINITY HACK 2.0,{' '}
                <span className="relative inline-block text-[#E85D3F]">
                  composed
                  <svg
                    viewBox="0 0 220 14"
                    fill="none"
                    className="absolute -bottom-1.5 left-0 w-full h-3 text-[#F3D2C9]"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M2 10C55 3 145 2 218 8"
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>{' '}
                for real prototypes.
              </h1>

              <p className="text-[14px] sm:text-lg text-[#635B52] leading-relaxed max-w-xl">
                An inter-college engineering challenge taking 100&ndash;150 teams from a 4-week
                incubation sprint to a{' '}
                <strong className="text-[#171412] font-semibold">24-hour offline Grand Finale</strong>{' '}
                for the Top 20 teams at Peddapalli.
              </p>

              <div className="space-y-3 sm:space-y-4 pt-1">
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                  <a
                    href="#problems"
                    className="group inline-flex items-center justify-center gap-2.5 px-5 sm:px-6 py-3 sm:py-3.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] font-semibold text-sm shadow-md shadow-[#E85D3F]/20 transition-all"
                  >
                    Explore Problem Statements
                    <CustomCurvedArrow className="w-5 h-4" />
                  </a>
                  <a
                    href="#guidelines-institutes"
                    className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 sm:py-3.5 rounded-xl bg-[#FFFDF9] hover:bg-[#F2EDE4] border border-[#DFD7C8] text-[#171412] font-semibold text-sm transition-all shadow-2xs"
                  >
                    Read Guidelines
                  </a>
                </div>

                <div className="flex sm:inline-flex items-center justify-between sm:justify-start gap-2.5 sm:gap-3.5 px-3.5 sm:px-4 py-2.5 rounded-2xl bg-[#FFFDF9]/95 border border-[#E4DDD0] shadow-2xs w-full sm:w-auto">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-[#635B52]">
                    <span className="w-2 h-2 rounded-full bg-[#2A6F5B] shrink-0" />
                    <span>
                      <strong className="font-semibold text-[#171412]">New Team Leader?</strong>{' '}
                      <span className="hidden sm:inline">Create your squad</span>
                    </span>
                  </span>
                  <a
                    href="#register"
                    className="group inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#E9F3EF] hover:bg-[#2A6F5B] text-[#215747] hover:text-[#FFFDF9] border border-[#CBE2D8] hover:border-[#2A6F5B] text-xs font-bold transition-all shrink-0 whitespace-nowrap"
                  >
                    Register Your Team
                    <CustomArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 sm:gap-2 pt-2 sm:pt-1 border-t border-[#E4DDD0]/70 sm:border-t-0 text-[11px] font-medium text-[#635B52]">
                <span className="inline-flex items-center gap-1.5 sm:px-3 sm:py-1 sm:rounded-full sm:bg-[#FFFDF9]/85 sm:border sm:border-[#E4DDD0]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2A6F5B] shrink-0" />
                  3&ndash;6 Member Teams
                </span>
                <span className="inline-flex items-center gap-1.5 sm:px-3 sm:py-1 sm:rounded-full sm:bg-[#FFFDF9]/85 sm:border sm:border-[#E4DDD0]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2A6F5B] shrink-0" />
                  100-Mark Jury Rubric
                </span>
                <span className="inline-flex items-center gap-1.5 sm:px-3 sm:py-1 sm:rounded-full sm:bg-[#FFFDF9]/85 sm:border sm:border-[#E4DDD0]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2A6F5B] shrink-0" />
                  NAAC B++ &bull; Code: TCEK
                </span>
              </div>
            </div>

            {/* Right: Clickable Cadence-Style Pulse Card */}
            <div className="lg:col-span-6 min-w-0">
              <div className="paper-card rounded-3xl p-4 sm:p-6 shadow-lg shadow-[#171412]/5 space-y-4 sm:space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono-code text-[10px] sm:text-[11px] font-medium uppercase tracking-widest text-[#8C8275] block">
                      {pulse.eyebrow}
                    </span>
                    <h2 className="font-display font-bold text-base sm:text-lg text-[#171412] mt-0.5">
                      {pulse.heading}
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-[#E9F3EF] border border-[#CBE2D8] text-[#215747] font-mono-code text-[11px] font-semibold shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2A6F5B] animate-pulse" />
                    {pulse.statusBadge}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {pulse.items.map((item) => {
                    const style = tagStyles[item.tag] || tagStyles.Update;
                    const itemHref = item.href?.trim() || style.href;
                    return (
                      <a
                        key={item.id}
                        href={itemHref}
                        className="group rounded-xl bg-[#FAF7F2] hover:bg-[#FFFDF9] border border-[#EFE9DE] px-3 sm:px-4 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-3 hover:border-[#CFC5B4] hover:shadow-2xs transition-all"
                      >
                        <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-3 min-w-0 sm:flex-1">
                          <div className="flex items-center gap-2 shrink-0">
                            <span className={`w-2 h-2 rounded-full shrink-0 sm:hidden ${style.dot}`} />
                            <span className="font-mono-code text-[10px] sm:text-[11px] font-medium text-[#8C8275] sm:w-20">
                              {item.date}
                            </span>
                          </div>
                          <span
                            className={`sm:hidden inline-flex items-center px-2 py-0.5 rounded-md font-mono-code text-[10px] font-semibold border ${style.pill}`}
                          >
                            {item.tag}
                          </span>
                          <span className={`hidden sm:inline-block w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                          <span className="hidden sm:inline text-sm font-semibold text-[#171412] group-hover:text-[#E85D3F] transition-colors truncate">
                            {item.title}
                          </span>
                        </div>
                        <span className="sm:hidden text-xs font-semibold text-[#171412] group-hover:text-[#E85D3F] transition-colors leading-snug">
                          {item.title}
                        </span>
                        <div className="hidden sm:flex items-center gap-2 shrink-0">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md font-mono-code text-[10px] font-semibold border ${style.pill}`}
                          >
                            {item.tag}
                          </span>
                          <CustomDiagonalArrow className="w-3.5 h-3.5 text-[#8C8275] group-hover:text-[#E85D3F]" />
                        </div>
                      </a>
                    );
                  })}
                </div>

                <div className="rounded-xl bg-[#171412] text-[#F9F6F0] px-3.5 sm:px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <Clock className="w-4 h-4 text-[#E85D3F] shrink-0" />
                    <span>
                      {pulse.countdownLabel}{' '}
                      <strong className="font-semibold text-[#FFFDF9]">
                        {countdown.days}d {countdown.hours}h {countdown.minutes}m
                      </strong>
                    </span>
                  </div>
                  <span className="font-mono-code text-[11px] text-[#A39A8E] shrink-0">
                    {pulse.countdownDateLabel}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Unified Stats Strip */}
          <div className="paper-card rounded-2xl p-5 sm:p-6 grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 lg:divide-x divide-[#EFE9DE]">
            {[
              { value: '100–150', label: 'Inter-College Teams', sub: '3–6 members per squad' },
              { value: '3 Panels', label: 'Dedicated Domains', sub: 'AI/SW, Hardware/IoT, Social' },
              { value: '4 Weeks', label: 'Incubation Window', sub: 'Dec 15 – Jan 14 build cycle' },
              { value: 'Top 20', label: '24h Offline Finale', sub: 'Live demo & Tech Fest expo' },
            ].map((stat, i) => (
              <div key={stat.label} className={i > 0 ? 'pt-4 sm:pt-0 sm:pl-6' : ''}>
                <div className="font-display text-2xl sm:text-3xl font-bold text-[#171412]">
                  {stat.value}
                </div>
                <div className="text-xs font-bold text-[#B83B20] mt-0.5">{stat.label}</div>
                <div className="text-[11px] text-[#8C8275] mt-0.5">{stat.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BAND 2: Three Innovation Domains */}
      <section className="py-12 lg:py-14 bg-[#F4EFE6] border-b border-[#E4DDD0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto">
            <span className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
              Event Domains &amp; Jury Panels
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#171412] mt-2 tracking-tight">
              Three Domains. Real Challenges.
            </h2>
            <p className="text-sm sm:text-base text-[#635B52] mt-3">
              Original institutional and industry problem statements unveiled at inauguration across
              three specialized evaluation tracks.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {LANDING_DOMAINS.map((dom) => (
              <div
                key={dom.panel}
                className="paper-card paper-card-hover rounded-3xl p-6 sm:p-7 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center ${dom.badge}`}
                    >
                      {dom.icon}
                    </div>
                    <span className="font-mono-code text-[11px] font-semibold text-[#8C8275] bg-[#F4EFE6] border border-[#E4DDD0] px-2.5 py-1 rounded-full">
                      {dom.panel}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-lg text-[#171412]">{dom.title}</h3>
                  <p className="text-sm text-[#635B52] mt-2 leading-relaxed">{dom.desc}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-[#EFE9DE] flex items-center justify-between gap-2">
                  <span className="font-mono-code text-[11px] font-medium text-[#2A6F5B]">
                    {dom.deliverable}
                  </span>
                  <a
                    href="#themes"
                    className="text-xs font-bold text-[#B83B20] hover:text-[#E85D3F] shrink-0"
                  >
                    Explore &rarr;
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BAND 3: Balanced How It Works + Master Timeline */}
      <section className="py-12 lg:py-14 bg-[#F9F6F0] border-b border-[#E4DDD0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
                How It Works
              </span>
              <h2 className="font-display text-3xl font-bold text-[#171412] mt-2 tracking-tight">
                From Launch to Tech Fest Showcase
              </h2>
            </div>
            <p className="text-sm text-[#635B52] max-w-md">
              A structured 5-stage engineering journey taking teams from initial scoping to working
              prototypes.
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-stretch">
            {/* Left: Unified 5-Stage Card */}
            <div className="lg:col-span-7 paper-card rounded-3xl divide-y divide-[#EFE9DE] overflow-hidden flex flex-col justify-between">
              {PROCESS_FLOW.map((step) => (
                <div
                  key={step.step}
                  className="p-5 flex items-start gap-4 hover:bg-[#FAF7F2] transition-colors"
                >
                  <span className="w-8 h-8 rounded-xl bg-[#E85D3F] text-[#FFFDF9] font-display font-bold text-sm flex items-center justify-center shrink-0 mt-0.5">
                    0{step.step}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display font-bold text-sm sm:text-base text-[#171412]">
                        {step.title}
                      </h3>
                      <span className="font-mono-code text-[11px] font-semibold text-[#B83B20]">
                        {step.timeframe}
                      </span>
                    </div>
                    <p className="text-xs text-[#635B52] mt-1 leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Right: Obsidian Master Timeline & Finale Highlights */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-5">
              <div className="rounded-3xl bg-[#171412] text-[#F9F6F0] p-6 sm:p-7 shadow-md space-y-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-4 border-b border-[#2C2622]">
                    <div className="flex items-center gap-2.5">
                      <Calendar className="w-5 h-5 text-[#E85D3F]" />
                      <h3 className="font-display font-bold text-lg text-[#FFFDF9]">
                        Master Event Timeline
                      </h3>
                    </div>
                    <span className="font-mono-code text-[11px] text-[#A39A8E]">2026–27</span>
                  </div>

                  <div className="divide-y divide-[#2C2622] mt-2">
                    {MASTER_DATES.map((d) => (
                      <div key={d.date} className="py-3 flex items-center justify-between gap-3">
                        <span className="text-xs font-medium text-[#F9F6F0]">{d.label}</span>
                        <span className="font-mono-code text-[11px] font-semibold text-[#F5BD6E] shrink-0">
                          {d.date}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <a
                  href="#implementation"
                  className="group inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#2C2622] hover:bg-[#3A332E] text-[#FFFDF9] text-xs font-semibold transition-colors"
                >
                  Open Implementation Roadmap
                  <CustomArrowRight className="w-3.5 h-3.5 text-[#E85D3F]" />
                </a>
              </div>

              <div className="paper-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2 font-display font-bold text-sm text-[#171412]">
                  <ShieldCheck className="w-4 h-4 text-[#2A6F5B]" />
                  24-Hour Offline Grand Finale Perks
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#635B52]">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2A6F5B] shrink-0" />
                    24/7 Labs &amp; DG Backup
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2A6F5B] shrink-0" />
                    Hour 6/12/18 Mentors
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2A6F5B] shrink-0" />
                    Meals &amp; Rest Areas
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2A6F5B] shrink-0" />
                    Tech Fest Exhibition
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BAND 4: Institutional Backing & Leadership Strip */}
      <section className="py-12 bg-[#F4EFE6] border-b border-[#E4DDD0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-mono-code text-[11px] font-semibold uppercase tracking-widest text-[#B83B20]">
                Institutional Leadership
              </span>
              <h2 className="font-display font-bold text-xl text-[#171412] mt-0.5">
                Backed by Trinity College Governance &amp; R&amp;D Cell
              </h2>
            </div>
            <a href="#team" className="text-xs font-bold text-[#B83B20] hover:text-[#E85D3F]">
              Full Implementation Team &rarr;
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PATRONS.map((p) => (
              <div key={p.name} className="paper-card rounded-2xl p-4">
                <div className="font-display font-bold text-sm text-[#171412]">{p.name}</div>
                <div className="text-xs font-medium text-[#635B52] mt-0.5">{p.role}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BAND 5: Final Landing Page CTA */}
      <section className="py-12 lg:py-14 bg-[#F9F6F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-[#171412] text-[#F9F6F0] p-8 sm:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 shadow-lg">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 font-mono-code text-xs font-semibold text-[#F5BD6E]">
                <Award className="w-4 h-4" />
                TRINITY COLLEGE OF ENGINEERING &amp; TECHNOLOGY &bull; PEDDAPALLI
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#FFFDF9] tracking-tight">
                Ready to build with your 3&ndash;6 member squad?
              </h2>
              <p className="text-sm sm:text-base text-[#D8D0C5] leading-relaxed">
                Browse the problem statements table, review institutional guidelines, or reach out
                to our Peddapalli R&amp;D SPOC desk for team verification.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="#problems"
                className="group inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] font-semibold text-sm transition-colors"
              >
                View Problem Statements
                <CustomArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#spoc"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#2C2622] hover:bg-[#3A332E] text-[#FFFDF9] font-semibold text-sm transition-colors"
              >
                <Users className="w-4 h-4 text-[#F5BD6E]" />
                Know Your SPOC
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
