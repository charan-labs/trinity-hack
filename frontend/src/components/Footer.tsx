import React, { useState } from 'react';
import { Code2, ExternalLink, Globe, Mail, MapPin, Phone } from 'lucide-react';
import { INSTITUTION_INFO } from '../data/hackathonData';

const HACKATHON_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Process Flow', href: '#process-flow' },
  { label: 'Themes', href: '#themes' },
  { label: 'Problem Statements', href: '#problems' },
  { label: 'Roadmap', href: '#implementation' },
  { label: 'FAQs', href: '#faqs' },
];

const PORTAL_LINKS = [
  { label: 'For Institutes', href: '#guidelines-institutes' },
  { label: 'Idea PPT Studio', href: '#guidelines-ppt' },
  { label: 'Implementation Team', href: '#team' },
  { label: 'Know Your SPOC', href: '#spoc' },
  { label: 'Contact', href: '#contact' },
  { label: 'Register Team', href: '#register' },
  { label: 'Teams Dashboard', href: '#dashboard' },
  { label: 'Portal Login', href: '#login' },
];

const LEGAL_LINKS = [
  { label: 'Terms & Conditions', href: '#terms' },
  { label: 'Privacy Policy', href: '#privacy' },
  { label: 'Cookie Policy', href: '#cookies' },
  { label: 'Code of Conduct', href: '#code-of-conduct' },
  { label: 'Participation Policy', href: '#participation-policy' },
  { label: 'Submission Guidelines', href: '#submission-guidelines' },
  { label: 'Judging & Evaluation Policy', href: '#judging-policy' },
  { label: 'Intellectual Property Policy', href: '#ip-policy' },
  { label: 'Prize & Rewards Policy', href: '#prize-policy' },
  { label: 'Cancellation Policy', href: '#cancellation-policy' },
  { label: 'Disclaimer', href: '#disclaimer' },
  { label: 'Accessibility Statement', href: '#accessibility' },
];

