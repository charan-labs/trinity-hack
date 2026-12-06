import React from 'react';
import {
  ArrowUpRight,
  Building2,
  Cpu,
  GraduationCap,
  HeartPulse,
  Landmark,
  ShieldCheck,
  Sprout,
  Zap,
} from 'lucide-react';
import { HACKATHON_THEMES } from '../data/hackathonData';

interface ThemesPageProps {
  onSelectTheme?: (themeId: string) => void;
}

const themeIconMap: Record<string, React.ReactNode> = {
  Cpu: <Cpu className="w-5 h-5" />,
  HeartPulse: <HeartPulse className="w-5 h-5" />,
  Sprout: <Sprout className="w-5 h-5" />,
  Zap: <Zap className="w-5 h-5" />,
  ShieldCheck: <ShieldCheck className="w-5 h-5" />,
  GraduationCap: <GraduationCap className="w-5 h-5" />,
  Landmark: <Landmark className="w-5 h-5" />,
  Building2: <Building2 className="w-5 h-5" />,
};

const accentStyles: Record<string, string> = {
  indigo: 'bg-[#EBF0FA] text-[#2B59C3] border-[#D4DFEE]',
  rose: 'bg-[#FCEEE9] text-[#E85D3F] border-[#F3D2C9]',
  emerald: 'bg-[#E9F3EF] text-[#2A6F5B] border-[#CBE2D8]',
  amber: 'bg-[#FDF4E7] text-[#D9822B] border-[#F0D3B4]',
};

export const ThemesPage: React.FC<ThemesPageProps> = ({ onSelectTheme }) => {
  return (
    <section
      id="themes"
      className="pt-8 pb-14 lg:pt-10 lg:pb-16 bg-[#F9F6F0] text-[#171412] min-h-[75vh]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
              About &bull; Event Domains
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#171412] mt-2 tracking-tight">
              Three Dedicated Domains &amp; Jury Panels
            </h1>
            <p className="text-[#635B52] mt-3 text-base leading-relaxed">
              Original problem statements unveiled at inauguration are aligned to three specialized
              domains and evaluated by parallel domain jury panels.
            </p>
          </div>
          <a
            href="#problems"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#171412] hover:bg-[#2C2622] text-[#FFFDF9] text-xs font-semibold transition-colors self-start lg:self-auto"
          >
            View All Challenges
            <ArrowUpRight className="w-3.5 h-3.5 text-[#E85D3F]" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {HACKATHON_THEMES.map((theme, idx) => (
            <a
              key={theme.id}
              href="#problems"
              onClick={() => onSelectTheme?.(theme.id)}
              className="group paper-card paper-card-hover rounded-3xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div
                    className={`w-12 h-12 rounded-xl border flex items-center justify-center transition-transform group-hover:scale-105 ${
                      accentStyles[theme.accentColor] || accentStyles.indigo
                    }`}
                  >
                    {themeIconMap[theme.iconName]}
                  </div>
                  <span className="font-mono-code text-[11px] font-semibold text-[#635B52] bg-[#F4EFE6] border border-[#E4DDD0] px-3 py-1 rounded-full">
                    Panel {idx + 1} &bull; {theme.problemCount} Tracks
                  </span>
                </div>
                <h2 className="font-display font-bold text-[#171412] text-lg group-hover:text-[#E85D3F] transition-colors">
                  {theme.title}
                </h2>
                <p className="text-sm text-[#635B52] mt-2.5 leading-relaxed">{theme.shortDesc}</p>
              </div>
              <span className="inline-block font-mono-code text-xs font-semibold text-[#B83B20] mt-6 pt-4 border-t border-[#EFE9DE]">
                Filter Challenges in Table &rarr;
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};
