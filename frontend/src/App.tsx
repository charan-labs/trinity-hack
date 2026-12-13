import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { CustomCursor } from './components/CustomCursor';
import { HeroSection } from './components/HeroSection';
import { Footer } from './components/Footer';
import { ScrollToTopButton } from './components/ScrollToTopButton';
import type { LegalPolicySlug } from './components/LegalPolicyPage';
import { trackEncryptedUtmUrl } from './lib/api';

const ProcessFlowPage = lazy(() =>
  import('./components/ProcessFlowPage').then((m) => ({ default: m.ProcessFlowPage }))
);
const ThemesPage = lazy(() =>
  import('./components/ThemesPage').then((m) => ({ default: m.ThemesPage }))
);
const TeamSection = lazy(() =>
  import('./components/TeamSection').then((m) => ({ default: m.TeamSection }))
);
const InstituteGuidelinesPage = lazy(() =>
  import('./components/InstituteGuidelinesPage').then((m) => ({
    default: m.InstituteGuidelinesPage,
  }))
);
const IdeaPptPage = lazy(() =>
  import('./components/IdeaPptPage').then((m) => ({ default: m.IdeaPptPage }))
);
const ProblemStatementsSection = lazy(() =>
  import('./components/ProblemStatementsSection').then((m) => ({
    default: m.ProblemStatementsSection,
  }))
);
const SpocSection = lazy(() =>
  import('./components/SpocSection').then((m) => ({ default: m.SpocSection }))
);
const ImplementationSection = lazy(() =>
  import('./components/ImplementationSection').then((m) => ({ default: m.ImplementationSection }))
);
const FaqSection = lazy(() =>
  import('./components/FaqSection').then((m) => ({ default: m.FaqSection }))
);
const ContactSection = lazy(() =>
  import('./components/ContactSection').then((m) => ({ default: m.ContactSection }))
);
const LoginPage = lazy(() =>
  import('./components/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegistrationPage = lazy(() =>
  import('./components/RegistrationPage').then((m) => ({ default: m.RegistrationPage }))
);
const DashboardPage = lazy(() =>
  import('./components/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const TeamAttendancePage = lazy(() =>
  import('./components/TeamAttendancePage').then((m) => ({ default: m.TeamAttendancePage }))
);
const TeamDetailsPage = lazy(() =>
  import('./components/TeamDetailsPage').then((m) => ({ default: m.TeamDetailsPage }))
);
const LegalPolicyPage = lazy(() =>
  import('./components/LegalPolicyPage').then((m) => ({ default: m.LegalPolicyPage }))
);

const inFlightUtmTokens = new Set<string>();

const LEGAL_POLICY_SLUGS = new Set<string>([
  'terms',
  'privacy',
  'cookies',
  'code-of-conduct',
  'participation-policy',
  'submission-guidelines',
  'judging-policy',
  'ip-policy',
  'prize-policy',
  'cancellation-policy',
  'disclaimer',
  'accessibility',
]);

const VALID_PAGES = new Set([
  'home',
  'process-flow',
  'themes',
  'team',
  'guidelines',
  'guidelines-institutes',
  'guidelines-ppt',
  'problems',
  'spoc',
  'implementation',
  'faqs',
  'contact',
  'login',
  'register',
  'dashboard',
  'legal',
  ...LEGAL_POLICY_SLUGS,
]);

function getPageFromHash(): string {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  const lower = raw.toLowerCase();
  if (
    lower.startsWith('dashboard/') ||
    lower.startsWith('team-details/') ||
    lower.startsWith('team-attendance/')
  ) {
    return raw;
  }
  if (lower === 'about') return 'process-flow';
  return VALID_PAGES.has(lower) ? lower : 'home';
}

export const App: React.FC = () => {
  const [activePage, setActivePage] = useState<string>(() => getPageFromHash());
  const [selectedTheme, setSelectedTheme] = useState<string>('All');

  const navigateTo = useCallback((pageId: string) => {
    const lower = pageId.toLowerCase();
    const next =
      lower.startsWith('dashboard/') ||
      lower.startsWith('team-details/') ||
      lower.startsWith('team-attendance/')
        ? pageId
        : VALID_PAGES.has(lower)
        ? lower
        : 'home';
    setActivePage(next);
    if (window.location.hash !== `#${next}`) {
      window.history.pushState(null, '', `#${next}`);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    const syncFromHash = () => {
      const next = getPageFromHash();
      setActivePage(next);
      window.scrollTo({ top: 0, behavior: 'instant' });
    };

    const handleHashLinkClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const anchor = (e.target as HTMLElement | null)?.closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!anchor) return;

      const rawHref = anchor.getAttribute('href') || '';
      const rawTarget = rawHref.replace(/^#\/?/, '').trim();
      const targetId = rawTarget.toLowerCase();
      const resolvedId = targetId === 'about' ? 'process-flow' : targetId;
      if (
        targetId.startsWith('dashboard/') ||
        targetId.startsWith('team-details/') ||
        targetId.startsWith('team-attendance/')
      ) {
        e.preventDefault();
        navigateTo(rawTarget);
      } else if (VALID_PAGES.has(resolvedId)) {
        e.preventDefault();
        navigateTo(resolvedId);
      }
    };

    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    document.addEventListener('click', handleHashLinkClick);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
      document.removeEventListener('click', handleHashLinkClick);
    };
  }, [navigateTo]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const encToken = (params.get('utm_enc') || params.get('t') || '').trim();
    if (!encToken) return;
    if (sessionStorage.getItem('th_utm_tracked') === encToken) return;
    if (inFlightUtmTokens.has(encToken)) return;

    inFlightUtmTokens.add(encToken);
    void trackEncryptedUtmUrl(encToken)
      .then((res) => {
        if (!res.valid) return;
        sessionStorage.setItem('th_utm_tracked', encToken);
        sessionStorage.setItem('th_utm_attribution', JSON.stringify(res.utm));
        const rawTarget = (res.targetPage || 'home').replace(/^#\/?/, '').trim().toLowerCase();
        const mappedTarget = rawTarget === 'about' ? 'process-flow' : rawTarget;
        const resolved = VALID_PAGES.has(mappedTarget) ? mappedTarget : 'home';
        setActivePage(resolved);
        window.history.replaceState(null, '', `${window.location.pathname}#${resolved}`);
      })
      .catch(() => {
        // Ignore invalid/expired encrypted UTM tokens without blocking navigation
      })
      .finally(() => {
        inFlightUtmTokens.delete(encToken);
      });
  }, []);

  const renderPage = () => {
    if (activePage.toLowerCase().startsWith('dashboard/')) {
      const urlDashboardToken = activePage.slice('dashboard/'.length);
      return <DashboardPage urlDashboardToken={urlDashboardToken} />;
    }
    if (activePage.toLowerCase().startsWith('team-details/')) {
      const teamId = decodeURIComponent(activePage.slice('team-details/'.length));
      return <TeamDetailsPage teamId={teamId} />;
    }
    if (activePage.toLowerCase().startsWith('team-attendance/')) {
      const teamId = decodeURIComponent(activePage.slice('team-attendance/'.length));
      return <TeamAttendancePage teamId={teamId} />;
    }
    switch (activePage) {
      case 'process-flow':
        return <ProcessFlowPage />;
      case 'themes':
        return <ThemesPage onSelectTheme={setSelectedTheme} />;
      case 'team':
        return <TeamSection />;
      case 'guidelines-institutes':
      case 'guidelines':
        return <InstituteGuidelinesPage />;
      case 'guidelines-ppt':
        return <IdeaPptPage />;
      case 'problems':
        return (
          <ProblemStatementsSection
            themeFilter={selectedTheme}
            onThemeFilterChange={setSelectedTheme}
          />
        );
      case 'spoc':
        return <SpocSection />;
      case 'implementation':
        return <ImplementationSection />;
      case 'faqs':
        return <FaqSection />;
      case 'contact':
        return <ContactSection />;
      case 'login':
        return <LoginPage />;
      case 'register':
        return <RegistrationPage />;
      case 'dashboard':
        return <DashboardPage />;
      case 'legal':
        return (
          <LegalPolicyPage
            activeSlug="terms"
            onSelectPolicy={(slug) => navigateTo(slug)}
          />
        );
      case 'home':
      default:
        if (LEGAL_POLICY_SLUGS.has(activePage)) {
          return (
            <LegalPolicyPage
              activeSlug={activePage as LegalPolicySlug}
              onSelectPolicy={(slug) => navigateTo(slug)}
            />
          );
        }
        return <HeroSection />;
    }
  };

  const isDashboard =
    activePage === 'dashboard' ||
    activePage.toLowerCase().startsWith('dashboard/') ||
    activePage.toLowerCase().startsWith('team-details/') ||
    activePage.toLowerCase().startsWith('team-attendance/');

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F6F0] text-[#171412]">
      <CustomCursor />
      {!isDashboard && <Navbar activePage={activePage} onNavigate={navigateTo} />}
      <main key={activePage} className="flex-1 animate-page-enter">
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center bg-[#F9F6F0]">
              <div className="w-7 h-7 rounded-full border-2 border-[#E4DDD0] border-t-[#E85D3F] animate-spin" />
            </div>
          }
        >
          {renderPage()}
        </Suspense>
      </main>
      {!isDashboard && <Footer />}
      <ScrollToTopButton />
    </div>
  );
};

export default App;
