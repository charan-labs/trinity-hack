import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  GraduationCap,
  Loader2,
  Maximize2,
  Minimize2,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  fetchSubmissionPdfBlob,
  fetchTeamDetails,
  fetchTeams,
  TeamDetailsResponse,
} from '../lib/api';

interface TeamDetailsPageProps {
  teamId: string;
}

export const TeamDetailsPage: React.FC<TeamDetailsPageProps> = ({ teamId }) => {
  const [data, setData] = useState<TeamDetailsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfPage, setPdfPage] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const pdfContainerRef = useRef<HTMLDivElement>(null);

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const details = await fetchTeamDetails(teamId);
      setData(details);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load team details.';
      if (msg.toLowerCase().includes('not found')) {
        try {
          const teams = await fetchTeams();
          const matched = teams.find((t) => t.teamId === teamId);
          if (matched) {
            setData({ team: matched, members: [], submission: null, problemStatement: null });
          }
        } catch {
          // Ignore fallback failure
        }
        setError(
          'Backend API needs a restart to load full team details, members, and PDF. Run: npm --prefix backend start'
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  useEffect(() => {
    let activeUrl: string | null = null;
    if (!data?.submission?.hasPdf) {
      setPdfUrl(null);
      return;
    }

    setPdfLoading(true);
    setPdfError(null);
    void fetchSubmissionPdfBlob(teamId)
      .then((blob) => {
        activeUrl = URL.createObjectURL(blob);
        setPdfUrl(activeUrl);
      })
      .catch((err) => {
        setPdfError(err instanceof Error ? err.message : 'Unable to load project PDF.');
      })
      .finally(() => {
        setPdfLoading(false);
      });

    return () => {
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
      }
    };
  }, [data?.submission?.hasPdf, data?.submission?.updatedAt, teamId]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const handleToggleFullscreen = async () => {
    if (!pdfContainerRef.current) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await pdfContainerRef.current.requestFullscreen();
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9F6F0] text-[#171412]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FFFDF9]/95 backdrop-blur-md border-b border-[#E4DDD0]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 min-h-14 sm:h-16 py-2 sm:py-0 flex items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <a
              href="#dashboard"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-xs font-semibold text-[#171412] shrink-0 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="sm:hidden">Back</span>
              <span className="hidden sm:inline">Back to Dashboard</span>
            </a>

            <div className="h-5 w-px bg-[#E4DDD0] sm:hidden shrink-0" />

            <h1 className="font-display text-base sm:text-xl font-bold text-[#171412] truncate">
              {data?.team.teamName || 'Team Details'}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono-code text-[11px] font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2.5 py-1 rounded-full whitespace-nowrap">
              {teamId}
            </span>

            {data?.submission?.hasPdf && pdfUrl && (
              <a
                href={pdfUrl}
                download={data.submission.pdfFilename || `${teamId}.pdf`}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold shrink-0 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="sm:hidden">PDF</span>
                <span className="hidden sm:inline">Download PDF</span>
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {loading ? (
          <div className="paper-card rounded-2xl p-12 text-center text-sm text-[#635B52] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#E85D3F]" />
            Loading full team details...
          </div>
        ) : error || !data ? (
          <div className="paper-card rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#B83B20]">
              {error || 'Unable to load team details.'}
            </p>
            <a
              href="#dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171412] text-[#FFFDF9] text-xs font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return to Dashboard
            </a>
          </div>
        ) : (
          <>
            {/* 1. Team Details */}
            <section className="paper-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFE9DE]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center">
                    <GraduationCap className="w-4 h-4 text-[#E85D3F]" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-base text-[#171412]">
                      1. Team Details
                    </h2>
                    <p className="text-xs text-[#635B52]">
                      Registered profile &amp; academic/organization details.
                    </p>
                  </div>
                </div>
                <span className="font-mono-code text-[11px] font-bold px-3 py-1 rounded-full bg-[#F4EFE6] border border-[#E4DDD0] text-[#171412]">
                  {data.team.registrationType || 'Student'}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                  <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">Team ID</div>
                  <div className="font-mono-code font-bold text-[#B83B20] mt-1">
                    {data.team.teamId}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                  <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                    Team Name
                  </div>
                  <div className="font-bold text-[#171412] mt-1">{data.team.teamName}</div>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                  <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                    Team Leader
                  </div>
                  <div className="font-semibold text-[#171412] mt-1">{data.team.fullName}</div>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                  <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">Gmail</div>
                  <div className="font-semibold text-[#2B59C3] mt-1 truncate">
                    {data.team.gmail}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                  <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                    Mobile Number
                  </div>
                  <div className="font-mono-code font-semibold text-[#171412] mt-1">
                    +91 {data.team.mobileNumber}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                  <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">Gender</div>
                  <div className="font-semibold text-[#171412] mt-1">{data.team.gender}</div>
                </div>

                {data.team.registrationType === 'Other' ? (
                  <>
                    <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                      <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                        Role / Designation
                      </div>
                      <div className="font-semibold text-[#171412] mt-1">
                        {data.team.roleDesignation || '—'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                      <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                        Organization / Institution
                      </div>
                      <div className="font-semibold text-[#171412] mt-1">
                        {data.team.organizationName || '—'}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                      <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                        College Name
                      </div>
                      <div className="font-semibold text-[#171412] mt-1">
                        {data.team.collegeName || '—'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5">
                      <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                        Course &amp; Department
                      </div>
                      <div className="font-semibold text-[#171412] mt-1">
                        {[data.team.courseType, data.team.departmentCode]
                          .filter(Boolean)
                          .join(' • ') || '—'}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* 2. Team Members */}
            <section className="paper-card rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E4DDD0] bg-[#FAF7F2]/70 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center">
                    <Users className="w-4 h-4 text-[#E85D3F]" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-base text-[#171412]">
                      2. Team Members
                    </h2>
                    <p className="text-xs text-[#635B52]">
                      {data.members.length} additional member{data.members.length === 1 ? '' : 's'}{' '}
                      registered alongside Team Leader.
                    </p>
                  </div>
                </div>
              </div>

              {data.members.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#8C8275]">
                  No additional team members have been added yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-180">
                    <thead>
                      <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                        <th className="py-3 px-4 w-14">S.No</th>
                        <th className="py-3 px-4">Full Name</th>
                        <th className="py-3 px-4">Roll No.</th>
                        <th className="py-3 px-4">Department</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Phone</th>
                        <th className="py-3 px-4">Role in Team</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE9DE] text-xs">
                      {data.members.map((m, idx) => (
                        <tr key={m.id} className="hover:bg-[#FAF7F2]">
                          <td className="py-3 px-4 font-mono-code text-[#8C8275]">
                            {String(idx + 1).padStart(2, '0')}
                          </td>
                          <td className="py-3 px-4 font-semibold text-[#171412]">{m.fullName}</td>
                          <td className="py-3 px-4 font-mono-code text-[#635B52]">
                            {m.rollNumber || '—'}
                          </td>
                          <td className="py-3 px-4 text-[#635B52]">{m.department || '—'}</td>
                          <td className="py-3 px-4 text-[#2B59C3]">{m.email || '—'}</td>
                          <td className="py-3 px-4 font-mono-code text-[#171412]">
                            {m.phone || '—'}
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-mono-code text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F4EFE6] border border-[#E4DDD0] text-[#171412]">
                              {m.roleInTeam}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* 3. Problem Statement */}
            <section className="paper-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFE9DE]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 text-[#E85D3F]" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-base text-[#171412]">
                      3. Problem Statement
                    </h2>
                    <p className="text-xs text-[#635B52]">Selected challenge for submission.</p>
                  </div>
                </div>

                {data.submission && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2.5 py-1 rounded-md">
                      {data.submission.psId}
                    </span>
                    {data.problemStatement && (
                      <>
                        <span className="text-xs font-semibold text-[#2A6F5B]">
                          {data.problemStatement.domain}
                        </span>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F4EFE6] border border-[#E4DDD0] text-[#635B52]">
                          {data.problemStatement.category}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {!data.submission ? (
                <p className="text-xs text-[#8C8275] py-4">
                  This team has not submitted a Problem Statement yet.
                </p>
              ) : (
                <div className="space-y-3">
                  <h3 className="font-display font-bold text-base sm:text-lg text-[#171412] leading-snug">
                    {data.problemStatement?.title || data.submission.psTitle}
                  </h3>
                  {data.problemStatement?.description && (
                    <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-4 max-h-64 overflow-y-auto">
                      <p className="text-xs sm:text-sm text-[#635B52] leading-relaxed whitespace-pre-line">
                        {data.problemStatement.description}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* 4. Proposed Solution */}
            <section className="paper-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFE9DE]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#E9F3EF] border border-[#CBE2D8] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-[#2A6F5B]" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-base text-[#171412]">
                      4. Proposed Solution
                    </h2>
                    <p className="text-xs text-[#635B52]">
                      {data.submission
                        ? `Last updated: ${new Date(data.submission.updatedAt).toLocaleString('en-IN')}`
                        : 'Awaiting team submission.'}
                    </p>
                  </div>
                </div>

                {data.submission?.proposedSolution && (
                  <span className="font-mono-code text-[11px] font-semibold text-[#635B52] bg-[#F4EFE6] border border-[#E4DDD0] px-2.5 py-1 rounded-full">
                    {data.submission.proposedSolution.length} chars
                  </span>
                )}
              </div>

              {!data.submission ? (
                <p className="text-xs text-[#8C8275] py-4">
                  No proposed solution submitted yet.
                </p>
              ) : (
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-4 sm:p-5 text-sm text-[#171412] leading-relaxed whitespace-pre-line">
                  {data.submission.proposedSolution}
                </div>
              )}
            </section>

            {/* 5. Project PDF Viewer */}
            <section
              ref={pdfContainerRef}
              className={`paper-card rounded-2xl overflow-hidden flex flex-col ${
                isFullscreen ? 'fixed inset-0 z-50 rounded-none bg-[#FFFDF9]' : ''
              }`}
            >
              <div className="px-6 py-4 border-b border-[#E4DDD0] bg-[#FAF7F2]/90 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center">
                    <FileText className="w-4 h-4 text-[#E85D3F]" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-base text-[#171412]">
                      5. Project PDF
                    </h2>
                    <p className="text-xs text-[#635B52]">
                      {data.submission?.hasPdf
                        ? `${data.submission.pdfFilename} (${(data.submission.pdfSize / 1024).toFixed(1)} KB)`
                        : 'No project PDF uploaded yet.'}
                    </p>
                  </div>
                </div>

                {data.submission?.hasPdf && pdfUrl && (
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Page Navigation */}
                    <div className="inline-flex items-center gap-1 bg-[#FFFDF9] border border-[#E4DDD0] rounded-xl p-1">
                      <button
                        type="button"
                        disabled={pdfPage <= 1}
                        onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                        className="p-1.5 rounded-lg text-[#171412] hover:bg-[#F4EFE6] disabled:opacity-40 cursor-pointer"
                        title="Previous page"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="font-mono-code text-xs font-semibold px-2 text-[#171412] flex items-center gap-1">
                        Page
                        <input
                          type="number"
                          min={1}
                          value={pdfPage}
                          onChange={(e) => setPdfPage(Math.max(1, Number(e.target.value) || 1))}
                          aria-label="PDF page number"
                          className="w-12 text-center bg-[#FAF7F2] border border-[#E4DDD0] rounded-md py-0.5 text-xs font-bold focus:outline-none focus:border-[#E85D3F]"
                        />
                      </span>
                      <button
                        type="button"
                        onClick={() => setPdfPage((p) => p + 1)}
                        className="p-1.5 rounded-lg text-[#171412] hover:bg-[#F4EFE6] cursor-pointer"
                        title="Next page"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Fullscreen Toggle */}
                    <button
                      type="button"
                      onClick={() => void handleToggleFullscreen()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFDF9] border border-[#E4DDD0] hover:border-[#CFC5B4] text-xs font-semibold text-[#171412] cursor-pointer"
                    >
                      {isFullscreen ? (
                        <>
                          <Minimize2 className="w-3.5 h-3.5 text-[#E85D3F]" />
                          Exit Full Screen
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-3.5 h-3.5 text-[#E85D3F]" />
                          Full Screen
                        </>
                      )}
                    </button>

                    {/* Download PDF */}
                    <a
                      href={pdfUrl}
                      download={data.submission.pdfFilename || `${teamId}.pdf`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download PDF
                    </a>
                  </div>
                )}
              </div>

              <div className={`bg-[#F4EFE6] ${isFullscreen ? 'flex-1' : 'h-[72vh]'}`}>
                {!data.submission?.hasPdf ? (
                  <div className="h-full flex items-center justify-center p-8 text-xs text-[#8C8275]">
                    No project documentation PDF has been uploaded by this team yet.
                  </div>
                ) : pdfLoading ? (
                  <div className="h-full flex items-center justify-center gap-2 text-xs text-[#635B52]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#E85D3F]" />
                    Loading PDF viewer...
                  </div>
                ) : pdfError ? (
                  <div className="h-full flex items-center justify-center p-8 text-xs font-semibold text-[#B83B20]">
                    {pdfError}
                  </div>
                ) : pdfUrl ? (
                  <iframe
                    key={`${pdfUrl}-${pdfPage}`}
                    src={`${pdfUrl}#page=${pdfPage}`}
                    title={`${teamId} Project PDF`}
                    className="w-full h-full border-0"
                  />
                ) : null}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
};
