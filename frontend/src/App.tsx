import React, { useCallback, useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { CustomCursor } from './components/CustomCursor';
import { HeroSection } from './components/HeroSection';
import { ProcessFlowPage } from './components/ProcessFlowPage';
import { ThemesPage } from './components/ThemesPage';
import { TeamSection } from './components/TeamSection';
import { InstituteGuidelinesPage } from './components/InstituteGuidelinesPage';
import { IdeaPptPage } from './components/IdeaPptPage';
import { ProblemStatementsSection } from './components/ProblemStatementsSection';
import { SpocSection } from './components/SpocSection';
import { ImplementationSection } from './components/ImplementationSection';
import { FaqSection } from './components/FaqSection';
import { ContactSection } from './components/ContactSection';
import { LoginPage } from './components/LoginPage';
import { RegistrationPage } from './components/RegistrationPage';
import { DashboardPage } from './components/DashboardPage';
import { TeamAttendancePage } from './components/TeamAttendancePage';
import { TeamDetailsPage } from './components/TeamDetailsPage';
import { Footer } from './components/Footer';
import { ScrollToTopButton } from './components/ScrollToTopButton';
import { trackEncryptedUtmUrl } from './lib/api';

const inFlightUtmTokens = new Set<string>();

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
      case 'home':
      default:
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
        {renderPage()}
      </main>
      {!isDashboard && <Footer />}
      <ScrollToTopButton />
    </div>
  );
};

export default App;
