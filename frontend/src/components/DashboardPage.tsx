import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Archive,
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Search,
  Send,
  Shield,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { DEFAULT_HERO_PULSE, IMPLEMENTATION_TEAM, SPOC_DIRECTORY } from '../data/hackathonData';
import { SpocInfo, TeamMember } from '../types/hackathon';
import { AutocompleteInput } from './AutocompleteInput';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { CustomDatePicker } from './CustomDatePicker';
import { CustomSelect } from './CustomSelect';
import { StudentDashboard } from './StudentDashboard';
import {
  downloadCertificateAsPdf,
  downloadDataUrl,
  preparePptxTemplate,
  renderCertificateFromTemplate,
} from '../lib/certificateGenerator';
import {
  AcademicOption,
  allocateCertificateIds,
  apiUrl,
  AttendanceSettingsContent,
  AttendanceStatus,
  AttendanceWindowStatus,
  AuditLogEntry,
  AuthUser,
  bulkImportProblemStatements,
  bulkPublishProblemStatements,
  CertificateStage,
  CertificateTemplateInfo,
  clearAuthToken,
  createAdminUser,
  createProblemStatement,
  createRegistrationOption,
  deleteAdminUser,
  deleteCertificateTemplate,
  deleteInquiry,
  deleteOfficialGuidelines,
  deleteOfficialIdeaPpt,
  deleteProblemStatement,
  deleteRegistrationOption,
  downloadCertificateTemplateData,
  EligibleCertificateParticipant,
  fetchAdminProblemStatements,
  fetchAdminInquiries,
  fetchAdminUsers,
  fetchAttendanceExportRows,
  fetchAuditLogs,
  fetchCertificateTemplates,
  fetchCurrentUser,
  fetchEligibleCertificateParticipants,
  fetchNextProblemStatementId,
  fetchOfficialGuidelinesInfo,
  fetchOfficialIdeaPptInfo,
  fetchRegistrationOptions,
  fetchSiteContent,
  fetchTeamDetails,
  fetchTeams,
  HeroPulseContent,
  HeroPulseItem,
  InquiryRecord,
  OfficialIdeaPptInfo,
  ProblemStatementCategory,
  ProblemStatementInput,
  ProblemStatementRecord,
  ProblemStatementStatus,
  publishCertificates,
  RegisteredTeam,
  RegistrationSettingsContent,
  RegistrationStatus,
  saveSiteContent,
  toggleProblemStatementStatus,
  updateAdminUser,
  updateAdminUserRole,
  updateInquiryStatus,
  updateProblemStatement,
  updateRegistrationOption,
  updateTeamShortlist,
  uploadCertificateTemplate,
  uploadOfficialGuidelines,
  uploadOfficialIdeaPpt,
} from '../lib/api';

type DashboardTab =
  | 'teams'
  | 'attendance'
  | 'shortlist'
  | 'certificates'
  | 'problems'
  | 'options'
  | 'pptx'
  | 'spocs'
  | 'team'
  | 'pulse'
  | 'inquiries'
  | 'admins'
  | 'audit';

const EMPTY_TEAM_FORM: Omit<TeamMember, 'id'> = {
  name: '',
  role: '',
  designation: '',
  department: '',
  responsibilities: '',
  email: '',
  phone: '',
  category: 'Leadership',
  initials: '',
};

function computeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p && !/^(dr\.?|mr\.?|mrs\.?|ms\.?|prof\.?)$/i.test(p));
  if (parts.length === 0) return 'TM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const EMPTY_SPOC_FORM: Omit<SpocInfo, 'id'> = {
  name: '',
  designation: '',
  institute: '',
  department: '',
  city: '',
  email: '',
  phone: '',
  officeHours: '',
  sihCode: '',
};

const EMPTY_PS_FORM: ProblemStatementInput = {
  psId: '',
  title: '',
  description: '',
  domain: '',
  organization: '',
  category: 'Software',
  eligibility: '',
  attachmentUrl: '',
  attachmentName: '',
  status: 'DRAFT',
};

