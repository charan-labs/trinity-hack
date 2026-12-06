import React from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { INSTITUTION_INFO } from '../data/hackathonData';

const FOOTER_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Process Flow', href: '#process-flow' },
  { label: 'Themes', href: '#themes' },
  { label: 'Implementation Team', href: '#team' },
  { label: 'Past Editions', href: '#past-editions' },
  { label: 'For Institutes', href: '#guidelines-institutes' },
  { label: 'Idea PPT', href: '#guidelines-ppt' },
  { label: 'Problem Statement', href: '#problems' },
  { label: 'Know Your SPOC', href: '#spoc' },
  { label: 'Roadmap', href: '#implementation' },
  { label: 'FAQs', href: '#faqs' },
  { label: 'Contact', href: '#contact' },
  { label: 'Register Team', href: '#register' },
  { label: 'Teams Dashboard', href: '#dashboard' },
  { label: 'Login', href: '#login' },
];

export const Footer: React.FC = () => {
  return (
    <footer className="bg-white text-[#171412] border-t border-[#E4DDD0]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        {/* Main 3-Column Footer Grid */}
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left: Brand & Contact */}
          <div className="lg:col-span-4 space-y-4">
            <div>
              <div className="font-display font-extrabold text-xl tracking-tight leading-none inline-flex items-baseline gap-1.5">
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
              <div className="text-xs text-[#635B52] mt-2">
                {INSTITUTION_INFO.name} (Autonomous)
              </div>
            </div>

            <div className="space-y-2 text-xs text-[#635B52] pt-1">
              <p className="font-medium text-[#171412]">{INSTITUTION_INFO.codes}</p>
              <div className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#E85D3F] shrink-0 mt-0.5" />
                <span>{INSTITUTION_INFO.address}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-[#2A6F5B] shrink-0" />
                <span>+91 73969 03383 / +91 85229 54369</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#2B59C3] shrink-0" />
                <a
                  href={`mailto:${INSTITUTION_INFO.email}`}
                  className="hover:text-[#E85D3F] font-medium"
                >
                  {INSTITUTION_INFO.email}
                </a>
              </div>
            </div>
          </div>

          {/* Center: Quick Navigation Links */}
          <div className="lg:col-span-3 space-y-3">
            <div className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#8C8275]">
              Portal Navigation
            </div>
            <nav className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs font-medium text-[#635B52]">
              {FOOTER_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="hover:text-[#E85D3F] transition-colors"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </div>

          {/* Right: Embedded Google Map */}
          <div className="lg:col-span-5 space-y-2.5">
            <div className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#8C8275]">
              Campus Location
            </div>
            <div className="rounded-2xl overflow-hidden border border-[#E4DDD0] shadow-2xs bg-[#FAF7F2]">
              <iframe
                title="Trinity College Of Engineering And Technology Map"
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3780.949165252566!2d79.37987319999999!3d18.6213561!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3bcd2cb4da64275b%3A0x8feb86f26d6d0771!2sTrinity%20College%20Of%20Engineering%20And%20Technology!5e0!3m2!1sen!2sin!4v1796523996842!5m2!1sen!2sin"
                className="w-full h-56 border-0"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Vision */}
        <div className="pt-6 border-t border-[#EFE9DE] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8C8275]">
          <p>&copy; 2026 Trinity College of Engineering &amp; Technology, Peddapalli. All rights reserved.</p>
          <p className="font-medium text-[#635B52]">{INSTITUTION_INFO.vision}</p>
        </div>
      </div>
    </footer>
  );
};
