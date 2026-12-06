import React, { useMemo, useState } from 'react';
import {
  Building,
  CheckCircle2,
  Code2,
  Cpu,
  Filter,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { HACKATHON_THEMES, PROBLEM_STATEMENTS } from '../data/hackathonData';
import { ProblemCategory, ProblemStatement } from '../types/hackathon';

interface ProblemStatementsSectionProps {
  themeFilter: string;
  onThemeFilterChange: (themeId: string) => void;
}

export const ProblemStatementsSection: React.FC<ProblemStatementsSectionProps> = ({
  themeFilter,
  onThemeFilterChange,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ProblemCategory>('All');
  const [activeProblem, setActiveProblem] = useState<ProblemStatement | null>(null);

  const filteredProblems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PROBLEM_STATEMENTS.filter((ps) => {
      const matchesCategory = categoryFilter === 'All' || ps.category === categoryFilter;
      const matchesTheme = themeFilter === 'All' || ps.themeId === themeFilter;
      const matchesQuery =
        !q ||
        ps.code.toLowerCase().includes(q) ||
        ps.title.toLowerCase().includes(q) ||
        ps.organization.toLowerCase().includes(q) ||
        ps.summary.toLowerCase().includes(q);
      return matchesCategory && matchesTheme && matchesQuery;
    });
  }, [searchQuery, categoryFilter, themeFilter]);

  return (
    <section
      id="problems"
      className="py-16 lg:py-24 bg-[#F9F6F0] text-[#171412] min-h-[75vh]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <span className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B20]">
              04 / Problem Statements
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#171412] mt-2 tracking-tight">
              TRINITY HACK 2026 Problem Statements
            </h1>
            <p className="text-[#635B52] mt-3 text-base leading-relaxed">
              Browse the complete list of Software and Hardware challenges aligned with Smart India
              Hackathon 2026. Click any row&apos;s details button to inspect technical requirements
              and evaluation rubrics.
            </p>
          </div>
          <div className="font-mono-code text-xs font-semibold text-[#635B52] bg-[#FFFDF9] border border-[#E4DDD0] px-4 py-2 rounded-full self-start lg:self-auto">
            Showing <span className="text-[#E85D3F] font-bold">{filteredProblems.length}</span> of{' '}
            {PROBLEM_STATEMENTS.length} Challenges
          </div>
        </div>

        {/* Search & Filters Bar */}
        <div className="paper-card rounded-2xl p-3.5 mb-6 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by PS code (e.g., TH-SW-01), title, or organization..."
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
            />
          </div>

          {/* Category Pills */}
          <div className="flex items-center gap-1 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl shrink-0">
            {(['All', 'Software', 'Hardware'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                    : 'text-[#635B52] hover:text-[#171412]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Theme Select */}
          <div className="relative shrink-0">
            <Filter className="w-3.5 h-3.5 text-[#8C8275] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={themeFilter}
              onChange={(e) => onThemeFilterChange(e.target.value)}
              aria-label="Filter by theme"
              className="pl-8 pr-8 py-2.5 text-xs font-semibold text-[#171412] bg-[#FAF7F2] border border-[#E4DDD0] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F] cursor-pointer"
            >
              <option value="All">All Themes</option>
              {HACKATHON_THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Structured Problem Statements Table */}
        {filteredProblems.length === 0 ? (
          <div className="paper-card rounded-2xl p-12 text-center">
            <p className="text-[#635B52] font-medium">
              No problem statements match your current filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('All');
                onThemeFilterChange('All');
              }}
              className="mt-3 text-sm font-semibold text-[#E85D3F] hover:text-[#B83B20] cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="paper-card rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-205">
                <thead>
                  <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                    <th className="py-3.5 px-4 w-14">S.No</th>
                    <th className="py-3.5 px-4 w-32">PS Code</th>
                    <th className="py-3.5 px-4">Problem Statement &amp; Organization</th>
                    <th className="py-3.5 px-4 w-32">Category</th>
                    <th className="py-3.5 px-4 w-44">Theme</th>
                    <th className="py-3.5 px-4 w-36">Complexity</th>
                    <th className="py-3.5 px-4 w-32 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DE] text-sm">
                  {filteredProblems.map((ps, index) => (
                    <tr
                      key={ps.id}
                      className="hover:bg-[#FAF7F2] transition-colors group"
                    >
                      <td className="py-4 px-4 font-mono-code text-xs font-semibold text-[#8C8275] align-top">
                        {String(index + 1).padStart(2, '0')}
                      </td>
                      <td className="py-4 px-4 align-top">
                        <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] px-2.5 py-1 rounded-md border border-[#F3D2C9] inline-block">
                          {ps.code}
                        </span>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <div className="font-display font-bold text-[#171412] group-hover:text-[#E85D3F] transition-colors leading-snug">
                          {ps.title}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-[#8C8275] mt-1">
                          <Building className="w-3.5 h-3.5 shrink-0" />
                          <span>{ps.organization}</span>
                        </div>
                        <p className="text-xs text-[#635B52] mt-1.5 leading-relaxed line-clamp-2">
                          {ps.summary}
                        </p>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                            ps.category === 'Software'
                              ? 'bg-[#EBF0FA] text-[#1E4193] border-[#D4DFEE]'
                              : 'bg-[#FDF4E7] text-[#9A5212] border-[#F0D3B4]'
                          }`}
                        >
                          {ps.category === 'Software' ? (
                            <Code2 className="w-3 h-3" />
                          ) : (
                            <Cpu className="w-3 h-3" />
                          )}
                          {ps.category}
                        </span>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <span className="text-xs font-semibold text-[#2A6F5B]">
                          {ps.theme}
                        </span>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <span className="font-mono-code text-[11px] font-medium text-[#635B52] bg-[#F4EFE6] border border-[#E4DDD0] px-2.5 py-1 rounded-full inline-block">
                          {ps.complexity}
                        </span>
                      </td>
                      <td className="py-4 px-4 align-top text-right">
                        <button
                          type="button"
                          onClick={() => setActiveProblem(ps)}
                          className="text-xs font-semibold text-[#FFFDF9] px-3.5 py-1.5 rounded-full bg-[#171412] hover:bg-[#E85D3F] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          View &rarr;
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Problem Statement Detail Modal */}
      {activeProblem && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ps-modal-title"
          onClick={() => setActiveProblem(null)}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#DFD7C8] p-6 sm:p-8 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2.5 py-1 rounded-md">
                    {activeProblem.code}
                  </span>
                  <span className="text-xs font-semibold text-[#635B52] bg-[#F4EFE6] border border-[#E4DDD0] px-2.5 py-1 rounded-md">
                    {activeProblem.category} &bull; {activeProblem.theme}
                  </span>
                </div>
                <h3
                  id="ps-modal-title"
                  className="font-display text-xl sm:text-2xl font-bold text-[#171412] leading-snug"
                >
                  {activeProblem.title}
                </h3>
                <p className="text-xs font-medium text-[#635B52] mt-1">
                  Sponsored by {activeProblem.organization} &bull; Team Size:{' '}
                  {activeProblem.teamSize}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveProblem(null)}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#F4EFE6] cursor-pointer"
                aria-label="Close problem details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-sm text-[#635B52]">
              <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-4">
                <h4 className="font-display font-bold text-[#171412] mb-1">Background</h4>
                <p className="leading-relaxed">{activeProblem.background}</p>
              </div>

              <div className="rounded-2xl bg-[#E9F3EF] border border-[#CBE2D8] p-4">
                <h4 className="font-display font-bold text-[#215747] mb-1 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#2A6F5B]" />
                  Expected Solution
                </h4>
                <p className="leading-relaxed text-[#1F5444]">{activeProblem.expectedSolution}</p>
              </div>

              <div>
                <h4 className="font-display font-bold text-[#171412] mb-2">
                  Suggested Tech Stack &amp; Tools
                </h4>
                <div className="flex flex-wrap gap-2">
                  {activeProblem.techStackSuggestions.map((t) => (
                    <span
                      key={t}
                      className="font-mono-code text-xs font-medium bg-[#F4EFE6] text-[#171412] px-3 py-1 rounded-lg border border-[#E4DDD0]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="font-display font-bold text-[#171412] mb-2">Evaluation Weightage</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeProblem.evaluationWeightage.map((ev) => (
                    <div
                      key={ev.criteria}
                      className="flex items-center justify-between rounded-xl border border-[#E4DDD0] px-3.5 py-2.5 bg-[#FAF7F2]"
                    >
                      <span className="text-xs font-medium text-[#171412] flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#2A6F5B] shrink-0" />
                        {ev.criteria}
                      </span>
                      <span className="font-mono-code text-xs font-bold text-[#E85D3F]">
                        {ev.weight}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#EFE9DE] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveProblem(null)}
                className="px-4 py-2 rounded-full text-xs font-semibold text-[#635B52] hover:bg-[#F4EFE6] cursor-pointer"
              >
                Close
              </button>
              <a
                href="/docs/SIH-2026-Idea-Presentation-Template.pptx"
                target="_blank"
                rel="noopener noreferrer"
                download="SIH-2026-Idea-Presentation-Template.pptx"
                onClick={() => setActiveProblem(null)}
                className="px-5 py-2.5 rounded-full text-xs font-semibold bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9]"
              >
                Download Idea PPT &rarr;
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