export const DashboardPage: React.FC = () => {
  const workspaceContentRef = useRef<HTMLDivElement>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>(() => {
    const returnTab = sessionStorage.getItem('dashboard_return_tab');
    if (returnTab === 'attendance') {
      sessionStorage.removeItem('dashboard_return_tab');
      return 'attendance';
    }
    return 'teams';
  });

  const [teams, setTeams] = useState<RegisteredTeam[]>([]);
  const [loadingTeams, setLoadingTeams] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'All' | 'Male' | 'Female' | 'Other'>('All');
  const [modeFilter, setModeFilter] = useState<'All' | 'Offline' | 'Online'>('All');

  const [adminUsers, setAdminUsers] = useState<AuthUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [inquiriesList, setInquiriesList] = useState<InquiryRecord[]>([]);
  const [inquirySearch, setInquirySearch] = useState('');
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<'ALL' | 'OPEN' | 'RESOLVED'>('ALL');
  const [viewingInquiry, setViewingInquiry] = useState<InquiryRecord | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [editingAdminId, setEditingAdminId] = useState<number | null>(null);
  const [adminModalError, setAdminModalError] = useState<string | null>(null);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [newAdmin, setNewAdmin] = useState({
    name: '',
    email: '',
    password: '',
    mobileNumber: '',
    gender: 'Male',
    department: '',
    role: 'CO-ORDINATOR' as 'CO-ORDINATOR' | 'SPOC' | 'OPERATOR',
  });
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminSearch, setAdminSearch] = useState('');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Problem Statements Management state
  const [psItems, setPsItems] = useState<ProblemStatementRecord[]>([]);
  const [psStats, setPsStats] = useState({ total: 0, published: 0, draft: 0, archived: 0 });
  const [psDomains, setPsDomains] = useState<string[]>([]);
  const [psOrganizations, setPsOrganizations] = useState<string[]>([]);
  const [psTotal, setPsTotal] = useState(0);
  const [psPage, setPsPage] = useState(1);
  const [psTotalPages, setPsTotalPages] = useState(1);
  const [psPageSize, setPsPageSize] = useState(10);
  const [psSearch, setPsSearch] = useState('');
  const [psStatusFilter, setPsStatusFilter] = useState<'ALL' | ProblemStatementStatus>('ALL');
  const [psCategoryFilter, setPsCategoryFilter] = useState<'All' | ProblemStatementCategory>('All');
  const [psDomainFilter, setPsDomainFilter] = useState('All');
  const [psSort, setPsSort] = useState('updatedAt:desc');
  const [loadingProblems, setLoadingProblems] = useState(false);
  const [psModalOpen, setPsModalOpen] = useState(false);
  const [editingPs, setEditingPs] = useState<ProblemStatementRecord | null>(null);
  const [viewingPs, setViewingPs] = useState<ProblemStatementRecord | null>(null);
  const [psForm, setPsForm] = useState<ProblemStatementInput>(EMPTY_PS_FORM);
  const [psModalError, setPsModalError] = useState<string | null>(null);
  const [savingPs, setSavingPs] = useState(false);
  const [selectedPsIds, setSelectedPsIds] = useState<number[]>([]);
  const [confirmBulkPublishOpen, setConfirmBulkPublishOpen] = useState(false);
  const [bulkPublishing, setBulkPublishing] = useState(false);
  const [psImportModalOpen, setPsImportModalOpen] = useState(false);
  const [psImportFilename, setPsImportFilename] = useState<string | null>(null);
  const [psImportRows, setPsImportRows] = useState<
    Array<{ rowNum: number; data: ProblemStatementInput; errors: string[] }>
  >([]);
  const [psImportError, setPsImportError] = useState<string | null>(null);
  const [importingPs, setImportingPs] = useState(false);
  const [exportingPs, setExportingPs] = useState(false);

  // Courses & Departments Management state
  const [courseOptions, setCourseOptions] = useState<AcademicOption[]>([]);
  const [departmentOptions, setDepartmentOptions] = useState<AcademicOption[]>([]);
  const [teamRoleOptions, setTeamRoleOptions] = useState<AcademicOption[]>([]);
  const [newCourseValue, setNewCourseValue] = useState('');
  const [newDeptValue, setNewDeptValue] = useState('');
  const [newRoleValue, setNewRoleValue] = useState('');
  const [editingOptionId, setEditingOptionId] = useState<number | null>(null);
  const [editingOptionValue, setEditingOptionValue] = useState('');
  const [ideaPptInfo, setIdeaPptInfo] = useState<OfficialIdeaPptInfo>({ available: false });
  const [uploadingIdeaPpt, setUploadingIdeaPpt] = useState(false);
  const [guidelinesInfo, setGuidelinesInfo] = useState<OfficialIdeaPptInfo>({ available: false });
  const [uploadingGuidelines, setUploadingGuidelines] = useState(false);

  const loadIdeaPptInfo = useCallback(async () => {
    try {
      const [ppt, guide] = await Promise.all([
        fetchOfficialIdeaPptInfo(),
        fetchOfficialGuidelinesInfo(),
      ]);
      setIdeaPptInfo(ppt);
      setGuidelinesInfo(guide);
    } catch {
      // Ignore if backend not restarted yet
    }
  }, []);

  const [heroPulse, setHeroPulse] = useState<HeroPulseContent>(DEFAULT_HERO_PULSE);
  const [regStatus, setRegStatus] = useState<RegistrationStatus>('OPEN');
  const [regNote, setRegNote] = useState('');
  const [savingRegStatus, setSavingRegStatus] = useState(false);
  const [regStatusMsg, setRegStatusMsg] = useState<string | null>(null);
  const [attendanceWindowStatus, setAttendanceWindowStatus] =
    useState<AttendanceWindowStatus>('OPEN');
  const [savingAttendanceWindow, setSavingAttendanceWindow] = useState(false);
  const [attendanceWindowMsg, setAttendanceWindowMsg] = useState<string | null>(null);
  const [pulseModalOpen, setPulseModalOpen] = useState(false);
  const [editingPulseId, setEditingPulseId] = useState<string | null>(null);
  const [pulseItemForm, setPulseItemForm] = useState<Omit<HeroPulseItem, 'id'>>({
    date: '',
    title: '',
    tag: 'Update',
    href: '#problems',
  });
  const [savingPulse, setSavingPulse] = useState(false);
  const [pulseModalError, setPulseModalError] = useState<string | null>(null);

  const loadHeroPulse = useCallback(async () => {
    try {
      const res = await fetchSiteContent<HeroPulseContent>('HERO_PULSE');
      if (res.found && res.content) {
        setHeroPulse({
          ...DEFAULT_HERO_PULSE,
          ...res.content,
          items: Array.isArray(res.content.items) ? res.content.items : DEFAULT_HERO_PULSE.items,
        });
      }
    } catch {
      // Ignore if backend not restarted yet
    }
  }, []);

  const loadRegistrationSettings = useCallback(async () => {
    try {
      const res = await fetchSiteContent<RegistrationSettingsContent>('REGISTRATION_SETTINGS');
      if (res.found && res.content) {
        setRegStatus(res.content.status || 'OPEN');
        setRegNote(res.content.note || '');
      }
    } catch {
      // Ignore if backend not restarted yet
    }
  }, []);

  const loadAttendanceSettings = useCallback(async () => {
    try {
      const res = await fetchSiteContent<AttendanceSettingsContent>('ATTENDANCE_SETTINGS');
      if (res.found && res.content?.status) {
        setAttendanceWindowStatus(res.content.status);
      }
    } catch {
      // Default to OPEN if unavailable
    }
  }, []);

  const handleUpdateAttendanceWindow = async (nextStatus: AttendanceWindowStatus) => {
    setSavingAttendanceWindow(true);
    setAttendanceWindowMsg(null);
    setError(null);
    try {
      await saveSiteContent('ATTENDANCE_SETTINGS', { status: nextStatus });
      setAttendanceWindowStatus(nextStatus);
      setAttendanceWindowMsg(
        nextStatus === 'OPEN'
          ? 'Attendance is now Open. Teams and members can be marked.'
          : nextStatus === 'UPCOMING'
            ? 'Attendance is set to Upcoming (not started yet). Marking is disabled.'
            : 'Attendance is now Closed. Marking attendance is disabled.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update attendance status.');
    } finally {
      setSavingAttendanceWindow(false);
    }
  };

  const handleUpdateRegistrationStatus = async (
    nextStatus: RegistrationStatus,
    nextNote: string = regNote
  ) => {
    setSavingRegStatus(true);
    setRegStatusMsg(null);
    setError(null);
    try {
      await saveSiteContent('REGISTRATION_SETTINGS', {
        status: nextStatus,
        note: nextNote.trim(),
      });
      setRegStatus(nextStatus);
      setRegNote(nextNote.trim());
      const label =
        nextStatus === 'OPEN'
          ? 'Open'
          : nextStatus === 'UPCOMING'
            ? 'Upcoming Soon'
            : 'Closed';
      setRegStatusMsg(`Registration form set to "${label}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update registration status.');
    } finally {
      setSavingRegStatus(false);
    }
  };
  const [deleteTarget, setDeleteTarget] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);

  const [spocList, setSpocList] = useState<SpocInfo[]>(SPOC_DIRECTORY);
  const [spocSearch, setSpocSearch] = useState('');
  const [editingSpocId, setEditingSpocId] = useState<string | null>(null);
  const [spocForm, setSpocForm] = useState<Omit<SpocInfo, 'id'>>(EMPTY_SPOC_FORM);
  const [savingSpoc, setSavingSpoc] = useState(false);
  const [spocModalOpen, setSpocModalOpen] = useState(false);
  const [spocModalError, setSpocModalError] = useState<string | null>(null);

  const [implTeamList, setImplTeamList] = useState<TeamMember[]>(IMPLEMENTATION_TEAM);
  const [implTeamSearch, setImplTeamSearch] = useState('');
  const [editingImplTeamId, setEditingImplTeamId] = useState<string | null>(null);
  const [implTeamForm, setImplTeamForm] = useState<Omit<TeamMember, 'id'>>(EMPTY_TEAM_FORM);
  const [savingImplTeam, setSavingImplTeam] = useState(false);
  const [implTeamModalOpen, setImplTeamModalOpen] = useState(false);
  const [implTeamModalError, setImplTeamModalError] = useState<string | null>(null);

  const loadImplTeam = useCallback(async () => {
    try {
      const res = await fetchSiteContent<TeamMember[]>('IMPLEMENTATION_TEAM');
      if (res.found && Array.isArray(res.content)) {
        setImplTeamList(res.content);
      } else {
        setImplTeamList(IMPLEMENTATION_TEAM);
      }
    } catch {
      // Fallback to static IMPLEMENTATION_TEAM
    }
  }, []);

  const loadSpocs = useCallback(async () => {
    try {
      const res = await fetchSiteContent<SpocInfo[]>('SPOC_DIRECTORY');
      if (res.found && Array.isArray(res.content)) {
        setSpocList(res.content);
      } else {
        setSpocList(SPOC_DIRECTORY);
      }
    } catch {
      // Fallback to static SPOC_DIRECTORY
    }
  }, []);

  const loadRegistrationOptions = useCallback(async () => {
    try {
      const data = await fetchRegistrationOptions();
      setCourseOptions(Array.isArray(data.courses) ? data.courses : []);
      setDepartmentOptions(Array.isArray(data.departments) ? data.departments : []);
      setTeamRoleOptions(Array.isArray(data.teamRoles) ? data.teamRoles : []);
    } catch {
      // Ignore if backend not restarted yet
    }
  }, []);

  const loadProblemStatements = useCallback(async () => {
    setLoadingProblems(true);
    try {
      const [sortBy, sortOrder] = psSort.split(':') as [string, 'asc' | 'desc'];
      const data = await fetchAdminProblemStatements({
        search: psSearch,
        domain: psDomainFilter,
        category: psCategoryFilter,
        status: psStatusFilter,
        sortBy,
        sortOrder,
        page: psPage,
        pageSize: psPageSize,
      });
      const safeItems = Array.isArray(data.items) ? data.items : [];
      setPsItems(safeItems);
      setPsTotal(data.total ?? 0);
      setPsTotalPages(data.totalPages ?? 1);
      setPsStats({
        total: data.stats?.total ?? 0,
        published: data.stats?.published ?? 0,
        draft: data.stats?.draft ?? 0,
        archived: data.stats?.archived ?? 0,
      });
      setPsDomains(Array.isArray(data.domains) ? data.domains : []);
      setPsOrganizations(Array.isArray(data.organizations) ? data.organizations : []);
      setSelectedPsIds((prev) => prev.filter((id) => safeItems.some((item) => item.id === id)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load problem statements.');
    } finally {
      setLoadingProblems(false);
    }
  }, [psSearch, psDomainFilter, psCategoryFilter, psStatusFilter, psSort, psPage, psPageSize]);

  const loadAll = useCallback(async () => {
    setLoadingTeams(true);
    setError(null);
    try {
      const me = await fetchCurrentUser();
      setCurrentUser(me);
      if (!me) {
        setTeams([]);
        setAdminUsers([]);
        setAuditLogs([]);
        return;
      }

      if (me.role === 'TEAM_LEADER') {
        return;
      }

      const teamList = await fetchTeams();
      setTeams(teamList);
      if (teamList.some((t) => t.teamAttendance === undefined)) {
        void hydrateTeamAttendance(teamList);
      }

      if (
        me.role === 'DEVELOPER' ||
        me.role === 'CO-ORDINATOR' ||
        me.role === 'SPOC'
      ) {
        const [users, inquiries] = await Promise.all([
          fetchAdminUsers().catch(() => [] as AuthUser[]),
          fetchAdminInquiries().catch(() => [] as InquiryRecord[]),
          loadProblemStatements(),
          loadRegistrationOptions(),
          loadIdeaPptInfo(),
          loadSpocs(),
          loadImplTeam(),
          loadHeroPulse(),
          loadRegistrationSettings(),
          loadAttendanceSettings(),
        ]);
        setAdminUsers(users);
        setInquiriesList(inquiries);
      } else if (me.role === 'OPERATOR') {
        await loadProblemStatements();
      }
      if (me.role === 'DEVELOPER') {
        const logs = await fetchAuditLogs().catch(() => [] as AuditLogEntry[]);
        setAuditLogs(logs);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoadingTeams(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (
      currentUser &&
      (currentUser.role === 'DEVELOPER' ||
        currentUser.role === 'CO-ORDINATOR' ||
        currentUser.role === 'SPOC' ||
        currentUser.role === 'OPERATOR')
    ) {
      void loadProblemStatements();
    }
  }, [currentUser, loadProblemStatements]);

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teams.filter((t) => {
      const matchesGender = genderFilter === 'All' || t.gender === genderFilter;
      const mode = t.participationMode === 'Online' ? 'Online' : 'Offline';
      const matchesMode = modeFilter === 'All' || mode === modeFilter;
      const matchesQuery =
        !q ||
        t.teamId.toLowerCase().includes(q) ||
        t.teamName.toLowerCase().includes(q) ||
        t.fullName.toLowerCase().includes(q) ||
        t.gmail.toLowerCase().includes(q) ||
        t.mobileNumber.includes(q);
      return matchesGender && matchesMode && matchesQuery;
    });
  }, [teams, searchQuery, genderFilter, modeFilter]);

  const stats = useMemo(() => {
    const male = teams.filter((t) => t.gender === 'Male').length;
    const female = teams.filter((t) => t.gender === 'Female').length;
    const other = teams.filter((t) => t.gender === 'Other').length;
    const offline = teams.filter((t) => (t.participationMode || 'Offline') === 'Offline').length;
    const online = teams.filter((t) => t.participationMode === 'Online').length;
    return { total: teams.length, male, female, other, offline, online };
  }, [teams]);

  const [attendanceFilter, setAttendanceFilter] = useState<'ALL' | 'PRESENT' | 'ABSENT' | 'UNMARKED'>('ALL');
  const [attendanceSearch, setAttendanceSearch] = useState('');
  const [attendanceModeFilter, setAttendanceModeFilter] = useState<'All' | 'Offline' | 'Online'>('All');
  const [exportingAttendance, setExportingAttendance] = useState(false);

  const [shortlistSearch, setShortlistSearch] = useState('');
  const [shortlistFilter, setShortlistFilter] = useState<'ALL' | 'SHORTLISTED' | 'ELIGIBLE'>('ALL');
  const [shortlistModeFilter, setShortlistModeFilter] = useState<'All' | 'Offline' | 'Online'>('All');
  const [selectedShortlistIds, setSelectedShortlistIds] = useState<string[]>([]);
  const [shortlistRound, setShortlistRound] = useState('Next Round');
  const [savingShortlist, setSavingShortlist] = useState(false);

  // Certificate Management state
  const [certStage, setCertStage] = useState<CertificateStage>('PRE_FINAL');
  const [certTemplates, setCertTemplates] = useState<{
    preFinal: CertificateTemplateInfo;
    final: CertificateTemplateInfo;
  }>({ preFinal: { found: false }, final: { found: false } });
  const [certUploadingStage, setCertUploadingStage] = useState<CertificateStage | null>(null);
  const [certParticipants, setCertParticipants] = useState<EligibleCertificateParticipant[]>([]);
  const [loadingCertParticipants, setLoadingCertParticipants] = useState(false);
  const [certSearch, setCertSearch] = useState('');
  const [selectedCertKeys, setSelectedCertKeys] = useState<string[]>([]);
  const [generatingCerts, setGeneratingCerts] = useState(false);
  const [certPreviewMap, setCertPreviewMap] = useState<Record<string, string>>({});
  const [activeCertPreview, setActiveCertPreview] = useState<{
    participantName: string;
    certificateId: string;
    stage: CertificateStage;
    imageData: string;
  } | null>(null);

  const loadCertificateManagement = useCallback(async (stage: CertificateStage) => {
    setLoadingCertParticipants(true);
    try {
      const [tpls, eligible] = await Promise.all([
        fetchCertificateTemplates(),
        fetchEligibleCertificateParticipants(stage),
      ]);
      setCertTemplates(tpls);
      setCertParticipants(eligible);
      setSelectedCertKeys((prev) =>
        prev.filter((k) => eligible.some((p) => p.participantKey === k))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load certificate data.');
    } finally {
      setLoadingCertParticipants(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'certificates' && canViewExtendedModules) {
      void loadCertificateManagement(certStage);
    }
  }, [activeTab, certStage, loadCertificateManagement]);

  const filteredCertParticipants = useMemo(() => {
    const q = certSearch.trim().toLowerCase();
    if (!q) return certParticipants;
    return certParticipants.filter(
      (p) =>
        p.teamId.toLowerCase().includes(q) ||
        p.teamName.toLowerCase().includes(q) ||
        p.participantName.toLowerCase().includes(q) ||
        p.participantEmail.toLowerCase().includes(q) ||
        p.certificateId.toLowerCase().includes(q)
    );
  }, [certParticipants, certSearch]);

  const handleUploadCertTemplate = async (
    stage: CertificateStage,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pptx')) {
      setError('Certificate template must be a .pptx file.');
      return;
    }
    setCertUploadingStage(stage);
    setError(null);
    setActionMsg(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => reject(new Error('Failed to read PPTX file.'));
        reader.readAsDataURL(file);
      });
      await uploadCertificateTemplate(stage, file.name, dataUrl);
      setActionMsg(
        `Uploaded ${stage === 'FINAL' ? 'Final Round' : 'Pre-Final Round'} PPTX template (${file.name}).`
      );
      await loadCertificateManagement(certStage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload certificate template.');
    } finally {
      setCertUploadingStage(null);
    }
  };

  const handleDeleteCertTemplate = async (stage: CertificateStage) => {
    setError(null);
    setActionMsg(null);
    try {
      await deleteCertificateTemplate(stage);
      setActionMsg(
        `Removed ${stage === 'FINAL' ? 'Final Round' : 'Pre-Final Round'} PPTX template.`
      );
      await loadCertificateManagement(certStage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete certificate template.');
    }
  };

  const handleGenerateAndPublishCerts = async () => {
    if (selectedCertKeys.length === 0) return;
    const activeTpl = certStage === 'FINAL' ? certTemplates.final : certTemplates.preFinal;
    if (!activeTpl.found) {
      setError(
        `Please upload a PPTX certificate template for ${
          certStage === 'FINAL' ? 'Final Round' : 'Pre-Final Round'
        } first.`
      );
      return;
    }

    setGeneratingCerts(true);
    setError(null);
    setActionMsg(null);
    try {
      const [tplData, allocations] = await Promise.all([
        downloadCertificateTemplateData(certStage),
        allocateCertificateIds(certStage, selectedCertKeys),
      ]);

      const preparedTemplate = await preparePptxTemplate(tplData.fileData);
      const renderedItems: Array<{
        certificateId: string;
        teamId: string;
        teamName: string;
        participantKey: string;
        participantName: string;
        participantEmail: string;
        participantRole: string;
        imageData: string;
      }> = [];

      const newPreviewEntries: Record<string, string> = {};
      for (const alloc of allocations) {
        const certDataUrl = await renderCertificateFromTemplate(preparedTemplate, {
          participantName: alloc.participantName,
          participantRole: alloc.participantRole,
          teamName: alloc.teamName,
          teamId: alloc.teamId,
          certificateId: alloc.certificateId,
          stage: certStage,
        });
        renderedItems.push({
          ...alloc,
          imageData: certDataUrl,
        });
        newPreviewEntries[`${certStage}:${alloc.participantKey}`] = certDataUrl;
      }

      await publishCertificates(certStage, renderedItems);
      setCertPreviewMap((prev) => ({ ...prev, ...newPreviewEntries }));
      setSelectedCertKeys([]);
      setActionMsg(
        `Generated and published ${renderedItems.length} ${
          certStage === 'FINAL' ? 'Final Round' : 'Pre-Final Round'
        } certificate(s) to student dashboards.`
      );
      await loadCertificateManagement(certStage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate certificates.');
    } finally {
      setGeneratingCerts(false);
    }
  };

  const shortlistStats = useMemo(() => {
    const shortlisted = teams.filter((t) => Boolean(t.isShortlisted)).length;
    const eligible = teams.filter(
      (t) => !t.isShortlisted && t.teamAttendance === 'PRESENT'
    ).length;
    return { total: teams.length, shortlisted, eligible };
  }, [teams]);

  const filteredShortlistTeams = useMemo(() => {
    const q = shortlistSearch.trim().toLowerCase();
    return teams.filter((t) => {
      const isShort = Boolean(t.isShortlisted);
      const isEligible = !isShort && t.teamAttendance === 'PRESENT';
      if (!isShort && !isEligible) return false;
      const matchesStatus =
        shortlistFilter === 'ALL' ||
        (shortlistFilter === 'SHORTLISTED' && isShort) ||
        (shortlistFilter === 'ELIGIBLE' && isEligible);
      const matchesMode =
        shortlistModeFilter === 'All' || (t.participationMode || 'Offline') === shortlistModeFilter;
      const matchesQuery =
        !q ||
        t.teamId.toLowerCase().includes(q) ||
        t.teamName.toLowerCase().includes(q) ||
        t.fullName.toLowerCase().includes(q) ||
        t.gmail.toLowerCase().includes(q) ||
        t.mobileNumber.includes(q);
      return matchesStatus && matchesMode && matchesQuery;
    });
  }, [teams, shortlistFilter, shortlistModeFilter, shortlistSearch]);

  const handleToggleShortlistSelection = (teamId: string) => {
    setSelectedShortlistIds((prev) =>
      prev.includes(teamId) ? prev.filter((id) => id !== teamId) : [...prev, teamId]
    );
  };

  const handleSelectAllShortlist = () => {
    const visibleIds = filteredShortlistTeams.map((t) => t.teamId);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedShortlistIds.includes(id));
    if (allSelected) {
      setSelectedShortlistIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedShortlistIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleUpdateShortlist = async (teamIds: string[], shortlisted: boolean) => {
    if (teamIds.length === 0) return;
    setSavingShortlist(true);
    setError(null);
    setActionMsg(null);
    try {
      const res = await updateTeamShortlist({
        teamIds,
        shortlisted,
        round: shortlistRound.trim() || 'Next Round',
      });
      const idSet = new Set(teamIds);
      setTeams((prev) =>
        prev.map((t) =>
          idSet.has(t.teamId)
            ? {
                ...t,
                isShortlisted: res.shortlisted,
                shortlistedAt: res.shortlistedAt,
                shortlistedBy: res.shortlistedBy,
                shortlistRound: res.round,
              }
            : t
        )
      );
      setSelectedShortlistIds((prev) => prev.filter((id) => !idSet.has(id)));
      setActionMsg(
        res.shortlisted
          ? `Shortlisted ${res.updatedCount} team(s) for ${res.round}.`
          : `Removed ${res.updatedCount} team(s) from shortlist.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update shortlist.');
    } finally {
      setSavingShortlist(false);
    }
  };

  const handleExportShortlistedExcel = () => {
    const shortlistedTeams = teams.filter((t) => Boolean(t.isShortlisted));
    if (shortlistedTeams.length === 0) {
      setError('No shortlisted teams available to export.');
      return;
    }
    const sheetData = shortlistedTeams.map((t, idx) => ({
      'S.No': idx + 1,
      'Team ID': t.teamId,
      'Team Name': t.teamName,
      'Team Leader': t.fullName,
      Gmail: t.gmail,
      Mobile: `+91 ${t.mobileNumber}`,
      Mode: t.participationMode || 'Offline',
      Round: t.shortlistRound || 'Next Round',
      'Shortlisted At': t.shortlistedAt
        ? new Date(t.shortlistedAt).toLocaleString('en-IN')
        : '',
    }));
    const ws = XLSX.utils.json_to_sheet(sheetData);
    ws['!cols'] = [
      { wch: 6 },
      { wch: 16 },
      { wch: 24 },
      { wch: 24 },
      { wch: 30 },
      { wch: 16 },
      { wch: 10 },
      { wch: 16 },
      { wch: 22 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Shortlisted Teams');
    XLSX.writeFile(wb, 'trinity-hack-2026-shortlisted-teams.xlsx');
    setActionMsg(`Exported ${shortlistedTeams.length} shortlisted team(s) to Excel.`);
  };

  const handleExportAttendanceExcel = async () => {
    setExportingAttendance(true);
    setError(null);
    setActionMsg(null);
    try {
      let rows: Array<{
        teamId: string;
        individualName: string;
        individualGmail: string;
        mode: string;
        individualAttendanceStatus: 'Present' | 'Absent' | 'Unmarked';
      }> = [];

      try {
        rows = await fetchAttendanceExportRows();
      } catch {
        const formatAtt = (raw?: string): 'Present' | 'Absent' | 'Unmarked' => {
          if (raw === 'PRESENT') return 'Present';
          if (raw === 'ABSENT') return 'Absent';
          return 'Unmarked';
        };
        const detailsList = await Promise.all(
          teams.map((t) => fetchTeamDetails(t.teamId).catch(() => null))
        );
        for (const d of detailsList) {
          if (!d) continue;
          const mode = d.team.participationMode || 'Offline';
          rows.push({
            teamId: d.team.teamId,
            individualName: d.team.fullName,
            individualGmail: d.team.gmail,
            mode,
            individualAttendanceStatus: formatAtt(d.team.leaderAttendance),
          });
          for (const m of d.members) {
            rows.push({
              teamId: d.team.teamId,
              individualName: m.fullName,
              individualGmail: m.email || '',
              mode,
              individualAttendanceStatus: formatAtt(m.attendance),
            });
          }
        }
      }

      if (rows.length === 0) {
        setError('No team attendance records available to export.');
        return;
      }

      const sheetData = rows.map((r) => ({
        'Team ID': r.teamId,
        'Individual Name': r.individualName,
        'Individual Gmail': r.individualGmail,
        Mode: r.mode,
        'Individual Attendance Status': r.individualAttendanceStatus,
      }));

      const ws = XLSX.utils.json_to_sheet(sheetData);
      ws['!cols'] = [
        { wch: 16 },
        { wch: 28 },
        { wch: 32 },
        { wch: 12 },
        { wch: 28 },
      ];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Attendance Records');
      XLSX.writeFile(wb, 'trinity-hack-2026-attendance.xlsx');
      setActionMsg(`Exported ${rows.length} attendance record(s) into one sheet.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export attendance.');
    } finally {
      setExportingAttendance(false);
    }
  };

  const attendanceStats = useMemo(() => {
    const present = teams.filter((t) => t.teamAttendance === 'PRESENT').length;
    const absent = teams.filter((t) => t.teamAttendance === 'ABSENT').length;
    const unmarked = teams.length - present - absent;
    return { total: teams.length, present, absent, unmarked };
  }, [teams]);

  const filteredAttendanceTeams = useMemo(() => {
    const q = attendanceSearch.trim().toLowerCase();
    return teams.filter((t) => {
      const att = t.teamAttendance || 'UNMARKED';
      const matchesStatus = attendanceFilter === 'ALL' || att === attendanceFilter;
      const matchesMode =
        attendanceModeFilter === 'All' || (t.participationMode || 'Offline') === attendanceModeFilter;
      const matchesQuery =
        !q ||
        t.teamId.toLowerCase().includes(q) ||
        t.teamName.toLowerCase().includes(q) ||
        t.fullName.toLowerCase().includes(q) ||
        t.gmail.toLowerCase().includes(q) ||
        t.mobileNumber.includes(q);
      return matchesStatus && matchesMode && matchesQuery;
    });
  }, [teams, attendanceFilter, attendanceModeFilter, attendanceSearch]);

  const isDeveloper = currentUser?.role === 'DEVELOPER';
  const canManageTeams =
    currentUser?.role === 'DEVELOPER' || currentUser?.role === 'CO-ORDINATOR';
  const canViewExtendedModules = canManageTeams || currentUser?.role === 'SPOC';
  const canViewProblems = canViewExtendedModules || currentUser?.role === 'OPERATOR';

  useEffect(() => {
    if (!currentUser) return;
    if (activeTab === 'audit' && !isDeveloper) {
      setActiveTab('teams');
    } else if (
      (activeTab === 'admins' ||
        activeTab === 'shortlist' ||
        activeTab === 'certificates' ||
        activeTab === 'options' ||
        activeTab === 'pptx' ||
        activeTab === 'spocs' ||
        activeTab === 'team' ||
        activeTab === 'pulse' ||
        activeTab === 'inquiries') &&
      !canViewExtendedModules
    ) {
      setActiveTab('teams');
    } else if (activeTab === 'problems' && !canViewProblems) {
      setActiveTab('teams');
    }
  }, [currentUser, activeTab, isDeveloper, canViewExtendedModules, canViewProblems]);

  const hydrateTeamAttendance = useCallback(async (teamList: RegisteredTeam[]) => {
    const missing = teamList.filter((t) => t.teamAttendance === undefined);
    if (missing.length === 0) return;
    const detailsList = await Promise.all(
      missing.map((t) => fetchTeamDetails(t.teamId).catch(() => null))
    );
    const byId = new Map<string, RegisteredTeam>();
    detailsList.forEach((d) => {
      if (!d) return;
      byId.set(d.team.teamId, {
        ...d.team,
        memberCount: d.members.length,
        memberPresentCount: d.members.filter((m) => m.attendance === 'PRESENT').length,
        memberAbsentCount: d.members.filter((m) => m.attendance === 'ABSENT').length,
      });
    });
    if (byId.size > 0) {
      setTeams((prev) => prev.map((t) => byId.get(t.teamId) ?? t));
    }
  }, []);

  useEffect(() => {
    if (
      (activeTab === 'attendance' || activeTab === 'shortlist') &&
      currentUser &&
      currentUser.role !== 'TEAM_LEADER'
    ) {
      void fetchTeams()
        .then((teamList) => {
          setTeams(teamList);
          if (teamList.some((t) => t.teamAttendance === undefined)) {
            void hydrateTeamAttendance(teamList);
          }
        })
        .catch(() => {
          // Ignore silent refresh error
        });
    }
  }, [activeTab, currentUser, hydrateTeamAttendance]);

  const openCreateAdminModal = () => {
    setActionMsg(null);
    setError(null);
    setAdminModalError(null);
    setEditingAdminId(null);
    setShowAdminPassword(false);
    setNewAdmin({
      name: '',
      email: '',
      password: '',
      mobileNumber: '',
      gender: 'Male',
      department: '',
      role: 'CO-ORDINATOR',
    });
    setAdminModalOpen(true);
  };

  const handleEditAdmin = (user: AuthUser) => {
    if (user.isProtected) return;
    setActionMsg(null);
    setError(null);
    setAdminModalError(null);
    setEditingAdminId(user.id);
    setShowAdminPassword(false);
    setNewAdmin({
      name: user.name,
      email: user.email,
      password: '',
      mobileNumber: user.mobileNumber || '',
      gender: user.gender || 'Male',
      department: user.department || '',
      role:
        user.role === 'CO-ORDINATOR' || user.role === 'SPOC' || user.role === 'OPERATOR'
          ? user.role
          : 'CO-ORDINATOR',
    });
    setAdminModalOpen(true);
  };

  const handleCancelAdminModal = () => {
    setAdminModalOpen(false);
    setEditingAdminId(null);
    setAdminModalError(null);
    setShowAdminPassword(false);
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    setError(null);
    setAdminModalError(null);
    setSavingAdmin(true);
    try {
      if (editingAdminId !== null) {
        await updateAdminUser(editingAdminId, {
          name: newAdmin.name,
          email: newAdmin.email,
          role: newAdmin.role,
          mobileNumber: newAdmin.mobileNumber,
          gender: newAdmin.gender,
          department: newAdmin.department,
          ...(newAdmin.password.trim() ? { password: newAdmin.password } : {}),
        });
        setActionMsg(`Updated account "${newAdmin.name}".`);
      } else {
        await createAdminUser(newAdmin);
        setActionMsg('Co-ordinator / SPOC account created.');
      }
      setNewAdmin({
        name: '',
        email: '',
        password: '',
        mobileNumber: '',
        gender: 'Male',
        department: '',
        role: 'CO-ORDINATOR',
      });
      setEditingAdminId(null);
      setAdminModalOpen(false);
      await loadAll();
    } catch (err) {
      setAdminModalError(err instanceof Error ? err.message : 'Failed to save account.');
    } finally {
      setSavingAdmin(false);
    }
  };

  const openCreateSpocModal = () => {
    setActionMsg(null);
    setError(null);
    setSpocModalError(null);
    setEditingSpocId(null);
    setSpocForm(EMPTY_SPOC_FORM);
    setSpocModalOpen(true);
  };

  const handleSaveSpoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    setError(null);
    setSpocModalError(null);
    const trimmed: Omit<SpocInfo, 'id'> = {
      name: spocForm.name.trim(),
      designation: spocForm.designation.trim(),
      institute: spocForm.institute.trim(),
      department: spocForm.department.trim(),
      city: spocForm.city.trim(),
      email: spocForm.email.trim(),
      phone: spocForm.phone.trim(),
      officeHours: spocForm.officeHours.trim(),
      sihCode: spocForm.sihCode.trim(),
    };
    if (!trimmed.name || !trimmed.designation || !trimmed.institute || !trimmed.email || !trimmed.phone) {
      setSpocModalError('Name, designation, institute, email, and phone are required.');
      return;
    }

    setSavingSpoc(true);
    try {
      const nextList: SpocInfo[] = editingSpocId
        ? spocList.map((item) => (item.id === editingSpocId ? { ...trimmed, id: editingSpocId } : item))
        : [...spocList, { ...trimmed, id: `spoc-${Date.now()}` }];

      await saveSiteContent('SPOC_DIRECTORY', nextList);
      setSpocList(nextList);
      setEditingSpocId(null);
      setSpocForm(EMPTY_SPOC_FORM);
      setSpocModalOpen(false);
      setActionMsg(
        editingSpocId
          ? `Updated SPOC "${trimmed.name}" on the landing page.`
          : `Added SPOC "${trimmed.name}" to the landing page.`
      );
    } catch (err) {
      setSpocModalError(err instanceof Error ? err.message : 'Failed to save SPOC directory.');
    } finally {
      setSavingSpoc(false);
    }
  };

  const handleEditSpoc = (item: SpocInfo) => {
    setActionMsg(null);
    setError(null);
    setSpocModalError(null);
    setEditingSpocId(item.id);
    setSpocForm({
      name: item.name,
      designation: item.designation,
      institute: item.institute,
      department: item.department,
      city: item.city,
      email: item.email,
      phone: item.phone,
      officeHours: item.officeHours,
      sihCode: item.sihCode,
    });
    setSpocModalOpen(true);
  };

  const handleCancelSpocEdit = () => {
    setEditingSpocId(null);
    setSpocForm(EMPTY_SPOC_FORM);
    setSpocModalError(null);
    setSpocModalOpen(false);
  };

  const handleResetSpocs = async () => {
    setActionMsg(null);
    setError(null);
    setSavingSpoc(true);
    try {
      await saveSiteContent('SPOC_DIRECTORY', SPOC_DIRECTORY);
      setSpocList(SPOC_DIRECTORY);
      setEditingSpocId(null);
      setSpocForm(EMPTY_SPOC_FORM);
      setActionMsg('Restored default Institute SPOCs & Nodal Coordinators.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to restore defaults.');
    } finally {
      setSavingSpoc(false);
    }
  };

  const openCreateImplTeamModal = () => {
    setActionMsg(null);
    setError(null);
    setImplTeamModalError(null);
    setEditingImplTeamId(null);
    setImplTeamForm(EMPTY_TEAM_FORM);
    setImplTeamModalOpen(true);
  };

  const handleSaveImplTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    setError(null);
    setImplTeamModalError(null);
    const name = implTeamForm.name.trim();
    const trimmed: Omit<TeamMember, 'id'> = {
      name,
      role: implTeamForm.role.trim(),
      designation: implTeamForm.designation.trim(),
      department: implTeamForm.department.trim(),
      responsibilities: implTeamForm.responsibilities.trim(),
      email: implTeamForm.email.trim(),
      phone: (implTeamForm.phone || '').trim(),
      category: implTeamForm.category,
      initials: (implTeamForm.initials.trim() || computeInitials(name)).toUpperCase().slice(0, 3),
    };
    if (!trimmed.name || !trimmed.role || !trimmed.email) {
      setImplTeamModalError('Name, role, and email are required.');
      return;
    }

    setSavingImplTeam(true);
    try {
      const nextList: TeamMember[] = editingImplTeamId
        ? implTeamList.map((item) =>
            item.id === editingImplTeamId ? { ...trimmed, id: editingImplTeamId } : item
          )
        : [...implTeamList, { ...trimmed, id: `tm-${Date.now()}` }];

      await saveSiteContent('IMPLEMENTATION_TEAM', nextList);
      setImplTeamList(nextList);
      setEditingImplTeamId(null);
      setImplTeamForm(EMPTY_TEAM_FORM);
      setImplTeamModalOpen(false);
      setActionMsg(
        editingImplTeamId
          ? `Updated "${trimmed.name}" in Implementation Team.`
          : `Added "${trimmed.name}" to Implementation Team.`
      );
    } catch (err) {
      setImplTeamModalError(
        err instanceof Error ? err.message : 'Failed to save Implementation Team.'
      );
    } finally {
      setSavingImplTeam(false);
    }
  };

  const handleEditImplTeam = (item: TeamMember) => {
    setActionMsg(null);
    setError(null);
    setImplTeamModalError(null);
    setEditingImplTeamId(item.id);
    setImplTeamForm({
      name: item.name,
      role: item.role,
      designation: item.designation,
      department: item.department,
      responsibilities: item.responsibilities,
      email: item.email,
      phone: item.phone || '',
      category: item.category,
      initials: item.initials,
    });
    setImplTeamModalOpen(true);
  };

  const handleCancelImplTeamEdit = () => {
    setEditingImplTeamId(null);
    setImplTeamForm(EMPTY_TEAM_FORM);
    setImplTeamModalError(null);
    setImplTeamModalOpen(false);
  };

  const handleRoleChange = async (userId: number, role: 'CO-ORDINATOR' | 'SPOC' | 'OPERATOR') => {
    setActionMsg(null);
    setError(null);
    try {
      await updateAdminUserRole(userId, role);
      setActionMsg('User role updated.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role.');
    }
  };

  const handleDeleteUser = async (userId: number) => {
    setActionMsg(null);
    setError(null);
    try {
      await deleteAdminUser(userId);
      setActionMsg('User deleted.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user.');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'S.No',
      'Team ID',
      'Team Name',
      'Team Leader',
      'Gmail',
      'Gender',
      'Mobile Number',
      'Mode',
      'Registered At',
    ];
    const rows = filteredTeams.map((t, i) => [
      String(i + 1),
      t.teamId,
      `"${t.teamName.replace(/"/g, '""')}"`,
      `"${t.fullName.replace(/"/g, '""')}"`,
      t.gmail,
      t.gender,
      t.mobileNumber,
      t.participationMode || 'Offline',
      t.createdAt,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'trinity-hack-registered-teams.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPsExcel = async () => {
    setExportingPs(true);
    setError(null);
    setActionMsg(null);
    try {
      const [sortBy, sortOrder] = psSort.split(':') as [string, 'asc' | 'desc'];
      const res = await fetchAdminProblemStatements({
        search: psSearch || undefined,
        status: psStatusFilter !== 'ALL' ? psStatusFilter : undefined,
        category: psCategoryFilter !== 'All' ? psCategoryFilter : undefined,
        domain: psDomainFilter !== 'All' ? psDomainFilter : undefined,
        sortBy,
        sortOrder,
        page: 1,
        pageSize: 500,
      });
      if (res.items.length === 0) {
        setError('No problem statements match the current filters to export.');
        return;
      }
      const sheetRows = res.items.map((item) => ({
        'PS ID': item.psId,
        Title: item.title,
        Description: item.description,
        Domain: item.domain,
        Category: item.category,
        Organization: item.organization,
        Status: item.status,
        'Updated At': item.updatedAt,
      }));
      const worksheet = XLSX.utils.json_to_sheet(sheetRows);
      worksheet['!cols'] = [
        { wch: 14 },
        { wch: 36 },
        { wch: 52 },
        { wch: 20 },
        { wch: 18 },
        { wch: 28 },
        { wch: 12 },
        { wch: 22 },
      ];
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Problem Statements');
      XLSX.writeFile(workbook, 'trinity-hack-problem-statements.xlsx');
      setActionMsg(`Exported ${res.items.length} problem statement(s) to Excel.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export problem statements.');
    } finally {
      setExportingPs(false);
    }
  };

  const handleDownloadPsSampleExcel = () => {
    const sampleRows = [
      {
        Title: 'Smart Campus Energy Optimizer',
        Description:
          'Build an IoT and AI-driven dashboard to monitor classroom power usage and automate HVAC/lighting schedules.',
        Domain: 'Smart Automation',
        Category: 'Interdisciplinary',
        Organization: 'Trinity College of Engineering and Technology (Autonomous), Peddapalli.',
        Status: 'DRAFT',
      },
    ];
    const worksheet = XLSX.utils.json_to_sheet(sampleRows);
    worksheet['!cols'] = [
      { wch: 34 },
      { wch: 56 },
      { wch: 20 },
      { wch: 18 },
      { wch: 38 },
      { wch: 12 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Problem Statements');
    XLSX.writeFile(workbook, 'trinity-hack-problem-statements-template.xlsx');
  };

  const openPsImportModal = () => {
    setPsImportFilename(null);
    setPsImportRows([]);
    setPsImportError(null);
    setPsImportModalOpen(true);
  };

  const handlePsExcelFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPsImportError(null);
    setPsImportRows([]);
    setPsImportFilename(file.name);

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.xls') && !lowerName.endsWith('.xlsx')) {
      setPsImportError('Please select a valid Excel file (.xls or .xlsx).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPsImportError('Excel file size must be 5 MB or smaller.');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setPsImportError('The uploaded Excel file contains no worksheets.');
        return;
      }
      const sheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      if (rawRows.length === 0) {
        setPsImportError('The worksheet is empty. Add at least one problem statement row.');
        return;
      }
      if (rawRows.length > 300) {
        setPsImportError('Maximum 300 problem statements can be imported per Excel file.');
        return;
      }

      const pickField = (row: Record<string, unknown>, keys: string[]): string => {
        for (const key of Object.keys(row)) {
          const normalized = key.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
          if (keys.includes(normalized)) {
            return String(row[key] ?? '').trim();
          }
        }
        return '';
      };

      const parsed = rawRows.map((row, idx) => {
        const title = pickField(row, ['title', 'pstitle', 'problemtitle']);
        const rawDescription = pickField(row, ['description', 'desc', 'problemdescription', 'statement']);
        const description = rawDescription || title;
        const domain = pickField(row, ['domain', 'theme', 'track']);
        const rawOrganization = pickField(row, [
          'organization',
          'organizedby',
          'organisation',
          'org',
          'ministry',
          'company',
          'institute',
          'department',
          'dept',
        ]);
        const organization =
          rawOrganization ||
          'Trinity College of Engineering and Technology (Autonomous), Peddapalli.';
        const rawCategory = pickField(row, ['category', 'type']);
        const rawStatus = pickField(row, ['status', 'state']);
        const eligibility = pickField(row, ['eligibility']);

        const catLower = rawCategory.toLowerCase();
        const category: ProblemStatementCategory =
          catLower === 'hardware'
            ? 'Hardware'
            : catLower === 'interdisciplinary'
            ? 'Interdisciplinary'
            : 'Software';

        const statusUpper = rawStatus.toUpperCase();
        const status: 'DRAFT' | 'PUBLISHED' =
          statusUpper === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT';

        const errors: string[] = [];
        if (title.length < 3 || title.length > 500) {
          errors.push('Title must be 3–500 characters');
        }
        if (description.length < 3 || description.length > 15000) {
          errors.push('Description must be 3–15000 characters');
        }
        if (domain.length < 2 || domain.length > 100) {
          errors.push('Domain must be 2–100 characters');
        }
        if (organization.length < 2 || organization.length > 150) {
          errors.push('Organization must be 2–150 characters');
        }
        if (
          rawCategory &&
          !['software', 'hardware', 'interdisciplinary'].includes(catLower)
        ) {
          errors.push('Category must be Software, Hardware, or Interdisciplinary');
        }
        if (rawStatus && !['DRAFT', 'PUBLISHED'].includes(statusUpper)) {
          errors.push('Status must be DRAFT or PUBLISHED');
        }

        return {
          rowNum: idx + 1,
          data: {
            psId: '',
            title,
            description,
            domain,
            category,
            organization,
            eligibility,
            attachmentUrl: '',
            attachmentName: '',
            status,
          },
          errors,
        };
      });

      setPsImportRows(parsed);
    } catch {
      setPsImportError('Unable to parse Excel file. Ensure it is a valid .xls or .xlsx workbook.');
    }
  };

  const handleConfirmPsImport = async () => {
    const validItems = psImportRows.filter((r) => r.errors.length === 0).map((r) => r.data);
    if (validItems.length === 0) return;

    setImportingPs(true);
    setPsImportError(null);
    setActionMsg(null);
    setError(null);
    try {
      const result = await bulkImportProblemStatements(validItems);
      setPsImportModalOpen(false);
      setPsImportRows([]);
      setPsImportFilename(null);
      setActionMsg(`Imported ${result.importedCount} problem statement(s) from Excel.`);
      await loadProblemStatements();
      if (isDeveloper) {
        const logs = await fetchAuditLogs();
        setAuditLogs(logs);
      }
    } catch (err) {
      setPsImportError(err instanceof Error ? err.message : 'Failed to import problem statements.');
    } finally {
      setImportingPs(false);
    }
  };

  const tabTitles: Record<DashboardTab, { title: string; subtitle: string }> = {
    teams: {
      title: 'Registered Teams',
      subtitle: 'Live directory of TRINITY HACK team leaders synced with Turso.',
    },
    attendance: {
      title: 'Team Attendance',
      subtitle: 'Displays all teams and shows which teams are Present, Absent, or Unmarked.',
    },
    shortlist: {
      title: 'Team Shortlisting',
      subtitle: 'Search by Team ID, select eligible teams, and shortlist them for the next round.',
    },
    certificates: {
      title: 'Certificate Management',
      subtitle: 'Upload PPTX templates for Pre-Final & Final rounds and publish personalized certificates.',
    },
    problems: {
      title: 'Problem Statements',
      subtitle: 'Create, edit, publish, and manage hackathon challenges synced live to the landing page.',
    },
    options: {
      title: 'Courses & Departments',
      subtitle: 'Add, update, or remove Course Types and Department Codes shown on the registration form.',
    },
    pptx: {
      title: 'Idea PPT & Guidelines',
      subtitle: 'Upload the official .pptx template and Guidelines .pdf for participants on the landing page.',
    },
    spocs: {
      title: 'Institute SPOCs & Nodal Coordinators',
      subtitle: 'Add, update, or delete SPOCs and Nodal Coordinators displayed on the landing page.',
    },
    team: {
      title: 'Implementation Team',
      subtitle: 'Add, update, or delete Core Organizers & Technical Committee members on the landing page.',
    },
    pulse: {
      title: 'Hackathon Pulse & Updates',
      subtitle: 'Manage the live announcements, status tags, and countdown displayed in the Hero section.',
    },
    inquiries: {
      title: 'Contact Inquiries',
      subtitle: 'View and manage inquiries submitted via the "Send an Inquiry" form on the landing page.',
    },
    admins: {
      title: 'Co-ordinators & RBAC',
      subtitle: 'Manage Co-ordinator, SPOC, and Operator accounts. Permanent DEVELOPER account is locked.',
    },
    audit: {
      title: 'Security Audit Log',
      subtitle: 'Immutable log of logins, role changes, and protected account safeguards.',
    },
  };

  const openCreatePsModal = () => {
    setEditingPs(null);
    setPsForm({ ...EMPTY_PS_FORM, psId: 'Generating...' });
    setPsModalError(null);
    setPsModalOpen(true);
    void fetchNextProblemStatementId()
      .then((nextId) => {
        setPsForm((s) => ({ ...s, psId: nextId }));
      })
      .catch((err) => {
        setPsForm((s) => ({ ...s, psId: '' }));
        setPsModalError(err instanceof Error ? err.message : 'Unable to fetch next ID.');
      });
  };

  const openEditPsModal = (item: ProblemStatementRecord) => {
    setEditingPs(item);
    setPsForm({
      psId: item.psId,
      title: item.title,
      description: item.description,
      domain: item.domain,
      organization: item.organization,
      category: item.category,
      eligibility: item.eligibility,
      attachmentUrl: item.attachmentUrl,
      attachmentName: item.attachmentName,
      status: item.status,
    });
    setPsModalError(null);
    setPsModalOpen(true);
  };

  const handleSaveProblemStatement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPs(true);
    setActionMsg(null);
    setPsModalError(null);
    setError(null);
    try {
      if (editingPs) {
        await updateProblemStatement(editingPs.id, psForm);
        setActionMsg(`Updated problem statement ${editingPs.psId}.`);
      } else {
        const created = await createProblemStatement(psForm);
        setActionMsg(`Created problem statement ${created.psId}.`);
      }
      setPsModalOpen(false);
      setEditingPs(null);
      await loadProblemStatements();
      if (isDeveloper) {
        const logs = await fetchAuditLogs();
        setAuditLogs(logs);
      }
    } catch (err) {
      setPsModalError(err instanceof Error ? err.message : 'Unable to save problem statement.');
    } finally {
      setSavingPs(false);
    }
  };

  const handleTogglePsStatus = async (
    item: ProblemStatementRecord,
    targetStatus?: ProblemStatementStatus
  ) => {
    const nextStatus: ProblemStatementStatus =
      targetStatus ?? (item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED');
    setActionMsg(null);
    setError(null);
    try {
      await toggleProblemStatementStatus(item.id, nextStatus);
      setActionMsg(
        `${
          nextStatus === 'PUBLISHED'
            ? 'Published'
            : nextStatus === 'ARCHIVED'
            ? 'Archived'
            : 'Unpublished'
        } ${item.psId}.`
      );
      await loadProblemStatements();
      if (isDeveloper) {
        const logs = await fetchAuditLogs();
        setAuditLogs(logs);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const selectedPsRecords = useMemo(
    () => psItems.filter((item) => selectedPsIds.includes(item.id)),
    [psItems, selectedPsIds]
  );

  const allVisibleSelected =
    psItems.length > 0 && psItems.every((item) => selectedPsIds.includes(item.id));

  const handleToggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedPsIds([]);
    } else {
      setSelectedPsIds(psItems.map((item) => item.id));
    }
  };

  const handleToggleSelectOne = (id: number) => {
    setSelectedPsIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirmBulkPublish = async () => {
    if (selectedPsIds.length === 0) return;
    setBulkPublishing(true);
    setActionMsg(null);
    setError(null);
    try {
      const res = await bulkPublishProblemStatements(selectedPsIds);
      void res;
      setConfirmBulkPublishOpen(false);
      setSelectedPsIds([]);
      await loadProblemStatements();
      if (isDeveloper) {
        const logs = await fetchAuditLogs();
        setAuditLogs(logs);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish selected statements.');
    } finally {
      setBulkPublishing(false);
    }
  };

  const handleDeletePs = (item: ProblemStatementRecord) => {
    setDeleteTarget({
      title: `Delete ${item.psId}?`,
      description: `This will permanently remove "${item.title}" from the portal.`,
      onConfirm: async () => {
        setActionMsg(null);
        setError(null);
        await deleteProblemStatement(item.id);
        setActionMsg(`Deleted problem statement ${item.psId}.`);
        await loadProblemStatements();
        if (isDeveloper) {
          const logs = await fetchAuditLogs();
          setAuditLogs(logs);
        }
      },
    });
  };

  const handleSignOut = () => {
    clearAuthToken();
    setCurrentUser(null);
    setTeams([]);
    setAdminUsers([]);
    setAuditLogs([]);
    window.location.hash = '#login';
  };

  if (loadingTeams && !currentUser) {
    return (
      <div className="min-h-screen bg-[#F9F6F0] text-[#171412] flex items-center justify-center p-6">
        <div className="paper-card rounded-3xl px-8 py-10 text-center space-y-3 border border-[#E4DDD0] shadow-xs">
          <Loader2 className="w-6 h-6 animate-spin text-[#E85D3F] mx-auto" />
          <p className="text-sm font-semibold text-[#171412]">Loading dashboard workspace...</p>
          <p className="text-xs text-[#635B52]">Verifying session and syncing live data.</p>
        </div>
      </div>
    );
  }

  if (!loadingTeams && !currentUser) {
    return (
      <div className="min-h-screen bg-[#F9F6F0] text-[#171412] flex items-center justify-center p-4">
        <div className="paper-card rounded-3xl max-w-md w-full p-8 text-center space-y-5 shadow-md">
          <div className="w-12 h-12 rounded-2xl bg-[#FCEEE9] border border-[#F3D2C9] text-[#E85D3F] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-[#171412]">
              Dashboard Access Restricted
            </h1>
            <p className="text-sm text-[#635B52]">
              Please sign in with an authorized Developer, Admin, or SPOC account to view
              registered teams.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <a
              href="#login"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold"
            >
              <LogIn className="w-4 h-4" />
              Sign In to Portal
            </a>
            <a
              href="#home"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-[#171412] text-xs font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Home
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (currentUser?.role === 'TEAM_LEADER') {
    return <StudentDashboard currentUser={currentUser} onSignOut={handleSignOut} />;
  }

  const renderPsPaginationBar = (position: 'top' | 'bottom') => (
    <div
      className={`px-4 py-3 ${
        position === 'top' ? 'border-b' : 'border-t'
      } border-[#E4DDD0] bg-[#FAF7F2]/70 flex flex-wrap items-center justify-between gap-3 text-xs text-[#635B52]`}
    >
      <span>
        Showing <strong className="text-[#171412]">{psItems.length}</strong> of{' '}
        <strong className="text-[#171412]">{psTotal}</strong> results
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={psPage <= 1}
          onClick={() => {
            setPsPage((p) => Math.max(1, p - 1));
            workspaceContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#E4DDD0] text-xs font-semibold text-[#171412] disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Prev
        </button>
        <span className="font-mono-code text-[11px] font-semibold px-2">
          Page {psPage} / {psTotalPages}
        </span>
        <button
          type="button"
          disabled={psPage >= psTotalPages}
          onClick={() => {
            setPsPage((p) => Math.min(psTotalPages, p + 1));
            workspaceContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FFFDF9] border border-[#E4DDD0] text-xs font-semibold text-[#171412] disabled:opacity-40 cursor-pointer"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  const handleSavePulseSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPulse(true);
    setActionMsg(null);
    setError(null);
    try {
      await saveSiteContent('HERO_PULSE', heroPulse);
      setActionMsg('Hackathon Pulse & countdown settings saved to the landing page.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save Hackathon Pulse settings.');
    } finally {
      setSavingPulse(false);
    }
  };

  const openAddPulseModal = () => {
    setEditingPulseId(null);
    setPulseItemForm({ date: '', title: '', tag: 'Update', href: '#problems' });
    setPulseModalError(null);
    setPulseModalOpen(true);
  };

  const openEditPulseModal = (item: HeroPulseItem) => {
    setEditingPulseId(item.id);
    setPulseItemForm({
      date: item.date,
      title: item.title,
      tag: item.tag,
      href: item.href || '#problems',
    });
    setPulseModalError(null);
    setPulseModalOpen(true);
  };

  const handleSavePulseItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const date = pulseItemForm.date.trim();
    const title = pulseItemForm.title.trim();
    if (!date || !title) {
      setPulseModalError('Date and Update Title are required.');
      return;
    }
    setSavingPulse(true);
    setPulseModalError(null);
    setActionMsg(null);
    setError(null);
    try {
      const nextItems =
        editingPulseId !== null
          ? heroPulse.items.map((it) =>
              it.id === editingPulseId
                ? { ...it, date, title, tag: pulseItemForm.tag, href: pulseItemForm.href?.trim() || '#problems' }
                : it
            )
          : [
              ...heroPulse.items,
              {
                id: `pulse-${Date.now()}`,
                date,
                title,
                tag: pulseItemForm.tag,
                href: pulseItemForm.href?.trim() || '#problems',
              },
            ];
      const nextPulse: HeroPulseContent = { ...heroPulse, items: nextItems };
      await saveSiteContent('HERO_PULSE', nextPulse);
      setHeroPulse(nextPulse);
      setPulseModalOpen(false);
      setEditingPulseId(null);
      setActionMsg(
        editingPulseId !== null
          ? 'Updated Hackathon Pulse announcement.'
          : 'Added new Hackathon Pulse announcement.'
      );
    } catch (err) {
      setPulseModalError(
        err instanceof Error ? err.message : 'Unable to save announcement.'
      );
    } finally {
      setSavingPulse(false);
    }
  };

  const handleDeletePulseItem = (item: HeroPulseItem) => {
    setDeleteTarget({
      title: 'Delete Pulse Update',
      description: `Remove "${item.title}" from the landing page Hackathon Pulse card?`,
      onConfirm: async () => {
        const nextPulse: HeroPulseContent = {
          ...heroPulse,
          items: heroPulse.items.filter((it) => it.id !== item.id),
        };
        await saveSiteContent('HERO_PULSE', nextPulse);
        setHeroPulse(nextPulse);
        setActionMsg(`Removed "${item.title}" from Hackathon Pulse.`);
      },
    });
  };

  const handleResetPulseDefaults = async () => {
    setSavingPulse(true);
    setActionMsg(null);
    setError(null);
    try {
      await saveSiteContent('HERO_PULSE', DEFAULT_HERO_PULSE);
      setHeroPulse(DEFAULT_HERO_PULSE);
      setActionMsg('Restored default Hackathon Pulse & Updates.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset Hackathon Pulse.');
    } finally {
      setSavingPulse(false);
    }
  };

  return (
    <div
      id="dashboard"
      className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#F9F6F0] text-[#171412] flex flex-col lg:flex-row"
    >
      {/* Mobile Top Brand Bar */}
      <div className="lg:hidden sticky top-0 z-30 bg-[#F4EFE6]/95 backdrop-blur-md border-b border-[#E4DDD0] px-4 py-3 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 rounded-xl bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
          <a href="#home" className="inline-flex items-baseline gap-1.5">
            <span className="font-display font-extrabold text-lg tracking-[-0.03em] text-[#171412]">
              TRINITY
            </span>
            <span className="font-display font-extrabold text-lg italic text-[#E85D3F]">
              HACK
            </span>
          </a>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono-code text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FFFDF9] border border-[#E4DDD0] text-[#635B52]">
            Console
          </span>
        </div>
      </div>

      {/* Mobile Slide-Over Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#171412]/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Calm Paper-and-Ink Sidebar (Collapsible on Desktop + Slide Drawer on Mobile) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#F4EFE6] text-[#171412] border-r border-[#E4DDD0] flex flex-col shrink-0 transition-all duration-200 lg:static ${
          mobileNavOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        } ${
          sidebarOpen
            ? 'lg:translate-x-0 lg:w-64'
            : 'lg:-translate-x-full lg:w-0 lg:overflow-hidden lg:border-r-0'
        }`}
      >
        {/* Brand Header (aligned with top workspace bar) */}
        <div className="px-5 py-4 lg:h-19 border-b border-[#E4DDD0] flex items-center justify-between shrink-0">
          <a href="#home" className="inline-flex items-baseline gap-1.5">
            <span className="font-display font-extrabold text-lg tracking-[-0.03em] text-[#171412]">
              TRINITY
            </span>
            <span className="font-display font-extrabold text-lg italic text-[#E85D3F]">
              HACK
            </span>
          </a>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono-code text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-[#FFFDF9] border border-[#E4DDD0] text-[#635B52]">
              Console
            </span>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Workspace Nav */}
        <div className="p-4 flex-1 overflow-y-auto no-scrollbar space-y-2">
          <div className="px-2.5 pt-1 font-mono-code text-[10px] font-bold uppercase tracking-widest text-[#8C8275]">
            Workspace
          </div>
          <nav
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('button')) {
                setMobileNavOpen(false);
              }
            }}
            className="flex flex-col gap-1"
            aria-label="Dashboard Navigation"
          >
            <button
              type="button"
              onClick={() => setActiveTab('teams')}
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                activeTab === 'teams'
                  ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                  : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Users className={`w-4 h-4 ${activeTab === 'teams' ? 'text-[#E85D3F]' : ''}`} />
                Registered Teams
              </span>
              <span
                className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                  activeTab === 'teams'
                    ? 'bg-[#FCEEE9] text-[#B83B20]'
                    : 'bg-[#EFE9DE] text-[#635B52]'
                }`}
              >
                {teams.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                activeTab === 'attendance'
                  ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                  : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <UserCheck className={`w-4 h-4 ${activeTab === 'attendance' ? 'text-[#2A6F5B]' : ''}`} />
                Attendance
              </span>
              <span
                className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                  activeTab === 'attendance'
                    ? 'bg-[#E9F3EF] text-[#215747]'
                    : 'bg-[#EFE9DE] text-[#635B52]'
                }`}
              >
                {attendanceStats.present}/{teams.length}
              </span>
            </button>

            {canViewExtendedModules && (
              <button
                type="button"
                onClick={() => setActiveTab('shortlist')}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                  activeTab === 'shortlist'
                    ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                    : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Award className={`w-4 h-4 ${activeTab === 'shortlist' ? 'text-[#E85D3F]' : ''}`} />
                  Team Shortlisting
                </span>
                <span
                  className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                    activeTab === 'shortlist'
                      ? 'bg-[#FCEEE9] text-[#B83B20]'
                      : 'bg-[#EFE9DE] text-[#635B52]'
                  }`}
                >
                  {shortlistStats.shortlisted}/{teams.length}
                </span>
              </button>
            )}

            {canViewExtendedModules && (
              <button
                type="button"
                onClick={() => setActiveTab('certificates')}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                  activeTab === 'certificates'
                    ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                    : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <FileText className={`w-4 h-4 ${activeTab === 'certificates' ? 'text-[#E85D3F]' : ''}`} />
                  Certificates
                </span>
              </button>
            )}

            {canViewProblems && (
              <button
                type="button"
                onClick={() => setActiveTab('problems')}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                  activeTab === 'problems'
                    ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                    : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <FileText className={`w-4 h-4 ${activeTab === 'problems' ? 'text-[#E85D3F]' : ''}`} />
                  Problem Statements
                </span>
                <span
                  className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                    activeTab === 'problems'
                      ? 'bg-[#FCEEE9] text-[#B83B20]'
                      : 'bg-[#EFE9DE] text-[#635B52]'
                  }`}
                >
                  {psStats.total}
                </span>
              </button>
            )}

            {canViewExtendedModules && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('options')}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'options'
                      ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                      : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <GraduationCap className={`w-4 h-4 ${activeTab === 'options' ? 'text-[#E85D3F]' : ''}`} />
                    Courses &amp; Depts
                  </span>
                  <span
                    className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                      activeTab === 'options'
                        ? 'bg-[#FCEEE9] text-[#B83B20]'
                        : 'bg-[#EFE9DE] text-[#635B52]'
                    }`}
                  >
                    {courseOptions.length + departmentOptions.length + teamRoleOptions.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('pptx')}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'pptx'
                      ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                      : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Download className={`w-4 h-4 ${activeTab === 'pptx' ? 'text-[#E85D3F]' : ''}`} />
                    PPT &amp; Guidelines
                  </span>
                  <span
                    className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                      ideaPptInfo.available || guidelinesInfo.available
                        ? 'bg-[#E9F3EF] text-[#215747]'
                        : 'bg-[#EFE9DE] text-[#635B52]'
                    }`}
                  >
                    {(ideaPptInfo.available ? 1 : 0) + (guidelinesInfo.available ? 1 : 0)}/2
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('spocs')}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'spocs'
                      ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                      : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <UserCheck className={`w-4 h-4 ${activeTab === 'spocs' ? 'text-[#E85D3F]' : ''}`} />
                    Institute SPOCs
                  </span>
                  <span className="font-mono-code text-[10px] px-2 py-0.5 rounded-full bg-[#EFE9DE] text-[#635B52]">
                    {spocList.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('team')}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'team'
                      ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                      : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Users className={`w-4 h-4 ${activeTab === 'team' ? 'text-[#E85D3F]' : ''}`} />
                    Implementation Team
                  </span>
                  <span className="font-mono-code text-[10px] px-2 py-0.5 rounded-full bg-[#EFE9DE] text-[#635B52]">
                    {implTeamList.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('pulse')}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'pulse'
                      ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                      : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Clock className={`w-4 h-4 ${activeTab === 'pulse' ? 'text-[#E85D3F]' : ''}`} />
                    Hackathon Pulse
                  </span>
                  <span className="font-mono-code text-[10px] px-2 py-0.5 rounded-full bg-[#EFE9DE] text-[#635B52]">
                    {heroPulse.items.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('inquiries')}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                    activeTab === 'inquiries'
                      ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                      : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <MessageSquare className={`w-4 h-4 ${activeTab === 'inquiries' ? 'text-[#E85D3F]' : ''}`} />
                    Inquiries
                  </span>
                  <span
                    className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                      inquiriesList.some((i) => i.status === 'OPEN')
                        ? 'bg-[#FCEEE9] text-[#B83B20]'
                        : 'bg-[#EFE9DE] text-[#635B52]'
                    }`}
                  >
                    {inquiriesList.length}
                  </span>
                </button>
              </>
            )}

            {canViewExtendedModules && (
              <button
                type="button"
                onClick={() => setActiveTab('admins')}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                  activeTab === 'admins'
                    ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                    : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Shield className={`w-4 h-4 ${activeTab === 'admins' ? 'text-[#E85D3F]' : ''}`} />
                  {isDeveloper ? 'Co-ordinators & RBAC' : 'Co-ordinators'}
                </span>
                <span
                  className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                    activeTab === 'admins'
                      ? 'bg-[#FCEEE9] text-[#B83B20]'
                      : 'bg-[#EFE9DE] text-[#635B52]'
                  }`}
                >
                  {adminUsers.length}
                </span>
              </button>
            )}

            {isDeveloper && (
              <button
                type="button"
                onClick={() => setActiveTab('audit')}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                  activeTab === 'audit'
                    ? 'bg-[#FFFDF9] border border-[#E4DDD0] text-[#171412] shadow-2xs'
                    : 'text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Activity className={`w-4 h-4 ${activeTab === 'audit' ? 'text-[#E85D3F]' : ''}`} />
                  Audit Log
                </span>
                <span
                  className={`font-mono-code text-[10px] px-2 py-0.5 rounded-full ${
                    activeTab === 'audit'
                      ? 'bg-[#FCEEE9] text-[#B83B20]'
                      : 'bg-[#EFE9DE] text-[#635B52]'
                  }`}
                >
                  {auditLogs.length}
                </span>
              </button>
            )}
          </nav>
        </div>

        {/* Bottom Portal Shortcut & User Card */}
        <div className="p-4 border-t border-[#E4DDD0] space-y-3 shrink-0">
          <a
            href="#home"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE]/70 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Website
          </a>
          {currentUser ? (
            <div className="paper-card rounded-2xl p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#171412] truncate">
                    {currentUser.name}
                  </div>
                  <div className="text-[11px] text-[#8C8275] truncate">{currentUser.email}</div>
                </div>
                <span className="font-mono-code text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#FCEEE9] border border-[#F3D2C9] text-[#B83B20] shrink-0">
                  {currentUser.role}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-xs font-semibold text-[#171412] cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 text-[#E85D3F]" />
                Sign Out
              </button>
            </div>
          ) : (
            <a
              href="#login"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#171412] hover:bg-[#2C2622] text-[#FFFDF9] text-xs font-semibold transition-colors"
            >
              <LogIn className="w-3.5 h-3.5 text-[#E85D3F]" />
              Admin / Developer Login
            </a>
          )}
        </div>
      </aside>

      {/* Main Workspace Canvas */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Top Workspace Action Bar (aligned with sidebar brand header) */}
        <div className="bg-[#FFFDF9]/90 backdrop-blur-md border-b border-[#E4DDD0] px-4 sm:px-6 py-3 sm:py-3.5 lg:min-h-19 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              title={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
              aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
              className="hidden lg:inline-flex items-center justify-center p-2 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-[#635B52] hover:text-[#171412] cursor-pointer shrink-0 transition-colors"
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-lg sm:text-2xl font-bold text-[#171412] tracking-tight leading-tight">
                  {tabTitles[activeTab].title}
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E9F3EF] border border-[#CBE2D8] text-[#215747] font-mono-code text-[10px] font-semibold whitespace-nowrap shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2A6F5B]" />
                  Turso Live
                </span>
              </div>
              <p className="text-xs text-[#635B52] mt-1 leading-snug xl:truncate">{tabTitles[activeTab].subtitle}</p>
            </div>
          </div>

          <div
            className={
              activeTab === 'problems' && canViewProblems
                ? 'grid grid-cols-3 sm:flex sm:flex-wrap xl:flex-nowrap items-center gap-1.5 w-full xl:w-auto xl:shrink-0 [&>button]:justify-center [&>a]:justify-center'
                : 'flex flex-wrap xl:flex-nowrap items-center gap-1.5 w-full xl:w-auto xl:shrink-0'
            }
          >
            <a
              href="#home"
              className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-xs font-semibold text-[#171412]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Home
            </a>
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loadingTeams}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-xs font-semibold text-[#171412] whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingTeams ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {activeTab === 'teams' && (
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredTeams.length === 0}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#CFC5B4] text-xs font-semibold text-[#171412] whitespace-nowrap cursor-pointer disabled:opacity-50 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#2A6F5B]" />
                Export CSV
              </button>
            )}
            {activeTab === 'problems' && canViewProblems && (
              <div className="contents xl:flex xl:flex-nowrap xl:items-center xl:gap-1.5">
                <button
                  type="button"
                  disabled={exportingPs}
                  onClick={handleExportPsExcel}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FFFDF9] hover:bg-[#F4EFE6] text-[#171412] border border-[#E4DDD0] text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#2A6F5B]" />
                  {exportingPs ? 'Exporting...' : 'Export Excel'}
                </button>
                {canManageTeams && (
                  <>
                    <button
                      type="button"
                      onClick={openPsImportModal}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#FFFDF9] hover:bg-[#F4EFE6] text-[#171412] border border-[#E4DDD0] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#E85D3F]" />
                      Import Excel
                    </button>
                    <button
                      type="button"
                      disabled={selectedPsIds.length === 0}
                      onClick={() => setConfirmBulkPublishOpen(true)}
                      title="Publish Selected Problem Statements"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#2A6F5B] hover:bg-[#215747] text-[#FFFDF9] text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Publish{selectedPsIds.length > 0 ? ` (${selectedPsIds.length})` : ''}
                    </button>
                    <button
                      type="button"
                      onClick={openCreatePsModal}
                      title="Add Problem Statement"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Statement
                    </button>
                  </>
                )}
              </div>
            )}
            {!currentUser && (
              <a
                href="#login"
                className="lg:hidden inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#171412] text-[#FFFDF9] text-xs font-semibold"
              >
                Login
              </a>
            )}
          </div>
        </div>

        {/* Workspace Content */}
        <div
          ref={workspaceContentRef}
          className={`p-4 sm:p-8 space-y-4 sm:space-y-6 flex-1 min-w-0 min-h-0 ${
            activeTab === 'audit' ? 'flex flex-col overflow-hidden' : 'overflow-y-auto no-scrollbar'
          }`}
        >
          {error && (
            <div className="rounded-2xl bg-[#FCEEE9] border border-[#F3D2C9] p-4 text-xs font-semibold text-[#B83B20]">
              {error}
            </div>
          )}
          {actionMsg && (
            <div className="rounded-2xl bg-[#E9F3EF] border border-[#CBE2D8] px-4 py-3 text-xs font-semibold text-[#215747] flex items-center justify-between gap-3">
              <span>{actionMsg}</span>
              <button
                type="button"
                onClick={() => setActionMsg(null)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg hover:bg-[#CBE2D8]/50 text-[#215747] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* TAB 1: REGISTERED TEAMS */}
          {activeTab === 'teams' && (
            <>
              {/* Registration Form Status Control */}
              <div className="paper-card rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                        regStatus === 'OPEN'
                          ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                          : regStatus === 'UPCOMING'
                            ? 'bg-[#FFF5E6] border-[#F3DEC0] text-[#9A5B13]'
                            : 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                      }`}
                    >
                      {regStatus === 'OPEN' ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : regStatus === 'UPCOMING' ? (
                        <Clock className="w-4 h-4" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display font-bold text-sm sm:text-base text-[#171412]">
                          Registration Form Status
                        </h3>
                        <span
                          className={`font-mono-code text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                            regStatus === 'OPEN'
                              ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                              : regStatus === 'UPCOMING'
                                ? 'bg-[#FFF5E6] border-[#F3DEC0] text-[#9A5B13]'
                                : 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                          }`}
                        >
                          {regStatus === 'OPEN'
                            ? 'Open'
                            : regStatus === 'UPCOMING'
                              ? 'Upcoming Soon'
                              : 'Closed'}
                        </span>
                      </div>
                      <p className="text-xs text-[#635B52]">
                        Control whether teams can submit the Register Your TRINITY HACK Team form.
                      </p>
                    </div>
                  </div>

                  {(currentUser?.role === 'DEVELOPER' || currentUser?.role === 'CO-ORDINATOR') && (
                    <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl shrink-0">
                      {(
                        [
                          { id: 'UPCOMING', label: 'Upcoming Soon', activeCls: 'bg-[#9A5B13] text-[#FFFDF9]' },
                          { id: 'OPEN', label: 'Open', activeCls: 'bg-[#2A6F5B] text-[#FFFDF9]' },
                          { id: 'CLOSED', label: 'Closed', activeCls: 'bg-[#B83B20] text-[#FFFDF9]' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={savingRegStatus}
                          onClick={() => void handleUpdateRegistrationStatus(opt.id)}
                          className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 text-center whitespace-nowrap ${
                            regStatus === opt.id
                              ? `${opt.activeCls} shadow-2xs`
                              : 'text-[#635B52] hover:text-[#171412]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {(currentUser?.role === 'DEVELOPER' || currentUser?.role === 'CO-ORDINATOR') && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#EFE9DE]">
                    <input
                      type="text"
                      value={regNote}
                      onChange={(e) => setRegNote(e.target.value)}
                      placeholder="Optional custom notice shown when Upcoming Soon or Closed..."
                      className="flex-1 px-3.5 py-2 text-xs rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:border-[#E85D3F]"
                    />
                    <button
                      type="button"
                      disabled={savingRegStatus}
                      onClick={() => void handleUpdateRegistrationStatus(regStatus, regNote)}
                      className="px-4 py-2 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      {savingRegStatus ? 'Saving...' : 'Save Notice'}
                    </button>
                  </div>
                )}

                {regStatusMsg && (
                  <div className="text-xs font-semibold text-[#215747]">{regStatusMsg}</div>
                )}
              </div>

              <div className="grid grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
                {[
                  { label: 'Total Teams', value: stats.total, accent: 'bg-[#171412]', text: 'text-[#171412]' },
                  { label: 'Offline Mode', value: stats.offline, accent: 'bg-[#2A6F5B]', text: 'text-[#2A6F5B]' },
                  { label: 'Online Mode', value: stats.online, accent: 'bg-[#2B59C3]', text: 'text-[#2B59C3]' },
                  { label: 'Male Leaders', value: stats.male, accent: 'bg-[#171412]', text: 'text-[#171412]' },
                  { label: 'Female Leaders', value: stats.female, accent: 'bg-[#E85D3F]', text: 'text-[#E85D3F]' },
                  { label: 'Other', value: stats.other, accent: 'bg-[#635B52]', text: 'text-[#635B52]' },
                ].map((k) => (
                  <div key={k.label} className="paper-card rounded-2xl p-3 sm:p-4 flex items-center justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="text-[10px] sm:text-[11px] font-semibold text-[#635B52] truncate">{k.label}</div>
                      <div className={`font-display text-xl sm:text-2xl font-bold mt-0.5 sm:mt-1 ${k.text}`}>
                        {k.value}
                      </div>
                    </div>
                    <span className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 ${k.accent}`} />
                  </div>
                ))}
              </div>

              <div className="paper-card rounded-2xl p-3 sm:p-3.5 flex flex-col lg:flex-row gap-2.5 sm:gap-3 items-stretch lg:items-center">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by Team ID, Team Name, Leader, Gmail, or Mobile..."
                    className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0">
                  <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl">
                    {(['All', 'Offline', 'Online'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setModeFilter(m)}
                        className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer text-center ${
                          modeFilter === m
                            ? 'bg-[#2A6F5B] text-[#FFFDF9] shadow-2xs'
                            : 'text-[#635B52] hover:text-[#171412]'
                        }`}
                      >
                        {m === 'All' ? 'All Modes' : m}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-4 sm:flex items-center gap-1 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl">
                    {(['All', 'Male', 'Female', 'Other'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGenderFilter(g)}
                        className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer text-center ${
                          genderFilter === g
                            ? 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                            : 'text-[#635B52] hover:text-[#171412]'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>

                  {canViewExtendedModules && (
                    <button
                      type="button"
                      disabled={exportingAttendance || teams.length === 0}
                      onClick={() => void handleExportAttendanceExcel()}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9DE] border border-[#E4DDD0] text-xs font-semibold text-[#171412] transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#2A6F5B]" />
                      {exportingAttendance ? 'Exporting...' : 'Export Excel'}
                    </button>
                  )}
                </div>
              </div>

              {loadingTeams ? (
                <div className="paper-card rounded-2xl p-14 text-center space-y-3">
                  <Loader2 className="w-7 h-7 animate-spin text-[#E85D3F] mx-auto" />
                  <p className="text-sm font-medium text-[#635B52]">
                    Loading registered teams...
                  </p>
                </div>
              ) : filteredTeams.length === 0 ? (
                <div className="paper-card rounded-2xl p-12 text-center space-y-3">
                  <p className="text-sm font-medium text-[#635B52]">
                    {teams.length === 0
                      ? 'No teams registered yet. Be the first to register!'
                      : 'No teams match your current search or filter.'}
                  </p>
                </div>
              ) : (
                <div className="paper-card rounded-2xl overflow-hidden shadow-xs">
                  {/* Mobile Card List */}
                  <div className="md:hidden bg-[#F9F6F0]/70 p-3 space-y-3">
                    {filteredTeams.map((team, idx) => (
                      <div key={team.teamId} className="rounded-2xl bg-[#FFFDF9] border border-[#E4DDD0] shadow-2xs p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono-code text-[11px] font-semibold text-[#8C8275]">
                              #{String(idx + 1).padStart(2, '0')}
                            </span>
                            <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] px-2.5 py-0.5 rounded-md border border-[#F3D2C9] whitespace-nowrap">
                              {team.teamId}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                team.participationMode === 'Online'
                                  ? 'bg-[#EBF0FA] border-[#D4DFEE] text-[#1E4193]'
                                  : 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                              }`}
                            >
                              {team.participationMode || 'Offline'}
                            </span>
                            <span className="font-mono-code text-[10px] font-semibold text-[#635B52] bg-[#F4EFE6] border border-[#E4DDD0] px-2 py-0.5 rounded-full">
                              {team.gender}
                            </span>
                          </div>
                        </div>

                        <div>
                          <div className="font-display font-bold text-base text-[#171412]">
                            {team.teamName}
                          </div>
                          <div className="text-xs font-medium text-[#635B52] mt-0.5">
                            Leader: <strong className="text-[#171412]">{team.fullName}</strong>
                          </div>
                        </div>

                        <div className="space-y-1 text-xs pt-0.5">
                          <div className="font-mono-code text-[#171412]">+91 {team.mobileNumber}</div>
                          <a
                            href={`mailto:${team.gmail}`}
                            className="text-[#2B59C3] hover:underline block truncate"
                          >
                            {team.gmail}
                          </a>
                        </div>

                        <div className="pt-2.5 border-t border-[#EFE9DE]/80 flex items-center justify-between gap-2">
                          <span className="font-mono-code text-[11px] text-[#8C8275]">
                            {team.createdAt
                              ? new Date(team.createdAt).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                })
                              : 'Registered'}
                          </span>
                          <a
                            href={`#team-details/${encodeURIComponent(team.teamId)}`}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                          >
                            View Details &rarr;
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-205">
                      <thead>
                        <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                          <th className="py-3.5 px-4 w-14">S.No</th>
                          <th className="py-3.5 px-4 w-36">Team ID</th>
                          <th className="py-3.5 px-4">Team Name</th>
                          <th className="py-3.5 px-4">Team Leader</th>
                          <th className="py-3.5 px-4">Gmail</th>
                          <th className="py-3.5 px-4 w-28">Gender</th>
                          <th className="py-3.5 px-4 w-36">Mobile</th>
                          <th className="py-3.5 px-4 w-24">Mode</th>
                          <th className="py-3.5 px-4 w-28">Date</th>
                          <th className="py-3.5 px-4 w-32 text-right">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE9DE] text-sm">
                        {filteredTeams.map((team, idx) => (
                          <tr key={team.teamId} className="hover:bg-[#FAF7F2] transition-colors">
                            <td className="py-3.5 px-4 font-mono-code text-xs font-semibold text-[#8C8275]">
                              {String(idx + 1).padStart(2, '0')}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] px-2.5 py-1 rounded-md border border-[#F3D2C9] whitespace-nowrap inline-block">
                                {team.teamId}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-display font-bold text-[#171412]">
                              {team.teamName}
                            </td>
                            <td className="py-3.5 px-4 font-medium text-[#171412]">
                              {team.fullName}
                            </td>
                            <td className="py-3.5 px-4 text-xs font-medium text-[#2B59C3]">
                              <a href={`mailto:${team.gmail}`} className="hover:underline">
                                {team.gmail}
                              </a>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="font-mono-code text-[11px] font-semibold text-[#635B52] bg-[#F4EFE6] border border-[#E4DDD0] px-2.5 py-0.5 rounded-full">
                                {team.gender}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono-code text-xs text-[#171412]">
                              +91 {team.mobileNumber}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`font-mono-code text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                                  team.participationMode === 'Online'
                                    ? 'bg-[#EBF0FA] border-[#D4DFEE] text-[#1E4193]'
                                    : 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                }`}
                              >
                                {team.participationMode || 'Offline'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono-code text-[11px] text-[#8C8275]">
                              {team.createdAt
                                ? new Date(team.createdAt).toLocaleDateString('en-IN', {
                                    day: '2-digit',
                                    month: 'short',
                                  })
                                : '—'}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <a
                                href={`#team-details/${encodeURIComponent(team.teamId)}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-[11px] font-semibold transition-colors whitespace-nowrap"
                              >
                                View Details &rarr;
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {/* TAB: TEAM ATTENDANCE */}
          {activeTab === 'attendance' && (
            <>
              {/* Start / Close Attendance Control */}
              <div className="paper-card rounded-2xl p-4 sm:p-5 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                        attendanceWindowStatus === 'OPEN'
                          ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                          : attendanceWindowStatus === 'UPCOMING'
                            ? 'bg-[#FFF5E6] border-[#F3DEC0] text-[#9A5B13]'
                            : 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                      }`}
                    >
                      {attendanceWindowStatus === 'OPEN' ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : attendanceWindowStatus === 'UPCOMING' ? (
                        <Clock className="w-4 h-4" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display font-bold text-sm sm:text-base text-[#171412]">
                          Attendance Marking Status
                        </h3>
                        <span
                          className={`font-mono-code text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                            attendanceWindowStatus === 'OPEN'
                              ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                              : attendanceWindowStatus === 'UPCOMING'
                                ? 'bg-[#FFF5E6] border-[#F3DEC0] text-[#9A5B13]'
                                : 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                          }`}
                        >
                          {attendanceWindowStatus === 'OPEN'
                            ? 'Open'
                            : attendanceWindowStatus === 'UPCOMING'
                              ? 'Upcoming'
                              : 'Closed'}
                        </span>
                      </div>
                      <p className="text-xs text-[#635B52]">
                        {attendanceWindowStatus === 'OPEN'
                          ? 'Attendance is Open. Coordinators can mark team and individual attendance.'
                          : attendanceWindowStatus === 'UPCOMING'
                            ? 'Attendance has not started yet (Upcoming). Marking is disabled until Open Attendance is clicked.'
                            : 'Attendance is Closed. Marking attendance is disabled until reopened.'}
                      </p>
                    </div>
                  </div>

                  {canManageTeams && (
                    <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl shrink-0 self-start sm:self-auto">
                      <button
                        type="button"
                        disabled={savingAttendanceWindow}
                        onClick={() => void handleUpdateAttendanceWindow('UPCOMING')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap text-center ${
                          attendanceWindowStatus === 'UPCOMING'
                            ? 'bg-[#9A5B13] text-[#FFFDF9] shadow-2xs'
                            : 'text-[#635B52] hover:text-[#171412]'
                        }`}
                      >
                        Upcoming
                      </button>
                      <button
                        type="button"
                        disabled={savingAttendanceWindow}
                        onClick={() => void handleUpdateAttendanceWindow('OPEN')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap text-center ${
                          attendanceWindowStatus === 'OPEN'
                            ? 'bg-[#2A6F5B] text-[#FFFDF9] shadow-2xs'
                            : 'text-[#635B52] hover:text-[#171412]'
                        }`}
                      >
                        Open Attendance
                      </button>
                      <button
                        type="button"
                        disabled={savingAttendanceWindow}
                        onClick={() => void handleUpdateAttendanceWindow('CLOSED')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap text-center ${
                          attendanceWindowStatus === 'CLOSED'
                            ? 'bg-[#B83B20] text-[#FFFDF9] shadow-2xs'
                            : 'text-[#635B52] hover:text-[#171412]'
                        }`}
                      >
                        Close Attendance
                      </button>
                    </div>
                  )}
                </div>

                {attendanceWindowMsg && (
                  <div className="text-xs font-semibold text-[#215747]">{attendanceWindowMsg}</div>
                )}
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                {[
                  { label: 'Total Teams', value: attendanceStats.total, accent: 'bg-[#171412]', text: 'text-[#171412]' },
                  { label: 'Team Present', value: attendanceStats.present, accent: 'bg-[#2A6F5B]', text: 'text-[#2A6F5B]' },
                  { label: 'Team Absent', value: attendanceStats.absent, accent: 'bg-[#B83B20]', text: 'text-[#B83B20]' },
                  { label: 'Unmarked', value: attendanceStats.unmarked, accent: 'bg-[#8C8275]', text: 'text-[#635B52]' },
                ].map((k) => (
                  <div key={k.label} className="paper-card rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[#635B52] truncate">{k.label}</div>
                      <div className={`font-display text-2xl font-bold mt-1 ${k.text}`}>
                        {k.value}
                      </div>
                    </div>
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${k.accent}`} />
                  </div>
                ))}
              </div>

              <div className="paper-card rounded-2xl p-3 sm:p-3.5 flex flex-col xl:flex-row gap-2.5 sm:gap-3 items-stretch xl:items-center">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={attendanceSearch}
                    onChange={(e) => setAttendanceSearch(e.target.value)}
                    placeholder="Search by Team ID, Team Name, Leader, Gmail, or Mobile..."
                    className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0">
                  <div className="grid grid-cols-4 sm:flex items-center gap-1 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl">
                    {(
                      [
                        { id: 'ALL', label: 'All' },
                        { id: 'PRESENT', label: 'Present' },
                        { id: 'ABSENT', label: 'Absent' },
                        { id: 'UNMARKED', label: 'Unmarked' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setAttendanceFilter(st.id)}
                        className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer text-center ${
                          attendanceFilter === st.id
                            ? st.id === 'PRESENT'
                              ? 'bg-[#2A6F5B] text-[#FFFDF9] shadow-2xs'
                              : st.id === 'ABSENT'
                                ? 'bg-[#B83B20] text-[#FFFDF9] shadow-2xs'
                                : 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                            : 'text-[#635B52] hover:text-[#171412]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl">
                    {(['All', 'Offline', 'Online'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setAttendanceModeFilter(m)}
                        className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer text-center ${
                          attendanceModeFilter === m
                            ? 'bg-[#2A6F5B] text-[#FFFDF9] shadow-2xs'
                            : 'text-[#635B52] hover:text-[#171412]'
                        }`}
                      >
                        {m === 'All' ? 'All Modes' : m}
                      </button>
                    ))}
                  </div>

                  {canViewExtendedModules && (
                    <button
                      type="button"
                      disabled={exportingAttendance || teams.length === 0}
                      onClick={() => void handleExportAttendanceExcel()}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9DE] border border-[#E4DDD0] text-xs font-semibold text-[#171412] transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#2A6F5B]" />
                      {exportingAttendance ? 'Exporting...' : 'Export Excel'}
                    </button>
                  )}
                </div>
              </div>

              {loadingTeams ? (
                <div className="paper-card rounded-2xl p-12 text-center text-sm text-[#635B52]">
                  Loading team attendance...
                </div>
              ) : filteredAttendanceTeams.length === 0 ? (
                <div className="paper-card rounded-2xl p-12 text-center space-y-2">
                  <div className="font-display font-bold text-lg text-[#171412]">
                    No teams match this filter
                  </div>
                  <p className="text-xs text-[#635B52]">
                    Adjust your search or attendance filter to view teams.
                  </p>
                </div>
              ) : (
                <div className="paper-card rounded-2xl overflow-hidden">
                  {/* Mobile Card View */}
                  <div className="md:hidden bg-[#F9F6F0]/70 p-3 space-y-3">
                    {filteredAttendanceTeams.map((team, idx) => {
                      const att: AttendanceStatus = team.teamAttendance || 'UNMARKED';
                      const totalPeople = 1 + (team.memberCount ?? 0);
                      const presentPeople =
                        (team.leaderAttendance === 'PRESENT' ? 1 : 0) +
                        (team.memberPresentCount ?? 0);

                      return (
                        <div
                          key={team.teamId}
                          className="rounded-2xl bg-[#FFFDF9] border border-[#E4DDD0] p-4 shadow-2xs space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-code text-[11px] font-semibold text-[#8C8275]">
                                #{String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] px-2.5 py-0.5 rounded-md border border-[#F3D2C9]">
                                {team.teamId}
                              </span>
                            </div>
                            <span
                              className={`font-mono-code text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                                att === 'PRESENT'
                                  ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                  : att === 'ABSENT'
                                    ? 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                                    : 'bg-[#F4EFE6] border-[#E4DDD0] text-[#635B52]'
                              }`}
                            >
                              {att === 'PRESENT'
                                ? 'Team Present'
                                : att === 'ABSENT'
                                  ? 'Team Absent'
                                  : 'Unmarked'}
                            </span>
                          </div>

                          <div>
                            <div className="font-display font-bold text-base text-[#171412]">
                              {team.teamName}
                            </div>
                            <div className="text-xs font-medium text-[#635B52] mt-0.5">
                              Leader: <strong className="text-[#171412]">{team.fullName}</strong>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px]">
                              <span className="font-mono-code px-2 py-0.5 rounded-full bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412]">
                                {presentPeople} / {totalPeople} Members Present
                              </span>
                              <span className="font-mono-code text-[#8C8275]">
                                {team.participationMode || 'Offline'}
                              </span>
                            </div>
                          </div>

                          <div className="pt-2.5 border-t border-[#EFE9DE]/80 flex items-center justify-end">
                            <a
                              href={`#team-attendance/${encodeURIComponent(team.teamId)}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors whitespace-nowrap"
                            >
                              View Details &rarr;
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-205">
                      <thead>
                        <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                          <th className="py-3.5 px-4 w-14">S.No</th>
                          <th className="py-3.5 px-4 w-36">Team ID</th>
                          <th className="py-3.5 px-4">Team Name</th>
                          <th className="py-3.5 px-4">Team Leader</th>
                          <th className="py-3.5 px-4 w-24">Mode</th>
                          <th className="py-3.5 px-4 w-36">Team Status</th>
                          <th className="py-3.5 px-4 w-32">Individual</th>
                          <th className="py-3.5 px-4 w-32 text-right">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE9DE] text-sm">
                        {filteredAttendanceTeams.map((team, idx) => {
                          const att: AttendanceStatus = team.teamAttendance || 'UNMARKED';
                          const totalPeople = 1 + (team.memberCount ?? 0);
                          const presentPeople =
                            (team.leaderAttendance === 'PRESENT' ? 1 : 0) +
                            (team.memberPresentCount ?? 0);

                          return (
                            <tr key={team.teamId} className="hover:bg-[#FAF7F2] transition-colors">
                              <td className="py-3.5 px-4 font-mono-code text-xs font-semibold text-[#8C8275]">
                                {String(idx + 1).padStart(2, '0')}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] px-2.5 py-1 rounded-md border border-[#F3D2C9] whitespace-nowrap inline-block">
                                  {team.teamId}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-display font-bold text-[#171412]">
                                {team.teamName}
                              </td>
                              <td className="py-3.5 px-4 font-medium text-[#171412]">
                                <div>{team.fullName}</div>
                                <div className="font-mono-code text-[11px] text-[#8C8275]">
                                  +91 {team.mobileNumber}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`font-mono-code text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                                    team.participationMode === 'Online'
                                      ? 'bg-[#EBF0FA] border-[#D4DFEE] text-[#1E4193]'
                                      : 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                  }`}
                                >
                                  {team.participationMode || 'Offline'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span
                                  className={`font-mono-code text-[11px] font-bold px-2.5 py-1 rounded-full border inline-block ${
                                    att === 'PRESENT'
                                      ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                      : att === 'ABSENT'
                                        ? 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                                        : 'bg-[#F4EFE6] border-[#E4DDD0] text-[#635B52]'
                                  }`}
                                >
                                  {att === 'PRESENT'
                                    ? 'Team Present'
                                    : att === 'ABSENT'
                                      ? 'Team Absent'
                                      : 'Unmarked'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-mono-code text-xs font-semibold text-[#171412] whitespace-nowrap">
                                {presentPeople} / {totalPeople} Present
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <a
                                  href={`#team-attendance/${encodeURIComponent(team.teamId)}`}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-[11px] font-semibold transition-colors whitespace-nowrap"
                                >
                                  View Details &rarr;
                                </a>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {/* TAB: TEAM SHORTLISTING */}
          {activeTab === 'shortlist' && canViewExtendedModules && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                {[
                  { label: 'Total Teams', value: shortlistStats.total, accent: 'bg-[#171412]', text: 'text-[#171412]' },
                  { label: 'Shortlisted', value: shortlistStats.shortlisted, accent: 'bg-[#2A6F5B]', text: 'text-[#2A6F5B]' },
                  { label: 'Eligible', value: shortlistStats.eligible, accent: 'bg-[#8C8275]', text: 'text-[#635B52]' },
                  { label: 'Selected', value: selectedShortlistIds.length, accent: 'bg-[#E85D3F]', text: 'text-[#B83B20]' },
                ].map((k) => (
                  <div key={k.label} className="paper-card rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-[#635B52] truncate">{k.label}</div>
                      <div className={`font-display text-2xl font-bold mt-1 ${k.text}`}>
                        {k.value}
                      </div>
                    </div>
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${k.accent}`} />
                  </div>
                ))}
              </div>

              {/* Search by Team ID to Shortlist + Filter Bar */}
              <div className="paper-card rounded-2xl p-3 sm:p-4 space-y-3">
                <div className="flex flex-col xl:flex-row gap-2.5 sm:gap-3 items-stretch xl:items-center">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={shortlistSearch}
                      onChange={(e) => setShortlistSearch(e.target.value)}
                      placeholder="Enter Team ID (e.g. TCEK-TH-0001) to find & shortlist eligible teams..."
                      className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#8C8275] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/25 focus:border-[#E85D3F]"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 shrink-0">
                    <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl">
                      {(
                        [
                          { id: 'ALL', label: `All (${shortlistStats.shortlisted + shortlistStats.eligible})` },
                          { id: 'SHORTLISTED', label: `Shortlisted (${shortlistStats.shortlisted})` },
                          { id: 'ELIGIBLE', label: `Eligible (${shortlistStats.eligible})` },
                        ] as const
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setShortlistFilter(st.id)}
                          className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer text-center whitespace-nowrap ${
                            shortlistFilter === st.id
                              ? st.id === 'SHORTLISTED'
                                ? 'bg-[#2A6F5B] text-[#FFFDF9] shadow-2xs'
                                : 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                              : 'text-[#635B52] hover:text-[#171412]'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl">
                      {(['All', 'Offline', 'Online'] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setShortlistModeFilter(m)}
                          className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer text-center ${
                            shortlistModeFilter === m
                              ? 'bg-[#2A6F5B] text-[#FFFDF9] shadow-2xs'
                              : 'text-[#635B52] hover:text-[#171412]'
                          }`}
                        >
                          {m === 'All' ? 'All Modes' : m}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bulk Action Bar for Eligible & Shortlisted Teams */}
                <div className="pt-2.5 border-t border-[#EFE9DE] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="shortlist-round-input"
                      className="font-mono-code text-[11px] font-bold uppercase text-[#635B52]"
                    >
                      Round:
                    </label>
                    <input
                      id="shortlist-round-input"
                      type="text"
                      value={shortlistRound}
                      onChange={(e) => setShortlistRound(e.target.value)}
                      placeholder="e.g. Round 2 / Grand Finale"
                      className="px-3 py-1.5 text-xs rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F] w-44"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={savingShortlist || selectedShortlistIds.length === 0}
                      onClick={() => void handleUpdateShortlist(selectedShortlistIds, true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2A6F5B] hover:bg-[#215747] text-[#FFFDF9] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Award className="w-3.5 h-3.5" />
                      Shortlist Selected ({selectedShortlistIds.length})
                    </button>

                    <button
                      type="button"
                      disabled={savingShortlist || selectedShortlistIds.length === 0}
                      onClick={() => void handleUpdateShortlist(selectedShortlistIds, false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#FCEEE9] border border-[#E4DDD0] hover:border-[#F3D2C9] text-[#B83B20] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Remove Selected
                    </button>

                    <button
                      type="button"
                      disabled={shortlistStats.shortlisted === 0}
                      onClick={handleExportShortlistedExcel}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9DE] border border-[#E4DDD0] text-xs font-semibold text-[#171412] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#2A6F5B]" />
                      Export Shortlisted
                    </button>
                  </div>
                </div>
              </div>

              {loadingTeams ? (
                <div className="paper-card rounded-2xl p-12 text-center text-sm text-[#635B52]">
                  Loading eligible &amp; shortlisted teams...
                </div>
              ) : filteredShortlistTeams.length === 0 ? (
                <div className="paper-card rounded-2xl p-12 text-center space-y-2">
                  <div className="font-display font-bold text-lg text-[#171412]">
                    No eligible or shortlisted teams found
                  </div>
                  <p className="text-xs text-[#635B52]">
                    Only teams marked <strong>Team Present</strong> appear as Eligible for shortlisting.
                  </p>
                </div>
              ) : (
                <div className="paper-card rounded-2xl overflow-hidden">
                  {/* Mobile Select All */}
                  <div className="md:hidden px-4 py-2.5 bg-[#F4EFE6] border-b border-[#E4DDD0] flex items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#171412] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={
                          filteredShortlistTeams.length > 0 &&
                          filteredShortlistTeams.every((t) =>
                            selectedShortlistIds.includes(t.teamId)
                          )
                        }
                        onChange={handleSelectAllShortlist}
                        className="w-4 h-4 accent-[#E85D3F] rounded"
                      />
                      Select All ({filteredShortlistTeams.length})
                    </label>
                  </div>

                  {/* Mobile Card View */}
                  <div className="md:hidden bg-[#F9F6F0]/70 p-3 space-y-3">
                    {filteredShortlistTeams.map((team, idx) => {
                      const isShort = Boolean(team.isShortlisted);
                      const isChecked = selectedShortlistIds.includes(team.teamId);
                      return (
                        <div
                          key={team.teamId}
                          className={`rounded-2xl bg-[#FFFDF9] border p-4 shadow-2xs space-y-3 ${
                            isChecked ? 'border-[#E85D3F] ring-2 ring-[#E85D3F]/15' : 'border-[#E4DDD0]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleShortlistSelection(team.teamId)}
                                className="w-4 h-4 accent-[#E85D3F] rounded"
                              />
                              <span className="font-mono-code text-[11px] font-semibold text-[#8C8275]">
                                #{String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] px-2.5 py-0.5 rounded-md border border-[#F3D2C9]">
                                {team.teamId}
                              </span>
                            </label>

                            <span
                              className={`font-mono-code text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                                isShort
                                  ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                  : 'bg-[#F4EFE6] border-[#E4DDD0] text-[#635B52]'
                              }`}
                            >
                              {isShort
                                ? `Shortlisted${team.shortlistRound ? ` • ${team.shortlistRound}` : ''}`
                                : 'Eligible'}
                            </span>
                          </div>

                          <div>
                            <div className="font-display font-bold text-base text-[#171412]">
                              {team.teamName}
                            </div>
                            <div className="text-xs font-medium text-[#635B52] mt-0.5">
                              Leader: <strong className="text-[#171412]">{team.fullName}</strong> &bull;{' '}
                              {team.participationMode || 'Offline'}
                            </div>
                          </div>

                          <div className="pt-2.5 border-t border-[#EFE9DE]/80 flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              disabled={savingShortlist}
                              onClick={() => void handleUpdateShortlist([team.teamId], !isShort)}
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                                isShort
                                  ? 'bg-[#FCEEE9] text-[#B83B20] border border-[#F3D2C9] hover:bg-[#F9DDD4]'
                                  : 'bg-[#2A6F5B] text-[#FFFDF9] hover:bg-[#215747]'
                              }`}
                            >
                              <Award className="w-3.5 h-3.5" />
                              {isShort ? 'Remove Shortlist' : 'Shortlist Team'}
                            </button>

                            <a
                              href={`#team-details/${encodeURIComponent(team.teamId)}`}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors whitespace-nowrap"
                            >
                              View Details &rarr;
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-215">
                      <thead>
                        <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                          <th className="py-3.5 px-4 w-10">
                            <input
                              type="checkbox"
                              aria-label="Select all visible teams"
                              checked={
                                filteredShortlistTeams.length > 0 &&
                                filteredShortlistTeams.every((t) =>
                                  selectedShortlistIds.includes(t.teamId)
                                )
                              }
                              onChange={handleSelectAllShortlist}
                              className="w-4 h-4 accent-[#E85D3F] rounded cursor-pointer"
                            />
                          </th>
                          <th className="py-3.5 px-3 w-12">S.No</th>
                          <th className="py-3.5 px-4 w-36">Team ID</th>
                          <th className="py-3.5 px-4">Team Name</th>
                          <th className="py-3.5 px-4">Team Leader</th>
                          <th className="py-3.5 px-4 w-24">Mode</th>
                          <th className="py-3.5 px-4 w-44">Shortlist Status</th>
                          <th className="py-3.5 px-4 w-40 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE9DE] text-sm">
                        {filteredShortlistTeams.map((team, idx) => {
                          const isShort = Boolean(team.isShortlisted);
                          const isChecked = selectedShortlistIds.includes(team.teamId);
                          return (
                            <tr
                              key={team.teamId}
                              className={`transition-colors ${
                                isChecked ? 'bg-[#FCEEE9]/35' : 'hover:bg-[#FAF7F2]'
                              }`}
                            >
                              <td className="py-3.5 px-4">
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${team.teamId}`}
                                  checked={isChecked}
                                  onChange={() => handleToggleShortlistSelection(team.teamId)}
                                  className="w-4 h-4 accent-[#E85D3F] rounded cursor-pointer"
                                />
                              </td>
                              <td className="py-3.5 px-3 font-mono-code text-xs font-semibold text-[#8C8275]">
                                {String(idx + 1).padStart(2, '0')}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] px-2.5 py-1 rounded-md border border-[#F3D2C9] whitespace-nowrap inline-block">
                                  {team.teamId}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-display font-bold text-[#171412]">
                                {team.teamName}
                              </td>
                              <td className="py-3.5 px-4 font-medium text-[#171412]">
                                <div>{team.fullName}</div>
                                <div className="font-mono-code text-[11px] text-[#8C8275]">
                                  +91 {team.mobileNumber}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`font-mono-code text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                                    team.participationMode === 'Online'
                                      ? 'bg-[#EBF0FA] border-[#D4DFEE] text-[#1E4193]'
                                      : 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                  }`}
                                >
                                  {team.participationMode || 'Offline'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span
                                  className={`font-mono-code text-[11px] font-bold px-2.5 py-1 rounded-full border inline-block ${
                                    isShort
                                      ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                      : 'bg-[#F4EFE6] border-[#E4DDD0] text-[#635B52]'
                                  }`}
                                >
                                  {isShort
                                    ? `Shortlisted${
                                        team.shortlistRound ? ` • ${team.shortlistRound}` : ''
                                      }`
                                    : 'Eligible'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={savingShortlist}
                                    onClick={() =>
                                      void handleUpdateShortlist([team.teamId], !isShort)
                                    }
                                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                                      isShort
                                        ? 'bg-[#FCEEE9] text-[#B83B20] border border-[#F3D2C9] hover:bg-[#F9DDD4]'
                                        : 'bg-[#2A6F5B] text-[#FFFDF9] hover:bg-[#215747]'
                                    }`}
                                  >
                                    <Award className="w-3 h-3" />
                                    {isShort ? 'Remove' : 'Shortlist'}
                                  </button>
                                  <a
                                    href={`#team-details/${encodeURIComponent(team.teamId)}`}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-[11px] font-semibold transition-colors"
                                  >
                                    Details &rarr;
                                  </a>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {/* TAB: CERTIFICATE MANAGEMENT */}
          {activeTab === 'certificates' && canViewExtendedModules && (
            <div className="space-y-6">
              {/* Stage PPTX Templates */}
              <div className="grid md:grid-cols-2 gap-4">
                {(
                  [
                    {
                      stage: 'PRE_FINAL' as const,
                      title: 'Pre-Final Round Template (.pptx)',
                      subtitle: 'For eligible participants marked Present in Team Attendance.',
                      info: certTemplates.preFinal,
                    },
                    {
                      stage: 'FINAL' as const,
                      title: 'Final Round Template (.pptx)',
                      subtitle: 'For eligible Present participants in Shortlisted teams.',
                      info: certTemplates.final,
                    },
                  ] as const
                ).map((tpl) => (
                  <div key={tpl.stage} className="paper-card rounded-2xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display font-bold text-base text-[#171412]">
                          {tpl.title}
                        </h3>
                        <p className="text-xs text-[#635B52] mt-0.5">{tpl.subtitle}</p>
                      </div>
                      <span
                        className={`font-mono-code text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full border shrink-0 ${
                          tpl.info.found
                            ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                            : 'bg-[#FFF5E6] border-[#F3DEC0] text-[#9A5B13]'
                        }`}
                      >
                        {tpl.info.found ? 'Uploaded' : 'Not Uploaded'}
                      </span>
                    </div>

                    {tpl.info.found && (
                      <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-[#171412] truncate">
                            {tpl.info.filename}
                          </div>
                          <div className="font-mono-code text-[10px] text-[#8C8275]">
                            {tpl.info.fileSize ? `${(tpl.info.fileSize / 1024).toFixed(1)} KB` : ''}
                            {tpl.info.updatedAt
                              ? ` • ${new Date(tpl.info.updatedAt).toLocaleString('en-IN')}`
                              : ''}
                          </div>
                        </div>
                        {canManageTeams && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteCertTemplate(tpl.stage)}
                            className="p-1.5 rounded-lg text-[#B83B20] hover:bg-[#FCEEE9] cursor-pointer shrink-0"
                            title="Delete template"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {canManageTeams && (
                      <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        {certUploadingStage === tpl.stage
                          ? 'Uploading...'
                          : tpl.info.found
                            ? 'Replace PPTX Template'
                            : 'Upload PPTX Template'}
                        <input
                          type="file"
                          accept=".pptx"
                          className="hidden"
                          disabled={certUploadingStage === tpl.stage}
                          onChange={(e) => void handleUploadCertTemplate(tpl.stage, e)}
                        />
                      </label>
                    )}
                  </div>
                ))}
              </div>

              {/* Stage Selector & Generate Bar */}
              <div className="paper-card rounded-2xl p-4 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl self-start">
                    {(
                      [
                        { id: 'PRE_FINAL', label: 'Pre-Final Round' },
                        { id: 'FINAL', label: 'Final Round' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setCertStage(s.id);
                          setSelectedCertKeys([]);
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          certStage === s.id
                            ? 'bg-[#171412] text-[#FFFDF9] shadow-2xs'
                            : 'text-[#635B52] hover:text-[#171412]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 lg:max-w-2xl">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={certSearch}
                        onChange={(e) => setCertSearch(e.target.value)}
                        placeholder="Search eligible participant, Team ID, or Certificate ID..."
                        className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F]"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={generatingCerts || selectedCertKeys.length === 0}
                      onClick={() => void handleGenerateAndPublishCerts()}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2A6F5B] hover:bg-[#215747] text-[#FFFDF9] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                    >
                      {generatingCerts ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Award className="w-3.5 h-3.5" />
                      )}
                      {generatingCerts
                        ? 'Generating...'
                        : `Generate & Publish (${selectedCertKeys.length})`}
                    </button>
                  </div>
                </div>
              </div>

              {/* Eligible Participants List */}
              {loadingCertParticipants ? (
                <div className="paper-card rounded-2xl p-12 text-center text-sm text-[#635B52]">
                  Loading eligible participants...
                </div>
              ) : filteredCertParticipants.length === 0 ? (
                <div className="paper-card rounded-2xl p-12 text-center space-y-2">
                  <div className="font-display font-bold text-lg text-[#171412]">
                    No Eligible Participants for{' '}
                    {certStage === 'FINAL' ? 'Final Round' : 'Pre-Final Round'}
                  </div>
                  <p className="text-xs text-[#635B52]">
                    {certStage === 'FINAL'
                      ? 'Participants must belong to a Shortlisted team and have both Team Present and individual Present marked.'
                      : 'Participants must have both Team Present and individual Present marked in Attendance.'}
                  </p>
                </div>
              ) : (
                <div className="paper-card rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-205">
                      <thead>
                        <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                          <th className="py-3.5 px-4 w-10">
                            <input
                              type="checkbox"
                              aria-label="Select all eligible participants"
                              checked={
                                filteredCertParticipants.length > 0 &&
                                filteredCertParticipants.every((p) =>
                                  selectedCertKeys.includes(p.participantKey)
                                )
                              }
                              onChange={() => {
                                const visible = filteredCertParticipants.map(
                                  (p) => p.participantKey
                                );
                                const allSel =
                                  visible.length > 0 &&
                                  visible.every((k) => selectedCertKeys.includes(k));
                                setSelectedCertKeys(
                                  allSel
                                    ? selectedCertKeys.filter((k) => !visible.includes(k))
                                    : Array.from(new Set([...selectedCertKeys, ...visible]))
                                );
                              }}
                              className="w-4 h-4 accent-[#E85D3F] rounded cursor-pointer"
                            />
                          </th>
                          <th className="py-3.5 px-4 w-32">Team ID</th>
                          <th className="py-3.5 px-4">Participant</th>
                          <th className="py-3.5 px-4">Team Name</th>
                          <th className="py-3.5 px-4 w-28">Status</th>
                          <th className="py-3.5 px-4 w-44">Certificate ID</th>
                          <th className="py-3.5 px-4 w-32 text-right">Preview</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE9DE] text-sm">
                        {filteredCertParticipants.map((p) => {
                          const isChecked = selectedCertKeys.includes(p.participantKey);
                          const localPreview =
                            certPreviewMap[`${certStage}:${p.participantKey}`];
                          return (
                            <tr
                              key={p.participantKey}
                              className={isChecked ? 'bg-[#FCEEE9]/35' : 'hover:bg-[#FAF7F2]'}
                            >
                              <td className="py-3.5 px-4">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() =>
                                    setSelectedCertKeys((prev) =>
                                      prev.includes(p.participantKey)
                                        ? prev.filter((k) => k !== p.participantKey)
                                        : [...prev, p.participantKey]
                                    )
                                  }
                                  className="w-4 h-4 accent-[#E85D3F] rounded cursor-pointer"
                                />
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] px-2.5 py-1 rounded-md border border-[#F3D2C9]">
                                  {p.teamId}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-semibold text-[#171412]">
                                  {p.participantName}
                                </div>
                                <div className="text-[11px] text-[#635B52]">
                                  {p.participantRole}
                                  {p.participantEmail ? ` • ${p.participantEmail}` : ''}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 font-medium text-[#171412]">
                                {p.teamName}
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="font-mono-code text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E9F3EF] border border-[#CBE2D8] text-[#215747]">
                                  Eligible
                                </span>
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                {p.hasCertificate ? (
                                  <span className="font-mono-code text-xs font-bold text-[#215747] bg-[#E9F3EF] border border-[#CBE2D8] px-2.5 py-1 rounded-md">
                                    {p.certificateId}
                                  </span>
                                ) : (
                                  <span className="font-mono-code text-[11px] text-[#8C8275]">
                                    Pending
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                {localPreview ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveCertPreview({
                                        participantName: p.participantName,
                                        certificateId: p.certificateId,
                                        stage: certStage,
                                        imageData: localPreview,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-[11px] font-semibold cursor-pointer"
                                  >
                                    <Eye className="w-3 h-3" />
                                    View
                                  </button>
                                ) : p.hasCertificate ? (
                                  <span className="text-[11px] font-semibold text-[#215747]">
                                    Published
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-[#8C8275]">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Admin Certificate Preview Modal */}
              {activeCertPreview && (
                <div
                  className="fixed inset-0 z-50 bg-[#171412]/65 backdrop-blur-xs flex items-center justify-center p-4"
                  onClick={() => setActiveCertPreview(null)}
                >
                  <div
                    className="w-full max-w-4xl paper-card rounded-3xl p-5 space-y-4 shadow-2xl"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display font-bold text-base text-[#171412]">
                          {activeCertPreview.participantName} &mdash;{' '}
                          <span className="font-mono-code text-[#B83B20]">
                            {activeCertPreview.certificateId}
                          </span>
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            downloadDataUrl(
                              activeCertPreview.imageData,
                              `${activeCertPreview.certificateId}.png`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-xs font-semibold text-[#171412] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PNG
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void downloadCertificateAsPdf(
                              activeCertPreview.imageData,
                              `${activeCertPreview.certificateId}.pdf`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveCertPreview(null)}
                          className="p-1.5 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <img
                      src={activeCertPreview.imageData}
                      alt={activeCertPreview.certificateId}
                      className="w-full rounded-2xl border border-[#E4DDD0]"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PROBLEM STATEMENTS MANAGEMENT */}
          {activeTab === 'problems' && canViewProblems && (
            <div className="space-y-6">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                      Total Statements
                    </div>
                    <div className="font-display text-2xl font-bold text-[#171412] mt-0.5">
                      {psStats.total}
                    </div>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#171412]" />
                </div>
                <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                      Drafts (Private)
                    </div>
                    <div className="font-display text-2xl font-bold text-[#E85D3F] mt-0.5">
                      {psStats.draft}
                    </div>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E85D3F]" />
                </div>
                <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                      Published (Live)
                    </div>
                    <div className="font-display text-2xl font-bold text-[#2A6F5B] mt-0.5">
                      {psStats.published}
                    </div>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#2A6F5B]" />
                </div>
                <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                      Archived
                    </div>
                    <div className="font-display text-2xl font-bold text-[#635B52] mt-0.5">
                      {psStats.archived}
                    </div>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#8C8275]" />
                </div>
              </div>

              {/* Search, Filter & Sort Toolbar */}
              <div className="paper-card rounded-2xl p-3.5 flex flex-wrap gap-3 items-center">
                <div className="relative flex-1 min-w-52">
                  <Search className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={psSearch}
                    onChange={(e) => {
                      setPsSearch(e.target.value);
                      setPsPage(1);
                    }}
                    placeholder="Search PS ID, title, or domain..."
                    className="w-full pl-10 pr-4 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 bg-[#F2EDE4] border border-[#E4DDD0] p-1 rounded-xl">
                    {(['ALL', 'DRAFT', 'PUBLISHED', 'ARCHIVED'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setPsStatusFilter(st);
                          setPsPage(1);
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          psStatusFilter === st
                            ? 'bg-[#171412] text-[#FFFDF9]'
                            : 'text-[#635B52] hover:text-[#171412]'
                        }`}
                      >
                        {st === 'ALL'
                          ? 'All'
                          : st === 'DRAFT'
                          ? 'Draft'
                          : st === 'PUBLISHED'
                          ? 'Published'
                          : 'Archived'}
                      </button>
                    ))}
                  </div>

                  <div className="w-36">
                    <CustomSelect
                      compact
                      ariaLabel="Filter by category"
                      value={psCategoryFilter}
                      onChange={(val) => {
                        setPsCategoryFilter(val as 'All' | ProblemStatementCategory);
                        setPsPage(1);
                      }}
                      options={[
                        { value: 'All', label: 'All Categories' },
                        { value: 'Software', label: 'Software' },
                        { value: 'Hardware', label: 'Hardware' },
                        { value: 'Interdisciplinary', label: 'Interdisciplinary' },
                      ]}
                    />
                  </div>

                  <div className="w-40">
                    <CustomSelect
                      compact
                      ariaLabel="Filter by domain"
                      value={psDomainFilter}
                      onChange={(val) => {
                        setPsDomainFilter(val);
                        setPsPage(1);
                      }}
                      options={[
                        { value: 'All', label: 'All Domains' },
                        ...psDomains.map((dom) => ({ value: dom, label: dom })),
                      ]}
                    />
                  </div>

                  <div className="w-44">
                    <CustomSelect
                      compact
                      ariaLabel="Sort problem statements"
                      value={psSort}
                      onChange={(val) => {
                        setPsSort(val);
                        setPsPage(1);
                      }}
                      options={[
                        { value: 'updatedAt:desc', label: 'Recently Updated' },
                        { value: 'createdAt:desc', label: 'Newest Created' },
                        { value: 'psId:asc', label: 'PS ID (A-Z)' },
                        { value: 'title:asc', label: 'Title (A-Z)' },
                        { value: 'domain:asc', label: 'Domain (A-Z)' },
                        { value: 'status:desc', label: 'Status (Published first)' },
                      ]}
                    />
                  </div>

                  <div className="w-32">
                    <CustomSelect
                      compact
                      ariaLabel="Rows per page"
                      value={String(psPageSize)}
                      onChange={(val) => {
                        setPsPageSize(Number(val));
                        setPsPage(1);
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

              {/* Problem Statements Table */}
              <div className="paper-card rounded-2xl overflow-hidden shadow-xs">
                {loadingProblems ? (
                  <div className="p-12 text-center text-sm text-[#635B52] flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#E85D3F]" />
                    Loading problem statements...
                  </div>
                ) : psItems.length === 0 ? (
                  <div className="p-12 text-center space-y-3">
                    <p className="text-sm text-[#635B52]">
                      No problem statements found for the current filters.
                    </p>
                    {canManageTeams && (
                      <button
                        type="button"
                        onClick={openCreatePsModal}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add First Problem Statement
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {renderPsPaginationBar('top')}
                    {/* Mobile Card List */}
                    <div className="md:hidden bg-[#F9F6F0]/70 p-3 space-y-3">
                      {canManageTeams && (
                        <div className="px-3.5 py-2.5 rounded-xl bg-[#F4EFE6] border border-[#E4DDD0] flex items-center justify-between text-xs font-semibold text-[#635B52]">
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={allVisibleSelected}
                              onChange={handleToggleSelectAll}
                              aria-label="Select all problem statements"
                              className="w-4 h-4 accent-[#E85D3F] rounded cursor-pointer"
                            />
                            <span>Select All ({psItems.length})</span>
                          </label>
                          {selectedPsIds.length > 0 && (
                            <span className="font-mono-code text-[11px] text-[#B83B20]">
                              {selectedPsIds.length} selected
                            </span>
                          )}
                        </div>
                      )}
                      {psItems.map((ps) => (
                        <div
                          key={ps.id}
                          className={`rounded-2xl border p-4 space-y-2.5 shadow-2xs transition-colors ${
                            selectedPsIds.includes(ps.id)
                              ? 'bg-[#FCEEE9]/45 border-[#E85D3F]/50'
                              : 'bg-[#FFFDF9] border-[#E4DDD0]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {canManageTeams && (
                                <input
                                  type="checkbox"
                                  checked={selectedPsIds.includes(ps.id)}
                                  onChange={() => handleToggleSelectOne(ps.id)}
                                  aria-label={`Select ${ps.psId}`}
                                  className="w-4 h-4 accent-[#E85D3F] rounded cursor-pointer shrink-0"
                                />
                              )}
                              <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2.5 py-0.5 rounded-md whitespace-nowrap">
                                {ps.psId}
                              </span>
                            </div>
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-mono-code text-[10px] font-bold border shrink-0 ${
                                ps.status === 'PUBLISHED'
                                  ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                  : ps.status === 'ARCHIVED'
                                  ? 'bg-[#EFE9DE] border-[#DFD7C8] text-[#635B52]'
                                  : 'bg-[#FDF4E7] border-[#F0D3B4] text-[#9A5212]'
                              }`}
                            >
                              {ps.status}
                            </span>
                          </div>

                          <div>
                            <div className="font-display font-bold text-sm text-[#171412] leading-snug">
                              {ps.title}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#635B52] mt-1.5">
                              <span className="font-semibold text-[#2A6F5B]">{ps.domain}</span>
                              <span>&bull;</span>
                              <span className="px-2 py-0.5 rounded-md bg-[#F4EFE6] border border-[#E4DDD0] text-[#171412] font-medium text-[10px]">
                                {ps.category}
                              </span>
                            </div>
                            {ps.organization && (
                              <div className="text-[11px] text-[#8C8275] mt-1 leading-snug">
                                {ps.organization}
                              </div>
                            )}
                          </div>

                          <div className="pt-2.5 border-t border-[#EFE9DE]/80 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setViewingPs(ps)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE9DE] border border-[#E4DDD0] text-[11px] font-semibold text-[#171412] cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                View
                              </button>
                              {canManageTeams && (
                                <button
                                  type="button"
                                  onClick={() => void handleTogglePsStatus(ps)}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                                    ps.status === 'PUBLISHED'
                                      ? 'bg-[#FAF7F2] border-[#E4DDD0] text-[#635B52]'
                                      : 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                  }`}
                                >
                                  {ps.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                                </button>
                              )}
                            </div>
                            {canManageTeams && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditPsModal(ps)}
                                  className="p-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE9DE] border border-[#E4DDD0] text-[#171412] cursor-pointer"
                                  title="Edit"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                {ps.status !== 'ARCHIVED' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleTogglePsStatus(ps, 'ARCHIVED')}
                                    className="p-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE9DE] border border-[#E4DDD0] text-[#635B52] cursor-pointer"
                                    title="Archive"
                                  >
                                    <Archive className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void handleDeletePs(ps)}
                                  className="p-1.5 rounded-lg bg-[#FCEEE9] hover:bg-[#F7DCD4] border border-[#F3D2C9] text-[#B83B20] cursor-pointer"
                                  title="Delete"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-210">
                        <thead>
                          <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                            {canManageTeams && (
                              <th className="py-3.5 px-4 w-10">
                                <input
                                  type="checkbox"
                                  checked={allVisibleSelected}
                                  onChange={handleToggleSelectAll}
                                  aria-label="Select all problem statements"
                                  className="w-4 h-4 accent-[#E85D3F] rounded cursor-pointer"
                                />
                              </th>
                            )}
                            <th className="py-3.5 px-4 whitespace-nowrap">PS ID</th>
                            <th className="py-3.5 px-4 whitespace-nowrap">Title</th>
                            <th className="py-3.5 px-4 whitespace-nowrap">Domain / Theme</th>
                            <th className="py-3.5 px-4 whitespace-nowrap">Created Date</th>
                            <th className="py-3.5 px-4 whitespace-nowrap">Year</th>
                            <th className="py-3.5 px-4 whitespace-nowrap">Status</th>
                            <th className="py-3.5 px-4 text-right whitespace-nowrap">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE9DE] text-sm">
                          {psItems.map((ps) => (
                            <tr
                              key={ps.id}
                              className={`hover:bg-[#FAF7F2] transition-colors ${
                                selectedPsIds.includes(ps.id) ? 'bg-[#FCEEE9]/35' : ''
                              }`}
                            >
                              {canManageTeams && (
                                <td className="py-3.5 px-4 align-top">
                                  <input
                                    type="checkbox"
                                    checked={selectedPsIds.includes(ps.id)}
                                    onChange={() => handleToggleSelectOne(ps.id)}
                                    aria-label={`Select ${ps.psId}`}
                                    className="w-4 h-4 accent-[#E85D3F] rounded cursor-pointer mt-1"
                                  />
                                </td>
                              )}
                              <td className="py-3.5 px-4 align-top">
                                <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2.5 py-1 rounded-md inline-block whitespace-nowrap">
                                  {ps.psId}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 align-top max-w-xs">
                                <div className="font-semibold text-[#171412] leading-snug">
                                  {ps.title}
                                </div>
                                <div className="text-[11px] text-[#8C8275] mt-0.5">
                                  {ps.category}
                                  {ps.organization ? ` • ${ps.organization}` : ''}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 align-top text-xs font-semibold text-[#2A6F5B]">
                                {ps.domain}
                              </td>
                              <td className="py-3.5 px-4 align-top font-mono-code text-xs text-[#635B52] whitespace-nowrap">
                                {new Date(ps.createdAt).toLocaleDateString('en-IN')}
                              </td>
                              <td className="py-3.5 px-4 align-top font-mono-code text-xs font-semibold text-[#171412]">
                                {ps.releaseYear}
                              </td>
                              <td className="py-3.5 px-4 align-top">
                                <span
                                  className={`inline-flex items-center gap-1 font-mono-code text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                                    ps.status === 'PUBLISHED'
                                      ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                      : ps.status === 'ARCHIVED'
                                      ? 'bg-[#EFE9DE] border-[#DFD7C8] text-[#635B52]'
                                      : 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                                  }`}
                                  title={
                                    ps.status === 'PUBLISHED' && ps.publishedByEmail
                                      ? `Published by ${ps.publishedByEmail}`
                                      : undefined
                                  }
                                >
                                  {ps.status === 'PUBLISHED'
                                    ? 'Published'
                                    : ps.status === 'ARCHIVED'
                                    ? 'Archived'
                                    : 'Draft'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 align-top text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setViewingPs(ps)}
                                    className="p-1.5 rounded-lg text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE] cursor-pointer"
                                    title="View problem statement"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  {canManageTeams && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => void handleTogglePsStatus(ps)}
                                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                          ps.status === 'PUBLISHED'
                                            ? 'bg-[#FAF7F2] border-[#E4DDD0] text-[#635B52] hover:text-[#171412]'
                                            : 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747] hover:bg-[#DCECE5]'
                                        }`}
                                        title={ps.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                                      >
                                        {ps.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openEditPsModal(ps)}
                                        className="p-1.5 rounded-lg text-[#171412] hover:bg-[#EFE9DE] cursor-pointer"
                                        title="Edit problem statement"
                                      >
                                        <Edit3 className="w-4 h-4" />
                                      </button>
                                      {ps.status !== 'ARCHIVED' && (
                                        <button
                                          type="button"
                                          onClick={() => void handleTogglePsStatus(ps, 'ARCHIVED')}
                                          className="p-1.5 rounded-lg text-[#635B52] hover:bg-[#EFE9DE] cursor-pointer"
                                          title="Archive problem statement"
                                        >
                                          <Archive className="w-4 h-4" />
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => void handleDeletePs(ps)}
                                        className="p-1.5 rounded-lg text-[#B83B20] hover:bg-[#FCEEE9] cursor-pointer"
                                        title="Delete problem statement"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination Bar */}
                    {renderPsPaginationBar('bottom')}
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: COURSES, DEPARTMENTS & TEAM ROLES MANAGEMENT */}
          {activeTab === 'options' && canViewExtendedModules && (
            <div className="grid lg:grid-cols-3 gap-6 items-stretch">
              {(
                [
                  {
                    kind: 'COURSE' as const,
                    title: 'Course Types',
                    subtitle: 'Degrees shown in registration.',
                    placeholder: 'e.g., B.Tech, M.Sc, BCA',
                    icon: GraduationCap,
                    items: courseOptions,
                    newValue: newCourseValue,
                    setNewValue: setNewCourseValue,
                  },
                  {
                    kind: 'DEPARTMENT' as const,
                    title: 'Department Codes',
                    subtitle: 'Branches shown in registration.',
                    placeholder: 'e.g., CSE, AIML, ECE',
                    icon: FileText,
                    items: departmentOptions,
                    newValue: newDeptValue,
                    setNewValue: setNewDeptValue,
                  },
                  {
                    kind: 'TEAM_ROLE' as const,
                    title: 'Role in Team',
                    subtitle: 'Roles shown in Student Dashboard.',
                    placeholder: 'e.g., Developer, Designer',
                    icon: Users,
                    items: teamRoleOptions,
                    newValue: newRoleValue,
                    setNewValue: setNewRoleValue,
                  },
                ] as const
              ).map((group) => {
                const GroupIcon = group.icon;
                return (
                  <div
                    key={group.kind}
                    className="paper-card rounded-2xl overflow-hidden flex flex-col lg:h-130"
                  >
                    <div className="px-5 py-4 border-b border-[#E4DDD0] bg-[#FAF7F2]/80 flex items-center justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                          <GroupIcon className="w-4 h-4 text-[#E85D3F]" />
                        </div>
                        <div className="min-w-0">
                          <h2 className="font-display font-bold text-base text-[#171412] truncate">
                            {group.title}
                          </h2>
                          <p className="text-xs text-[#635B52] truncate">{group.subtitle}</p>
                        </div>
                      </div>
                      <span className="font-mono-code text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#F4EFE6] border border-[#E4DDD0] text-[#171412] shrink-0">
                        {group.items.length}
                      </span>
                    </div>

                    {canManageTeams && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const val = group.newValue.trim();
                          if (!val) return;
                          setError(null);
                          setActionMsg(null);
                          try {
                            await createRegistrationOption(group.kind, val);
                            group.setNewValue('');
                            setActionMsg(`Added ${group.title.toLowerCase()} option "${val}".`);
                            await loadRegistrationOptions();
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Unable to add option.');
                          }
                        }}
                        className="p-4 border-b border-[#EFE9DE] bg-[#FFFDF9] flex gap-2 shrink-0"
                      >
                        <input
                          type="text"
                          required
                          value={group.newValue}
                          onChange={(e) => group.setNewValue(e.target.value)}
                          placeholder={group.placeholder}
                          className="flex-1 min-w-0 px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#9A9084] focus:outline-none focus:border-[#E85D3F]"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer shrink-0 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add
                        </button>
                      </form>
                    )}

                    <div className="flex-1 overflow-y-auto no-scrollbar divide-y divide-[#EFE9DE]">
                      {group.items.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-1.5">
                          <span className="font-mono-code text-[10px] uppercase tracking-wider text-[#8C8275]">
                            Empty
                          </span>
                          <p className="text-xs text-[#635B52]">
                            No {group.title.toLowerCase()} configured yet.
                          </p>
                        </div>
                      ) : (
                        group.items.map((opt, idx) => (
                          <div
                            key={opt.id}
                            className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#FAF7F2] transition-colors"
                          >
                            {editingOptionId === opt.id ? (
                              <form
                                onSubmit={async (e) => {
                                  e.preventDefault();
                                  setError(null);
                                  setActionMsg(null);
                                  try {
                                    await updateRegistrationOption(opt.id, editingOptionValue);
                                    setEditingOptionId(null);
                                    setEditingOptionValue('');
                                    setActionMsg(`Updated option to "${editingOptionValue.trim()}".`);
                                    await loadRegistrationOptions();
                                  } catch (err) {
                                    setError(
                                      err instanceof Error ? err.message : 'Unable to update option.'
                                    );
                                  }
                                }}
                                className="flex-1 flex items-center gap-2"
                              >
                                <input
                                  type="text"
                                  required
                                  autoFocus
                                  value={editingOptionValue}
                                  onChange={(e) => setEditingOptionValue(e.target.value)}
                                  className="flex-1 min-w-0 px-3 py-1.5 text-xs rounded-lg bg-[#FFFDF9] border border-[#E85D3F] text-[#171412] focus:outline-none"
                                />
                                <button
                                  type="submit"
                                  className="px-3 py-1.5 rounded-lg bg-[#2A6F5B] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingOptionId(null);
                                    setEditingOptionValue('');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg text-xs text-[#635B52] hover:bg-[#EFE9DE] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </form>
                            ) : (
                              <>
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className="font-mono-code text-[10px] text-[#8C8275] w-5 shrink-0">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <span className="font-mono-code text-xs font-bold text-[#171412] truncate">
                                    {opt.value}
                                  </span>
                                </div>
                                {canManageTeams && (
                                  <div className="inline-flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingOptionId(opt.id);
                                        setEditingOptionValue(opt.value);
                                      }}
                                      className="p-1.5 rounded-lg text-[#635B52] hover:text-[#171412] hover:bg-[#EFE9DE] cursor-pointer transition-colors"
                                      title="Edit"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDeleteTarget({
                                          title: `Delete "${opt.value}"?`,
                                          description: `This will remove "${opt.value}" from the ${group.title.toLowerCase()} list.`,
                                          onConfirm: async () => {
                                            setError(null);
                                            setActionMsg(null);
                                            await deleteRegistrationOption(opt.id);
                                            setActionMsg(`Deleted "${opt.value}".`);
                                            await loadRegistrationOptions();
                                          },
                                        })
                                      }
                                      className="p-1.5 rounded-lg text-[#B83B20] hover:bg-[#FCEEE9] cursor-pointer transition-colors"
                                      title="Delete"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB: OFFICIAL IDEA PPT & GUIDELINES */}
          {activeTab === 'pptx' && canViewExtendedModules && (
            <div className="space-y-6">
              <div className="grid lg:grid-cols-12 gap-6 items-start">
              {canManageTeams && (
                <div className="lg:col-span-6 paper-card rounded-2xl p-6 space-y-5">
                <div className="flex items-start gap-3 pb-4 border-b border-[#EFE9DE]">
                  <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                    <Download className="w-4 h-4 text-[#E85D3F]" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-base text-[#171412]">
                      Upload Official Idea PPT (.PPTX)
                    </h2>
                    <p className="text-xs text-[#635B52] mt-0.5">
                      Participants can download this presentation template directly from the
                      landing page.
                    </p>
                  </div>
                </div>

                <label className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#DFD7C8] hover:border-[#E85D3F] bg-[#FAF7F2] p-8 text-center cursor-pointer transition-colors">
                  {uploadingIdeaPpt ? (
                    <Loader2 className="w-7 h-7 text-[#E85D3F] animate-spin" />
                  ) : (
                    <Plus className="w-7 h-7 text-[#E85D3F]" />
                  )}
                  <div className="text-sm font-semibold text-[#171412]">
                    {uploadingIdeaPpt
                      ? 'Uploading .pptx template...'
                      : 'Click to select and upload a .pptx file'}
                  </div>
                  <span className="font-mono-code text-[11px] text-[#8C8275]">
                    PowerPoint .pptx only &bull; max 15 MB
                  </span>
                  <input
                    type="file"
                    accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                    disabled={uploadingIdeaPpt}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setError(null);
                      setActionMsg(null);
                      if (!file.name.toLowerCase().endsWith('.pptx')) {
                        setError('Only PowerPoint (.pptx) files are allowed.');
                        e.target.value = '';
                        return;
                      }
                      if (file.size > 15 * 1024 * 1024) {
                        setError('PPTX file must be 15 MB or smaller.');
                        e.target.value = '';
                        return;
                      }
                      setUploadingIdeaPpt(true);
                      const reader = new FileReader();
                      reader.onload = async () => {
                        try {
                          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
                          const res = await uploadOfficialIdeaPpt(file.name, dataUrl);
                          setActionMsg(`Uploaded official Idea PPT "${res.filename}".`);
                          await loadIdeaPptInfo();
                          if (isDeveloper) {
                            const logs = await fetchAuditLogs();
                            setAuditLogs(logs);
                          }
                        } catch (err) {
                          setError(
                            err instanceof Error ? err.message : 'Unable to upload .pptx file.'
                          );
                        } finally {
                          setUploadingIdeaPpt(false);
                          e.target.value = '';
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              )}

              <div className={`${canManageTeams ? 'lg:col-span-6' : 'lg:col-span-12'} paper-card rounded-2xl p-6 space-y-5`}>
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EFE9DE]">
                  <div>
                    <h2 className="font-display font-bold text-base text-[#171412]">
                      Currently Published Template
                    </h2>
                    <p className="text-xs text-[#635B52]">
                      Active file served to participants on the Idea PPT page.
                    </p>
                  </div>
                  <span
                    className={`font-mono-code text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                      ideaPptInfo.available
                        ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                        : 'bg-[#F4EFE6] border-[#E4DDD0] text-[#635B52]'
                    }`}
                  >
                    {ideaPptInfo.available ? 'Live on Landing Page' : 'Not Uploaded'}
                  </span>
                </div>

                {!ideaPptInfo.available ? (
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-8 text-center text-xs text-[#8C8275]">
                    No .pptx template uploaded yet. Upload one on the left to make it available to
                    participants.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                          Filename
                        </span>
                        <span className="font-mono-code font-bold text-[#171412]">
                          {ideaPptInfo.filename}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                          File Size
                        </span>
                        <span className="font-mono-code font-semibold text-[#171412]">
                          {((ideaPptInfo.fileSize ?? 0) / 1024).toFixed(1)} KB
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                          Updated
                        </span>
                        <span className="text-[#635B52]">
                          {ideaPptInfo.updatedAt
                            ? new Date(ideaPptInfo.updatedAt).toLocaleString('en-IN')
                            : '—'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <a
                        href={apiUrl('/api/public/idea-ppt/download')}
                        download={ideaPptInfo.filename || 'Official-Idea-Presentation.pptx'}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Template
                      </a>
                      {canManageTeams && (
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              title: 'Remove Official Idea PPT?',
                              description: `This will remove "${ideaPptInfo.filename}" from the landing page.`,
                              onConfirm: async () => {
                                setError(null);
                                setActionMsg(null);
                                await deleteOfficialIdeaPpt();
                                setActionMsg('Removed official Idea PPT template.');
                                await loadIdeaPptInfo();
                              },
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] text-[#B83B20] hover:bg-[#F9E0D8] text-xs font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

              {/* Official Guidelines (.PDF) */}
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                {canManageTeams && (
                  <div className="lg:col-span-6 paper-card rounded-2xl p-6 space-y-5">
                  <div className="flex items-start gap-3 pb-4 border-b border-[#EFE9DE]">
                    <div className="w-9 h-9 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-[#E85D3F]" />
                    </div>
                    <div>
                      <h2 className="font-display font-bold text-base text-[#171412]">
                        Upload Official Guidelines (.PDF)
                      </h2>
                      <p className="text-xs text-[#635B52] mt-0.5">
                        Participants can open and download this PDF from the Institute Guidelines
                        page.
                      </p>
                    </div>
                  </div>

                  <label className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#DFD7C8] hover:border-[#E85D3F] bg-[#FAF7F2] p-8 text-center cursor-pointer transition-colors">
                    {uploadingGuidelines ? (
                      <Loader2 className="w-7 h-7 text-[#E85D3F] animate-spin" />
                    ) : (
                      <Plus className="w-7 h-7 text-[#E85D3F]" />
                    )}
                    <div className="text-sm font-semibold text-[#171412]">
                      {uploadingGuidelines
                        ? 'Uploading Guidelines PDF...'
                        : 'Click to select and upload a .pdf file'}
                    </div>
                    <span className="font-mono-code text-[11px] text-[#8C8275]">
                      PDF (.pdf) only &bull; max 15 MB
                    </span>
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      disabled={uploadingGuidelines}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setError(null);
                        setActionMsg(null);
                        if (!file.name.toLowerCase().endsWith('.pdf')) {
                          setError('Only PDF (.pdf) files are allowed for Guidelines.');
                          e.target.value = '';
                          return;
                        }
                        if (file.size > 15 * 1024 * 1024) {
                          setError('Guidelines PDF must be 15 MB or smaller.');
                          e.target.value = '';
                          return;
                        }
                        setUploadingGuidelines(true);
                        const reader = new FileReader();
                        reader.onload = async () => {
                          try {
                            const dataUrl = typeof reader.result === 'string' ? reader.result : '';
                            const res = await uploadOfficialGuidelines(file.name, dataUrl);
                            setActionMsg(`Uploaded official Guidelines "${res.filename}".`);
                            await loadIdeaPptInfo();
                            if (isDeveloper) {
                              const logs = await fetchAuditLogs();
                              setAuditLogs(logs);
                            }
                          } catch (err) {
                            setError(
                              err instanceof Error
                                ? err.message
                                : 'Unable to upload Guidelines PDF.'
                            );
                          } finally {
                            setUploadingGuidelines(false);
                            e.target.value = '';
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
                )}

                <div className={`${canManageTeams ? 'lg:col-span-6' : 'lg:col-span-12'} paper-card rounded-2xl p-6 space-y-5`}>
                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EFE9DE]">
                    <div>
                      <h2 className="font-display font-bold text-base text-[#171412]">
                        Currently Published Guidelines
                      </h2>
                      <p className="text-xs text-[#635B52]">
                        Active PDF served to participants on the Guidelines page.
                      </p>
                    </div>
                    <span
                      className={`font-mono-code text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                        guidelinesInfo.available
                          ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                          : 'bg-[#F4EFE6] border-[#E4DDD0] text-[#635B52]'
                      }`}
                    >
                      {guidelinesInfo.available ? 'Live on Landing Page' : 'Not Uploaded'}
                    </span>
                  </div>

                  {!guidelinesInfo.available ? (
                    <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-8 text-center text-xs text-[#8C8275]">
                      No Guidelines PDF uploaded yet. Upload one on the left to publish it.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-4 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                            Filename
                          </span>
                          <span className="font-mono-code font-bold text-[#171412]">
                            {guidelinesInfo.filename}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                            File Size
                          </span>
                          <span className="font-mono-code font-semibold text-[#171412]">
                            {((guidelinesInfo.fileSize ?? 0) / 1024).toFixed(1)} KB
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-code text-[10px] uppercase text-[#8C8275]">
                            Updated
                          </span>
                          <span className="text-[#635B52]">
                            {guidelinesInfo.updatedAt
                              ? new Date(guidelinesInfo.updatedAt).toLocaleString('en-IN')
                              : '—'}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href={apiUrl('/api/public/guidelines/download')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171412] hover:bg-[#E85D3F] text-[#FFFDF9] text-xs font-semibold transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Open Guidelines PDF
                        </a>
                        {canManageTeams && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                title: 'Remove Official Guidelines?',
                                description: `This will remove "${guidelinesInfo.filename}" from the landing page.`,
                                onConfirm: async () => {
                                  setError(null);
                                  setActionMsg(null);
                                  await deleteOfficialGuidelines();
                                  setActionMsg('Removed official Guidelines PDF.');
                                  await loadIdeaPptInfo();
                                },
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] text-[#B83B20] hover:bg-[#F9E0D8] text-xs font-semibold cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB: INSTITUTE SPOCS & NODAL COORDINATORS */}
          {activeTab === 'spocs' && canViewExtendedModules && (() => {
            const q = spocSearch.trim().toLowerCase();
            const filteredSpocs = spocList.filter(
              (s) =>
                !q ||
                s.name.toLowerCase().includes(q) ||
                s.designation.toLowerCase().includes(q) ||
                s.institute.toLowerCase().includes(q) ||
                s.department.toLowerCase().includes(q) ||
                s.city.toLowerCase().includes(q) ||
                s.sihCode.toLowerCase().includes(q)
            );

            return (
              <div className="space-y-4">
                {/* Toolbar */}
                <div className="paper-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-display font-bold text-base text-[#171412]">
                      Landing Page SPOCs
                    </h3>
                    <span className="font-mono-code text-[11px] px-2 py-0.5 rounded-full bg-[#EFE9DE] text-[#635B52]">
                      {filteredSpocs.length} of {spocList.length}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:w-60">
                      <Search className="w-3.5 h-3.5 text-[#8C8275] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={spocSearch}
                        onChange={(e) => setSpocSearch(e.target.value)}
                        placeholder="Filter SPOCs..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                      />
                    </div>
                    {canManageTeams && (
                      <>
                        <button
                          type="button"
                          onClick={handleResetSpocs}
                          disabled={savingSpoc}
                          title="Restore default 4 SPOCs"
                          className="px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#D4CBB8] text-xs font-semibold text-[#635B52] hover:text-[#171412] cursor-pointer shrink-0"
                        >
                          Reset Defaults
                        </button>
                        <button
                          type="button"
                          onClick={openCreateSpocModal}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#E85D3F] hover:bg-[#D14B2E] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add SPOC / Coordinator
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Full-Width Table */}
                <div className="paper-card rounded-2xl overflow-hidden">
                  {filteredSpocs.length === 0 ? (
                    <div className="p-10 text-center text-sm text-[#635B52]">
                      No Institute SPOCs or Nodal Coordinators match your filter.
                    </div>
                  ) : (
                    <>
                    <div className="md:hidden bg-[#F9F6F0]/70 p-3 space-y-3">
                      {filteredSpocs.map((spoc) => (
                        <div key={spoc.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E4DDD0] shadow-2xs p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-display font-bold text-sm text-[#171412]">
                                {spoc.name}
                              </div>
                              <div className="text-xs font-semibold text-[#B83B20] mt-0.5">
                                {spoc.designation}
                              </div>
                            </div>
                            {spoc.sihCode && (
                              <span className="font-mono-code text-[10px] font-bold text-[#215747] bg-[#E9F3EF] border border-[#CBE2D8] px-2 py-0.5 rounded-md shrink-0">
                                {spoc.sihCode}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#635B52] space-y-0.5">
                            {spoc.department && <div className="font-medium text-[#171412]">{spoc.department}</div>}
                            <div className="text-[#2B59C3] truncate">{spoc.email}</div>
                            <div className="font-mono-code text-[#171412]">{spoc.phone}</div>
                          </div>
                          {canManageTeams && (
                            <div className="flex items-center justify-end gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() => handleEditSpoc(spoc)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] text-xs font-semibold text-[#171412] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#E85D3F]" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    title: `Delete "${spoc.name}"?`,
                                    description:
                                      'This will remove this SPOC / Nodal Coordinator from the landing page directory.',
                                    onConfirm: async () => {
                                      const nextList = spocList.filter((item) => item.id !== spoc.id);
                                      await saveSiteContent('SPOC_DIRECTORY', nextList);
                                      setSpocList(nextList);
                                      setActionMsg(`Removed "${spoc.name}" from Institute SPOCs.`);
                                    },
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FCEEE9] border border-[#F3D2C9] text-xs font-semibold text-[#B83B20] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#FAF7F2] border-b border-[#EFE9DE] font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#8C8275]">
                            <th className="py-3.5 px-4">Name</th>
                            <th className="py-3.5 px-4">Designation</th>
                            <th className="py-3.5 px-4">Institute Code</th>
                            <th className="py-3.5 px-4">Department / Cell</th>
                            <th className="py-3.5 px-4">Email</th>
                            <th className="py-3.5 px-4">Phone</th>
                            {canManageTeams && <th className="py-3.5 px-4 text-right">Actions</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE9DE] text-xs">
                          {filteredSpocs.map((spoc) => (
                            <tr
                              key={spoc.id}
                              className="hover:bg-[#FAF7F2]/80 transition-colors align-top"
                            >
                              <td className="py-3.5 px-4">
                                <div className="font-display font-bold text-sm text-[#171412]">
                                  {spoc.name}
                                </div>
                                {(spoc.city || spoc.officeHours) && (
                                  <div className="text-[11px] text-[#8C8275] mt-0.5">
                                    {[spoc.city ? `${spoc.city} Campus` : '', spoc.officeHours]
                                      .filter(Boolean)
                                      .join(' • ')}
                                  </div>
                                )}
                              </td>
                              <td className="py-3.5 px-4 font-semibold text-[#B83B20]">
                                {spoc.designation}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                {spoc.sihCode ? (
                                  <span className="font-mono-code text-[10px] font-bold text-[#215747] bg-[#E9F3EF] border border-[#CBE2D8] px-2 py-0.5 rounded-md">
                                    {spoc.sihCode}
                                  </span>
                                ) : (
                                  <span className="text-[#8C8275]">—</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-[#635B52]">
                                <div className="font-medium text-[#171412]">
                                  {spoc.department || '—'}
                                </div>
                                <div className="text-[11px] text-[#8C8275] mt-0.5">
                                  {spoc.institute}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-[#2B59C3] font-medium whitespace-nowrap">
                                {spoc.email}
                              </td>
                              <td className="py-3.5 px-4 font-mono-code text-[#171412] whitespace-nowrap">
                                {spoc.phone}
                              </td>
                              {canManageTeams && (
                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleEditSpoc(spoc)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#E85D3F] text-xs font-semibold text-[#171412] cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5 text-[#E85D3F]" />
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDeleteTarget({
                                          title: `Delete "${spoc.name}"?`,
                                          description:
                                            'This will remove this SPOC / Nodal Coordinator from the landing page directory.',
                                          onConfirm: async () => {
                                            const nextList = spocList.filter(
                                              (item) => item.id !== spoc.id
                                            );
                                            await saveSiteContent('SPOC_DIRECTORY', nextList);
                                            setSpocList(nextList);
                                            if (editingSpocId === spoc.id) {
                                              setEditingSpocId(null);
                                              setSpocForm(EMPTY_SPOC_FORM);
                                              setSpocModalOpen(false);
                                            }
                                            setActionMsg(`Removed "${spoc.name}" from Institute SPOCs.`);
                                          },
                                        })
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FCEEE9] border border-[#F3D2C9] hover:bg-[#F9E0D8] text-xs font-semibold text-[#B83B20] cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      Delete
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    </>
                  )}
                </div>
              </div>
            );
          })()}

          {/* TAB: IMPLEMENTATION TEAM */}
          {activeTab === 'team' && canViewExtendedModules && (() => {
            const q = implTeamSearch.trim().toLowerCase();
            const filteredTeam = implTeamList.filter(
              (m) =>
                !q ||
                m.name.toLowerCase().includes(q) ||
                m.role.toLowerCase().includes(q) ||
                m.designation.toLowerCase().includes(q) ||
                m.department.toLowerCase().includes(q) ||
                m.category.toLowerCase().includes(q) ||
                m.email.toLowerCase().includes(q)
            );

            return (
              <div className="space-y-4">
                {/* Toolbar */}
                <div className="paper-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-display font-bold text-base text-[#171412]">
                      Committee Directory
                    </h3>
                    <span className="font-mono-code text-[11px] px-2 py-0.5 rounded-full bg-[#EFE9DE] text-[#635B52]">
                      {filteredTeam.length} of {implTeamList.length}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:w-60">
                      <Search className="w-3.5 h-3.5 text-[#8C8275] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={implTeamSearch}
                        onChange={(e) => setImplTeamSearch(e.target.value)}
                        placeholder="Search member, role, email..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                      />
                    </div>
                    {canManageTeams && (
                      <button
                        type="button"
                        onClick={openCreateImplTeamModal}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#E85D3F] hover:bg-[#D14B2E] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Member
                      </button>
                    )}
                  </div>
                </div>

                {/* Clean Table */}
                <div className="paper-card rounded-2xl overflow-hidden">
                  {filteredTeam.length === 0 ? (
                    <div className="p-10 text-center text-sm text-[#635B52]">
                      No Implementation Team members match your filter.
                    </div>
                  ) : (
                    <>
                    <div className="md:hidden bg-[#F9F6F0]/70 p-3 space-y-3">
                      {filteredTeam.map((member, idx) => (
                        <div key={member.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E4DDD0] shadow-2xs p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono-code text-[11px] text-[#8C8275]">
                                  #{String(idx + 1).padStart(2, '0')}
                                </span>
                                <span className="font-display font-bold text-sm text-[#171412]">
                                  {member.name}
                                </span>
                              </div>
                              <div className="text-xs font-semibold text-[#B83B20] mt-0.5">
                                {member.role}
                              </div>
                            </div>
                            <span className="font-mono-code text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-[#F4EFE6] border border-[#E4DDD0] text-[#635B52] shrink-0">
                              {member.category}
                            </span>
                          </div>
                          <div className="text-xs text-[#635B52] space-y-0.5">
                            <div className="text-[#2B59C3] truncate">{member.email}</div>
                            {member.phone && (
                              <div className="font-mono-code text-[#2A6F5B]">{member.phone}</div>
                            )}
                            {member.designation && <div>{member.designation}</div>}
                          </div>
                          {canManageTeams && (
                            <div className="flex items-center justify-end gap-1.5 pt-1">
                              <button
                                type="button"
                                onClick={() => handleEditImplTeam(member)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] text-xs font-semibold text-[#171412] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#E85D3F]" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    title: `Delete "${member.name}"?`,
                                    description:
                                      'This will remove this member from the Implementation Team on the landing page.',
                                    onConfirm: async () => {
                                      const nextList = implTeamList.filter((item) => item.id !== member.id);
                                      await saveSiteContent('IMPLEMENTATION_TEAM', nextList);
                                      setImplTeamList(nextList);
                                      setActionMsg(`Removed "${member.name}" from Implementation Team.`);
                                    },
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FCEEE9] border border-[#F3D2C9] text-xs font-semibold text-[#B83B20] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#FAF7F2] border-b border-[#EFE9DE] font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#8C8275]">
                            <th className="py-3.5 px-4 w-14">S.NO</th>
                            <th className="py-3.5 px-4">Member</th>
                            <th className="py-3.5 px-4">Role &amp; Category</th>
                            <th className="py-3.5 px-4">Designation / Dept</th>
                            <th className="py-3.5 px-4">Responsibilities</th>
                            {canManageTeams && <th className="py-3.5 px-4 text-right">Actions</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE9DE] text-xs">
                          {filteredTeam.map((member, idx) => (
                            <tr
                              key={member.id}
                              className="hover:bg-[#FAF7F2]/80 transition-colors align-top"
                            >
                              <td className="py-3.5 px-4 font-mono-code text-[#8C8275]">
                                {String(idx + 1).padStart(2, '0')}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="min-w-0">
                                  <div className="font-display font-bold text-sm text-[#171412]">
                                    {member.name}
                                  </div>
                                  <div className="text-[11px] text-[#2B59C3] font-medium truncate">
                                    {member.email}
                                  </div>
                                  {member.phone && (
                                    <div className="text-[11px] font-mono-code text-[#2A6F5B] mt-0.5">
                                      {member.phone}
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-semibold text-[#B83B20]">{member.role}</div>
                                <span className="inline-block mt-1 font-mono-code text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F4EFE6] border border-[#E4DDD0] text-[#635B52]">
                                  {member.category}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-[#635B52]">
                                <div className="font-medium text-[#171412]">
                                  {member.designation || '—'}
                                </div>
                                <div className="text-[11px] text-[#635B52] mt-0.5">
                                  {member.department || '—'}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-[#635B52] max-w-xs">
                                <p className="line-clamp-2 leading-relaxed">
                                  {member.responsibilities || '—'}
                                </p>
                              </td>
                              {canManageTeams && (
                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleEditImplTeam(member)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#E85D3F] text-xs font-semibold text-[#171412] cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5 text-[#E85D3F]" />
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDeleteTarget({
                                          title: `Delete "${member.name}"?`,
                                          description:
                                            'This will remove this member from the Implementation Team on the landing page.',
                                          onConfirm: async () => {
                                            const nextList = implTeamList.filter(
                                              (item) => item.id !== member.id
                                            );
                                            await saveSiteContent('IMPLEMENTATION_TEAM', nextList);
                                            setImplTeamList(nextList);
                                            if (editingImplTeamId === member.id) {
                                              setEditingImplTeamId(null);
                                              setImplTeamForm(EMPTY_TEAM_FORM);
                                              setImplTeamModalOpen(false);
                                            }
                                            setActionMsg(
                                              `Removed "${member.name}" from Implementation Team.`
                                            );
                                          },
                                        })
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FCEEE9] border border-[#F3D2C9] hover:bg-[#F9E0D8] text-xs font-semibold text-[#B83B20] cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      Delete
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    </>
                  )}
                </div>
              </div>
            );
          })()}

          {/* TAB: HACKATHON PULSE & UPDATES */}
          {activeTab === 'pulse' && canViewExtendedModules && (
            <div className="space-y-6">
              {/* Header & Countdown Configuration */}
              <form
                onSubmit={handleSavePulseSettings}
                className="paper-card rounded-2xl p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFE9DE]">
                  <div>
                    <h3 className="font-display font-bold text-lg text-[#171412]">
                      Card Header &amp; Live Countdown
                    </h3>
                    <p className="text-xs text-[#635B52] mt-0.5">
                      Controls the top eyebrow, heading, status badge, and countdown timer in the Hero card.
                    </p>
                  </div>
                  {canManageTeams && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={savingPulse}
                        onClick={() => void handleResetPulseDefaults()}
                        className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE9DE] border border-[#E4DDD0] text-xs font-semibold text-[#171412] cursor-pointer disabled:opacity-50"
                      >
                        Reset Defaults
                      </button>
                      <button
                        type="submit"
                        disabled={savingPulse}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {savingPulse ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                        Save Settings
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                      Top Eyebrow
                    </label>
                    <input
                      type="text"
                      disabled={!canManageTeams}
                      value={heroPulse.eyebrow}
                      onChange={(e) => setHeroPulse((p) => ({ ...p, eyebrow: e.target.value }))}
                      placeholder="DEC 15, 2026 • PEDDAPALLI"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F] disabled:opacity-70"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                      Card Heading
                    </label>
                    <input
                      type="text"
                      disabled={!canManageTeams}
                      value={heroPulse.heading}
                      onChange={(e) => setHeroPulse((p) => ({ ...p, heading: e.target.value }))}
                      placeholder="Hackathon Pulse & Updates"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F] disabled:opacity-70"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                      Status Badge
                    </label>
                    <input
                      type="text"
                      disabled={!canManageTeams}
                      value={heroPulse.statusBadge}
                      onChange={(e) => setHeroPulse((p) => ({ ...p, statusBadge: e.target.value }))}
                      placeholder="Live"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F] disabled:opacity-70"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                      Countdown Label
                    </label>
                    <input
                      type="text"
                      disabled={!canManageTeams}
                      value={heroPulse.countdownLabel}
                      onChange={(e) =>
                        setHeroPulse((p) => ({ ...p, countdownLabel: e.target.value }))
                      }
                      placeholder="Inauguration & Problem Release in"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F] disabled:opacity-70"
                    />
                  </div>
                  <div>
                    <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                      Target Date &amp; Time
                    </label>
                    <CustomDatePicker
                      includeTime
                      disabled={!canManageTeams}
                      value={heroPulse.countdownTargetIso}
                      placeholder="Select target date & time"
                      onChange={(displayLabel, isoVal) => {
                        if (!isoVal) return;
                        setHeroPulse((p) => ({
                          ...p,
                          countdownTargetIso: isoVal,
                          countdownDateLabel: displayLabel,
                        }));
                      }}
                    />
                  </div>
                  <div>
                    <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                      Right Date Label
                    </label>
                    <input
                      type="text"
                      disabled={!canManageTeams}
                      value={heroPulse.countdownDateLabel}
                      onChange={(e) =>
                        setHeroPulse((p) => ({ ...p, countdownDateLabel: e.target.value }))
                      }
                      placeholder="15 Dec 2026"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F] disabled:opacity-70"
                    />
                  </div>
                </div>
              </form>

              {/* Announcements List Table */}
              <div className="paper-card rounded-2xl overflow-hidden shadow-xs">
                <div className="p-4 sm:p-5 border-b border-[#EFE9DE] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-display font-bold text-base text-[#171412]">
                      Pulse Announcements
                    </h3>
                    <span className="font-mono-code text-[11px] px-2 py-0.5 rounded-full bg-[#EFE9DE] text-[#635B52]">
                      {heroPulse.items.length} items
                    </span>
                  </div>
                  {canManageTeams && (
                    <button
                      type="button"
                      onClick={openAddPulseModal}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Update
                    </button>
                  )}
                </div>

                {heroPulse.items.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#635B52]">
                    No pulse updates added yet.
                  </div>
                ) : (
                  <>
                  <div className="md:hidden bg-[#F9F6F0]/70 p-3 space-y-3">
                    {heroPulse.items.map((item) => (
                      <div key={item.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E4DDD0] shadow-2xs p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-code text-xs text-[#635B52]">{item.date}</span>
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md font-mono-code text-[10px] font-semibold border ${
                              item.tag === 'Urgent'
                                ? 'bg-[#FCEEE9] text-[#B83B20] border-[#F3D2C9]'
                                : item.tag === 'New'
                                ? 'bg-[#E9F3EF] text-[#215747] border-[#CBE2D8]'
                                : item.tag === 'Deadline'
                                ? 'bg-[#FDF4E7] text-[#9A5212] border-[#F0D3B4]'
                                : 'bg-[#EBF0FA] text-[#1E4193] border-[#D4DFEE]'
                            }`}
                          >
                            {item.tag}
                          </span>
                        </div>
                        <div className="font-semibold text-sm text-[#171412] leading-snug">
                          {item.title}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="font-mono-code text-[11px] text-[#8C8275]">
                            {item.href || '#problems'}
                          </span>
                          {canManageTeams && (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditPulseModal(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] text-xs font-semibold text-[#171412] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeletePulseItem(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FCEEE9] border border-[#F3D2C9] text-xs font-semibold text-[#B83B20] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-170">
                      <thead>
                        <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                          <th className="py-3.5 px-4 w-36">Date</th>
                          <th className="py-3.5 px-4">Update Title</th>
                          <th className="py-3.5 px-4 w-28">Tag</th>
                          <th className="py-3.5 px-4 w-44">Link Section</th>
                          {canManageTeams && <th className="py-3.5 px-4 w-32 text-right">Actions</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE9DE] text-sm">
                        {heroPulse.items.map((item) => (
                          <tr key={item.id} className="hover:bg-[#FAF7F2] transition-colors">
                            <td className="py-3.5 px-4 font-mono-code text-xs text-[#635B52] whitespace-nowrap">
                              {item.date}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-[#171412]">
                              {item.title}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-md font-mono-code text-[10px] font-semibold border ${
                                  item.tag === 'Urgent'
                                    ? 'bg-[#FCEEE9] text-[#B83B20] border-[#F3D2C9]'
                                    : item.tag === 'New'
                                    ? 'bg-[#E9F3EF] text-[#215747] border-[#CBE2D8]'
                                    : item.tag === 'Deadline'
                                    ? 'bg-[#FDF4E7] text-[#9A5212] border-[#F0D3B4]'
                                    : 'bg-[#EBF0FA] text-[#1E4193] border-[#D4DFEE]'
                                }`}
                              >
                                {item.tag}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-mono-code text-xs text-[#635B52]">
                              {item.href || '#problems'}
                            </td>
                            {canManageTeams && (
                              <td className="py-3.5 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openEditPulseModal(item)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE9DE] border border-[#E4DDD0] text-xs font-semibold text-[#171412] cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePulseItem(item)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FCEEE9] hover:bg-[#F7DCD4] border border-[#F3D2C9] text-xs font-semibold text-[#B83B20] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB: CONTACT INQUIRIES */}
          {activeTab === 'inquiries' && canViewExtendedModules && (() => {
            const q = inquirySearch.trim().toLowerCase();
            const filteredInquiries = inquiriesList.filter((inq) => {
              const matchesStatus =
                inquiryStatusFilter === 'ALL' || inq.status === inquiryStatusFilter;
              const matchesQuery =
                !q ||
                inq.ticketId.toLowerCase().includes(q) ||
                inq.name.toLowerCase().includes(q) ||
                inq.email.toLowerCase().includes(q) ||
                inq.topic.toLowerCase().includes(q) ||
                inq.message.toLowerCase().includes(q);
              return matchesStatus && matchesQuery;
            });

            return (
              <div className="space-y-4">
                {/* Summary Cards */}
                <div className="grid grid-cols-3 gap-4">
                  <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                        Total Inquiries
                      </div>
                      <div className="font-display text-2xl font-bold text-[#171412] mt-0.5">
                        {inquiriesList.length}
                      </div>
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#171412]" />
                  </div>
                  <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                        Open
                      </div>
                      <div className="font-display text-2xl font-bold text-[#E85D3F] mt-0.5">
                        {inquiriesList.filter((i) => i.status === 'OPEN').length}
                      </div>
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E85D3F]" />
                  </div>
                  <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                        Resolved
                      </div>
                      <div className="font-display text-2xl font-bold text-[#2A6F5B] mt-0.5">
                        {inquiriesList.filter((i) => i.status === 'RESOLVED').length}
                      </div>
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2A6F5B]" />
                  </div>
                </div>

                {/* Toolbar */}
                <div className="paper-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-display font-bold text-base text-[#171412]">
                      Submitted Inquiries
                    </h3>
                    <span className="font-mono-code text-[11px] px-2 py-0.5 rounded-full bg-[#EFE9DE] text-[#635B52]">
                      {filteredInquiries.length} of {inquiriesList.length}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:w-60">
                      <Search className="w-3.5 h-3.5 text-[#8C8275] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={inquirySearch}
                        onChange={(e) => setInquirySearch(e.target.value)}
                        placeholder="Search ticket, name, topic..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                      />
                    </div>
                    <div className="inline-flex rounded-full bg-[#FAF7F2] border border-[#E4DDD0] p-0.5">
                      {(['ALL', 'OPEN', 'RESOLVED'] as const).map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setInquiryStatusFilter(status)}
                          className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                            inquiryStatusFilter === status
                              ? 'bg-[#171412] text-[#FFFDF9]'
                              : 'text-[#635B52] hover:text-[#171412]'
                          }`}
                        >
                          {status}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Table */}
                <div className="paper-card rounded-2xl overflow-hidden">
                  {filteredInquiries.length === 0 ? (
                    <div className="p-10 text-center text-sm text-[#635B52]">
                      No inquiries submitted yet.
                    </div>
                  ) : (
                    <>
                    <div className="md:hidden bg-[#F9F6F0]/70 p-3 space-y-3">
                      {filteredInquiries.map((inq) => (
                        <div key={inq.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E4DDD0] shadow-2xs p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono-code text-[11px] font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2 py-0.5 rounded-md">
                              {inq.ticketId}
                            </span>
                            <span
                              className={`font-mono-code text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                                inq.status === 'RESOLVED'
                                  ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                  : 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                              }`}
                            >
                              {inq.status}
                            </span>
                          </div>
                          <div>
                            <div className="font-display font-bold text-sm text-[#171412]">{inq.name}</div>
                            <div className="text-xs font-semibold text-[#635B52]">{inq.topic}</div>
                            <div className="text-[11px] text-[#2B59C3] truncate">{inq.email}</div>
                          </div>
                          <p className="text-xs text-[#635B52] line-clamp-2">{inq.message}</p>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <span className="font-mono-code text-[11px] text-[#8C8275]">
                              {new Date(inq.createdAt).toLocaleDateString('en-IN')}
                            </span>
                            <button
                              type="button"
                              onClick={() => setViewingInquiry(inq)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] text-xs font-semibold text-[#171412] cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[#FAF7F2] border-b border-[#EFE9DE] font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#8C8275]">
                            <th className="py-3.5 px-4">Ticket ID</th>
                            <th className="py-3.5 px-4">Sender</th>
                            <th className="py-3.5 px-4">Topic</th>
                            <th className="py-3.5 px-4">Message</th>
                            <th className="py-3.5 px-4">Status</th>
                            <th className="py-3.5 px-4">Date</th>
                            <th className="py-3.5 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE9DE] text-xs">
                          {filteredInquiries.map((inq) => (
                            <tr
                              key={inq.id}
                              className="hover:bg-[#FAF7F2]/80 transition-colors align-top"
                            >
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span className="font-mono-code text-[11px] font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2 py-0.5 rounded-md">
                                  {inq.ticketId}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-display font-bold text-sm text-[#171412]">
                                  {inq.name}
                                </div>
                                <div className="text-[11px] text-[#2B59C3] font-medium">
                                  {inq.email}
                                </div>
                                <div className="text-[10px] text-[#8C8275] mt-0.5">
                                  {inq.senderRole}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 font-semibold text-[#171412] whitespace-nowrap">
                                {inq.topic}
                              </td>
                              <td className="py-3.5 px-4 text-[#635B52] max-w-xs">
                                <p className="line-clamp-2 leading-relaxed">{inq.message}</p>
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span
                                  className={`font-mono-code text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                                    inq.status === 'RESOLVED'
                                      ? 'bg-[#E9F3EF] border-[#CBE2D8] text-[#215747]'
                                      : 'bg-[#FCEEE9] border-[#F3D2C9] text-[#B83B20]'
                                  }`}
                                >
                                  {inq.status}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-mono-code text-[#8C8275] whitespace-nowrap">
                                {new Date(inq.createdAt).toLocaleDateString('en-IN')}
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setViewingInquiry(inq)}
                                    className="p-1.5 rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#171412] text-[#171412] cursor-pointer"
                                    title="View full inquiry"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  {canManageTeams && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          const nextStatus =
                                            inq.status === 'OPEN' ? 'RESOLVED' : 'OPEN';
                                          await updateInquiryStatus(inq.id, nextStatus);
                                          setInquiriesList((prev) =>
                                            prev.map((item) =>
                                              item.id === inq.id
                                                ? { ...item, status: nextStatus }
                                                : item
                                            )
                                          );
                                          setActionMsg(
                                            `Marked ${inq.ticketId} as ${nextStatus}.`
                                          );
                                        }}
                                        className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#2A6F5B] text-[11px] font-semibold text-[#171412] cursor-pointer"
                                      >
                                        {inq.status === 'OPEN' ? 'Resolve' : 'Reopen'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDeleteTarget({
                                            title: `Delete Inquiry ${inq.ticketId}?`,
                                            description: `This will permanently delete the inquiry from ${inq.name}.`,
                                            onConfirm: async () => {
                                              await deleteInquiry(inq.id);
                                              setInquiriesList((prev) =>
                                                prev.filter((item) => item.id !== inq.id)
                                              );
                                              setActionMsg(`Deleted inquiry ${inq.ticketId}.`);
                                            },
                                          })
                                        }
                                        className="p-1.5 rounded-lg bg-[#FCEEE9] border border-[#F3D2C9] hover:bg-[#F9E0D8] text-[#B83B20] cursor-pointer"
                                        title="Delete inquiry"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    </>
                  )}
                </div>
              </div>
            );
          })()}

          {/* TAB 2: DEVELOPER RBAC & ADMIN MANAGEMENT */}
          {activeTab === 'admins' && canViewExtendedModules && (() => {
            const q = adminSearch.trim().toLowerCase();
            const filteredAdmins = adminUsers.filter(
              (u) =>
                !q ||
                u.name.toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q) ||
                u.role.toLowerCase().includes(q)
            );

            return (
              <div className="space-y-6">
                {/* Summary Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                        Total Accounts
                      </div>
                      <div className="font-display text-2xl font-bold text-[#171412] mt-0.5">
                        {adminUsers.length}
                      </div>
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#171412]" />
                  </div>
                  <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                        Co-ordinators &amp; Devs
                      </div>
                      <div className="font-display text-2xl font-bold text-[#E85D3F] mt-0.5">
                        {adminUsers.filter((u) => u.role === 'CO-ORDINATOR' || u.role === 'DEVELOPER').length}
                      </div>
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E85D3F]" />
                  </div>
                  <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                        SPOC
                      </div>
                      <div className="font-display text-2xl font-bold text-[#2A6F5B] mt-0.5">
                        {adminUsers.filter((u) => u.role === 'SPOC').length}
                      </div>
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2A6F5B]" />
                  </div>
                  <div className="paper-card rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <div className="font-mono-code text-[11px] uppercase tracking-wider text-[#635B52]">
                        Operators
                      </div>
                      <div className="font-display text-2xl font-bold text-[#2B59C3] mt-0.5">
                        {adminUsers.filter((u) => u.role === 'OPERATOR').length}
                      </div>
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2B59C3]" />
                  </div>
                </div>

                {/* Full-Width Authorized Accounts Directory */}
                <div className="paper-card rounded-2xl overflow-hidden flex flex-col">
                  <div className="px-5 py-4 border-b border-[#E4DDD0] bg-[#FAF7F2]/70 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <h2 className="font-display font-bold text-base text-[#171412]">
                        Authorized Accounts
                      </h2>
                      <span className="font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F4EFE6] border border-[#E4DDD0] text-[#635B52]">
                        {filteredAdmins.length} of {adminUsers.length}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      <div className="relative flex-1 sm:w-64">
                        <Search className="w-3.5 h-3.5 text-[#8C8275] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={adminSearch}
                          onChange={(e) => setAdminSearch(e.target.value)}
                          placeholder="Search by name, email or role..."
                          className="w-full pl-8 pr-3 py-1.5 rounded-full bg-[#FFFDF9] border border-[#E4DDD0] text-xs text-[#171412] placeholder:text-[#9A9084] focus:outline-none focus:border-[#E85D3F]"
                        />
                      </div>
                      {canManageTeams && (
                        <button
                          type="button"
                          onClick={openCreateAdminModal}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#E85D3F] hover:bg-[#D14B2E] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Add Account
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Mobile Cards for Authorized Accounts */}
                  <div className="md:hidden bg-[#F9F6F0]/70 p-3 space-y-3">
                    {filteredAdmins.length === 0 ? (
                      <div className="py-10 px-5 text-center text-xs text-[#8C8275]">
                        No accounts match "{adminSearch}".
                      </div>
                    ) : (
                      filteredAdmins.map((u) => (
                        <div key={u.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E4DDD0] shadow-2xs p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-sm text-[#171412] truncate">{u.name}</div>
                              <div className="text-xs text-[#635B52] truncate">{u.email}</div>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${
                                u.isProtected
                                  ? 'bg-[#171412] text-[#FFFDF9]'
                                  : 'bg-[#F4EFE6] border border-[#E4DDD0] text-[#171412]'
                              }`}
                            >
                              {u.isProtected && <Shield className="w-3 h-3 text-[#E85D3F]" />}
                              {u.role}
                            </span>
                          </div>
                          {(u.mobileNumber || u.gender || u.department) && (
                            <div className="text-xs text-[#635B52] space-y-0.5">
                              {u.mobileNumber && <div className="font-mono-code">+91 {u.mobileNumber}</div>}
                              {(u.gender || u.department) && (
                                <div className="text-[11px] text-[#8C8275]">
                                  {[u.gender, u.department].filter(Boolean).join(' • ')}
                                </div>
                              )}
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2 pt-1">
                            {u.isProtected ? (
                              <span className="inline-flex items-center gap-1 font-mono-code text-[10px] font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2 py-0.5 rounded-full">
                                <Lock className="w-3 h-3" />
                                Permanent
                              </span>
                            ) : (
                              <span className="inline-flex items-center font-mono-code text-[10px] font-semibold text-[#215747] bg-[#E9F3EF] border border-[#CBE2D8] px-2 py-0.5 rounded-full">
                                Editable
                              </span>
                            )}
                            {canManageTeams && !u.isProtected && (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleEditAdmin(u)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] text-xs font-semibold text-[#171412] cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5 text-[#E85D3F]" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      title: `Delete "${u.name}"?`,
                                      description:
                                        'This will permanently revoke portal access for this account.',
                                      onConfirm: async () => {
                                        await handleDeleteUser(u.id);
                                      },
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FCEEE9] border border-[#F3D2C9] text-xs font-semibold text-[#B83B20] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Delete
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                          <th className="py-3 px-5">User</th>
                          <th className="py-3 px-4">Contact &amp; Details</th>
                          <th className="py-3 px-4">Role</th>
                          <th className="py-3 px-4">Protection</th>
                          {canManageTeams && <th className="py-3 px-5 text-right">Actions</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE9DE] text-sm">
                        {filteredAdmins.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-10 px-5 text-center text-xs text-[#8C8275]">
                              No accounts match "{adminSearch}".
                            </td>
                          </tr>
                        ) : (
                          filteredAdmins.map((u) => {
                            const initials =
                              u.name
                                .split(/\s+/)
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((part) => part[0]?.toUpperCase() ?? '')
                                .join('') || 'U';

                            return (
                              <tr key={u.id} className="hover:bg-[#FAF7F2] transition-colors">
                                <td className="py-3.5 px-5">
                                  <div className="flex items-center gap-3">
                                    <div
                                      className={`w-9 h-9 rounded-full flex items-center justify-center font-mono-code text-xs font-bold shrink-0 ${
                                        u.isProtected
                                          ? 'bg-[#171412] text-[#FFFDF9]'
                                          : 'bg-[#FCEEE9] border border-[#F3D2C9] text-[#B83B20]'
                                      }`}
                                    >
                                      {initials}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="font-bold text-[#171412] truncate">
                                        {u.name}
                                      </div>
                                      <div className="text-xs text-[#635B52] truncate">
                                        {u.email}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3.5 px-4 text-xs text-[#635B52]">
                                  <div className="font-mono-code text-[#171412]">
                                    {u.mobileNumber ? `+91 ${u.mobileNumber}` : '—'}
                                  </div>
                                  <div className="text-[11px] text-[#8C8275]">
                                    {[u.gender, u.department].filter(Boolean).join(' • ') || '—'}
                                  </div>
                                </td>
                                <td className="py-3.5 px-4">
                                  {u.isProtected || !isDeveloper ? (
                                    <span
                                      className={`inline-flex items-center gap-1.5 font-mono-code text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                                        u.isProtected
                                          ? 'bg-[#171412] text-[#FFFDF9]'
                                          : 'bg-[#F4EFE6] border border-[#E4DDD0] text-[#171412]'
                                      }`}
                                    >
                                      {u.isProtected && <Shield className="w-3 h-3 text-[#E85D3F]" />}
                                      {u.role}
                                    </span>
                                  ) : (
                                    <div className="w-40">
                                      <CustomSelect
                                        compact
                                        ariaLabel={`Change role for ${u.name}`}
                                        value={u.role}
                                        onChange={(val) =>
                                          void handleRoleChange(
                                            u.id,
                                            val as 'CO-ORDINATOR' | 'SPOC' | 'OPERATOR'
                                          )
                                        }
                                        options={[
                                          { value: 'CO-ORDINATOR', label: 'CO-ORDINATOR' },
                                          { value: 'SPOC', label: 'SPOC' },
                                          { value: 'OPERATOR', label: 'OPERATOR' },
                                        ]}
                                      />
                                    </div>
                                  )}
                                </td>
                                <td className="py-3.5 px-4">
                                  {u.isProtected ? (
                                    <span className="inline-flex items-center gap-1 font-mono-code text-[11px] font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2.5 py-1 rounded-full">
                                      <Lock className="w-3 h-3" />
                                      Permanent
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center font-mono-code text-[11px] font-semibold text-[#215747] bg-[#E9F3EF] border border-[#CBE2D8] px-2.5 py-1 rounded-full">
                                      Editable
                                    </span>
                                  )}
                                </td>
                                {canManageTeams && (
                                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                                    {u.isProtected ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-mono-code text-[#8C8275]">
                                        <Lock className="w-3 h-3" />
                                        Locked
                                      </span>
                                    ) : (
                                      <div className="inline-flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleEditAdmin(u)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E4DDD0] hover:border-[#E85D3F] text-xs font-semibold text-[#171412] cursor-pointer"
                                        >
                                          <Edit3 className="w-3.5 h-3.5 text-[#E85D3F]" />
                                          Edit
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setDeleteTarget({
                                              title: `Delete "${u.name}"?`,
                                              description:
                                                'This will permanently revoke portal access for this account.',
                                              onConfirm: async () => {
                                                await handleDeleteUser(u.id);
                                              },
                                            })
                                          }
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FCEEE9] border border-[#F3D2C9] hover:bg-[#F9E0D8] text-xs font-semibold text-[#B83B20] cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                          Delete
                                        </button>
                                      </div>
                                    )}
                                  </td>
                                )}
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB 3: AUDIT LOGS */}
          {activeTab === 'audit' && isDeveloper && (
            <div className="paper-card rounded-2xl overflow-hidden flex flex-col min-h-0 flex-1 max-h-[72vh] lg:max-h-none">
              <div className="md:hidden overflow-y-auto no-scrollbar bg-[#F9F6F0]/70 p-3 space-y-2.5 flex-1">
                {auditLogs.map((log) => (
                  <div key={log.id} className="rounded-2xl bg-[#FFFDF9] border border-[#E4DDD0] shadow-2xs p-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-code font-bold text-[#B83B20] text-[11px] truncate">
                        {log.action}
                      </span>
                      <span className="font-mono-code text-[10px] text-[#8C8275] shrink-0">
                        {new Date(log.createdAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="font-semibold text-[#171412] truncate">
                      {log.actorEmail}{' '}
                      <span className="font-mono-code text-[10px] text-[#8C8275]">
                        ({log.actorRole})
                      </span>
                    </div>
                    {log.target && (
                      <div className="font-mono-code text-[11px] text-[#171412] truncate">
                        Target: {log.target}
                      </div>
                    )}
                    {log.details && <p className="text-[#635B52] leading-snug">{log.details}</p>}
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-auto flex-1 no-scrollbar">
                <table className="w-full text-left border-collapse min-w-205">
                  <thead className="sticky top-0 z-10 bg-[#F4EFE6]">
                    <tr className="bg-[#F4EFE6] border-b border-[#E4DDD0] font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                      <th className="py-3 px-4">Time</th>
                      <th className="py-3 px-4">Actor</th>
                      <th className="py-3 px-4">Action</th>
                      <th className="py-3 px-4">Target</th>
                      <th className="py-3 px-4">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9DE] text-xs">
                    {auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#FAF7F2]">
                        <td className="py-3 px-4 font-mono-code text-[#8C8275] whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-[#171412]">{log.actorEmail}</span>{' '}
                          <span className="font-mono-code text-[10px] text-[#8C8275]">
                            ({log.actorRole})
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono-code font-bold text-[#B83B20]">
                          {log.action}
                        </td>
                        <td className="py-3 px-4 font-mono-code text-[#171412]">
                          {log.target || '—'}
                        </td>
                        <td className="py-3 px-4 text-[#635B52]">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* View Inquiry Modal */}
      {viewingInquiry && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setViewingInquiry(null)}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-xl w-full border border-[#DFD7C8] shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#EFE9DE] bg-[#FAF7F2]/60 flex items-center justify-between gap-4">
              <div>
                <span className="font-mono-code text-[11px] font-bold text-[#B83B20]">
                  {viewingInquiry.ticketId} • {viewingInquiry.topic}
                </span>
                <h2 className="font-display text-lg font-bold text-[#171412] mt-0.5">
                  {viewingInquiry.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingInquiry(null)}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#EFE9DE]/70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FAF7F2] border border-[#E4DDD0] rounded-2xl p-4">
                <div>
                  <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">Email</div>
                  <a
                    href={`mailto:${viewingInquiry.email}`}
                    className="font-semibold text-[#2B59C3] hover:underline"
                  >
                    {viewingInquiry.email}
                  </a>
                </div>
                <div>
                  <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">Role</div>
                  <div className="font-semibold text-[#171412]">{viewingInquiry.senderRole}</div>
                </div>
                <div>
                  <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">Status</div>
                  <div className="font-mono-code font-bold text-[#171412]">
                    {viewingInquiry.status}
                  </div>
                </div>
                <div>
                  <div className="font-mono-code text-[10px] uppercase text-[#8C8275]">Submitted</div>
                  <div className="text-[#635B52]">
                    {new Date(viewingInquiry.createdAt).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div>
                <div className="font-mono-code text-[10px] uppercase text-[#8C8275] mb-1.5">
                  Message
                </div>
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-4 text-sm text-[#171412] whitespace-pre-wrap leading-relaxed">
                  {viewingInquiry.message}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#EFE9DE] bg-[#FAF7F2]/60 flex items-center justify-end gap-2.5">
              <a
                href={`mailto:${viewingInquiry.email}?subject=${encodeURIComponent(
                  `Re: [${viewingInquiry.ticketId}] ${viewingInquiry.topic}`
                )}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D14B2E] text-white text-xs font-semibold transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                Reply via Email
              </a>
              <button
                type="button"
                onClick={() => setViewingInquiry(null)}
                className="px-4 py-2 rounded-xl bg-[#FFFDF9] border border-[#E4DDD0] text-xs font-semibold text-[#635B52] hover:text-[#171412] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Authorized Account Modal */}
      {adminModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={handleCancelAdminModal}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-[#DFD7C8] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Fixed Header */}
            <div className="shrink-0 flex items-center justify-between gap-4 px-6 py-4 border-b border-[#EFE9DE] bg-[#FAF7F2]/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                  <UserPlus className="w-5 h-5 text-[#E85D3F]" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#171412] leading-tight">
                    {editingAdminId !== null ? 'Update Account' : 'Add Co-ordinator / SPOC'}
                  </h2>
                  <p className="text-xs text-[#635B52] mt-0.5">
                    {editingAdminId !== null
                      ? 'Update account details, role assignment, or optionally reset password.'
                      : 'Provision portal credentials & role permissions.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelAdminModal}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#EFE9DE]/70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdmin} className="flex flex-col min-h-0 flex-1">
              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto no-scrollbar px-6 py-5 space-y-4">
                {adminModalError && (
                  <div className="rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] px-3.5 py-2.5 text-xs font-semibold text-[#B83B20]">
                    {adminModalError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#635B52]">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={newAdmin.name}
                      onChange={(e) => setNewAdmin((s) => ({ ...s, name: e.target.value }))}
                      placeholder="e.g. Dr. Anitha Rao"
                      className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#9A9084] focus:outline-none focus:border-[#E85D3F] focus:ring-2 focus:ring-[#E85D3F]/15 transition-colors"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#635B52]">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={newAdmin.email}
                      onChange={(e) => setNewAdmin((s) => ({ ...s, email: e.target.value }))}
                      placeholder="coordinator@trinity.edu.in"
                      className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#9A9084] focus:outline-none focus:border-[#E85D3F] focus:ring-2 focus:ring-[#E85D3F]/15 transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#635B52]">
                      Mobile Number
                    </label>
                    <div className="flex items-center rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] focus-within:border-[#E85D3F] overflow-hidden">
                      <span className="px-2.5 py-2 text-[11px] font-mono-code font-semibold text-[#635B52] border-r border-[#E4DDD0] bg-[#F4EFE6]">
                        +91
                      </span>
                      <input
                        type="tel"
                        maxLength={10}
                        value={newAdmin.mobileNumber}
                        onChange={(e) =>
                          setNewAdmin((s) => ({
                            ...s,
                            mobileNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                          }))
                        }
                        placeholder="9876543210"
                        className="w-full px-2.5 py-2 text-sm bg-transparent text-[#171412] placeholder:text-[#9A9084] focus:outline-none"
                      />
                    </div>
                  </div>
                  <CustomSelect
                    label="Gender"
                    compact
                    value={newAdmin.gender}
                    onChange={(val) => setNewAdmin((s) => ({ ...s, gender: val }))}
                    options={[
                      { value: 'Male', label: 'Male' },
                      { value: 'Female', label: 'Female' },
                      { value: 'Other', label: 'Other' },
                    ]}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#635B52]">
                      Department / Designation (Optional)
                    </label>
                    <input
                      type="text"
                      value={newAdmin.department}
                      onChange={(e) => setNewAdmin((s) => ({ ...s, department: e.target.value }))}
                      placeholder="e.g. CSE / Faculty Co-ordinator"
                      className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#9A9084] focus:outline-none focus:border-[#E85D3F] focus:ring-2 focus:ring-[#E85D3F]/15 transition-colors"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#635B52]">
                      {editingAdminId !== null ? 'New Password (Optional)' : 'Password *'}
                    </label>
                    <div className="relative">
                      <input
                        type={showAdminPassword ? 'text' : 'password'}
                        required={editingAdminId === null}
                        minLength={editingAdminId === null ? 8 : undefined}
                        value={newAdmin.password}
                        onChange={(e) => setNewAdmin((s) => ({ ...s, password: e.target.value }))}
                        placeholder={
                          editingAdminId !== null
                            ? 'Leave blank to keep existing'
                            : 'Minimum 8 characters'
                        }
                        className="w-full pl-3.5 pr-10 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] placeholder:text-[#9A9084] focus:outline-none focus:border-[#E85D3F] focus:ring-2 focus:ring-[#E85D3F]/15 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAdminPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C8275] hover:text-[#171412] cursor-pointer"
                        aria-label={showAdminPassword ? 'Hide password' : 'Show password'}
                      >
                        {showAdminPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-mono-code text-[10px] font-bold uppercase tracking-wider text-[#635B52]">
                    Role Assignment
                  </label>
                  {isDeveloper ? (
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F4EFE6] border border-[#E4DDD0]">
                      {(['CO-ORDINATOR', 'SPOC', 'OPERATOR'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setNewAdmin((s) => ({ ...s, role: r }))}
                          className={`py-2 rounded-lg font-mono-code text-[10px] font-bold transition-colors cursor-pointer ${
                            newAdmin.role === r
                              ? 'bg-[#171412] text-[#FFFDF9] shadow-xs'
                              : 'text-[#635B52] hover:text-[#171412]'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="px-3.5 py-2 rounded-xl bg-[#F4EFE6] border border-[#E4DDD0] font-mono-code text-xs font-bold text-[#171412] flex items-center justify-between">
                      <span>{newAdmin.role}</span>
                      <span className="text-[10px] font-normal text-[#8C8275]">
                        RBAC role changes restricted to DEVELOPER
                      </span>
                    </div>
                  )}
                  <p className="text-[11px] text-[#635B52]">
                    {
                      {
                        'CO-ORDINATOR':
                          'Full team management, problem statements & template access.',
                        SPOC: 'Department coordinator access to view registered teams.',
                        OPERATOR: 'Standard read-only portal operator account.',
                      }[newAdmin.role]
                    }
                  </p>
                </div>
              </div>

              {/* Fixed Footer */}
              <div className="shrink-0 px-6 py-4 border-t border-[#EFE9DE] bg-[#FAF7F2]/60 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleCancelAdminModal}
                  className="px-4 py-2 rounded-xl bg-[#FFFDF9] border border-[#E4DDD0] text-xs font-semibold text-[#635B52] hover:text-[#171412] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAdmin}
                  className="inline-flex items-center justify-center gap-2 py-2 px-5 rounded-xl bg-[#E85D3F] hover:bg-[#D14B2E] disabled:opacity-60 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  {savingAdmin ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : editingAdminId !== null ? (
                    <Edit3 className="w-4 h-4" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  {editingAdminId !== null ? 'Save Changes' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit SPOC / Coordinator Modal */}
      {spocModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={handleCancelSpocEdit}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto no-scrollbar border border-[#DFD7C8] shadow-2xl p-6 sm:p-8 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EFE9DE]">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5 text-[#E85D3F]" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-[#171412]">
                    {editingSpocId ? 'Update SPOC / Coordinator' : 'Add SPOC / Coordinator'}
                  </h2>
                  <p className="text-xs text-[#635B52] mt-0.5">
                    Changes sync directly to the landing page Know Your SPOC section.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelSpocEdit}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#F4EFE6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSpoc} className="space-y-4">
              {spocModalError && (
                <div className="rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] px-3.5 py-2.5 text-xs font-semibold text-[#B83B20]">
                  {spocModalError}
                </div>
              )}

              <div>
                <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                  Full Name / Desk Title *
                </label>
                <input
                  type="text"
                  required
                  value={spocForm.name}
                  onChange={(e) => setSpocForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Mr. Kasarapu Ashok"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    Designation *
                  </label>
                  <input
                    type="text"
                    required
                    value={spocForm.designation}
                    onChange={(e) => setSpocForm((f) => ({ ...f, designation: e.target.value }))}
                    placeholder="R&D Coordinator & Nodal SPOC"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                  />
                </div>
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    SIH / Institute Code
                  </label>
                  <input
                    type="text"
                    value={spocForm.sihCode}
                    onChange={(e) => setSpocForm((f) => ({ ...f, sihCode: e.target.value }))}
                    placeholder="TCEK / JNTUH: UD"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                  Institute Name *
                </label>
                <input
                  type="text"
                  required
                  value={spocForm.institute}
                  onChange={(e) => setSpocForm((f) => ({ ...f, institute: e.target.value }))}
                  placeholder="Trinity College of Engineering & Technology"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    Department / Cell
                  </label>
                  <input
                    type="text"
                    value={spocForm.department}
                    onChange={(e) => setSpocForm((f) => ({ ...f, department: e.target.value }))}
                    placeholder="Research & Development Cell"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                  />
                </div>
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    City / Campus
                  </label>
                  <input
                    type="text"
                    value={spocForm.city}
                    onChange={(e) => setSpocForm((f) => ({ ...f, city: e.target.value }))}
                    placeholder="Peddapalli"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={spocForm.email}
                    onChange={(e) => setSpocForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="office.tcek@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                  />
                </div>
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={spocForm.phone}
                    onChange={(e) => setSpocForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="+91 73969 03383"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                  Office Hours &amp; Location
                </label>
                <input
                  type="text"
                  value={spocForm.officeHours}
                  onChange={(e) => setSpocForm((f) => ({ ...f, officeHours: e.target.value }))}
                  placeholder="Mon–Sat, 9:30 AM – 4:30 PM (R&D Cell)"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#EFE9DE]">
                <button
                  type="button"
                  onClick={handleCancelSpocEdit}
                  className="px-4 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-xs font-semibold text-[#635B52] hover:text-[#171412] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSpoc}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-[#E85D3F] hover:bg-[#D14B2E] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {savingSpoc ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : editingSpocId ? (
                    <Edit3 className="w-4 h-4" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  {editingSpocId ? 'Save Changes' : 'Add SPOC'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Implementation Team Member Modal */}
      {implTeamModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={handleCancelImplTeamEdit}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto no-scrollbar border border-[#DFD7C8] shadow-2xl p-6 sm:p-8 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EFE9DE]">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5 text-[#E85D3F]" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-[#171412]">
                    {editingImplTeamId ? 'Update Team Member' : 'Add Team Member'}
                  </h2>
                  <p className="text-xs text-[#635B52] mt-0.5">
                    Changes sync directly to the landing page Implementation Team section.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancelImplTeamEdit}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#F4EFE6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveImplTeam} className="space-y-4">
              {implTeamModalError && (
                <div className="rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] px-3.5 py-2.5 text-xs font-semibold text-[#B83B20]">
                  {implTeamModalError}
                </div>
              )}

              <div>
                <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={implTeamForm.name}
                  onChange={(e) => setImplTeamForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Dr. Dasari Mamatha Reddy"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    Committee Role *
                  </label>
                  <input
                    type="text"
                    required
                    value={implTeamForm.role}
                    onChange={(e) => setImplTeamForm((f) => ({ ...f, role: e.target.value }))}
                    placeholder="Managing Director"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                  />
                </div>
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    Category *
                  </label>
                  <CustomSelect
                    value={implTeamForm.category}
                    onChange={(val) =>
                      setImplTeamForm((f) => ({
                        ...f,
                        category: val as TeamMember['category'],
                      }))
                    }
                    options={[
                      { value: 'Leadership', label: 'Leadership' },
                      { value: 'Technical', label: 'Technical' },
                      { value: 'Evaluation', label: 'Evaluation' },
                      { value: 'Operations', label: 'Operations' },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={implTeamForm.designation}
                    onChange={(e) =>
                      setImplTeamForm((f) => ({ ...f, designation: e.target.value }))
                    }
                    placeholder="Institutional Leadership"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                  />
                </div>
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    Department / Institution
                  </label>
                  <input
                    type="text"
                    value={implTeamForm.department}
                    onChange={(e) =>
                      setImplTeamForm((f) => ({ ...f, department: e.target.value }))
                    }
                    placeholder="Trinity College of Engineering & Technology"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={implTeamForm.email}
                    onChange={(e) => setImplTeamForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="office.tcek@gmail.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                  />
                </div>
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={implTeamForm.phone || ''}
                    onChange={(e) => setImplTeamForm((f) => ({ ...f, phone: e.target.value }))}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                  Responsibilities
                </label>
                <textarea
                  rows={3}
                  value={implTeamForm.responsibilities}
                  onChange={(e) =>
                    setImplTeamForm((f) => ({ ...f, responsibilities: e.target.value }))
                  }
                  placeholder="Executive governance, institutional sanction, and strategic direction..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:ring-2 focus:ring-[#E85D3F]/20 focus:border-[#E85D3F]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#EFE9DE]">
                <button
                  type="button"
                  onClick={handleCancelImplTeamEdit}
                  className="px-4 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-xs font-semibold text-[#635B52] hover:text-[#171412] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingImplTeam}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-[#E85D3F] hover:bg-[#D14B2E] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {savingImplTeam ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : editingImplTeamId ? (
                    <Edit3 className="w-4 h-4" />
                  ) : (
                    <Plus className="w-4 h-4" />
                  )}
                  {editingImplTeamId ? 'Save Changes' : 'Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import Problem Statements from Excel Modal */}
      {psImportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !importingPs && setPsImportModalOpen(false)}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-[#DFD7C8] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex items-center justify-between gap-4 px-6 py-4 border-b border-[#EFE9DE] bg-[#FAF7F2]/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EDF5F1] border border-[#C6DFD4] flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5 text-[#2A6F5B]" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#171412] leading-tight">
                    Import Problem Statements (Excel)
                  </h2>
                  <p className="text-xs text-[#635B52] mt-0.5">
                    Upload an .xls or .xlsx file (max 5 MB, up to 300 rows). Sequential PS IDs are auto-assigned.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={importingPs}
                onClick={() => setPsImportModalOpen(false)}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#EFE9DE]/70 cursor-pointer disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0]">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-[#171412]">
                    Expected columns: Title, Description, Domain, Category, Organization, Status
                  </p>
                  <p className="text-[11px] text-[#635B52]">
                    Category: Software / Hardware / Interdisciplinary &bull; Status: DRAFT / PUBLISHED (defaults to DRAFT)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadPsSampleExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFDF9] hover:bg-[#F4EFE6] text-[#171412] border border-[#DFD7C8] text-xs font-semibold cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[#2A6F5B]" />
                  Download Sample .xlsx
                </button>
              </div>

              <label className="block border-2 border-dashed border-[#DFD7C8] hover:border-[#E85D3F] rounded-2xl p-6 text-center cursor-pointer bg-[#FAF7F2]/50 transition-colors">
                <input
                  type="file"
                  accept=".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={handlePsExcelFileChange}
                  className="hidden"
                />
                <Upload className="w-7 h-7 text-[#E85D3F] mx-auto mb-2" />
                <p className="text-sm font-semibold text-[#171412]">
                  {psImportFilename ? `Selected: ${psImportFilename}` : 'Click to choose an Excel file (.xls or .xlsx)'}
                </p>
                <p className="text-xs text-[#635B52] mt-1">
                  All rows are validated locally before importing.
                </p>
              </label>

              {psImportError && (
                <div className="rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] px-3.5 py-2.5 text-xs font-semibold text-[#B83B20]">
                  {psImportError}
                </div>
              )}

              {psImportRows.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-[#EDF5F1] text-[#2A6F5B] font-semibold">
                        Valid: {psImportRows.filter((r) => r.errors.length === 0).length}
                      </span>
                      {psImportRows.some((r) => r.errors.length > 0) && (
                        <span className="px-2.5 py-1 rounded-full bg-[#FCEEE9] text-[#B83B20] font-semibold">
                          Invalid (skipped): {psImportRows.filter((r) => r.errors.length > 0).length}
                        </span>
                      )}
                    </div>
                    <span className="text-[#635B52]">Total rows parsed: {psImportRows.length}</span>
                  </div>

                  <div className="border border-[#E4DDD0] rounded-2xl overflow-hidden">
                    <div className="max-h-64 overflow-y-auto no-scrollbar">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#FAF7F2] border-b border-[#E4DDD0] font-mono-code text-[10px] uppercase text-[#635B52] sticky top-0">
                          <tr>
                            <th className="py-2.5 px-3">Row</th>
                            <th className="py-2.5 px-3">Title</th>
                            <th className="py-2.5 px-3">Domain</th>
                            <th className="py-2.5 px-3">Category</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3">Validation</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFE9DE]">
                          {psImportRows.map((row) => (
                            <tr
                              key={row.rowNum}
                              className={row.errors.length > 0 ? 'bg-[#FCEEE9]/40' : 'bg-[#FFFDF9]'}
                            >
                              <td className="py-2 px-3 font-mono-code text-[#635B52]">{row.rowNum}</td>
                              <td className="py-2 px-3 font-medium text-[#171412] max-w-45 truncate">
                                {row.data.title || '—'}
                              </td>
                              <td className="py-2 px-3 text-[#635B52]">{row.data.domain || '—'}</td>
                              <td className="py-2 px-3 text-[#635B52]">{row.data.category}</td>
                              <td className="py-2 px-3 text-[#635B52]">{row.data.status}</td>
                              <td className="py-2 px-3">
                                {row.errors.length === 0 ? (
                                  <span className="inline-flex items-center gap-1 text-[#2A6F5B] font-semibold">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Ready
                                  </span>
                                ) : (
                                  <span className="text-[#B83B20] font-medium">
                                    {row.errors.join('; ')}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="shrink-0 flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[#EFE9DE] bg-[#FAF7F2]/60">
              <button
                type="button"
                disabled={importingPs}
                onClick={() => setPsImportModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#DFD7C8] bg-[#FFFDF9] text-xs font-semibold text-[#171412] hover:bg-[#F4EFE6] cursor-pointer disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  importingPs || psImportRows.filter((r) => r.errors.length === 0).length === 0
                }
                onClick={handleConfirmPsImport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2A6F5B] hover:bg-[#215747] text-[#FFFDF9] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {importingPs ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Importing...
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" />
                    Import {psImportRows.filter((r) => r.errors.length === 0).length} Statement(s)
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Problem Statement Modal */}
      {psModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPsModalOpen(false)}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto no-scrollbar border border-[#DFD7C8] shadow-2xl p-6 sm:p-8 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EFE9DE]">
              <div>
                <h2 className="font-display text-xl font-bold text-[#171412]">
                  {editingPs ? `Edit ${editingPs.psId}` : 'Add Problem Statement'}
                </h2>
                <p className="text-xs text-[#635B52] mt-0.5">
                  New statements are saved as Draft until explicitly published.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPsModalOpen(false)}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#F4EFE6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProblemStatement} className="space-y-4">
              {psModalError && (
                <div className="rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] px-3.5 py-2.5 text-xs font-semibold text-[#B83B20]">
                  {psModalError}
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                      Problem Statement ID
                    </label>
                    <span className="font-mono-code text-[10px] text-[#8C8275]">
                      {editingPs ? 'Locked' : 'Auto-generated'}
                    </span>
                  </div>
                  <input
                    type="text"
                    readOnly
                    value={psForm.psId}
                    className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#F2EDE4] border border-[#E4DDD0] text-[#635B52] font-mono-code font-bold cursor-not-allowed focus:outline-none"
                  />
                </div>
                <CustomSelect
                  label="Category"
                  required
                  value={psForm.category}
                  onChange={(val) =>
                    setPsForm((s) => ({
                      ...s,
                      category: val as ProblemStatementCategory,
                    }))
                  }
                  options={[
                    { value: 'Software', label: 'Software' },
                    { value: 'Hardware', label: 'Hardware' },
                    { value: 'Interdisciplinary', label: 'Interdisciplinary' },
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                  Problem Statement Title *
                </label>
                <input
                  type="text"
                  required
                  value={psForm.title}
                  onChange={(e) => setPsForm((s) => ({ ...s, title: e.target.value }))}
                  placeholder="Enter clear, concise problem statement title"
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] focus:outline-none focus:border-[#E85D3F]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <AutocompleteInput
                  label="Domain / Theme"
                  required
                  value={psForm.domain}
                  onChange={(next) => setPsForm((s) => ({ ...s, domain: next }))}
                  suggestions={psDomains}
                  placeholder="Type or select a domain / theme..."
                  emptyHint="No saved domains yet. Type to add one."
                />
                <AutocompleteInput
                  label="Organized By"
                  required
                  value={psForm.organization}
                  onChange={(next) => setPsForm((s) => ({ ...s, organization: next }))}
                  suggestions={psOrganizations}
                  placeholder="Type or select an organization..."
                  emptyHint="No saved organizations yet. Type to add one."
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block font-mono-code text-[11px] font-bold uppercase tracking-wider text-[#635B52]">
                    Description *
                  </label>
                  <span className="font-mono-code text-[10px] text-[#8C8275]">
                    {psForm.description.trim().length} / 15000 (min 3)
                  </span>
                </div>
                <textarea
                  required
                  minLength={3}
                  maxLength={15000}
                  rows={4}
                  value={psForm.description}
                  onChange={(e) => setPsForm((s) => ({ ...s, description: e.target.value }))}
                  placeholder="Detailed problem background, technical scope, and expected deliverables..."
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] focus:outline-none focus:border-[#E85D3F]"
                />
              </div>

              <div className="pt-3 border-t border-[#EFE9DE] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setPsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#635B52] hover:bg-[#F4EFE6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPs}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingPs ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  {editingPs ? 'Save Changes' : 'Create Problem Statement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* View Problem Statement Modal */}
      {viewingPs && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setViewingPs(null)}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto no-scrollbar border border-[#DFD7C8] shadow-2xl p-6 sm:p-8 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EFE9DE]">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="font-mono-code text-xs font-bold text-[#B83B20] bg-[#FCEEE9] border border-[#F3D2C9] px-2.5 py-1 rounded-md">
                    {viewingPs.psId}
                  </span>
                  <span className="text-xs font-semibold text-[#635B52] bg-[#F4EFE6] border border-[#E4DDD0] px-2.5 py-1 rounded-md">
                    {viewingPs.category} &bull; {viewingPs.domain}
                  </span>
                  <span className="font-mono-code text-[11px] font-semibold text-[#635B52] bg-[#F4EFE6] border border-[#E4DDD0] px-2.5 py-1 rounded-md">
                    {viewingPs.releaseYear}
                  </span>
                </div>
                <h2 className="font-display text-xl font-bold text-[#171412] leading-snug">
                  {viewingPs.title}
                </h2>
                {viewingPs.organization && (
                  <p className="text-xs font-medium text-[#635B52] mt-1">
                    Organised by: {viewingPs.organization}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setViewingPs(null)}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#F4EFE6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DDD0] p-4 text-sm text-[#635B52]">
              <div className="font-display font-bold text-[#171412] mb-1">Description</div>
              <p className="leading-relaxed whitespace-pre-line">{viewingPs.description}</p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs text-[#635B52]">
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] px-3.5 py-2.5">
                <span className="font-mono-code uppercase text-[10px] text-[#8C8275] block">
                  Created
                </span>
                <span className="font-semibold text-[#171412]">
                  {new Date(viewingPs.createdAt).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] px-3.5 py-2.5">
                <span className="font-mono-code uppercase text-[10px] text-[#8C8275] block">
                  Status
                </span>
                <span className="font-semibold text-[#171412]">
                  {viewingPs.status}
                  {viewingPs.publishedByEmail ? ` (${viewingPs.publishedByEmail})` : ''}
                </span>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setViewingPs(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#171412] text-[#FFFDF9] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Publish Confirmation Modal */}
      {confirmBulkPublishOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !bulkPublishing && setConfirmBulkPublishOpen(false)}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col border border-[#DFD7C8] shadow-2xl p-6 sm:p-7 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-[#EFE9DE]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#171412]">
                  Confirm Public Release
                </h2>
                <p className="text-xs text-[#635B52] mt-0.5">
                  Only the <strong>{selectedPsRecords.length}</strong> selected problem statement
                  {selectedPsRecords.length === 1 ? '' : 's'} below will be published to the public
                  landing page. Unselected statements remain unchanged.
                </p>
              </div>
              <button
                type="button"
                disabled={bulkPublishing}
                onClick={() => setConfirmBulkPublishOpen(false)}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#F4EFE6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto max-h-64 divide-y divide-[#EFE9DE] rounded-2xl border border-[#E4DDD0] bg-[#FAF7F2]">
              {selectedPsRecords.map((ps) => (
                <div key={ps.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code text-[11px] font-bold text-[#B83B20]">
                        {ps.psId}
                      </span>
                      <span className="text-[11px] text-[#2A6F5B] font-semibold">
                        {ps.domain}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#171412] truncate mt-0.5">
                      {ps.title}
                    </div>
                  </div>
                  <span className="font-mono-code text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EFE9DE] text-[#635B52] shrink-0">
                    {ps.status}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#EFE9DE] flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={bulkPublishing}
                onClick={() => setConfirmBulkPublishOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[#635B52] hover:bg-[#F4EFE6] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={bulkPublishing || selectedPsRecords.length === 0}
                onClick={() => void handleConfirmBulkPublish()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2A6F5B] hover:bg-[#215747] text-[#FFFDF9] text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {bulkPublishing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Confirm Publish ({selectedPsRecords.length})
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Add / Edit Hackathon Pulse Update Modal */}
      {pulseModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#171412]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !savingPulse && setPulseModalOpen(false)}
        >
          <div
            className="bg-[#FFFDF9] text-[#171412] rounded-3xl max-w-lg w-full overflow-visible border border-[#DFD7C8] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 rounded-t-3xl border-b border-[#EFE9DE] bg-[#FAF7F2]/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 text-[#E85D3F]" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#171412] leading-tight">
                    {editingPulseId !== null ? 'Update Pulse Item' : 'Add Pulse Update'}
                  </h2>
                  <p className="text-xs text-[#635B52] mt-0.5">
                    Changes sync live to the Hero Hackathon Pulse card.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={savingPulse}
                onClick={() => setPulseModalOpen(false)}
                className="p-2 rounded-xl text-[#8C8275] hover:text-[#171412] hover:bg-[#EFE9DE]/70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePulseItem} className="p-6 space-y-4">
              {pulseModalError && (
                <div className="rounded-xl bg-[#FCEEE9] border border-[#F3D2C9] px-3.5 py-2.5 text-xs font-semibold text-[#B83B20]">
                  {pulseModalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    Date *
                  </label>
                  <CustomDatePicker
                    value={pulseItemForm.date}
                    placeholder="Select date"
                    onChange={(displayLabel) =>
                      setPulseItemForm((f) => ({ ...f, date: displayLabel }))
                    }
                  />
                </div>
                <div>
                  <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                    Badge Tag *
                  </label>
                  <CustomSelect
                    value={pulseItemForm.tag}
                    onChange={(val) =>
                      setPulseItemForm((f) => ({
                        ...f,
                        tag: val as HeroPulseItem['tag'],
                      }))
                    }
                    options={[
                      { value: 'Urgent', label: 'Urgent' },
                      { value: 'New', label: 'New' },
                      { value: 'Update', label: 'Update' },
                      { value: 'Deadline', label: 'Deadline' },
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                  Announcement Title *
                </label>
                <input
                  type="text"
                  required
                  value={pulseItemForm.title}
                  onChange={(e) => setPulseItemForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Inauguration & Problem Statement Release"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#E4DDD0] text-[#171412] focus:outline-none focus:border-[#E85D3F]"
                />
              </div>

              <div>
                <label className="block font-mono-code text-[10px] font-semibold uppercase tracking-wider text-[#635B52] mb-1">
                  Target Section Link
                </label>
                <CustomSelect
                  value={pulseItemForm.href || '#problems'}
                  onChange={(val) => setPulseItemForm((f) => ({ ...f, href: val }))}
                  options={[
                    { value: '#problems', label: 'Problem Statements (#problems)' },
                    { value: '#guidelines-institutes', label: 'Guidelines (#guidelines-institutes)' },
                    { value: '#process-flow', label: 'Process Flow (#process-flow)' },
                    { value: '#implementation', label: 'Implementation (#implementation)' },
                    { value: '#register', label: 'Team Registration (#register)' },
                  ]}
                />
              </div>

              <div className="pt-2 border-t border-[#EFE9DE] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={savingPulse}
                  onClick={() => setPulseModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#DFD7C8] bg-[#FFFDF9] text-xs font-semibold text-[#171412] hover:bg-[#F4EFE6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPulse}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E85D3F] hover:bg-[#D44A2C] text-[#FFFDF9] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {savingPulse ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  {editingPulseId !== null ? 'Save Changes' : 'Add Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title={deleteTarget?.title || 'Confirm Delete'}
        description={deleteTarget?.description || ''}
        loading={deletingItem}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeletingItem(true);
          try {
            await deleteTarget.onConfirm();
            setDeleteTarget(null);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Delete failed.');
            setDeleteTarget(null);
          } finally {
            setDeletingItem(false);
          }
        }}
      />
    </div>
  );
};