export const Footer: React.FC = () => {
  const [mapInteractive, setMapInteractive] = useState(false);

  return (
    <footer className="bg-[#FAF7F2] text-[#171412] border-t border-[#E4DDD0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        {/* Main Footer Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left: Brand & Contact */}
          <div className="lg:col-span-4 space-y-4">
            <div>
              <div className="font-display font-extrabold text-2xl tracking-tight leading-none inline-flex items-baseline gap-1.5">
                <span className="text-[#171412] tracking-[-0.03em]">TRINITY</span>
                <span className="relative inline-block text-[#E85D3F] italic tracking-[-0.01em] pr-0.5">
                  HACK
                  <svg
                    viewBox="0 0 80 8"
                    fill="none"
                    className="absolute -bottom-1 left-0 w-full h-1.5 text-[#E85D3F]/45"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M1 6C22 2 52 1.5 79 5"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </div>
              <div className="text-xs font-semibold text-[#171412] mt-2.5">
                {INSTITUTION_INFO.name} (Autonomous)
              </div>
              <p className="text-[11px] text-[#635B52] mt-0.5">{INSTITUTION_INFO.subtitle}</p>
            </div>

            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DDD0] p-4 space-y-2.5 text-xs text-[#635B52]">
              <p className="font-mono-code text-[10px] font-semibold text-[#B83B20] tracking-wide">
                {INSTITUTION_INFO.codes}
              </p>
              <div className="flex items-start gap-2.5">
                <MapPin className="w-3.5 h-3.5 text-[#E85D3F] shrink-0 mt-0.5" />
                <span>{INSTITUTION_INFO.address}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="w-3.5 h-3.5 text-[#2A6F5B] shrink-0" />
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <a href="tel:+917396903383" className="hover:text-[#E85D3F] font-medium text-[#171412]">
                    +91 73969 03383
                  </a>
                  <span className="text-[#C7BEB0]">/</span>
                  <a href="tel:+918522954369" className="hover:text-[#E85D3F] font-medium text-[#171412]">
                    +91 85229 54369
                  </a>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <a
                  href={`mailto:${INSTITUTION_INFO.email}`}
                  className="inline-flex items-center gap-2 hover:text-[#E85D3F] font-medium text-[#171412]"
                >
                  <Mail className="w-3.5 h-3.5 text-[#2B59C3] shrink-0" />
                  {INSTITUTION_INFO.email}
                </a>
                <a
                  href={INSTITUTION_INFO.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2A6F5B] hover:text-[#E85D3F]"
                >
                  <Globe className="w-3 h-3" />
                  tcek.ac.in
                </a>
              </div>
            </div>
          </div>

          {/* Center: Categorized Portal Navigation */}
          <div className="lg:col-span-4 grid grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#8C8275]">
                Hackathon
              </div>
              <nav className="flex flex-col gap-2.5 text-xs font-medium text-[#635B52]">
                {HACKATHON_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="hover:text-[#E85D3F] transition-colors w-fit"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>

            <div className="space-y-3">
              <div className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#8C8275]">
                Portal &amp; SPOC
              </div>
              <nav className="flex flex-col gap-2.5 text-xs font-medium text-[#635B52]">
                {PORTAL_LINKS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    className="hover:text-[#E85D3F] transition-colors w-fit"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>
          </div>

          {/* Right: Embedded Google Map Card */}
          <div className="lg:col-span-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#8C8275]">
                Campus Location
              </span>
              <span className="font-mono-code text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EFE9DE] text-[#635B52]">
                Peddapalli, TG
              </span>
            </div>
            <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DDD0] p-2 shadow-2xs space-y-2">
              <div
                className="relative rounded-xl overflow-hidden border border-[#EFE9DE] group"
                onMouseLeave={() => setMapInteractive(false)}
              >
                <iframe
                  title="Trinity College Of Engineering And Technology Map"
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3780.949165252566!2d79.37987319999999!3d18.6213561!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3bcd2cb4da64275b%3A0x8feb86f26d6d0771!2sTrinity%20College%20Of%20Engineering%20And%20Technology!5e0!3m2!1sen!2sin!4v1796523996842!5m2!1sen!2sin"
                  className="w-full h-44 border-0 block"
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
                {!mapInteractive && (
                  <button
                    type="button"
                    aria-label="Click map to interact"
                    onClick={() => setMapInteractive(true)}
                    className="absolute inset-0 w-full h-full bg-transparent cursor-none flex items-end justify-end p-2"
                  >
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity font-mono-code text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#171412]/80 text-[#FFFDF9]">
                      Click to pan map
                    </span>
                  </button>
                )}
              </div>
              <div className="px-2 pb-1 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#635B52] truncate">Bandarikunta, Peddapalli - 505 172</span>
                <a
                  href="https://maps.google.com/?q=Trinity+College+Of+Engineering+And+Technology+Peddapalli"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#E85D3F] hover:text-[#B83B20] shrink-0"
                >
                  Directions
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Legal & Policies Links */}
        <div className="pt-6 border-t border-[#E4DDD0] space-y-3">
          <div className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#8C8275]">
            Legal &amp; Policies
          </div>
          <nav className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap gap-x-4 gap-y-2.5 lg:gap-x-5 lg:gap-y-2 text-xs font-medium text-[#635B52]">
            {LEGAL_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="hover:text-[#E85D3F] transition-colors w-fit leading-snug"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>

        {/* Bottom Copyright, Vision & Developer */}
        <div className="pt-6 pb-10 lg:pb-0 border-t border-[#E4DDD0] flex flex-col lg:flex-row items-center justify-between gap-3.5 text-xs text-[#8C8275] text-center lg:text-left">
          <div className="space-y-1">
            <p className="text-[#635B52] font-medium">
              &copy; 2026 Trinity College of Engineering &amp; Technology, Peddapalli. All rights reserved.
            </p>
            <p className="text-[11px] italic text-[#8C8275]">{INSTITUTION_INFO.vision}</p>
          </div>
          <a
            href="https://saivortex.web.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFFDF9] border border-[#E4DDD0] hover:border-[#E85D3F] shadow-2xs text-[#635B52] hover:text-[#171412] transition-all shrink-0"
          >
            <Code2 className="w-3.5 h-3.5 text-[#2A6F5B]" />
            <span>Developed by</span>
            <strong className="font-semibold text-[#171412]">Saicharan Bhuthkuri</strong>
            <ExternalLink className="w-3 h-3 text-[#E85D3F]" />
          </a>
        </div>
      </div>
    </footer>
  );
};
