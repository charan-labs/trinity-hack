import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Building,
  ChevronLeft,
  ChevronRight,
  Code2,
  Cpu,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  fetchPublicProblemStatements,
  ProblemStatementCategory,
  ProblemStatementRecord,
} from '../lib/api';
import { CustomSelect } from './CustomSelect';

interface ProblemStatementsSectionProps {
  themeFilter: string;
  onThemeFilterChange: (themeId: string) => void;
}

export const ProblemStatementsSection: React.FC<ProblemStatementsSectionProps> = ({
  themeFilter,
  onThemeFilterChange,
}) => {
  const [problems, setProblems] = useState<ProblemStatementRecord[]>([]);
  const [domains, setDomains] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ProblemStatementCategory>('All');
  const [sortBy, setSortBy] = useState('psId:desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [activeProblem, setActiveProblem] = useState<ProblemStatementRecord | null>(null);
  const listTopRef = useRef<HTMLDivElement>(null);

  const scrollToListTop = () => {
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const loadPublishedProblems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPublicProblemStatements();
      setProblems(data.items);
      setDomains(data.domains);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load problem statements.';
      if (msg.toLowerCase().includes('not found')) {
        setProblems([]);
        setDomains([]);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPublishedProblems();
  }, [loadPublishedProblems]);

  useEffect(() => {
    if (!activeProblem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveProblem(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProblem]);

  const effectiveDomainFilter = useMemo(() => {
    if (themeFilter === 'All') return 'All';
    if (domains.includes(themeFilter)) return themeFilter;
    return 'All';
  }, [themeFilter, domains]);

  const filteredProblems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return problems
      .filter((ps) => {
        const matchesCategory = categoryFilter === 'All' || ps.category === categoryFilter;
        const matchesDomain =
          effectiveDomainFilter === 'All' || ps.domain === effectiveDomainFilter;
        const matchesQuery =
          !q ||
          ps.psId.toLowerCase().includes(q) ||
          ps.title.toLowerCase().includes(q) ||
          ps.organization.toLowerCase().includes(q) ||
          ps.domain.toLowerCase().includes(q) ||
          ps.description.toLowerCase().includes(q);
        return matchesCategory && matchesDomain && matchesQuery;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'title:asc':
            return a.title.localeCompare(b.title);
          case 'domain:asc':
            return a.domain.localeCompare(b.domain) || a.psId.localeCompare(b.psId, undefined, { numeric: true });
          case 'updatedAt:desc':
            return b.updatedAt.localeCompare(a.updatedAt);
          case 'createdAt:desc':
            return b.createdAt.localeCompare(a.createdAt);
          case 'psId:asc':
            return a.psId.localeCompare(b.psId, undefined, { numeric: true });
          case 'psId:desc':
          default:
            return b.psId.localeCompare(a.psId, undefined, { numeric: true });
        }
      });
  }, [problems, searchQuery, categoryFilter, effectiveDomainFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProblems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedProblems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredProblems.slice(start, start + pageSize);
  }, [filteredProblems, safePage, pageSize]);

  return (
    <section
      id="problems"
      className="pt-8 pb-14 lg:pt-10 lg:pb-16 bg-[#F9F6F0] text-[#171412] min-h-[75vh]"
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
              Browse published Software, Hardware, and Interdisciplinary challenges managed live by
              the TRINITY HACK organizing committee. Click any row&apos;s details button to inspect
              full requirements and reference documents.
            </p>
          </div>
          <div className="font-mono-code text-xs font-semibold text-[#635B52] bg-[#FFFDF9] border border-[#E4DDD0] px-4 py-2 rounded-full self-start lg:self-auto">
            Showing <span className="text-[#E85D3F] font-bold">{filteredProblems.length}</span> of{' '}
            {problems.length} Published Challenges
          </div>
        </div>

        {/* Search & Filters Bar */}
        <div
          ref={listTopRef}
          className="paper-card rounded-2xl p-3.5 mb-6 flex flex-wrap gap-3 items-center scroll-mt-24"
        >
          <div className="relative flex-1 min-w-52">
            <Search className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search PS ID, title, or domain..."
              className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:border-[#E85D3F]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <CustomSelect
                compact
                ariaLabel="Filter by category"
                value={categoryFilter}
                onChange={(val) => {
                  setCategoryFilter(val as 'All' | ProblemStatementCategory);
                  setPage(1);
                }}
                options={[
                  { value: 'All', label: 'All Categories' },
                  { value: 'Software', label: 'Software' },
                  { value: 'Hardware', label: 'Hardware' },
                  { value: 'Interdisciplinary', label: 'Interdisciplinary' },
                ]}
              />
            </div>

            <div className="w-44">
              <CustomSelect
                compact
                ariaLabel="Filter by domain"
                value={effectiveDomainFilter}
                onChange={(val) => {
                  onThemeFilterChange(val);
                  setPage(1);
                }}
                options={[
                  { value: 'All', label: 'All Domains' },
                  ...domains.map((dom) => ({ value: dom, label: dom })),
                ]}
              />
            </div>

            <div className="w-44">
              <CustomSelect
                compact
                ariaLabel="Sort problem statements"
                value={sortBy}
                onChange={(val) => {
                  setSortBy(val);
                  setPage(1);
                }}
                options={[
                  { value: 'psId:desc', label: 'PS ID (Z-A)' },
                  { value: 'psId:asc', label: 'PS ID (A-Z)' },
                  { value: 'title:asc', label: 'Title (A-Z)' },
                  { value: 'domain:asc', label: 'Domain (A-Z)' },
                  { value: 'updatedAt:desc', label: 'Recently Updated' },
                  { value: 'createdAt:desc', label: 'Newest Created' },
                ]}
              />
            </div>

            <div className="w-32">
              <CustomSelect
                compact
                ariaLabel="Rows per page"
                value={String(pageSize)}
                onChange={(val) => {
                  setPageSize(Number(val));
                  setPage(1);
                }}
                options={[
                  { value: '10', label: '10 / page' },
                  { value: '20', label: '20 / page' },
                  { value: '50', label: '50 / page' },
                  { value: '100', label: '100 / page' },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Content States */}
        {loading ? (
          <div className="paper-card rounded-2xl p-12 text-center text-sm text-[#635B52] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#E85D3F]" />
            Loading published problem statements...
          </div>
        ) : error ? (
          <div className="paper-card rounded-2xl p-12 text-center space-y-3">
            <p className="text-sm font-medium text-[#B83B20]">{error}</p>
            <button
              type="button"
              onClick={() => void loadPublishedProblems()}
              className="px-4 py-2 rounded-full bg-[#171412] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : filteredProblems.length === 0 ? (
          <div className="paper-card rounded-2xl p-12 text-center space-y-2">
            {problems.length === 0 ? (
              <>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FCEEE9] border border-[#F3D2C9] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#B83B20]">
                  Coming Soon
                </span>
                <h2 className="font-display text-xl font-bold text-[#171412] pt-1">
                  Problem Statements Releasing Soon
                </h2>
                <p className="text-sm text-[#635B52] max-w-md mx-auto">
                  Official problem statements are being finalized and will be published here soon.
                  Check back shortly!
                </p>
              </>
            ) : (
              <>
                <p className="text-[#635B52] font-medium">
                  No published problem statements match your current filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('All');
                    onThemeFilterChange('All');
                  }}
                  className="mt-2 text-sm font-semibold text-[#E85D3F] hover:text-[#B83B20] cursor-pointer"
                >
                  Reset Filters
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="paper-card rounded-2xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-205">
                <thead>
                  <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                    <th className="py-3.5 px-4 w-14">S.No</th>
                    <th className="py-3.5 px-4 w-36">PS ID</th>
                    <th className="py-3.5 px-4">Problem Statement</th>
                    <th className="py-3.5 px-4 w-36">Category</th>
                    <th className="py-3.5 px-4 w-44">Domain / Theme</th>
                    <th className="py-3.5 px-4 w-32 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DE] text-sm">
                  {paginatedProblems.map((ps, index) => (
                    <tr
                      key={ps.id}
                      className="hover:bg-[#FAF7F2] transition-colors group"
                    >
                      <td className="py-4 px-4 font-mono-code text-xs font-semibold text-[#8C8275] align-top">
                        {String((safePage - 1) * pageSize + index + 1).padStart(2, '0')}
                      </td>
                      <td className="py-4 px-4 align-top whitespace-nowrap">
                        <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] px-2.5 py-1 rounded-md border border-[#F3D2C9] inline-block whitespace-nowrap">
                          {ps.psId}
                        </span>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <div className="font-display font-bold text-[#171412] group-hover:text-[#E85D3F] transition-colors leading-snug">
                          {ps.title}
                        </div>
                        <p className="text-xs text-[#635B52] mt-1.5 leading-relaxed line-clamp-2">
                          {ps.description}
                        </p>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                            ps.category === 'Software'
                              ? 'bg-[#EBF0FA] text-[#1E4193] border-[#D4DFEE]'
                              : ps.category === 'Hardware'
                              ? 'bg-[#FDF4E7] text-[#9A5212] border-[#F0D3B4]'
                              : 'bg-[#E9F3EF] text-[#215747] border-[#CBE2D8]'
                          }`}
                        >
                          {ps.category === 'Software' ? (
                            <Code2 className="w-3 h-3" />
                          ) : ps.category === 'Hardware' ? (
                            <Cpu className="w-3 h-3" />
                          ) : (
                            <Layers className="w-3 h-3" />
                          )}
                          {ps.category}
                        </span>
                      </td>
                      <td className="py-4 px-4 align-top">
                        <span className="text-xs font-semibold text-[#2A6F5B]">
                          {ps.domain}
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
            <div className="px-4 py-3 border-t border-[#E4DDD0] bg-[#FAF7F2]/70 flex flex-wrap items-center justify-between gap-3 text-xs text-[#635B52]">
              <span>
                Showing <strong className="text-[#171412]">{paginatedProblems.length}</strong> of{' '}
                <strong className="text-[#171412]">{filteredProblems.length}</strong> results
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    scrollToListTop();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#E4DDD0] text-xs font-semibold text-[#171412] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <span className="font-mono-code text-[11px] font-semibold px-2">
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    scrollToListTop();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#E4DDD0] text-xs font-semibold text-[#171412] disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Problem Statement Detail Modal */}
      {activeProblem &&
        createPortal(
          <div
            className="fixed inset-0 z-60 bg-[#171412]/65 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ps-modal-title"
            onClick={() => setActiveProblem(null)}
          >
            <div
              className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto no-scrollbar shadow-2xl border border-[#DFD7C8] p-6 sm:p-8 space-y-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2.5 py-1 rounded-md">
                      {activeProblem.psId}
                    </span>
                    <span className="text-xs font-semibold text-[#635B52] bg-[#F4EFE6] border border-[#E4DDD0] px-2.5 py-1 rounded-md">
                      {activeProblem.category} &bull; {activeProblem.domain}
                    </span>
                  </div>
                  <h3
                    id="ps-modal-title"
                    className="font-display text-xl sm:text-2xl font-bold text-[#171412] leading-snug"
                  >
                    {activeProblem.title}
                  </h3>
                  {activeProblem.organization && (
                    <p className="text-xs font-medium text-[#635B52] mt-1 flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5 text-[#8C8275]" />
                      {activeProblem.organization}
                    </p>
                  )}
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
                  <h4 className="font-display font-bold text-[#171412] mb-1.5">
                    Problem Description
                  </h4>
                  <p className="leading-relaxed whitespace-pre-line">{activeProblem.description}</p>
                </div>

                {activeProblem.eligibility && (
                  <div className="rounded-2xl bg-[#E9F3EF] border border-[#CBE2D8] p-4 flex items-start gap-2.5">
                    <Users className="w-4 h-4 text-[#2A6F5B] shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-display font-bold text-[#215747] mb-0.5">Eligibility</h4>
                      <p className="text-xs text-[#1F5444]">{activeProblem.eligibility}</p>
                    </div>
                  </div>
                )}

                {activeProblem.attachmentUrl && (
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-[#E85D3F] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-display font-bold text-xs text-[#171412]">
                          Reference Document
                        </div>
                        <div className="text-xs text-[#635B52] truncate">
                          {activeProblem.attachmentName || activeProblem.attachmentUrl}
                        </div>
                      </div>
                    </div>
                    <a
                      href={activeProblem.attachmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold shrink-0 transition-colors"
                    >
                      Open
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#EFE9DE] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setActiveProblem(null)}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-[#635B52] hover:bg-[#F4EFE6] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
};
