import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { CustomDiagonalArrow } from './CustomArrows';

interface NavbarProps {
  activePage: string;
  onNavigate: (pageId: string) => void;
}

const ABOUT_DROPDOWN_ITEMS = [
  { id: 'process-flow', label: 'Process Flow', href: '#process-flow', desc: '5-stage SIH pipeline' },
  { id: 'themes', label: 'Themes', href: '#themes', desc: '8 innovation verticals' },
  { id: 'team', label: 'Implementation Team', href: '#team', desc: 'Organizers & committee' },
];

const ABOUT_PAGE_IDS = new Set(ABOUT_DROPDOWN_ITEMS.map((item) => item.id));

const GUIDELINES_DROPDOWN_ITEMS = [
  {
    id: 'guidelines-institutes',
    label: 'For Institutes / Universities',
    href: '#guidelines-institutes',
    desc: 'SIH 2026 rules & official PDF',
  },
  {
    id: 'guidelines-ppt',
    label: 'Idea PPT',
    href: '#guidelines-ppt',
    desc: '6-slide format & PPT template',
  },
];

const GUIDELINES_PAGE_IDS = new Set([
  'guidelines',
  ...GUIDELINES_DROPDOWN_ITEMS.map((item) => item.id),
]);

const TOP_NAV_ITEMS = [
  { id: 'problems', label: 'Problem Statement', href: '#problems' },
  { id: 'implementation', label: 'Roadmap', href: '#implementation' },
  { id: 'faqs', label: 'FAQs', href: '#faqs' },
  { id: 'contact', label: 'Contact', href: '#contact' },
];

