import React, { useCallback, useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { CustomCursor } from './components/CustomCursor';
import { HeroSection } from './components/HeroSection';
import { ProcessFlowPage } from './components/ProcessFlowPage';
import { ThemesPage } from './components/ThemesPage';
import { TeamSection } from './components/TeamSection';
import { PastEditionsPage } from './components/PastEditionsPage';
import { InstituteGuidelinesPage } from './components/InstituteGuidelinesPage';
import { IdeaPptPage } from './components/IdeaPptPage';
import { ProblemStatementsSection } from './components/ProblemStatementsSection';
import { SpocSection } from './components/SpocSection';
import { ImplementationSection } from './components/ImplementationSection';
import { FaqSection } from './components/FaqSection';
import { ContactSection } from './components/ContactSection';
import { LoginPage } from './components/LoginPage';
import { Footer } from './components/Footer';

const VALID_PAGES = new Set([
  'home',
  'process-flow',
  'themes',
  'team',
  'past-editions',
  'guidelines',
  'guidelines-institutes',
  'guidelines-ppt',
  'problems',
  'spoc',
  'implementation',
  'faqs',
  'contact',
  'login',
]);

function getPageFromHash(): string {
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (raw === 'about') return 'process-flow';
  return VALID_PAGES.has(raw) ? raw : 'home';
}

export const App: React.FC = () => {
  const [activePage, setActivePage] = useState<string>(() => getPageFromHash());
  const [selectedTheme, setSelectedTheme] = useState<string>('All');

  const navigateTo = useCallback((pageId: string) => {
    const next = VALID_PAGES.has(pageId) ? pageId : 'home';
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
    window.addEventListener('hashchange', syncFromHash);
    window.addEventListener('popstate', syncFromHash);
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      window.removeEventListener('popstate', syncFromHash);
    };
  }, []);

  const renderPage = () => {
    switch (activePage) {
      case 'process-flow':
        return <ProcessFlowPage />;
      case 'themes':
        return <ThemesPage onSelectTheme={setSelectedTheme} />;
      case 'team':
        return <TeamSection />;
      case 'past-editions':
        return <PastEditionsPage />;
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
      case 'home':
      default:
        return <HeroSection />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F6F0] text-[#171412]">
      <CustomCursor />
      <Navbar activePage={activePage} onNavigate={navigateTo} />
      <main className="flex-1">{renderPage()}</main>
      <Footer />
    </div>
  );
};

export default App;
