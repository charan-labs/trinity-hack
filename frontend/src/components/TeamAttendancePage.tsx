import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Loader2, Lock, UserCheck, XCircle } from 'lucide-react';
import {
  AttendanceSettingsContent,
  AttendanceStatus,
  AttendanceWindowStatus,
  fetchCurrentUser,
  fetchSiteContent,
  fetchTeamDetails,
  TeamDetailsResponse,
  updateTeamAttendance,
} from '../lib/api';

interface TeamAttendancePageProps {
  teamId: string;
}

export const TeamAttendancePage: React.FC<TeamAttendancePageProps> = ({ teamId }) => {
  const [data, setData] = useState<TeamDetailsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [canMarkAttendance, setCanMarkAttendance] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [attendanceWindow, setAttendanceWindow] = useState<AttendanceWindowStatus>('OPEN');

  const loadAttendance = useCallback(async () => {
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
      setCanMarkAttendance(
        Boolean(me && (me.role === 'DEVELOPER' || me.role === 'CO-ORDINATOR' || me.role === 'OPERATOR'))
      );
      if (attSettings.found && attSettings.content?.status) {
        setAttendanceWindow(attSettings.content.status);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load team attendance.');
    } finally {
      setLoading(false);
    }
  }, [teamId]);

  useEffect(() => {
    void loadAttendance();
  }, [loadAttendance]);

  const handleAttendanceUpdate = async (payload: {
    teamAttendance?: AttendanceStatus;
    leaderAttendance?: AttendanceStatus;
    memberAttendances?: Array<{ memberId: number; attendance: AttendanceStatus }>;
  }) => {
    if (!data || !canMarkAttendance || attendanceWindow !== 'OPEN') return;
    const prev = data;
    setActionError(null);
    setSaving(true);

    const memberMap = new Map(
      (payload.memberAttendances || []).map((m) => [m.memberId, m.attendance])
    );

    setData((curr) =>
      curr
        ? {
            ...curr,
            team: {
              ...curr.team,
              teamAttendance: payload.teamAttendance ?? curr.team.teamAttendance ?? 'UNMARKED',
              leaderAttendance: payload.leaderAttendance ?? curr.team.leaderAttendance ?? 'UNMARKED',
            },
            members: curr.members.map((m) =>
              memberMap.has(m.id) ? { ...m, attendance: memberMap.get(m.id) } : m
            ),
          }
        : curr
    );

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
      setActionError(err instanceof Error ? err.message : 'Unable to update attendance.');
    } finally {
      setSaving(false);
    }
  };

  const teamAtt: AttendanceStatus = data?.team.teamAttendance || 'UNMARKED';
  const leaderAtt: AttendanceStatus = data?.team.leaderAttendance || 'UNMARKED';
  const attendanceOpen = attendanceWindow === 'OPEN';
  const individualEnabled = attendanceOpen && teamAtt === 'PRESENT';
  const totalPeople = data ? 1 + data.members.length : 0;
  const presentCount = data
    ? (leaderAtt === 'PRESENT' ? 1 : 0) +
      data.members.filter((m) => m.attendance === 'PRESENT').length
    : 0;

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
    <div className="min-h-screen bg-[#F9F6F0] text-[#171412]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FFFDF9]/95 backdrop-blur-md border-b border-[#E4DDD0]">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 min-h-14 sm:h-16 py-2 sm:py-0 flex items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <a
              href="#dashboard"
              onClick={() => sessionStorage.setItem('dashboard_return_tab', 'attendance')}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-xs font-semibold text-[#171412] shrink-0 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="sm:hidden">Back</span>
              <span className="hidden sm:inline">Back to Attendance</span>
            </a>

            <div className="h-5 w-px bg-[#E4DDD0] sm:hidden shrink-0" />

            <h1 className="font-display text-base sm:text-xl font-bold text-[#171412] truncate">
              {data?.team.teamName || 'Team Attendance'}
            </h1>
          </div>

          <span className="font-mono-code text-[11px] font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2.5 py-1 rounded-full whitespace-nowrap shrink-0">
            {teamId}
          </span>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="paper-card rounded-2xl p-12 text-center text-sm text-[#635B52] flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#E85D3F]" />
            Loading team attendance...
          </div>
        ) : error && !data ? (
          <div className="paper-card rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#B83B20]">{error}</p>
            <a
              href="#dashboard"
              onClick={() => sessionStorage.setItem('dashboard_return_tab', 'attendance')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171412] text-[#FFFDF9] text-xs font-semibold"
            >
              Back to Attendance
            </a>
          </div>
        ) : data ? (
          <section className="paper-card rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFE9DE]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E9F3EF] border border-[#CBE2D8] flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4 text-[#2A6F5B]" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-base sm:text-lg text-[#171412]">
                    Team Attendance
                  </h2>
                  <p className="text-xs text-[#635B52]">
                    Track team attendance status and individual member attendance separately.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-code text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412]">
                  {presentCount} / {totalPeople} Present
                </span>
                <span
                  className={`font-mono-code text-[11px] font-bold px-2.5 py-1 rounded-full border ${statusBadge(
                    teamAtt
                  )}`}
                >
                  {teamStatusLabel(teamAtt)}
                </span>
              </div>
            </div>

            {actionError && (
              <div className="rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] px-4 py-2.5 text-xs font-semibold text-[#B83B20]">
                {actionError}
              </div>
            )}

            {!attendanceOpen && (
              <div
                className={`rounded-xl border px-4 py-3 flex items-center gap-2.5 text-xs font-semibold ${
                  attendanceWindow === 'UPCOMING'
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

            {/* Team Attendance Status */}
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
                    ? `Last updated ${new Date(data.team.attendanceUpdatedAt).toLocaleString(
                        'en-IN'
                      )}${
                        data.team.attendanceUpdatedBy
                          ? ` by ${data.team.attendanceUpdatedBy}`
                          : ''
                      }`
                    : 'Select Team Present to enable individual attendance marking.'}
                </p>
              </div>

              {canMarkAttendance ? (
                <div className="inline-flex items-center gap-1.5 bg-[#FFFDF9] border border-[#E4DDD0] p-1 rounded-xl shrink-0">
                  <button
                    type="button"
                    disabled={saving || !attendanceOpen}
                    onClick={() => void handleAttendanceUpdate({ teamAttendance: 'PRESENT' })}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                      teamAtt === 'PRESENT'
                        ? 'bg-[#2A6F5B] text-[#FFFDF9] shadow-2xs'
                        : 'text-[#635B52] hover:text-[#171412]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Team Present
                  </button>
                  <button
                    type="button"
                    disabled={saving || !attendanceOpen}
                    onClick={() => void handleAttendanceUpdate({ teamAttendance: 'ABSENT' })}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                      teamAtt === 'ABSENT'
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

            {/* Individual Attendance */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                  Individual Attendance ({totalPeople})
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
                className={`divide-y divide-[#EFE9DE] rounded-2xl border border-[#E4DDD0] overflow-hidden bg-[#FFFDF9] transition-opacity ${
                  canMarkAttendance && !individualEnabled ? 'opacity-70' : ''
                }`}
              >
                {/* Team Leader Row */}
                <div className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-[#171412]">
                        {data.team.fullName}
                      </span>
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
                        disabled={saving || !individualEnabled}
                        onClick={() => void handleAttendanceUpdate({ leaderAttendance: 'PRESENT' })}
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                          leaderAtt === 'PRESENT'
                            ? 'bg-[#2A6F5B] text-[#FFFDF9] shadow-2xs'
                            : 'text-[#635B52] hover:text-[#171412]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Present
                      </button>
                      <button
                        type="button"
                        disabled={saving || !individualEnabled}
                        onClick={() => void handleAttendanceUpdate({ leaderAttendance: 'ABSENT' })}
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                          leaderAtt === 'ABSENT'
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
                          <span className="font-semibold text-sm text-[#171412]">
                            {m.fullName}
                          </span>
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
                            disabled={saving || !individualEnabled}
                            onClick={() =>
                              void handleAttendanceUpdate({
                                memberAttendances: [{ memberId: m.id, attendance: 'PRESENT' }],
                              })
                            }
                            className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                              memberAtt === 'PRESENT'
                                ? 'bg-[#2A6F5B] text-[#FFFDF9] shadow-2xs'
                                : 'text-[#635B52] hover:text-[#171412]'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Present
                          </button>
                          <button
                            type="button"
                            disabled={saving || !individualEnabled}
                            onClick={() =>
                              void handleAttendanceUpdate({
                                memberAttendances: [{ memberId: m.id, attendance: 'ABSENT' }],
                              })
                            }
                            className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                              memberAtt === 'ABSENT'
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
          </section>
        ) : null}
      </main>
    </div>
  );
};
