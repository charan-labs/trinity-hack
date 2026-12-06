import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, ExternalLink, FileText, ShieldCheck } from 'lucide-react';
import { INSTITUTE_GUIDELINES } from '../data/hackathonData';
import {
  apiUrl,
  fetchOfficialGuidelinesInfo,
  fetchSiteContent,
  GuidelinesPageContent,
  OfficialIdeaPptInfo,
} from '../lib/api';

const DEFAULT_GUIDELINES_CONTENT: GuidelinesPageContent = {
  title: 'Guidelines for Institutes & Universities',
  subtitle:
    'Official institutional eligibility, team composition, SPOC verification, and intellectual property compliance norms for TRINITY HACK 2026.',
  normsBadge: 'TRINITY HACK 2.0',
  quickStats: [
    { value: '3–6 Members', label: 'Multidisciplinary Squad' },
    { value: '100–150', label: 'Planning Team Base' },
    { value: 'Top 20', label: '24h Offline Finalists' },
    { value: '100 Marks', label: 'Calibrated Jury Rubric' },
  ],
  sections: INSTITUTE_GUIDELINES,
};

export const InstituteGuidelinesPage: React.FC = () => {
  const [guidelinesInfo, setGuidelinesInfo] = useState<OfficialIdeaPptInfo>({ available: false });
  const [pageContent, setPageContent] = useState<GuidelinesPageContent>(DEFAULT_GUIDELINES_CONTENT);

  useEffect(() => {
    void fetchOfficialGuidelinesInfo()
      .then((info) => setGuidelinesInfo(info))
      .catch(() => setGuidelinesInfo({ available: false }));
    void fetchSiteContent<GuidelinesPageContent>('GUIDELINES_PAGE')
      .then((res) => {
        if (res.found && res.content) {
          setPageContent(res.content);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <section
      id="guidelines-institutes"
      className="pt-8 pb-14 lg:pt-10 lg:pb-16 bg-[#F4EFE6] text-[#171412] min-h-[75vh]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
              Guidelines &bull; For Institutes / Universities
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#171412] mt-2 tracking-tight">
              {pageContent.title}
            </h1>
            <p className="text-[#635B52] mt-3 text-base leading-relaxed">
              {pageContent.subtitle}
            </p>
          </div>

          {guidelinesInfo.available ? (
            <a
              href={apiUrl('/api/public/guidelines/download')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold transition-colors shadow-xs self-start lg:self-auto"
            >
              <FileText className="w-4 h-4" />
              Open Official Guidelines PDF
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          ) : (
            <span className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#EFE9DE] border border-[#DFD7C8] text-[#8C8275] text-xs font-semibold self-start lg:self-auto">
              <FileText className="w-4 h-4" />
              Guidelines PDF Coming Soon
            </span>
          )}
        </div>

        {/* 2-Column Editorial Layout */}
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left: Unified Rulebook */}
          <div className="lg:col-span-7 paper-card rounded-3xl divide-y divide-[#EFE9DE] overflow-hidden">
            {pageContent.sections.map((guide, gIdx) => (
              <div key={guide.id} className="p-6 sm:p-7 space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] text-[#E85D3F] flex items-center justify-center shrink-0 font-mono-code text-xs font-bold">
                    0{gIdx + 1}
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-[#171412] text-lg">
                      {guide.title}
                    </h2>
                    <p className="text-xs text-[#635B52] mt-0.5">{guide.description}</p>
                  </div>
                </div>

                <ul className="space-y-2.5 pl-0 sm:pl-12">
                  {guide.checkpoints.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-[#635B52]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#2A6F5B] shrink-0 mt-2" />
                      <span className="leading-relaxed">{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Right: Sticky Compliance Summary & Document Card */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
            <div className="rounded-3xl bg-[#171412] text-[#F9F6F0] p-6 sm:p-7 space-y-6 shadow-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-[#E85D3F]" />
                  <h3 className="font-display font-bold text-base text-[#FFFDF9]">
                    Compliance at a Glance
                  </h3>
                </div>
                <span className="font-mono-code text-[10px] text-[#7AD3B5] bg-[#1F1C19] border border-[#2C2622] px-2.5 py-1 rounded-full">
                  {pageContent.normsBadge}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {pageContent.quickStats.map((st) => (
                  <div
                    key={st.label}
                    className="rounded-2xl bg-[#1F1C19] border border-[#2C2622] p-3.5"
                  >
                    <div className="font-display font-bold text-base text-[#FFFDF9]">
                      {st.value}
                    </div>
                    <div className="text-[11px] text-[#A39A8E] mt-0.5">{st.label}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 pt-2 border-t border-[#2C2622]">
                <a
                  href="#guidelines-ppt"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold transition-colors"
                >
                  <BookOpen className="w-4 h-4" />
                  Go to Idea PPT Format
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
                <a
                  href="#spoc"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#2C2622] hover:bg-[#3A332E] text-[#F9F6F0] text-xs font-semibold transition-colors"
                >
                  Verify Roster with SPOC
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
