import React from 'react';
import { Award } from 'lucide-react';
import { PREVIOUS_EDITIONS } from '../data/hackathonData';

export const PastEditionsPage: React.FC = () => {
  return (
    <section
      id="past-editions"
      className="pt-8 pb-14 lg:pt-10 lg:pb-16 bg-[#F4EFE6] text-[#171412] min-h-[75vh]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
              About &bull; Past Editions
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#171412] mt-2 tracking-tight">
              Previous Editions &amp; Achievements
            </h1>
            <p className="text-[#635B52] mt-3 text-base leading-relaxed">
              A proven institutional track record of mentoring student teams and producing Smart
              India Hackathon national winners across Software and Hardware tracks.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 font-mono-code text-xs font-semibold text-[#9A5212] bg-[#FDF4E7] border border-[#F0D3B4] px-3.5 py-1.5 rounded-full self-start lg:self-auto">
            <Award className="w-3.5 h-3.5" />
            15 National SIH Wins
          </span>
        </div>

        {/* High-Contrast Obsidian Archive Grid */}
        <div className="rounded-3xl bg-[#171412] text-[#F9F6F0] p-6 sm:p-8 shadow-md">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PREVIOUS_EDITIONS.map((ed) => (
              <div
                key={ed.year}
                className="rounded-2xl bg-[#1F1C19] border border-[#2C2622] p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="font-display font-bold text-3xl text-[#E85D3F]">
                      {ed.year}
                    </span>
                    <span className="font-mono-code text-[11px] font-semibold text-[#D8D0C5] bg-[#2C2622] px-3 py-1 rounded-full">
                      {ed.editionName}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 py-4 border-y border-[#2C2622] text-center">
                    <div>
                      <div className="text-xs font-bold text-[#FFFDF9]">{ed.participants}</div>
                      <div className="text-[10px] text-[#A39A8E] mt-0.5">Builders</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#9AB8FF]">
                        {ed.teamsSelectedForSIH} Teams
                      </div>
                      <div className="text-[10px] text-[#A39A8E] mt-0.5">SIH Shortlist</div>
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#7AD3B5]">
                        {ed.nationalWinners} Wins
                      </div>
                      <div className="text-[10px] text-[#A39A8E] mt-0.5">SIH Finale</div>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[#D8D0C5] mt-4 leading-relaxed">{ed.highlight}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