export const Navbar: React.FC<NavbarProps> = ({ activePage, onNavigate }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const aboutRef = useRef<HTMLDivElement>(null);
  const guidelinesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (aboutRef.current && !aboutRef.current.contains(target)) {
        setAboutOpen(false);
      }
      if (guidelinesRef.current && !guidelinesRef.current.contains(target)) {
        setGuidelinesOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAboutOpen(false);
        setGuidelinesOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const isAboutActive = ABOUT_PAGE_IDS.has(activePage);
  const isGuidelinesActive = GUIDELINES_PAGE_IDS.has(activePage);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, pageId: string) => {
    e.preventDefault();
    onNavigate(pageId);
    setAboutOpen(false);
    setGuidelinesOpen(false);
    setMobileOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-200 ${
        scrolled
          ? 'bg-[#F9F6F0]/90 backdrop-blur-md border-b border-[#E4DDD0]'
          : 'bg-[#F9F6F0]/75 backdrop-blur-sm border-b border-[#E4DDD0]/50'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Brand */}
          <a
            href="#home"
            onClick={(e) => handleLinkClick(e, 'home')}
            className="flex items-center group shrink-0"
          >
            <span className="font-display font-extrabold text-xl sm:text-[1.35rem] tracking-tight leading-none inline-flex items-baseline gap-1.5">
              <span className="text-[#171412] tracking-[-0.03em] group-hover:text-[#2C2622] transition-colors">
                TRINITY
              </span>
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
            </span>
          </a>

          {/* Desktop Navigation Pill */}
          <nav
            className="hidden lg:flex items-center gap-1 bg-[#FFFDF9] border border-[#E4DDD0] rounded-full px-2 py-1.5 shadow-2xs"
            aria-label="Primary Navigation"
          >
            <a
              href="#home"
              onClick={(e) => handleLinkClick(e, 'home')}
              className={`px-3.5 py-1.5 text-[13px] rounded-full transition-all ${
                activePage === 'home'
                  ? 'bg-[#F2EDE4] text-[#171412] font-semibold'
                  : 'text-[#635B52] font-medium hover:text-[#171412] hover:bg-[#FAF7F2]'
              }`}
            >
              Home
            </a>

            {/* About Click Dropdown */}
            <div className="relative" ref={aboutRef}>
              <button
                type="button"
                onClick={() => {
                  setAboutOpen((prev) => !prev);
                  setGuidelinesOpen(false);
                }}
                aria-expanded={aboutOpen}
                aria-haspopup="menu"
                className={`inline-flex items-center gap-1 px-3.5 py-1.5 text-[13px] rounded-full transition-all cursor-pointer ${
                  isAboutActive
                    ? 'bg-[#F2EDE4] text-[#171412] font-semibold'
                    : aboutOpen
                      ? 'bg-[#FAF7F2] text-[#171412] font-semibold'
                      : 'text-[#635B52] font-medium hover:text-[#171412] hover:bg-[#FAF7F2]'
                }`}
              >
                About
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    aboutOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {aboutOpen && (
                <div
                  role="menu"
                  aria-label="About submenu"
                  className="absolute left-0 mt-2.5 w-60 rounded-2xl bg-[#FFFDF9] border border-[#DFD7C8] shadow-xl p-1.5 z-50"
                >
                  {ABOUT_DROPDOWN_ITEMS.map((sub) => {
                    const subActive = activePage === sub.id;
                    return (
                      <a
                        key={sub.id}
                        href={sub.href}
                        role="menuitem"
                        onClick={(e) => handleLinkClick(e, sub.id)}
                        className={`block rounded-xl px-3.5 py-2.5 transition-colors ${
                          subActive
                            ? 'bg-[#FCEEE9] text-[#B83B20]'
                            : 'hover:bg-[#F4EFE6] text-[#171412]'
                        }`}
                      >
                        <div className="text-xs font-bold">{sub.label}</div>
                        <div className="text-[11px] text-[#8C8275] mt-0.5">{sub.desc}</div>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Guidelines Click Dropdown */}
            <div className="relative" ref={guidelinesRef}>
              <button
                type="button"
                onClick={() => {
                  setGuidelinesOpen((prev) => !prev);
                  setAboutOpen(false);
                }}
                aria-expanded={guidelinesOpen}
                aria-haspopup="menu"
                className={`inline-flex items-center gap-1 px-3.5 py-1.5 text-[13px] rounded-full transition-all cursor-pointer ${
                  isGuidelinesActive
                    ? 'bg-[#F2EDE4] text-[#171412] font-semibold'
                    : guidelinesOpen
                      ? 'bg-[#FAF7F2] text-[#171412] font-semibold'
                      : 'text-[#635B52] font-medium hover:text-[#171412] hover:bg-[#FAF7F2]'
                }`}
              >
                Guidelines
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    guidelinesOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {guidelinesOpen && (
                <div
                  role="menu"
                  aria-label="Guidelines submenu"
                  className="absolute left-0 mt-2.5 w-64 rounded-2xl bg-[#FFFDF9] border border-[#DFD7C8] shadow-xl p-1.5 z-50"
                >
                  {GUIDELINES_DROPDOWN_ITEMS.map((sub) => {
                    const subActive = activePage === sub.id;
                    return (
                      <a
                        key={sub.id}
                        href={sub.href}
                        role="menuitem"
                        onClick={(e) => handleLinkClick(e, sub.id)}
                        className={`block rounded-xl px-3.5 py-2.5 transition-colors ${
                          subActive
                            ? 'bg-[#FCEEE9] text-[#B83B20]'
                            : 'hover:bg-[#F4EFE6] text-[#171412]'
                        }`}
                      >
                        <div className="text-xs font-bold">{sub.label}</div>
                        <div className="text-[11px] text-[#8C8275] mt-0.5">{sub.desc}</div>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            {TOP_NAV_ITEMS.map((item) => {
              const isActive = activePage === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(e) => handleLinkClick(e, item.id)}
                  className={`px-3.5 py-1.5 text-[13px] rounded-full transition-all ${
                    isActive
                      ? 'bg-[#F2EDE4] text-[#171412] font-semibold'
                      : 'text-[#635B52] font-medium hover:text-[#171412] hover:bg-[#FAF7F2]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Desktop Right Actions + Mobile Toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <a
              href="#spoc"
              onClick={(e) => handleLinkClick(e, 'spoc')}
              className={`hidden sm:inline-block px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors ${
                activePage === 'spoc'
                  ? 'bg-[#FCEEE9] text-[#B83B20] font-semibold'
                  : 'text-[#635B52] hover:text-[#171412] hover:bg-[#F2EDE4]/70'
              }`}
            >
              Know Your SPOC
            </a>
            <a
              href="#login"
              onClick={(e) => handleLinkClick(e, 'login')}
              className={`group inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-semibold transition-all shadow-xs ${
                activePage === 'login'
                  ? 'bg-[#171412] text-[#FFFDF9]'
                  : 'bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] shadow-[#E85D3F]/20'
              }`}
            >
              Login
              <CustomDiagonalArrow className="w-3.5 h-3.5 text-[#FFFDF9]" />
            </a>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="lg:hidden p-2 rounded-xl text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE] transition-colors"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E4DDD0] bg-[#FAF7F2] px-4 py-4 shadow-lg space-y-4 max-h-[82vh] overflow-y-auto no-scrollbar">
          {/* Primary Pages (6 items = 3 balanced rows of 2) */}
          <nav className="grid grid-cols-2 gap-2" aria-label="Mobile Navigation">
            <a
              href="#home"
              onClick={(e) => handleLinkClick(e, 'home')}
              className={`px-3.5 py-2.5 text-xs font-semibold rounded-xl border transition-colors ${
                activePage === 'home'
                  ? 'bg-[#171412] border-[#171412] text-[#FFFDF9]'
                  : 'bg-[#FFFDF9] border-[#E4DDD0] text-[#171412] hover:bg-[#EFE9DE]'
              }`}
            >
              Home
            </a>
            {TOP_NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => handleLinkClick(e, item.id)}
                className={`px-3.5 py-2.5 text-xs font-semibold rounded-xl border transition-colors ${
                  activePage === item.id
                    ? 'bg-[#171412] border-[#171412] text-[#FFFDF9]'
                    : 'bg-[#FFFDF9] border-[#E4DDD0] text-[#171412] hover:bg-[#EFE9DE]'
                }`}
              >
                {item.label}
              </a>
            ))}
            <a
              href="#spoc"
              onClick={(e) => handleLinkClick(e, 'spoc')}
              className={`px-3.5 py-2.5 text-xs font-semibold rounded-xl border transition-colors ${
                activePage === 'spoc'
                  ? 'bg-[#171412] border-[#171412] text-[#FFFDF9]'
                  : 'bg-[#FFFDF9] border-[#E4DDD0] text-[#171412] hover:bg-[#EFE9DE]'
              }`}
            >
              Know Your SPOC
            </a>
          </nav>

          {/* About */}
          <div className="border-t border-[#E4DDD0] pt-3">
            <div className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#8C8275] px-1 mb-2">
              About
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              {ABOUT_DROPDOWN_ITEMS.map((sub) => (
                <a
                  key={sub.id}
                  href={sub.href}
                  onClick={(e) => handleLinkClick(e, sub.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors flex items-center justify-between ${
                    activePage === sub.id
                      ? 'bg-[#171412] border-[#171412] text-[#FFFDF9]'
                      : 'bg-[#FFFDF9] border-[#EFE9DE] text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]'
                  }`}
                >
                  <span>{sub.label}</span>
                  <span className="text-[10px] opacity-70 font-normal">{sub.desc}</span>
                </a>
              ))}
            </div>
          </div>

          {/* Guidelines */}
          <div className="border-t border-[#E4DDD0] pt-3">
            <div className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#8C8275] px-1 mb-2">
              Guidelines
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {GUIDELINES_DROPDOWN_ITEMS.map((sub) => (
                <a
                  key={sub.id}
                  href={sub.href}
                  onClick={(e) => handleLinkClick(e, sub.id)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors flex items-center justify-between ${
                    activePage === sub.id
                      ? 'bg-[#171412] border-[#171412] text-[#FFFDF9]'
                      : 'bg-[#FFFDF9] border-[#EFE9DE] text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]'
                  }`}
                >
                  <span>{sub.label}</span>
                  <span className="text-[10px] opacity-70 font-normal">{sub.desc}</span>
                </a>
              ))}
            </div>
          </div>

          {/* Full-width Action Row */}
          <div className="border-t border-[#E4DDD0] pt-3 grid grid-cols-2 gap-2">
            <a
              href="#register"
              onClick={(e) => handleLinkClick(e, 'register')}
              className="px-3.5 py-2.5 text-xs font-bold rounded-xl bg-[#E9F3EF] border border-[#CBE2D8] text-[#215747] hover:bg-[#2A6F5B] hover:text-[#FFFDF9] text-center transition-colors"
            >
              Register Team
            </a>
            <a
              href="#login"
              onClick={(e) => handleLinkClick(e, 'login')}
              className="px-3.5 py-2.5 text-xs font-bold rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-center transition-colors shadow-xs"
            >
              Login
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
