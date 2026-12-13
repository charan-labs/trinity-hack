import React from 'react';
import { ArrowRight, Calendar, CheckCircle2, GitBranch, Layers, Rocket } from 'lucide-react';
import { IMPLEMENTATION_MILESTONES } from '../data/hackathonData';

const statusBadgeStyles: Record<string, string> = {
  Completed: 'bg-[#E9F3EF] text-[#215747] border-[#CBE2D8]',
  Active: 'bg-[#E85D3F] text-[#FFFDF9] border-[#E85D3F]',
  Upcoming: 'bg-[#F4EFE6] text-[#635B52] border-[#E4DDD0]',
};

const phaseActions: Record<string, { label: string; href: string }> = {
  'Phase 01': { label: 'Open Idea PPT', href: '#guidelines-ppt' },
  'Phase 02': { label: 'Browse Problems', href: '#problems' },
  'Phase 03': { label: 'Know Your SPOC', href: '#spoc' },
};

export const ImplementationSection: React.FC = () => {
  return (
    <section
      id="implementation"
      className="pt-8 pb-14 lg:pt-10 lg:pb-16 bg-[#F9F6F0] text-[#171412] min-h-[75vh]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header + Window Summary */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
              Project Implementation &bull; Roadmap
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#171412] mt-2 tracking-tight">
              Development Guidelines &amp; Implementation Roadmap
            </h1>
            <p className="text-[#635B52] mt-3 text-base leading-relaxed">
              Structured engineering milestones taking your team from architecture freeze to a
              production-ready Smart India Hackathon 2026 prototype.
            </p>
          </div>

          <div className="paper-card rounded-2xl px-4 py-3 flex items-center gap-3 self-start lg:self-auto">
            <div className="w-8 h-8 rounded-lg bg-[#FCEEE9] border border-[#F3D2C9] text-[#E85D3F] flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <div className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#8C8275]">
                Sprint Window
              </div>
              <div className="text-xs font-bold text-[#171412]">Dec 26, 2026 &ndash; Late Jan 2027</div>
            </div>
          </div>
        </div>

        {/* Horizontal Phase Progress Indicator */}
        <div className="paper-card rounded-2xl p-4 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {IMPLEMENTATION_MILESTONES.map((ms, idx) => {
              const isActive = ms.status === 'Active';
              return (
                <div key={ms.phase} className="flex items-center gap-3">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center font-mono-code text-xs font-bold shrink-0 ${
                      isActive
                        ? 'bg-[#E85D3F] text-[#FFFDF9]'
                        : 'bg-[#F4EFE6] border border-[#E4DDD0] text-[#635B52]'
                    }`}
                  >
                    0{idx + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#171412] truncate">{ms.phase}</span>
                      <span className="font-mono-code text-[10px] text-[#8C8275] shrink-0">
                        {ms.status}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#EFE9DE] mt-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isActive ? 'w-2/3 bg-[#E85D3F]' : 'w-0 bg-[#2A6F5B]'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Wide Horizontal Editorial Phase Rows */}
        <div className="space-y-5">
          {IMPLEMENTATION_MILESTONES.map((ms, idx) => {
            const isActive = ms.status === 'Active';
            const action = phaseActions[ms.phase] || { label: 'View Guidelines', href: '#guidelines-institutes' };

            return (
              <div
                key={ms.phase}
                className="paper-card paper-card-hover rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12"
              >
                {/* Left Phase Identity Block */}
                <div
                  className={`lg:col-span-4 p-6 sm:p-7 flex flex-col justify-between ${
                    isActive
                      ? 'bg-[#171412] text-[#F9F6F0]'
                      : 'bg-[#FAF7F2] text-[#171412] border-b lg:border-b-0 lg:border-r border-[#EFE9DE]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className="inline-flex items-center gap-2 font-mono-code text-xs font-bold">
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                            isActive
                              ? 'bg-[#2C2622] text-[#E85D3F]'
                              : 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#E85D3F]'
                          }`}
                        >
                          {idx === 0 && <Layers className="w-4 h-4" />}
                          {idx === 1 && <GitBranch className="w-4 h-4" />}
                          {idx === 2 && <Rocket className="w-4 h-4" />}
                        </span>
                        {ms.phase}
                      </span>
                      <span
                        className={`font-mono-code text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                          statusBadgeStyles[ms.status]
                        }`}
                      >
                        {ms.status}
                      </span>
                    </div>

                    <h2
                      className={`font-display font-bold text-xl leading-snug ${
                        isActive ? 'text-[#FFFDF9]' : 'text-[#171412]'
                      }`}
                    >
                      {ms.title}
                    </h2>
                  </div>

                  <p
                    className={`font-mono-code text-xs mt-4 ${
                      isActive ? 'text-[#F5BD6E]' : 'text-[#B83B20]'
                    }`}
                  >
                    {ms.timeline}
                  </p>
                </div>

                {/* Middle Guidelines Checklist */}
                <div className="lg:col-span-5 p-6 sm:p-7 flex flex-col justify-center border-b lg:border-b-0 lg:border-r border-[#EFE9DE]">
                  <div className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#8C8275] mb-3">
                    Engineering Guidelines
                  </div>
                  <ul className="space-y-2.5">
                    {ms.guidelines.map((g, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-[#635B52]">
                        <CheckCircle2 className="w-4 h-4 text-[#2A6F5B] shrink-0 mt-0.5" />
                        <span className="leading-relaxed">{g}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Right Deliverables & CTA */}
                <div className="lg:col-span-3 p-6 sm:p-7 flex flex-col justify-between bg-[#FFFDF9]">
                  <div>
                    <div className="font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#8C8275] mb-3">
                      Required Deliverables
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ms.deliverables.map((del) => (
                        <span
                          key={del}
                          className="text-xs font-semibold text-[#171412] bg-[#F4EFE6] border border-[#E4DDD0] px-2.5 py-1 rounded-lg"
                        >
                          {del}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#EFE9DE]">
                    <a
                      href={action.href}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B83B20] hover:text-[#E85D3F] transition-colors"
                    >
                      {action.label}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
