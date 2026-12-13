import React from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { PROCESS_FLOW } from '../data/hackathonData';

const RUBRIC_ITEMS = [
  { criterion: 'Problem Understanding', marks: 15, desc: 'Clarity of need, users, context & operational gap' },
  { criterion: 'Innovation & Originality', marks: 20, desc: 'Novelty, differentiation & distinct competitive value' },
  { criterion: 'Technical Feasibility', marks: 20, desc: 'Sound architecture, viable tech stack & buildable in finale' },
  { criterion: 'Real-World Impact', marks: 15, desc: 'Benefit, reach, scalability & long-term sustainability' },
  { criterion: 'Implementation Strategy', marks: 15, desc: 'Realistic timeline, resource clarity & risk mitigation' },
  { criterion: 'Presentation & Q&A', marks: 15, desc: 'Clear delivery, 7+3 min time discipline & informed answers' },
];

export const ProcessFlowPage: React.FC = () => {
  return (
    <section
      id="process-flow"
      className="pt-8 pb-14 lg:pt-10 lg:pb-16 bg-[#F4EFE6] text-[#171412] min-h-[75vh]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Page Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
              About &bull; Process Flow
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#171412] mt-2 tracking-tight">
              Event Concept &amp; Complete 5-Stage Journey
            </h1>
            <p className="text-[#635B52] mt-3 text-base leading-relaxed">
              Each stage produces a defined milestone deliverable that feeds directly into the next
              phase—from Launch on 26 December 2026 to the 24-Hour Offline Grand Finale &amp; Tech Fest in Late January 2027.
            </p>
          </div>
          <span className="font-mono-code text-xs font-semibold text-[#215747] bg-[#E9F3EF] border border-[#CBE2D8] px-3.5 py-1.5 rounded-full self-start lg:self-auto">
            100&ndash;150 Teams &rarr; Top 20 Finale
          </span>
        </div>

        {/* Unified 5-Stage Container */}
        <div className="paper-card rounded-3xl p-6 sm:p-8">
          <div className="grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-[#EFE9DE]">
            {PROCESS_FLOW.map((item) => (
              <div
                key={item.step}
                className="py-5 md:py-0 md:px-5 first:pt-0 first:md:pl-0 last:pb-0 last:md:pr-0 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#E85D3F] text-[#FFFDF9] font-display font-bold text-sm">
                      0{item.step}
                    </span>
                    <span className="text-[10px] font-mono-code font-medium text-[#8C8275]">
                      {item.timeframe}
                    </span>
                  </div>
                  <h2 className="font-display font-bold text-[#171412] text-base leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-xs text-[#635B52] mt-2 leading-relaxed">{item.description}</p>
                </div>

                <div className="mt-5 pt-3 border-t border-[#F4EFE6] flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2A6F5B] shrink-0 mt-0.5" />
                  <span className="text-[11px] font-semibold text-[#171412]">
                    {item.deliverable}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 100-Mark Evaluation Rubric */}
        <div className="rounded-3xl bg-[#171412] text-[#F9F6F0] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#2C2622]">
            <div>
              <h2 className="font-display font-bold text-xl text-[#FFFDF9]">
                Standardized 6-Criterion Jury Rubric (100 Marks)
              </h2>
              <p className="text-xs text-[#A39A8E] mt-0.5">
                Applied across all 3 parallel panels with statistical moderation to select Top 20.
              </p>
            </div>
            <span className="font-mono-code text-xs font-bold text-[#F5BD6E] bg-[#2C2622] px-3 py-1 rounded-full self-start sm:self-auto">
              7 Min Pitch + 3 Min Q&amp;A
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {RUBRIC_ITEMS.map((r) => (
              <div
                key={r.criterion}
                className="rounded-2xl bg-[#1F1C19] border border-[#2C2622] p-4 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-sm text-[#FFFDF9]">
                    {r.criterion}
                  </span>
                  <span className="font-mono-code text-xs font-bold text-[#E85D3F]">
                    {r.marks} Marks
                  </span>
                </div>
                <p className="text-xs text-[#A39A8E] mt-2 leading-relaxed">{r.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Next Step CTA */}
        <div className="paper-card rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display font-bold text-[#171412] text-base">
              Ready for Stage 01: Launch on 26 December 2026?
            </h3>
            <p className="text-xs text-[#635B52] mt-0.5">
              Review registration rules (3&ndash;6 members) or browse domain problem statements.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href="#guidelines-institutes"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FFFDF9] border border-[#DFD7C8] hover:bg-[#FAF7F2] text-[#171412] text-xs font-semibold transition-colors"
            >
              Institute Guidelines
            </a>
            <a
              href="#problems"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold transition-colors"
            >
              Browse Problems
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
