import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Presentation,
} from 'lucide-react';
import { PPT_SLIDE_SPECS } from '../data/hackathonData';
import {
  apiUrl,
  fetchOfficialIdeaPptInfo,
  fetchSiteContent,
  IdeaPptPageContent,
  OfficialIdeaPptInfo,
} from '../lib/api';

const DEFAULT_IDEA_PPT_CONTENT: IdeaPptPageContent = {
  title: 'Official Idea Presentation (PPT) Studio',
  subtitle:
    'Preview the mandatory 6-slide presentation format and download the official PowerPoint template for Round 1 screening.',
  templateBadge: 'TRINITY HACK 2026 • Official Template',
  slides: PPT_SLIDE_SPECS,
  rules: [
    { title: 'Max 6 Slides', desc: 'Keep your deck concise within the 6-slide presentation structure.' },
    {
      title: 'PDF Format ≤ 3 MB',
      desc: 'Export as PDF (max 3 MB) before uploading to the TRINITY HACK Student Dashboard.',
    },
    {
      title: 'PS ID on Slide 01',
      desc: 'Clearly display your Problem Statement ID (e.g., TH2K26-PS-001).',
    },
  ],
};

export const IdeaPptPage: React.FC = () => {
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [ideaPptInfo, setIdeaPptInfo] = useState<OfficialIdeaPptInfo>({ available: false });
  const [pageContent, setPageContent] = useState<IdeaPptPageContent>(DEFAULT_IDEA_PPT_CONTENT);
  const slides = pageContent.slides.length > 0 ? pageContent.slides : DEFAULT_IDEA_PPT_CONTENT.slides;
  const activeSlide = slides[activeSlideIdx] ?? slides[0];

  useEffect(() => {
    void fetchOfficialIdeaPptInfo()
      .then((info) => setIdeaPptInfo(info))
      .catch(() => setIdeaPptInfo({ available: false }));
    void fetchSiteContent<IdeaPptPageContent>('IDEA_PPT_PAGE')
      .then((res) => {
        if (res.found && res.content) {
          setPageContent(res.content);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <section
      id="guidelines-ppt"
      className="pt-8 pb-14 lg:pt-10 lg:pb-16 bg-[#F9F6F0] text-[#171412] min-h-[75vh]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
              Guidelines &bull; Idea PPT
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#171412] mt-2 tracking-tight">
              {pageContent.title}
            </h1>
            <p className="text-[#635B52] mt-3 text-base leading-relaxed">
              {pageContent.subtitle}
            </p>
          </div>

          {ideaPptInfo.available ? (
            <a
              href={apiUrl('/api/public/idea-ppt/download')}
              download={ideaPptInfo.filename || 'Official-Idea-Presentation.pptx'}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold transition-colors shadow-xs self-start lg:self-auto"
            >
              <Download className="w-4 h-4" />
              Download Official Idea PPT (.PPTX)
            </a>
          ) : (
            <span className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#F4EFE6] border border-[#E4DDD0] text-[#8C8275] text-xs font-semibold self-start lg:self-auto">
              <Download className="w-4 h-4" />
              Official PPTX Coming Soon
            </span>
          )}
        </div>

        {/* Presentation Studio Viewer */}
        <div className="paper-card rounded-3xl p-5 sm:p-7 grid lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: 6 Slide Tabs */}
          <div className="lg:col-span-4 space-y-2">
            <div className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#8C8275] px-1 mb-2">
              Slide Outline (01 &ndash; 06)
            </div>
            {slides.map((slide, idx) => {
              const isActive = idx === activeSlideIdx;
              return (
                <button
                  key={slide.slideNumber}
                  type="button"
                  onClick={() => setActiveSlideIdx(idx)}
                  className={`w-full text-left rounded-xl px-4 py-3 border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isActive
                      ? 'bg-[#FCEEE9] border-[#E85D3F] text-[#171412]'
                      : 'bg-[#FAF7F2] border-[#E4DDD0] hover:border-[#CFC5B4] text-[#635B52]'
                  }`}
                >
                  <div className="min-w-0">
                    <span
                      className={`font-mono-code text-[10px] font-bold block ${
                        isActive ? 'text-[#B83B20]' : 'text-[#8C8275]'
                      }`}
                    >
                      {slide.slideNumber}
                    </span>
                    <span className="font-display font-bold text-xs text-[#171412] truncate block mt-0.5">
                      {slide.title}
                    </span>
                  </div>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isActive ? 'bg-[#E85D3F]' : 'bg-[#D8D0C5]'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Right: 16:9 Obsidian Slide Canvas */}
          <div className="lg:col-span-8 flex flex-col justify-between gap-4">
            <div className="rounded-2xl bg-[#171412] text-[#F9F6F0] p-7 sm:p-10 flex-1 min-h-72 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between">
                <span className="font-mono-code text-xs font-semibold text-[#F5BD6E] uppercase tracking-wider">
                  {activeSlide.slideNumber} / {String(slides.length).padStart(2, '0')}
                </span>
                <span className="font-mono-code text-[11px] text-[#A39A8E]">
                  {pageContent.templateBadge}
                </span>
              </div>

              <div className="my-6 max-w-xl">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FFFDF9] leading-tight">
                  {activeSlide.title}
                </h2>
                <p className="text-sm sm:text-base text-[#D8D0C5] mt-3 leading-relaxed">
                  {activeSlide.purpose}
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 pt-4 border-t border-[#2C2622]">
                <div className="flex items-center gap-1.5 flex-1 max-w-xs">
                  {slides.map((s, idx) => (
                    <div
                      key={s.slideNumber}
                      className={`h-1.5 flex-1 rounded-full transition-colors ${
                        idx === activeSlideIdx ? 'bg-[#E85D3F]' : 'bg-[#2C2622]'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={activeSlideIdx === 0}
                    onClick={() => setActiveSlideIdx((i) => Math.max(0, i - 1))}
                    className="p-2 rounded-lg bg-[#2C2622] text-[#F9F6F0] disabled:opacity-40 hover:bg-[#3A332E] cursor-pointer disabled:cursor-not-allowed"
                    aria-label="Previous slide"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={activeSlideIdx >= slides.length - 1}
                    onClick={() =>
                      setActiveSlideIdx((i) => Math.min(slides.length - 1, i + 1))
                    }
                    className="p-2 rounded-lg bg-[#2C2622] text-[#F9F6F0] disabled:opacity-40 hover:bg-[#3A332E] cursor-pointer disabled:cursor-not-allowed"
                    aria-label="Next slide"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* 3-Column Formatting Rules Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {pageContent.rules.map((rule) => (
                <div
                  key={rule.title}
                  className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#171412]">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#2A6F5B]" />
                    {rule.title}
                  </div>
                  <p className="text-[11px] text-[#635B52] mt-1 leading-relaxed">{rule.desc}</p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end">
              <a
                href="#guidelines-institutes"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B83B20] hover:text-[#E85D3F]"
              >
                <Presentation className="w-3.5 h-3.5" />
                View Institute &amp; University Rules &rarr;
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
