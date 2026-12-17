import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  GraduationCap,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Sparkles,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { countWords, IFT_QUESTIONS } from '../data/iftQuestions';
import {
  AttendanceSettingsContent,
  AttendanceStatus,
  AttendanceWindowStatus,
  fetchCurrentUser,
  fetchSiteContent,
  fetchSubmissionPdfBlob,
  fetchTeamDetails,
  fetchTeams,
  TeamDetailsResponse,
  updateTeamAttendance,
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
  const [canMarkAttendance, setCanMarkAttendance] = useState(false);
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [attendanceError, setAttendanceError] = useState<string | null>(null);
  const [attendanceModalOpen, setAttendanceModalOpen] = useState(false);
  const [attendanceWindow, setAttendanceWindow] = useState<AttendanceWindowStatus>('OPEN');
  const [activeTab, setActiveTab] = useState<'overview' | 'solution' | 'ift' | 'pdf'>('overview');
  const [iftFilter, setIftFilter] = useState<'all' | 0 | 1 | 2 | 3>('all');
  const pdfContainerRef = useRef<HTMLDivElement>(null);

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [details, me, attSettings] = await Promise.all([
        fetchTeamDetails(teamId),
        fetchCurrentUser().catch(() => null),
        fetchSiteContent<AttendanceSettingsContent>('ATTENDANCE_SETTINGS').catch(() => ({
          found: false,
          content: undefined,
        })),
      ]);
      setData(details);
      const normalizedRole = String(me?.role || '').trim().toUpperCase();
      setCanMarkAttendance(
        normalizedRole === 'DEVELOPER' ||
          normalizedRole === 'CO-ORDINATOR' ||
          normalizedRole === 'OPERATOR'
      );
      if (attSettings.found && attSettings.content?.status) {
        setAttendanceWindow(attSettings.content.status);
      }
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

  const handleAttendanceUpdate = async (payload: {
    teamAttendance?: AttendanceStatus;
    leaderAttendance?: AttendanceStatus;
    memberAttendances?: Array<{ memberId: number; attendance: AttendanceStatus }>;
  }) => {
    if (!data || !canMarkAttendance || attendanceWindow !== 'OPEN') return;
    const prev = data;
    setAttendanceError(null);
    setSavingAttendance(true);

    setData((curr) => {
      if (!curr) return curr;
      const memberMap = new Map(
        (payload.memberAttendances || []).map((m) => [m.memberId, m.attendance])
      );
      return {
        ...curr,
        team: {
          ...curr.team,
          teamAttendance: payload.teamAttendance ?? curr.team.teamAttendance ?? 'UNMARKED',
          leaderAttendance: payload.leaderAttendance ?? curr.team.leaderAttendance ?? 'UNMARKED',
        },
        members: curr.members.map((m) =>
          memberMap.has(m.id) ? { ...m, attendance: memberMap.get(m.id) } : m
        ),
      };
    });

    try {
      const res = await updateTeamAttendance(teamId, payload);
      setData((curr) =>
        curr
          ? {
            ...curr,
            team: {
              ...curr.team,
              teamAttendance: res.teamAttendance,
              leaderAttendance: res.leaderAttendance,
              attendanceUpdatedAt: res.attendanceUpdatedAt,
              attendanceUpdatedBy: res.attendanceUpdatedBy,
            },
          }
          : curr
      );
    } catch (err) {
      setData(prev);
      setAttendanceError(
        err instanceof Error ? err.message : 'Unable to update attendance.'
      );
    } finally {
      setSavingAttendance(false);
    }
  };

  const renderAttendanceBody = () => {
    if (!data) return null;
    const teamAtt: AttendanceStatus = data.team.teamAttendance || 'UNMARKED';
    const leaderAtt: AttendanceStatus = data.team.leaderAttendance || 'UNMARKED';
    const attendanceOpen = attendanceWindow === 'OPEN';
    const individualEnabled = attendanceOpen && teamAtt === 'PRESENT';
    const totalPeople = 1 + data.members.length;
    const presentCount =
      (leaderAtt === 'PRESENT' ? 1 : 0) +
      data.members.filter((m) => m.attendance === 'PRESENT').length;

    const statusBadge = (st: AttendanceStatus) =>
      st === 'PRESENT'
        ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
        : st === 'ABSENT'
          ? 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
          : 'bg-[#F4EFE6] border-[#E4DDD0] text-[#635B52]';

    const statusLabel = (st: AttendanceStatus) =>
      st === 'PRESENT' ? 'Present' : st === 'ABSENT' ? 'Absent' : 'Unmarked';

    const teamStatusLabel = (st: AttendanceStatus) =>
      st === 'PRESENT' ? 'Team Present' : st === 'ABSENT' ? 'Team Absent' : 'Unmarked';

    return (
      <>
        {attendanceError && (
          <div className="rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] px-4 py-2.5 text-xs font-semibold text-[#B83B20]">
            {attendanceError}
          </div>
        )}

        {!attendanceOpen && (
          <div
            className={`rounded-xl border px-4 py-3 flex items-center gap-2.5 text-xs font-semibold ${attendanceWindow === 'UPCOMING'
                ? 'bg-[#FFF5E6] border-[#F3DEC0] text-[#9A5B13]'
                : 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
              }`}
          >
            {attendanceWindow === 'UPCOMING' ? (
              <Clock className="w-4 h-4 shrink-0" />
            ) : (
              <Lock className="w-4 h-4 shrink-0" />
            )}
            {attendanceWindow === 'UPCOMING'
              ? 'Attendance has not started yet (Upcoming). Marking attendance is disabled until Open Attendance is enabled in the Dashboard.'
              : 'Attendance is currently Closed. Marking attendance is disabled until Open Attendance is enabled in the Dashboard.'}
          </div>
        )}

        {/* Team Attendance Status Bar */}
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="font-display font-bold text-sm text-[#171412]">
                Team Attendance Status
              </div>
              <span
                className={`font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusBadge(
                  teamAtt
                )}`}
              >
                {teamStatusLabel(teamAtt)}
              </span>
            </div>
            <p className="text-xs text-[#635B52] mt-0.5">
              {data.team.attendanceUpdatedAt
                ? `Last updated ${new Date(data.team.attendanceUpdatedAt).toLocaleString('en-IN')}${data.team.attendanceUpdatedBy ? ` by ${data.team.attendanceUpdatedBy}` : ''
                }`
                : 'Select Team Present to enable individual attendance marking.'}
            </p>
          </div>

          {canMarkAttendance ? (
            <div className="inline-flex items-center gap-1.5 bg-[#FFFDF9] border border-[#E4DDD0] p-1 rounded-xl shrink-0">
              <button
                type="button"
                disabled={savingAttendance || !attendanceOpen}
                onClick={() => void handleAttendanceUpdate({ teamAttendance: 'PRESENT' })}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${teamAtt === 'PRESENT'
                    ? 'bg-[#2A6F5B] text-[#FFFDF9] shadow-2xs'
                    : 'text-[#635B52] hover:text-[#171412]'
                  }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Team Present
              </button>
              <button
                type="button"
                disabled={savingAttendance || !attendanceOpen}
                onClick={() => void handleAttendanceUpdate({ teamAttendance: 'ABSENT' })}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${teamAtt === 'ABSENT'
                    ? 'bg-[#B83B20] text-[#FFFDF9] shadow-2xs'
                    : 'text-[#635B52] hover:text-[#171412]'
                  }`}
              >
                <XCircle className="w-3.5 h-3.5" />
                Team Absent
              </button>
            </div>
          ) : (
            <span
              className={`font-mono-code text-xs font-bold px-3 py-1 rounded-full border self-start sm:self-auto ${statusBadge(
                teamAtt
              )}`}
            >
              {teamStatusLabel(teamAtt)}
            </span>
          )}
        </div>

        {/* Individual Attendance (Team Leader + Members) */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                Individual Attendance ({totalPeople})
              </span>
              <span className="font-mono-code text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412]">
                {presentCount} / {totalPeople} Present
              </span>
            </div>
            {canMarkAttendance && !individualEnabled && (
              <span className="text-[11px] font-medium text-[#9A5B13] bg-[#FFF5E6] border border-[#F3DEC0] px-2.5 py-0.5 rounded-full">
                {teamAtt === 'ABSENT'
                  ? 'Disabled while Team Absent is selected'
                  : 'Select Team Present to enable controls'}
              </span>
            )}
          </div>

          <div
            className={`divide-y divide-[#EFE9DE] rounded-2xl border border-[#E4DDD0] overflow-hidden bg-[#FFFDF9] transition-opacity ${canMarkAttendance && !individualEnabled ? 'opacity-70' : ''
              }`}
          >
            {/* Team Leader Row */}
            <div className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm text-[#171412]">{data.team.fullName}</span>
                  <span className="font-mono-code text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#FCEEE9] border border-[#F3D2C9] text-[#B83B20]">
                    Team Leader
                  </span>
                </div>
                <div className="text-xs text-[#635B52] mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <span className="font-mono-code">+91 {data.team.mobileNumber}</span>
                  <span className="truncate">{data.team.gmail}</span>
                </div>
              </div>

              {canMarkAttendance ? (
                <div className="inline-flex items-center gap-1 bg-[#FAF7F2] border border-[#E4DDD0] p-1 rounded-xl shrink-0 self-start sm:self-auto">
                  <button
                    type="button"
                    disabled={savingAttendance || !individualEnabled}
                    onClick={() => void handleAttendanceUpdate({ leaderAttendance: 'PRESENT' })}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${leaderAtt === 'PRESENT'
                        ? 'bg-[#2A6F5B] text-[#FFFDF9] shadow-2xs'
                        : 'text-[#635B52] hover:text-[#171412]'
                      }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Present
                  </button>
                  <button
                    type="button"
                    disabled={savingAttendance || !individualEnabled}
                    onClick={() => void handleAttendanceUpdate({ leaderAttendance: 'ABSENT' })}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${leaderAtt === 'ABSENT'
                        ? 'bg-[#B83B20] text-[#FFFDF9] shadow-2xs'
                        : 'text-[#635B52] hover:text-[#171412]'
                      }`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Absent
                  </button>
                </div>
              ) : (
                <span
                  className={`font-mono-code text-[11px] font-bold px-2.5 py-1 rounded-full border self-start sm:self-auto ${statusBadge(
                    leaderAtt
                  )}`}
                >
                  {statusLabel(leaderAtt)}
                </span>
              )}
            </div>

            {/* Additional Members */}
            {data.members.map((m) => {
              const memberAtt: AttendanceStatus = m.attendance || 'UNMARKED';
              return (
                <div
                  key={m.id}
                  className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-[#171412]">{m.fullName}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F4EFE6] border border-[#E4DDD0] text-[#635B52]">
                        {m.roleInTeam}
                      </span>
                    </div>
                    <div className="text-xs text-[#635B52] mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      {m.rollNumber && <span className="font-mono-code">{m.rollNumber}</span>}
                      {m.department && <span>{m.department}</span>}
                      {m.phone && <span className="font-mono-code">{m.phone}</span>}
                    </div>
                  </div>

                  {canMarkAttendance ? (
                    <div className="inline-flex items-center gap-1 bg-[#FAF7F2] border border-[#E4DDD0] p-1 rounded-xl shrink-0 self-start sm:self-auto">
                      <button
                        type="button"
                        disabled={savingAttendance || !individualEnabled}
                        onClick={() =>
                          void handleAttendanceUpdate({
                            memberAttendances: [{ memberId: m.id, attendance: 'PRESENT' }],
                          })
                        }
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${memberAtt === 'PRESENT'
                            ? 'bg-[#2A6F5B] text-[#FFFDF9] shadow-2xs'
                            : 'text-[#635B52] hover:text-[#171412]'
                          }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Present
                      </button>
                      <button
                        type="button"
                        disabled={savingAttendance || !individualEnabled}
                        onClick={() =>
                          void handleAttendanceUpdate({
                            memberAttendances: [{ memberId: m.id, attendance: 'ABSENT' }],
                          })
                        }
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${memberAtt === 'ABSENT'
                            ? 'bg-[#B83B20] text-[#FFFDF9] shadow-2xs'
                            : 'text-[#635B52] hover:text-[#171412]'
                          }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Absent
                      </button>
                    </div>
                  ) : (
                    <span
                      className={`font-mono-code text-[11px] font-bold px-2.5 py-1 rounded-full border self-start sm:self-auto ${statusBadge(
                        memberAtt
                      )}`}
                    >
                      {statusLabel(memberAtt)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </>
    );
  };

  return (
    <div className="min-h-screen bg-[#F9F6F0] text-[#171412] flex flex-col lg:flex-row">
      {/* Left Sidebar (Student Dashboard Style) */}
      <aside className="lg:w-64 bg-[#F4EFE6] text-[#171412] border-b lg:border-b-0 lg:border-r border-[#E4DDD0] flex flex-col shrink-0">
        <div className="px-5 py-4 lg:h-19 border-b border-[#E4DDD0] flex items-center justify-between shrink-0">
          <a href="#home" className="inline-flex items-baseline gap-1.5">
            <span className="font-display font-extrabold text-lg tracking-[-0.03em] text-[#171412]">
              TRINITY
            </span>
            <span className="font-display font-extrabold text-lg italic text-[#E85D3F]">
              HACK
            </span>
          </a>
          <span className="font-mono-code text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FFFDF9] border border-[#E4DDD0] text-[#635B52]">
            Team View
          </span>
        </div>

        <div className="px-4 py-3 lg:p-4 lg:flex-1 lg:overflow-y-auto space-y-2">
          <div className="hidden lg:block px-2.5 pt-1 font-mono-code text-[10px] font-bold uppercase tracking-widest text-[#8C8275]">
            Team Inspector
          </div>
          {(() => {
            const iftAnsweredCount = IFT_QUESTIONS.filter(
              (q) => (data?.submission?.iftAnswers?.[q.id] || '').trim().length > 0,
            ).length;
            const navTabs = [
              {
                id: 'overview' as const,
                label: 'Team Details',
                icon: Users,
                badge: data ? `${1 + data.members.length}` : '—',
                badgeTone: 'neutral' as const,
              },
              {
                id: 'solution' as const,
                label: 'Problem & Solution',
                icon: Sparkles,
                badge: data?.submission ? 'Done' : 'Pending',
                badgeTone: data?.submission ? ('green' as const) : ('neutral' as const),
              },
              {
                id: 'ift' as const,
                label: 'IFT 12 Questions',
                icon: FileText,
                badge: `${iftAnsweredCount}/12`,
                badgeTone:
                  iftAnsweredCount === IFT_QUESTIONS.length
                    ? ('green' as const)
                    : ('neutral' as const),
              },
              {
                id: 'pdf' as const,
                label: 'Project PDF',
                icon: Download,
                badge: data?.submission?.hasPdf ? 'PDF' : 'None',
                badgeTone: data?.submission?.hasPdf ? ('green' as const) : ('neutral' as const),
              },
            ];
            return (
              <nav
                className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar"
                aria-label="Team Details Navigation"
              >
                {navTabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                        active
                          ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                          : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={`w-4 h-4 ${active ? 'text-[#E85D3F]' : ''}`} />
                        {tab.label}
                      </span>
                      <span
                        className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                          active
                            ? 'bg-[#FCEEE9] text-[#B83B20]'
                            : tab.badgeTone === 'green'
                            ? 'bg-[#E9F3EF] text-[#215747]'
                            : 'bg-[#EFE9DE] text-[#635B52]'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    </button>
                  );
                })}
              </nav>
            );
          })()}
        </div>

        <div className="hidden lg:block p-4 border-t border-[#E4DDD0] space-y-3 shrink-0">
          <a
            href="#dashboard"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Dashboard
          </a>
          {data && (
            <div className="paper-card rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#171412] truncate">
                    {data.team.teamName}
                  </div>
                  <div className="font-mono-code text-[10px] text-[#635B52] truncate">
                    {data.team.teamId}
                  </div>
                </div>
                <span
                  className={`font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                    data.team.teamAttendance === 'PRESENT'
                      ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                      : data.team.teamAttendance === 'ABSENT'
                      ? 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                      : 'bg-[#FAF7F2] border-[#E4DDD0] text-[#635B52]'
                  }`}
                >
                  {data.team.teamAttendance || 'UNMARKED'}
                </span>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 sm:h-19 px-4 sm:px-6 lg:px-8 border-b border-[#E4DDD0] bg-[#FFFDF9]/90 backdrop-blur-xs flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <a
              href="#dashboard"
              className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-xs font-semibold text-[#171412] shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </a>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display font-bold text-lg sm:text-xl text-[#171412] truncate">
                  {activeTab === 'overview'
                    ? 'Team Details'
                    : activeTab === 'solution'
                    ? 'Problem & Solution'
                    : activeTab === 'ift'
                    ? 'IFT Submission – 12 Questions'
                    : 'Project PDF'}
                </h1>
                <span className="font-mono-code text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FCEEE9] border border-[#F3D2C9] text-[#B83B20] whitespace-nowrap">
                  {teamId}
                </span>
              </div>
              <p className="text-xs text-[#635B52] truncate">
                {data?.team.teamName
                  ? `${data.team.teamName} • ${data.team.fullName}`
                  : 'Loading team profile...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canMarkAttendance && data && (
              <button
                type="button"
                onClick={() => setAttendanceModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#2A6F5B] hover:bg-[#215747] text-[#FFFDF9] text-xs font-semibold shrink-0 transition-colors cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span className="sm:hidden">Attendance</span>
                <span className="hidden sm:inline">Mark Attendance</span>
              </button>
            )}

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
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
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
            {activeTab === 'overview' && (
              <>
            {/* 1. Team Overview */}
            <section className="paper-card rounded-2xl overflow-hidden">
              <div className="px-6 py-5 bg-[#FAF7F2]/80 border-b border-[#EFE9DE] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5 text-[#E85D3F]" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display font-bold text-lg text-[#171412]">
                        {data.team.teamName}
                      </h2>
                      <span className="font-mono-code text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FCEEE9] border border-[#F3D2C9] text-[#B83B20]">
                        {data.team.teamId}
                      </span>
                      <span className="font-mono-code text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FFFDF9] border border-[#E4DDD0] text-[#635B52]">
                        {data.team.registrationType || 'Student'}
                      </span>
                    </div>
                    <p className="text-xs text-[#635B52] mt-0.5">
                      Team profile, academic details, and submission overview.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`font-mono-code text-[11px] font-semibold px-3 py-1 rounded-full border ${
                      data.team.teamAttendance === 'PRESENT'
                        ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                        : data.team.teamAttendance === 'ABSENT'
                        ? 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                        : 'bg-[#FFFDF9] border-[#E4DDD0] text-[#635B52]'
                    }`}
                  >
                    Attendance: {data.team.teamAttendance || 'UNMARKED'}
                  </span>
                  <span
                    className={`font-mono-code text-[11px] font-semibold px-3 py-1 rounded-full border ${
                      data.submission
                        ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                        : 'bg-[#FFFDF9] border-[#E4DDD0] text-[#635B52]'
                    }`}
                  >
                    {data.submission ? 'Submission Received' : 'Awaiting Submission'}
                  </span>
                </div>
              </div>

              <div className="p-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5 text-xs">
                <div>
                  <div className="font-mono-code text-[10px] uppercase tracking-wider text-[#8C8275]">
                    Team Leader
                  </div>
                  <div className="font-semibold text-sm text-[#171412] mt-1">
                    {data.team.fullName}
                  </div>
                </div>
                <div>
                  <div className="font-mono-code text-[10px] uppercase tracking-wider text-[#8C8275]">
                    Gmail
                  </div>
                  <div className="font-semibold text-sm text-[#2B59C3] mt-1 truncate">
                    {data.team.gmail}
                  </div>
                </div>
                <div>
                  <div className="font-mono-code text-[10px] uppercase tracking-wider text-[#8C8275]">
                    Mobile &amp; Gender
                  </div>
                  <div className="font-mono-code font-semibold text-sm text-[#171412] mt-1">
                    +91 {data.team.mobileNumber}{' '}
                    <span className="font-sans font-normal text-[#8C8275]">
                      &bull; {data.team.gender}
                    </span>
                  </div>
                </div>

                {data.team.registrationType === 'Other' ? (
                  <>
                    <div>
                      <div className="font-mono-code text-[10px] uppercase tracking-wider text-[#8C8275]">
                        Role / Designation
                      </div>
                      <div className="font-semibold text-sm text-[#171412] mt-1">
                        {data.team.roleDesignation || '—'}
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <div className="font-mono-code text-[10px] uppercase tracking-wider text-[#8C8275]">
                        Organization / Institution
                      </div>
                      <div className="font-semibold text-sm text-[#171412] mt-1">
                        {data.team.organizationName || '—'}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="sm:col-span-2">
                      <div className="font-mono-code text-[10px] uppercase tracking-wider text-[#8C8275]">
                        College Name
                      </div>
                      <div className="font-semibold text-sm text-[#171412] mt-1">
                        {data.team.collegeName || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono-code text-[10px] uppercase tracking-wider text-[#8C8275]">
                        Course &amp; Department
                      </div>
                      <div className="font-semibold text-sm text-[#171412] mt-1">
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
              </>
            )}

            {/* 3. Problem Statement & 4. Proposed Solution */}
            {activeTab === 'solution' && (
            <div className="grid lg:grid-cols-12 gap-6 items-stretch">
              {/* 3. Problem Statement */}
              <section className="lg:col-span-5 paper-card rounded-2xl p-6 flex flex-col space-y-4">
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
                    <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2.5 py-1 rounded-md">
                      {data.submission.psId}
                    </span>
                  )}
                </div>

                {!data.submission ? (
                  <div className="flex-1 flex items-center justify-center rounded-xl bg-[#FAF7F2] border border-dashed border-[#DFD7C8] p-6 text-center text-xs text-[#8C8275]">
                    This team has not selected a Problem Statement yet.
                  </div>
                ) : (
                  <div className="space-y-3 flex-1">
                    {data.problemStatement && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#2A6F5B]">
                          {data.problemStatement.domain}
                        </span>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F4EFE6] border border-[#E4DDD0] text-[#635B52]">
                          {data.problemStatement.category}
                        </span>
                      </div>
                    )}
                    <h3 className="font-display font-bold text-base text-[#171412] leading-snug">
                      {data.problemStatement?.title || data.submission.psTitle}
                    </h3>
                    {data.problemStatement?.description && (
                      <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-3.5 max-h-56 overflow-y-auto">
                        <p className="text-xs text-[#635B52] leading-relaxed whitespace-pre-line">
                          {data.problemStatement.description}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* 4. Proposed Solution */}
              <section className="lg:col-span-7 paper-card rounded-2xl p-6 flex flex-col space-y-4">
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
                  <div className="flex-1 flex items-center justify-center rounded-xl bg-[#FAF7F2] border border-dashed border-[#DFD7C8] p-6 text-center text-xs text-[#8C8275]">
                    No proposed solution submitted yet.
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] p-4 sm:p-5 text-sm text-[#171412] leading-relaxed whitespace-pre-line max-h-72 overflow-y-auto flex-1">
                    {data.submission.proposedSolution}
                  </div>
                )}
              </section>
            </div>
            )}

            {/* 5. IFT Submission – 12 Questions */}
            {activeTab === 'ift' && (
            <section className="paper-card rounded-2xl p-6 space-y-4">
              {(() => {
                const answeredCount = IFT_QUESTIONS.filter(
                  (q) => (data.submission?.iftAnswers?.[q.id] || '').trim().length > 0,
                ).length;
                return (
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFE9DE]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-[#E85D3F]" />
                      </div>
                      <div>
                        <h2 className="font-display font-bold text-base text-[#171412]">
                          5. IFT Submission &ndash; 12 Questions
                        </h2>
                        <p className="text-xs text-[#635B52]">
                          {answeredCount > 0
                            ? `${answeredCount} of ${IFT_QUESTIONS.length} questions answered.`
                            : 'Awaiting team submission.'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0]">
                        {(
                          [
                            { id: 'all' as const, label: 'All 12' },
                            { id: 0 as const, label: 'Q1–Q3' },
                            { id: 1 as const, label: 'Q4–Q6' },
                            { id: 2 as const, label: 'Q7–Q9' },
                            { id: 3 as const, label: 'Q10–Q12' },
                          ]
                        ).map((tab) => (
                          <button
                            key={String(tab.id)}
                            type="button"
                            onClick={() => setIftFilter(tab.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                              iftFilter === tab.id
                                ? 'bg-[#171412] text-[#FFFDF9]'
                                : 'text-[#635B52] hover:text-[#171412]'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                      <span
                        className={`font-mono-code text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                          answeredCount === IFT_QUESTIONS.length
                            ? 'text-[#215747] bg-[#E9F3EF] border-[#CBE2D8]'
                            : 'text-[#635B52] bg-[#F4EFE6] border-[#E4DDD0]'
                        }`}
                      >
                        {answeredCount} / {IFT_QUESTIONS.length} Answered
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="grid md:grid-cols-2 gap-4 items-stretch">
                {(iftFilter === 'all'
                  ? IFT_QUESTIONS
                  : IFT_QUESTIONS.slice(iftFilter * 3, iftFilter * 3 + 3)
                ).map((q) => {
                  const ans = (data.submission?.iftAnswers?.[q.id] || '').trim();
                  const words = countWords(ans);
                  const inRange = words >= q.minWords && words <= q.maxWords;
                  const overMax = words > q.maxWords;
                  const pct = Math.min(100, Math.round((words / q.maxWords) * 100));
                  return (
                    <div
                      key={q.id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between space-y-3 ${
                        inRange
                          ? 'bg-[#E9F3EF]/35 border-[#CBE2D8]'
                          : overMax
                          ? 'bg-[#FCEEE9]/40 border-[#F3D2C9]'
                          : 'bg-[#FAF7F2] border-[#E4DDD0]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                                inRange
                                  ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                  : overMax
                                  ? 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                                  : 'bg-[#FFFDF9] border-[#E4DDD0] text-[#635B52]'
                              }`}
                            >
                              Q{String(q.number).padStart(2, '0')}
                            </span>
                            <span className="font-display font-bold text-xs text-[#171412] truncate">
                              {q.title}
                            </span>
                          </div>
                          <span
                            className={`font-mono-code text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                              inRange
                                ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                : overMax
                                ? 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                                : 'bg-[#FFFDF9] border-[#E4DDD0] text-[#635B52]'
                            }`}
                          >
                            {words} / {q.minWords}&ndash;{q.maxWords} words
                          </span>
                        </div>
                        <p className="text-[11px] text-[#635B52] leading-relaxed">{q.question}</p>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-[#EAE3D5]">
                        {ans ? (
                          <p className="text-xs text-[#171412] leading-relaxed whitespace-pre-line">
                            {ans}
                          </p>
                        ) : (
                          <p className="text-xs italic text-[#8C8275]">Not answered yet.</p>
                        )}
                        <div className="h-1 w-full rounded-full bg-[#EAE3D5] overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              inRange
                                ? 'bg-[#2A6F5B]'
                                : overMax
                                ? 'bg-[#B83B20]'
                                : 'bg-[#E85D3F]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
            )}

            {/* 6. Project PDF Viewer */}
            {activeTab === 'pdf' && (
            <section
              ref={pdfContainerRef}
              className={`paper-card rounded-2xl overflow-hidden flex flex-col ${isFullscreen ? 'fixed inset-0 z-50 rounded-none bg-[#FFFDF9]' : ''
                }`}
            >
              <div className="px-6 py-4 border-b border-[#E4DDD0] bg-[#FAF7F2]/90 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center">
                    <FileText className="w-4 h-4 text-[#E85D3F]" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-base text-[#171412]">
                      6. Project PDF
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
            )}
          </>
        )}
        </main>
      </div>

      {/* Mark Attendance Popup Modal */}
      {attendanceModalOpen && data && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAttendanceModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto paper-card rounded-3xl p-5 sm:p-6 space-y-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#EFE9DE]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#E9F3EF] border border-[#CBE2D8] flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4 text-[#2A6F5B]" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display font-bold text-base sm:text-lg text-[#171412] truncate">
                      Mark Attendance &mdash; {data.team.teamName}
                    </h2>
                    <span className="font-mono-code text-[10px] font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2 py-0.5 rounded-full">
                      {teamId}
                    </span>
                  </div>
                  <p className="text-xs text-[#635B52]">
                    Track team attendance status and individual member attendance separately.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAttendanceModalOpen(false)}
                aria-label="Close Mark Attendance"
                className="w-8 h-8 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] flex items-center justify-center text-[#635B52] hover:text-[#171412] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {renderAttendanceBody()}

            <div className="flex justify-end pt-2 border-t border-[#EFE9DE]">
              <button
                type="button"
                onClick={() => setAttendanceModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
