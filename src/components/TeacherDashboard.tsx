import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Check,
  ChevronDown,
  Copy,
  Database,
  FileText,
  FolderKanban,
  Grid3X3,
  LayoutGrid,
  LogOut,
  Menu,
  MoreHorizontal,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Share2,
  Split,
  Table2,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Gender, Student, Survey, SurveyResponse } from '../types';
import {
  addStudent,
  bulkImportStudents,
  cloneSurveyRoster,
  createSampleClassSurvey,
  createSurvey,
  deleteStudent,
  deleteSurveyCascadeById,
  resetStudentResponse,
  toggleSurveyStatus,
  toggleSurveyStatusById,
  updateStudentInfo,
  updateStudentMemo,
  updateSurveyDetails,
  updateSurveyDetailsById,
} from '../services/firestoreService';
import { computeClassAnalytics, ParsedRosterRow } from '../utils/sociometry';
import { SociogramCanvas } from './SociogramCanvas';
import { RosterManager } from './RosterManager';
import { AnalyticsView } from './AnalyticsView';
import { SurveySettingsModal, SurveySettingsSubmitData } from './SurveySettingsModal';
import { StudentShareModal } from './StudentShareModal';
import { ClosenessHeatmap } from './ClosenessHeatmap';
import { SociometryReportPanel } from './SociometryReportPanel';
import { ClassPlacementSimulator } from './ClassPlacementSimulator';
import { ClassSurveysManager, SurveyLiveStats } from './ClassSurveysManager';
import { BentoOverview } from './bento/BentoOverview';
import { BentoSearchBar } from './bento/BentoSearchBar';
import { ReviewDrawer, ReviewQueueItem } from './bento/ReviewDrawer';
import { Button } from './ui/Button';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { useToast } from './ui/ToastProvider';

interface TeacherDashboardProps {
  user: User;
  onSignOut: () => Promise<void>;
  onOpenStudentPortal: (joinCode?: string, accessCode?: string, isKiosk?: boolean) => void;
}

export type WorkspaceTab =
  | 'bento'
  | 'classes'
  | 'report'
  | 'sociogram'
  | 'heatmap'
  | 'placement'
  | 'analytics'
  | 'roster';

const EASE_SPRING = [0.16, 1, 0.3, 1] as const;

const BrandLogoMark: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'sm' }) => {
  const dim = size === 'lg' ? 'w-16 h-16 rounded-[20px]' : 'w-11 h-11 rounded-[15px]';
  return (
    <div
      className={`${dim} bg-[#18181B] text-white flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(24,24,27,0.45)] select-none`}
    >
      <svg
        viewBox="0 0 32 32"
        className={size === 'lg' ? 'w-8 h-8' : 'w-5.5 h-5.5'}
        fill="none"
        aria-hidden="true"
      >
        <circle cx="10.5" cy="11" r="3.2" fill="#FFFFFF" />
        <circle cx="21.5" cy="11" r="3.2" fill="#A3E635" />
        <circle cx="16" cy="21.5" r="3.2" fill="#FB923C" />
        <path
          d="M12.8 12.6L19.2 12.6M11.6 13.8L14.8 18.8M20.4 13.8L17.2 18.8"
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};

function formatKoreanToday(): string {
  const now = new Date();
  const weekdays = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  return `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일 · ${
    weekdays[now.getDay()]
  }`;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  user,
  onSignOut,
  onOpenStudentPortal,
}) => {
  const { showToast } = useToast();
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [loadingSurveys, setLoadingSurveys] = useState(true);
  const [activeSurveyId, setActiveSurveyId] = useState<string | null>(null);

  const [students, setStudents] = useState<Student[]>([]);
  const [responses, setResponses] = useState<SurveyResponse[]>([]);
  const [loadingSurveyData, setLoadingSurveyData] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('bento');
  const [focusedResponseStudentId, setFocusedResponseStudentId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);

  // Popovers & Modals
  const [classSwitcherOpen, setClassSwitcherOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [overflowMenuOpen, setOverflowMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [hoveredNavId, setHoveredNavId] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [cloneSourceSurveyId, setCloneSourceSurveyId] = useState<string | null>(null);
  const [editingSurvey, setEditingSurvey] = useState<Survey | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [surveyPendingDelete, setSurveyPendingDelete] = useState<Survey | null>(null);
  const [deletingSurvey, setDeletingSurvey] = useState(false);
  const [seedingSample, setSeedingSample] = useState(false);
  const [togglingSurveyId, setTogglingSurveyId] = useState<string | null>(null);
  const [copiedJoinCode, setCopiedJoinCode] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [surveyStatsById, setSurveyStatsById] = useState<Record<string, SurveyLiveStats>>({});

  // Bento Interactive States: Intro sequence, Review queue, Review drawer, Search trigger
  const [introSplashVisible, setIntroSplashVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [introReady, setIntroReady] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [reviewedIdsBySurvey, setReviewedIdsBySurvey] = useState<Record<string, string[]>>({});
  const [drawerItem, setDrawerItem] = useState<ReviewQueueItem | null>(null);
  const [searchTriggerQuery, setSearchTriggerQuery] = useState<string | null>(null);

  const classSwitcherRef = useRef<HTMLDivElement | null>(null);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const overflowRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  // Brief choreographed intro sequence: logo center -> top-left slim sidebar
  useEffect(() => {
    if (!introSplashVisible) {
      setIntroReady(true);
      return;
    }
    const moveTimer = window.setTimeout(() => {
      setIntroSplashVisible(false);
    }, 420);
    const revealTimer = window.setTimeout(() => {
      setIntroReady(true);
    }, 520);
    return () => {
      window.clearTimeout(moveTimer);
      window.clearTimeout(revealTimer);
    };
  }, [introSplashVisible]);

  // Close floating popovers on outside click / Escape
  useEffect(() => {
    if (!classSwitcherOpen && !notificationsOpen && !overflowMenuOpen && !profileMenuOpen) {
      return;
    }
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (classSwitcherOpen && classSwitcherRef.current && !classSwitcherRef.current.contains(target)) {
        setClassSwitcherOpen(false);
      }
      if (notificationsOpen && notificationsRef.current && !notificationsRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
      if (overflowMenuOpen && overflowRef.current && !overflowRef.current.contains(target)) {
        setOverflowMenuOpen(false);
      }
      if (profileMenuOpen && profileRef.current && !profileRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setClassSwitcherOpen(false);
        setNotificationsOpen(false);
        setOverflowMenuOpen(false);
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      window.removeEventListener('keydown', handleKey);
    };
  }, [classSwitcherOpen, notificationsOpen, overflowMenuOpen, profileMenuOpen]);

  // Subscribe to teacher's surveys
  useEffect(() => {
    const path = 'surveys';
    const q = query(collection(db, path), where('ownerId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Survey[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: data.ownerId,
              title: data.title,
              className: data.className,
              academicYear: data.academicYear,
              joinCode: data.joinCode,
              status: data.status,
              questions: data.questions || [],
              allowTeacherNote: Boolean(data.allowTeacherNote),
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
            };
          })
          .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));

        setSurveys(list);
        setLoadingSurveys(false);
        setActiveSurveyId((prev) => {
          if (prev && list.some((s) => s.id === prev)) return prev;
          return list[0]?.id ?? null;
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );

    return () => unsub();
  }, [user.uid]);

  // Subscribe to all teacher-owned surveyInvites for real-time per-class student/response totals
  useEffect(() => {
    const path = 'surveyInvites';
    const q = query(collection(db, path), where('ownerId', '==', user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const next: Record<string, SurveyLiveStats> = {};
        snap.forEach((d) => {
          const data = d.data();
          const sid = typeof data.surveyId === 'string' ? data.surveyId : '';
          if (!sid) return;
          if (!next[sid]) {
            next[sid] = { totalStudents: 0, respondedCount: 0 };
          }
          next[sid].totalStudents += 1;
          if (data.submitted === true) {
            next[sid].respondedCount += 1;
          }
        });
        setSurveyStatsById(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    );
    return () => unsub();
  }, [user.uid]);

  // Subscribe to active survey's students & responses
  useEffect(() => {
    setFocusedResponseStudentId(null);
    setDrawerItem(null);
    if (!activeSurveyId) {
      setStudents([]);
      setResponses([]);
      return;
    }

    setLoadingSurveyData(true);
    const studentsPath = `surveys/${activeSurveyId}/students`;
    const responsesPath = `surveys/${activeSurveyId}/responses`;

    const studentsQuery = query(
      collection(db, 'surveys', activeSurveyId, 'students'),
      where('ownerId', '==', user.uid)
    );
    const responsesQuery = query(
      collection(db, 'surveys', activeSurveyId, 'responses'),
      where('ownerId', '==', user.uid)
    );

    let studentsLoaded = false;
    let responsesLoaded = false;

    const finalizeInitialLoad = () => {
      if (studentsLoaded && responsesLoaded) {
        setLoadingSurveyData(false);
      }
    };

    const unsubStudents = onSnapshot(
      studentsQuery,
      (snap) => {
        const list: Student[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: data.ownerId,
            surveyId: data.surveyId,
            studentCode: data.studentCode,
            number: data.number,
            name: data.name,
            gender: data.gender,
            accessCode: data.accessCode,
            status: data.status,
            memo: data.memo || '',
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        setStudents(list);
        studentsLoaded = true;
        finalizeInitialLoad();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, studentsPath);
      }
    );

    const unsubResponses = onSnapshot(
      responsesQuery,
      (snap) => {
        const list: SurveyResponse[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: data.ownerId,
            surveyId: data.surveyId,
            studentDocId: data.studentDocId,
            studentCode: data.studentCode,
            inviteKey: data.inviteKey,
            submittedByUid: data.submittedByUid,
            answers: data.answers || [],
            peerRatings: data.peerRatings || [],
            teacherNote: data.teacherNote || '',
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        setResponses(list);
        responsesLoaded = true;
        finalizeInitialLoad();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, responsesPath);
      }
    );

    return () => {
      unsubStudents();
      unsubResponses();
    };
  }, [activeSurveyId, user.uid]);

  const activeSurvey = useMemo(
    () => surveys.find((s) => s.id === activeSurveyId) || null,
    [surveys, activeSurveyId]
  );

  const respondedIds = useMemo(
    () => new Set(responses.map((r) => r.studentDocId)),
    [responses]
  );

  const studentsById = useMemo(() => {
    const map: Record<string, Student> = {};
    students.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [students]);

  const analytics = useMemo(
    () => computeClassAnalytics(students, responses, 'all'),
    [students, responses]
  );

  // Build real actionable review queue from attention & conflict students
  const reviewQueue: ReviewQueueItem[] = useMemo(() => {
    if (analytics.respondedCount === 0) return [];
    const seen = new Set<string>();
    const combined = [
      ...analytics.sociometryReport.conflictRiskStudents,
      ...analytics.sociometryReport.isolatedStudents,
      ...analytics.attentionStudents,
    ];

    const queue: ReviewQueueItem[] = [];
    for (const m of combined) {
      if (seen.has(m.student.id)) continue;
      seen.add(m.student.id);

      const isConflict = m.negativeIn >= 2 || m.sociometricType === '갈등·주의형';
      const isHighIsolation = m.isolationRisk === '높음' || m.mutualIds.length === 0;
      const recommendedNames = m.recommendedPeerIds
        .map((id) => studentsById[id]?.name)
        .filter((name): name is string => Boolean(name))
        .slice(0, 3);

      const reasons: string[] = [];
      if (m.mutualIds.length === 0) {
        reasons.push('상호 긍정 선택 친구가 아직 0명으로 학급 내 정서적 연결 고리가 약합니다.');
      } else {
        reasons.push(
          `상호 긍정 연결은 ${m.mutualIds.length}명이며 긍정 지명을 ${m.positiveIn}회 받았습니다.`
        );
      }
      if (m.negativeIn > 0) {
        const tagNote =
          m.topNegativeTags.length > 0
            ? ` (주요 태그: ${m.topNegativeTags
                .slice(0, 2)
                .map((t) => t.tag)
                .join(', ')})`
            : '';
        reasons.push(
          `또래로부터 어색·불편(-1/-2) 지명을 ${m.negativeIn}회 받았습니다${tagNote}.`
        );
      } else {
        reasons.push(
          `불편 지명은 없으나 학급 평균 소속감(${analytics.sociometryReport.classAvgBelonging}점) 대비 세심한 관찰이 권장됩니다.`
        );
      }
      if (m.teacherNote.trim().length > 0) {
        reasons.push(`학생이 교사에게 남긴 메시지가 있습니다: "${m.teacherNote.slice(0, 48)}"`);
      } else if (recommendedNames.length > 0) {
        reasons.push(
          `모둠·짝 활동 시 ${recommendedNames.join(', ')} 학생과 연결하면 적응에 도움이 됩니다.`
        );
      } else {
        reasons.push('개별 면담을 통해 쉬는 시간·모둠 활동의 어려움을 가볍게 확인해 보세요.');
      }

      queue.push({
        id: `review-${m.student.id}`,
        studentId: m.student.id,
        title: `${m.student.number}번 ${m.student.name}`,
        subtitle: `${m.sociometricType} · 상호 ${m.mutualIds.length}명 · 불편 ${m.negativeIn}회`,
        categoryLabel: isConflict ? '갈등·관계 주의 안건' : '고립·소속감 관찰 안건',
        priorityLabel:
          isConflict || isHighIsolation ? '우선 확인 권장' : '관찰 메모 권장',
        priorityTone: isConflict ? 'rose' : isHighIsolation ? 'amber' : 'violet',
        metrics: m,
        reasons: reasons.slice(0, 3),
        recommendedNames,
      });
    }
    return queue.slice(0, 8);
  }, [analytics, studentsById]);

  const currentReviewedSet = useMemo(
    () => new Set(activeSurveyId ? reviewedIdsBySurvey[activeSurveyId] || [] : []),
    [activeSurveyId, reviewedIdsBySurvey]
  );

  const pendingReviewCount = useMemo(
    () => reviewQueue.filter((item) => !currentReviewedSet.has(item.id)).length,
    [reviewQueue, currentReviewedSet]
  );

  const unrespondedCount = Math.max(0, students.length - respondedIds.size);
  const totalAlertsCount = pendingReviewCount + (unrespondedCount > 0 ? 1 : 0);

  const handleApproveReviewItem = (itemId: string) => {
    if (!activeSurveyId) return;
    setReviewedIdsBySurvey((prev) => {
      const existing = prev[activeSurveyId] || [];
      if (existing.includes(itemId)) return prev;
      return { ...prev, [activeSurveyId]: [...existing, itemId] };
    });
    const approved = reviewQueue.find((i) => i.id === itemId);
    if (approved) {
      showToast(`${approved.title} 확인을 완료했습니다.`, 'success');
    }
  };

  const handleResetReviewed = () => {
    if (!activeSurveyId) return;
    setReviewedIdsBySurvey((prev) => ({ ...prev, [activeSurveyId]: [] }));
    showToast('확인 대기 목록을 초기화했습니다.', 'info');
  };

  const runSafe = async (fn: () => Promise<void>, successMessage?: string) => {
    setActionError(null);
    try {
      await fn();
      if (successMessage) showToast(successMessage, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '작업 처리 중 오류가 발생했습니다.';
      const friendly = msg.includes('Quota exceeded')
        ? 'Firestore 일일 무료 사용량을 초과했습니다.'
        : '요청을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.';
      setActionError(friendly);
      showToast(friendly, 'error');
    }
  };

  const openCreateSurveyModal = (sourceSurveyId: string | null = null) => {
    setCloneSourceSurveyId(sourceSurveyId);
    setShowCreateModal(true);
  };

  const handleSeedSample = async () => {
    setSeedingSample(true);
    await runSafe(async () => {
      const created = await createSampleClassSurvey(user.uid, surveys);
      setActiveSurveyId(created.id);
      setActiveTab('bento');
      showToast(`샘플 학급(${created.className})을 추가했습니다.`, 'success');
    });
    setSeedingSample(false);
  };

  const handleCopyJoinCodeValue = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedJoinCode(true);
      showToast(`학급 코드(${code})를 복사했습니다.`, 'success');
      setTimeout(() => setCopiedJoinCode(false), 1800);
    } catch {
      showToast('클립보드 복사가 제한되었습니다. 공유 창에서 코드를 확인해 주세요.', 'error');
    }
  };

  const handleCopyJoinCode = async () => {
    if (!activeSurvey) return;
    await handleCopyJoinCodeValue(activeSurvey.joinCode);
  };

  const handleToggleStatusForSurvey = async (targetSurvey: Survey) => {
    setTogglingSurveyId(targetSurvey.id);
    const next = targetSurvey.status === 'open' ? 'closed' : 'open';
    await runSafe(
      () =>
        targetSurvey.id === activeSurvey?.id
          ? toggleSurveyStatus(targetSurvey, next, students, respondedIds)
          : toggleSurveyStatusById(targetSurvey, next),
      next === 'open'
        ? `'${targetSurvey.className}' 조사가 응답 접수 중으로 열렸습니다.`
        : `'${targetSurvey.className}' 조사가 마감되었습니다.`
    );
    setTogglingSurveyId(null);
  };

  const handleDeleteTargetSurvey = async () => {
    if (!surveyPendingDelete) return;
    const target = surveyPendingDelete;
    setDeletingSurvey(true);
    await runSafe(async () => {
      await deleteSurveyCascadeById(target);
      setSurveyPendingDelete(null);
    }, `'${target.className}' 학급 조사가 영구 삭제되었습니다.`);
    setDeletingSurvey(false);
  };

  const handleCreateSurveySubmit = async (data: SurveySettingsSubmitData) => {
    await runSafe(async () => {
      const created = await createSurvey(user.uid, data);
      let clonedCount = 0;
      if (data.cloneRosterFromSurveyId) {
        clonedCount = await cloneSurveyRoster(data.cloneRosterFromSurveyId, created);
      }
      setActiveSurveyId(created.id);
      setActiveTab(clonedCount > 0 ? 'bento' : 'roster');
      showToast(
        clonedCount > 0
          ? `'${created.className}' 새 조사를 만들고 학생 ${clonedCount}명의 명단을 복사했습니다.`
          : `'${created.className}' 새 학급 조사를 생성했습니다.`,
        'success'
      );
    });
  };

  const handleEditSurveySubmit = async (data: SurveySettingsSubmitData) => {
    if (!editingSurvey) return;
    const target = editingSurvey;
    await runSafe(
      () =>
        target.id === activeSurvey?.id
          ? updateSurveyDetails(target, data, students, respondedIds)
          : updateSurveyDetailsById(target, data),
      `'${data.className}' 조사 설정 및 문항을 저장했습니다.`
    );
  };

  const handleViewStudentResponse = (studentId: string) => {
    setFocusedResponseStudentId(studentId);
    setActiveTab('analytics');
  };

  type SidebarNavEntry =
    | {
        kind: 'tab';
        id: WorkspaceTab;
        label: string;
        shortDesc: string;
        icon: React.ReactNode;
      }
    | {
        kind: 'action';
        id: 'share-portal';
        label: string;
        shortDesc: string;
        icon: React.ReactNode;
      };

  const navSections: Array<{
    id: string;
    title: string | null;
    items: SidebarNavEntry[];
  }> = [
    {
      id: 'home',
      title: null,
      items: [
        {
          kind: 'tab',
          id: 'bento',
          label: '벤토 대시보드',
          shortDesc: '현재 학급 핵심 브리핑 · KPI',
          icon: <LayoutGrid className="w-[18px] h-[18px]" />,
        },
        {
          kind: 'tab',
          id: 'classes',
          label: '전체 학급 관리',
          shortDesc: `등록된 학급 ${surveys.length}개 한눈에 보기 · 추가`,
          icon: <FolderKanban className="w-[18px] h-[18px]" />,
        },
      ],
    },
    {
      id: 'stage-1',
      title: '01. 조사 준비 · 진행',
      items: [
        {
          kind: 'tab',
          id: 'roster',
          label: '학생 명단 · 시트',
          shortDesc: '명단 붙여넣기 · 코드표',
          icon: <Table2 className="w-[18px] h-[18px]" />,
        },
        {
          kind: 'action',
          id: 'share-portal',
          label: '학생 입장 창 공유',
          shortDesc: '학급 코드 · 키오스크 배부',
          icon: <UserCheck className="w-[18px] h-[18px]" />,
        },
      ],
    },
    {
      id: 'stage-2',
      title: '02. 관계망 · 지표 분석',
      items: [
        {
          kind: 'tab',
          id: 'report',
          label: '소시오메트리 리포트',
          shortDesc: '소속감 · 영향력 · 고립 분석',
          icon: <FileText className="w-[18px] h-[18px]" />,
        },
        {
          kind: 'tab',
          id: 'sociogram',
          label: '교우관계망',
          shortDesc: '네트워크 연결 강도 탐색',
          icon: <Network className="w-[18px] h-[18px]" />,
        },
        {
          kind: 'tab',
          id: 'heatmap',
          label: '친밀도 히트맵',
          shortDesc: '5단계(+2~-2) 교차 행렬',
          icon: <Grid3X3 className="w-[18px] h-[18px]" />,
        },
      ],
    },
    {
      id: 'stage-3',
      title: '03. 개별 상담 · 반배정',
      items: [
        {
          kind: 'tab',
          id: 'analytics',
          label: '개별 응답 · 상담',
          shortDesc: '학생 응답 원문 · 메모',
          icon: <BarChart3 className="w-[18px] h-[18px]" />,
        },
        {
          kind: 'tab',
          id: 'placement',
          label: '반배정 시뮬레이션',
          shortDesc: '교육심리학 기반 분반',
          icon: <Split className="w-[18px] h-[18px]" />,
        },
      ],
    },
  ];

  const allTabItems = navSections.flatMap((s) =>
    s.items.filter((i): i is Extract<SidebarNavEntry, { kind: 'tab' }> => i.kind === 'tab')
  );

  const teacherName = useMemo(() => {
    const raw = (user.displayName || '').trim();
    if (!raw) return '선생님';
    return raw.endsWith('선생님') ? raw : `${raw} 선생님`;
  }, [user.displayName]);

  const activeNavMeta = allTabItems.find((n) => n.id === activeTab) || allTabItems[0];
  const todayLabel = useMemo(() => formatKoreanToday(), []);

  return (
    <LayoutGroup>
      {/* Initial Choreographed Logo Splash -> Glides to Top-Left Sidebar */}
      <AnimatePresence>
        {introSplashVisible && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.34, ease: EASE_SPRING }}
            className="fixed inset-0 z-[70] bg-[#E5E7EB]/90 backdrop-blur-md flex flex-col items-center justify-center gap-3 pointer-events-none"
          >
            <motion.div
              layoutId="brand-logo-mark"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.36, ease: EASE_SPRING }}
            >
              <BrandLogoMark size="lg" />
            </motion.div>
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, delay: 0.08 }}
              className="text-sm font-bold tracking-tight text-zinc-800"
            >
              7942 친구사이
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Outer Cool-Gray Shell (#E5E7EB) */}
      <div className="min-h-screen bg-[#E5E7EB] p-2 sm:p-3.5 lg:p-5 print:p-0 print:bg-white">
        {/* Main Floating App Shell (#F5F6F8, rounded-[28px]) */}
        <div className="max-w-[1480px] mx-auto min-h-[calc(100vh-1rem)] sm:min-h-[calc(100vh-1.75rem)] lg:min-h-[calc(100vh-2.5rem)] bg-[#F5F6F8] rounded-[24px] sm:rounded-[28px] border border-white/80 shadow-[0_28px_70px_-24px_rgba(15,23,42,0.16)] flex overflow-x-clip print:rounded-none print:shadow-none print:bg-white print:border-0">
          {/* Desktop Collapsible Sidebar (68px Slim <-> 240px Expanded) */}
          <aside
            className={`hidden lg:flex shrink-0 flex-col justify-between py-5 border-r border-black/[0.04] bg-[#F5F6F8] rounded-l-[28px] sticky top-5 h-[calc(100vh-2.5rem)] z-30 no-print transition-[width] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              sidebarExpanded ? 'w-[240px] px-3.5' : 'w-[68px] items-center px-2'
            }`}
          >
            {/* Top Brand + Collapse/Expand Toggle + Workflow Navigation */}
            <div
              className={`flex flex-col flex-1 min-h-0 ${
                sidebarExpanded ? 'w-full' : 'items-center'
              }`}
            >
              {/* Brand Row & Sidebar Toggle */}
              <div
                className={`flex shrink-0 ${
                  sidebarExpanded
                    ? 'items-center justify-between gap-2 pb-4'
                    : 'flex-col items-center gap-2.5 pb-4'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveTab('bento')}
                  title="7942 친구사이 홈"
                  aria-label="7942 친구사이 벤토 대시보드 홈"
                  className="inline-flex items-center gap-2.5 min-w-0 cursor-pointer focus:outline-none"
                >
                  {!introSplashVisible ? (
                    <motion.div
                      layoutId="brand-logo-mark"
                      transition={{ duration: 0.48, ease: EASE_SPRING }}
                      className="shrink-0"
                    >
                      <BrandLogoMark size="sm" />
                    </motion.div>
                  ) : (
                    <div className="w-11 h-11 shrink-0" />
                  )}
                  {sidebarExpanded && (
                    <div className="text-left min-w-0">
                      <p className="text-sm font-bold tracking-tight text-zinc-900 whitespace-nowrap">
                        7942 친구사이
                      </p>
                      <p className="text-[11px] text-zinc-500 whitespace-nowrap">교우관계 워크스페이스</p>
                    </div>
                  )}
                </button>

                {/* Open / Close Sidebar Button */}
                <div
                  className="relative"
                  onMouseEnter={() => setHoveredNavId('toggle-sidebar')}
                  onMouseLeave={() => setHoveredNavId(null)}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSidebarExpanded((prev) => !prev);
                      setHoveredNavId(null);
                    }}
                    aria-label={sidebarExpanded ? '사이드바 접기' : '사이드바 펼치기'}
                    aria-expanded={sidebarExpanded}
                    className={`rounded-xl inline-flex items-center justify-center transition-colors cursor-pointer ${
                      sidebarExpanded
                        ? 'w-9 h-9 text-zinc-500 hover:text-zinc-900 hover:bg-white border border-transparent hover:border-black/[0.06]'
                        : 'w-9 h-9 bg-white/80 hover:bg-white text-zinc-600 hover:text-zinc-950 border border-black/[0.06] shadow-2xs'
                    }`}
                  >
                    {sidebarExpanded ? (
                      <PanelLeftClose className="w-4 h-4" />
                    ) : (
                      <PanelLeftOpen className="w-4 h-4" />
                    )}
                  </button>

                  <AnimatePresence>
                    {!sidebarExpanded && hoveredNavId === 'toggle-sidebar' && (
                      <motion.div
                        initial={{ opacity: 0, x: -4, scale: 0.96 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={{ opacity: 0, x: -4, scale: 0.96 }}
                        transition={{ duration: 0.14, ease: EASE_SPRING }}
                        className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-1.5 rounded-xl bg-[#18181B] text-white shadow-xl whitespace-nowrap z-50 border border-white/10"
                      >
                        <p className="text-xs font-semibold">사이드바 펼치기</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Operational Workflow Navigation */}
              <nav
                aria-label="워크스페이스 메뉴"
                className={`flex-1 py-1 ${
                  sidebarExpanded
                    ? 'overflow-y-auto space-y-4 w-full pr-0.5'
                    : 'overflow-visible flex flex-col items-center gap-2'
                }`}
              >
                {navSections.map((section, sectionIdx) => (
                  <div
                    key={section.id}
                    className={
                      sidebarExpanded
                        ? `${sectionIdx > 0 ? 'pt-3 border-t border-black/[0.05]' : ''} space-y-1`
                        : `${
                            sectionIdx > 0
                              ? 'pt-2 border-t border-black/[0.06] flex flex-col items-center gap-2'
                              : 'flex flex-col items-center gap-2'
                          }`
                    }
                  >
                    {sidebarExpanded && section.title && (
                      <p className="px-2.5 pb-1 text-[11px] font-semibold text-zinc-500 whitespace-nowrap">
                        {section.title}
                      </p>
                    )}

                    {section.items.map((item) => {
                      const isTab = item.kind === 'tab';
                      const isActive = isTab && activeTab === item.id;
                      const disabled =
                        isTab && !activeSurvey && item.id !== 'bento' && item.id !== 'classes';
                      const showClassCountBadge = isTab && item.id === 'classes' && surveys.length > 0;

                      const handleClick = () => {
                        if (item.kind === 'tab') {
                          setActiveTab(item.id);
                        } else if (activeSurvey) {
                          setShowShareModal(true);
                        } else {
                          onOpenStudentPortal('', '', false);
                        }
                      };

                      return (
                        <div
                          key={item.id}
                          className={`relative ${sidebarExpanded ? 'w-full' : ''}`}
                          onMouseEnter={() => setHoveredNavId(item.id)}
                          onMouseLeave={() => setHoveredNavId(null)}
                        >
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={handleClick}
                            aria-label={item.label}
                            aria-current={isActive ? 'page' : undefined}
                            className={`relative transition-all duration-150 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap ${
                              sidebarExpanded
                                ? `w-full h-10 px-3 rounded-[14px] flex items-center justify-between gap-2 text-[13px] ${
                                    isActive
                                      ? 'bg-[#18181B] text-white font-semibold shadow-[0_8px_18px_-8px_rgba(24,24,27,0.45)]'
                                      : item.kind === 'action'
                                      ? 'bg-white text-emerald-800 font-medium border border-emerald-200/70 hover:bg-emerald-50'
                                      : 'text-zinc-700 font-medium hover:bg-white hover:text-zinc-950'
                                  }`
                                : `w-11 h-11 rounded-[15px] inline-flex items-center justify-center ${
                                    isActive
                                      ? 'bg-[#18181B] text-white shadow-[0_8px_20px_-6px_rgba(24,24,27,0.45)]'
                                      : item.kind === 'action'
                                      ? 'bg-white text-emerald-700 border border-emerald-200/80 shadow-[0_4px_12px_-6px_rgba(0,0,0,0.08)] hover:bg-emerald-600 hover:text-white hover:-translate-y-0.5'
                                      : 'bg-white text-zinc-600 border border-black/[0.05] shadow-[0_4px_12px_-6px_rgba(0,0,0,0.08)] hover:text-zinc-950 hover:-translate-y-0.5'
                                  }`
                            }`}
                          >
                            <span className="inline-flex items-center gap-2.5 min-w-0">
                              <span
                                className={`shrink-0 ${
                                  sidebarExpanded && item.kind === 'action'
                                    ? 'text-emerald-700'
                                    : ''
                                }`}
                              >
                                {item.icon}
                              </span>
                              {sidebarExpanded && (
                                <span className="truncate">{item.label}</span>
                              )}
                            </span>
                            {sidebarExpanded && showClassCountBadge && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums ${
                                  isActive
                                    ? 'bg-white/20 text-white'
                                    : 'bg-zinc-200/80 text-zinc-700'
                                }`}
                              >
                                {surveys.length}
                              </span>
                            )}
                            {!sidebarExpanded && showClassCountBadge && (
                              <span
                                className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center tabular-nums ring-2 ring-[#F5F6F8] ${
                                  isActive
                                    ? 'bg-lime-400 text-zinc-950'
                                    : 'bg-[#18181B] text-white'
                                }`}
                              >
                                {surveys.length}
                              </span>
                            )}
                          </button>

                          {/* Dark Floating Right Tooltip (shown when collapsed) */}
                          <AnimatePresence>
                            {!sidebarExpanded && hoveredNavId === item.id && (
                              <motion.div
                                initial={{ opacity: 0, x: -4, scale: 0.96 }}
                                animate={{ opacity: 1, x: 0, scale: 1 }}
                                exit={{ opacity: 0, x: -4, scale: 0.96 }}
                                transition={{ duration: 0.14, ease: EASE_SPRING }}
                                className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 px-3 py-2 rounded-xl bg-[#18181B] text-white shadow-xl whitespace-nowrap z-50 border border-white/10"
                              >
                                {section.title && (
                                  <p className="text-[10px] font-medium text-lime-300 mb-0.5">
                                    {section.title}
                                  </p>
                                )}
                                <p className="text-xs font-bold leading-tight">{item.label}</p>
                                <p className="text-[11px] text-zinc-400 mt-0.5">{item.shortDesc}</p>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                ))}

                {/* Expanded Desktop Sidebar: Quick Multi-Class Switcher */}
                {sidebarExpanded && (
                  <div className="pt-3 border-t border-black/[0.05] space-y-1.5">
                    <div className="px-2.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-zinc-500">
                        내 학급 조사 ({surveys.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => openCreateSurveyModal(null)}
                        className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-violet-700 hover:text-violet-900 cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3 h-3" />새 학급
                      </button>
                    </div>
                    <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
                      {surveys.map((s) => {
                        const isCurrent = s.id === activeSurveyId;
                        const st = surveyStatsById[s.id];
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setActiveSurveyId(s.id);
                              if (activeTab === 'classes') setActiveTab('bento');
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                              isCurrent
                                ? 'bg-white text-zinc-900 font-bold border border-black/[0.08] shadow-2xs'
                                : 'text-zinc-600 hover:bg-white/70 hover:text-zinc-900'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5 min-w-0">
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  s.status === 'open' ? 'bg-emerald-500' : 'bg-zinc-400'
                                }`}
                              />
                              <span className="truncate">{s.className}</span>
                            </span>
                            {st && (
                              <span className="text-[10.5px] text-zinc-400 tabular-nums shrink-0">
                                {st.respondedCount}/{st.totalStudents}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </nav>
            </div>

            {/* Bottom Teacher Profile & Sign Out */}
            <div
              className={`pt-3 mt-2 border-t border-black/[0.05] shrink-0 ${
                sidebarExpanded ? 'w-full' : 'flex flex-col items-center'
              }`}
            >
              {sidebarExpanded ? (
                <div className="flex items-center justify-between gap-2 px-1.5 py-1 rounded-2xl bg-white border border-black/[0.05]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || '교사 프로필'}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover border border-zinc-200 shrink-0"
                      />
                    ) : (
                      <span className="w-8 h-8 rounded-full bg-zinc-900 text-white text-xs font-bold inline-flex items-center justify-center shrink-0">
                        {(user.displayName || 'T').slice(0, 1)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-900 truncate">
                        {user.displayName || '담임 교사'}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate">{user.email}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    title="로그아웃"
                    aria-label="로그아웃"
                    className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-zinc-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="relative" ref={profileRef}>
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((o) => !o)}
                    title={user.displayName || '교사 계정'}
                    aria-label="교사 프로필 메뉴"
                    className="w-10 h-10 rounded-full overflow-hidden border-2 border-white shadow-sm hover:ring-2 hover:ring-zinc-300 transition-all cursor-pointer"
                  >
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || '교사 프로필'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="w-full h-full bg-zinc-900 text-white text-xs font-bold inline-flex items-center justify-center">
                        {(user.displayName || 'T').slice(0, 1)}
                      </span>
                    )}
                  </button>

                  <AnimatePresence>
                    {profileMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, x: -6, scale: 0.96 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={{ opacity: 0, x: -4, scale: 0.96 }}
                        transition={{ duration: 0.16, ease: EASE_SPRING }}
                        className="absolute left-full bottom-0 ml-3 w-56 bg-white rounded-2xl border border-black/[0.07] shadow-xl p-2 z-50"
                      >
                        <div className="px-3 py-2 border-b border-zinc-100">
                          <p className="text-xs font-bold text-zinc-900 truncate">
                            {user.displayName || '담임 교사'}
                          </p>
                          <p className="text-[11px] text-zinc-500 truncate mt-0.5">{user.email}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            void onSignOut();
                          }}
                          className="w-full mt-1 px-3 py-2 rounded-xl text-left text-xs font-semibold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-2 cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          로그아웃
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </aside>

          {/* Mobile Slide-Over Navigation Drawer */}
          <AnimatePresence>
            {mobileMenuOpen && (
              <div className="fixed inset-0 z-50 lg:hidden flex no-print">
                <motion.div
                  initial={{ x: '-100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '-100%' }}
                  transition={{ duration: 0.28, ease: EASE_SPRING }}
                  className="w-72 bg-white h-full border-r border-zinc-200 flex flex-col justify-between p-4 shadow-2xl relative z-10"
                >
                  <div className="space-y-5 overflow-y-auto">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <BrandLogoMark size="sm" />
                        <span className="text-base font-bold tracking-tight text-zinc-900">
                          7942 친구사이
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMobileMenuOpen(false)}
                        aria-label="메뉴 닫기"
                        className="w-9 h-9 rounded-full inline-flex items-center justify-center text-zinc-500 hover:bg-zinc-100 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <nav className="space-y-4">
                      {navSections.map((section, idx) => (
                        <div
                          key={section.id}
                          className={`${idx > 0 ? 'pt-3 border-t border-zinc-100' : ''} space-y-1`}
                        >
                          {section.title && (
                            <p className="px-3 pb-1 text-[11px] font-semibold text-zinc-500">
                              {section.title}
                            </p>
                          )}
                          {section.items.map((item) => {
                            const isTab = item.kind === 'tab';
                            const isActive = isTab && activeTab === item.id;
                            const disabled =
                              isTab &&
                              !activeSurvey &&
                              item.id !== 'bento' &&
                              item.id !== 'classes';
                            return (
                              <button
                                key={item.id}
                                type="button"
                                disabled={disabled}
                                onClick={() => {
                                  setMobileMenuOpen(false);
                                  if (item.kind === 'tab') {
                                    setActiveTab(item.id);
                                  } else if (activeSurvey) {
                                    setShowShareModal(true);
                                  } else {
                                    onOpenStudentPortal('', '', false);
                                  }
                                }}
                                className={`w-full flex items-center justify-between gap-3 h-10 px-3 rounded-xl text-sm font-medium transition-colors cursor-pointer disabled:opacity-40 ${
                                  isActive
                                    ? 'bg-[#18181B] text-white font-semibold'
                                    : item.kind === 'action'
                                    ? 'text-emerald-800 hover:bg-emerald-50'
                                    : 'text-zinc-700 hover:bg-zinc-100'
                                }`}
                              >
                                <span className="inline-flex items-center gap-3 min-w-0">
                                  <span
                                    className={
                                      item.kind === 'action' ? 'text-emerald-700' : undefined
                                    }
                                  >
                                    {item.icon}
                                  </span>
                                  <span className="truncate">{item.label}</span>
                                </span>
                                {isTab && item.id === 'classes' && surveys.length > 0 && (
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                                      isActive
                                        ? 'bg-white/20 text-white'
                                        : 'bg-zinc-200 text-zinc-700'
                                    }`}
                                  >
                                    {surveys.length}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </nav>

                    <div className="pt-3 border-t border-zinc-100 space-y-2">
                      <div className="flex items-center justify-between px-2">
                        <span className="text-xs font-semibold text-zinc-500">
                          내 학급 조사 ({surveys.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            openCreateSurveyModal(null);
                          }}
                          className="text-xs font-semibold text-violet-700 hover:text-violet-900 cursor-pointer"
                        >
                          + 새 학급
                        </button>
                      </div>
                      {surveys.map((s) => {
                        const st = surveyStatsById[s.id];
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setActiveSurveyId(s.id);
                              if (activeTab === 'classes') setActiveTab('bento');
                              setMobileMenuOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                              s.id === activeSurveyId
                                ? 'bg-zinc-100 font-bold text-zinc-900'
                                : 'text-zinc-600 hover:bg-zinc-50'
                            }`}
                          >
                            <span className="truncate">
                              {s.className} · {s.title}
                            </span>
                            {st && (
                              <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                                {st.respondedCount}/{st.totalStudents}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-900 truncate">
                        {user.displayName || '선생님'}
                      </p>
                      <p className="text-[11px] text-zinc-500 truncate">{user.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="w-9 h-9 rounded-full inline-flex items-center justify-center text-zinc-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                      aria-label="로그아웃"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 bg-zinc-950/35 backdrop-blur-[2px]"
                />
              </div>
            )}
          </AnimatePresence>

          {/* Main Workspace Area inside Rounded #F5F6F8 Container */}
          <div className="flex-1 min-w-0 flex flex-col">
            {/* Top Bento Header */}
            <header className="px-4 sm:px-7 pt-5 pb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
              {/* Left: Date + Class Switcher + Greeting / Section Title */}
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="메뉴 열기"
                  className="lg:hidden mt-1 w-10 h-10 rounded-2xl bg-white border border-black/[0.06] inline-flex items-center justify-center text-zinc-700 shadow-xs shrink-0 cursor-pointer"
                >
                  <Menu className="w-5 h-5" />
                </button>

                <div className="min-w-0 space-y-1">
                  {/* Date & Prominent Multi-Class Switcher Pill + Quick '+ 새 학급' Button */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                    <span className="font-medium">{todayLabel}</span>
                    {activeSurvey && (
                      <>
                        <div className="relative" ref={classSwitcherRef}>
                          <button
                            type="button"
                            onClick={() => setClassSwitcherOpen((o) => !o)}
                            className="inline-flex items-center gap-1.5 h-7 pl-2.5 pr-2 rounded-full bg-white border border-black/[0.08] hover:border-black/[0.18] shadow-2xs font-semibold text-zinc-900 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                activeSurvey.status === 'open' ? 'bg-emerald-500' : 'bg-zinc-400'
                              }`}
                            />
                            <span>{activeSurvey.className}</span>
                            <span className="px-1.5 py-0.5 rounded-full bg-[#F5F6F8] text-[10.5px] font-bold text-zinc-600 tabular-nums">
                              총 {surveys.length}개 학급
                            </span>
                            <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                          </button>

                          <AnimatePresence>
                            {classSwitcherOpen && (
                              <motion.div
                                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                                transition={{ duration: 0.16, ease: EASE_SPRING }}
                                className="absolute left-0 mt-2 w-80 bg-white rounded-2xl border border-black/[0.07] shadow-[0_20px_44px_-12px_rgba(15,23,42,0.2)] p-2 z-50"
                              >
                                <div className="px-2.5 py-1.5 flex items-center justify-between">
                                  <span className="text-[11px] font-semibold text-zinc-500">
                                    내 학급 조사 전환 ({surveys.length}개)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setClassSwitcherOpen(false);
                                      openCreateSurveyModal(null);
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-700 hover:text-violet-900 cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />새 학급 추가
                                  </button>
                                </div>
                                <div className="max-h-60 overflow-y-auto space-y-1 my-1">
                                  {surveys.map((s) => {
                                    const isCurrent = s.id === activeSurveyId;
                                    const st = surveyStatsById[s.id];
                                    return (
                                      <button
                                        key={s.id}
                                        type="button"
                                        onClick={() => {
                                          setActiveSurveyId(s.id);
                                          if (activeTab === 'classes') setActiveTab('bento');
                                          setClassSwitcherOpen(false);
                                        }}
                                        className={`w-full text-left px-3 py-2 rounded-xl transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                                          isCurrent
                                            ? 'bg-[#18181B] text-white'
                                            : 'text-zinc-800 hover:bg-zinc-100'
                                        }`}
                                      >
                                        <div className="min-w-0">
                                          <p className="text-xs font-bold truncate">{s.className}</p>
                                          <p
                                            className={`text-[11px] truncate ${
                                              isCurrent ? 'text-zinc-300' : 'text-zinc-500'
                                            }`}
                                          >
                                            {s.title}
                                          </p>
                                        </div>
                                        <div className="text-right shrink-0">
                                          <span
                                            className={`block text-[10.5px] font-semibold ${
                                              isCurrent
                                                ? 'text-lime-300'
                                                : s.status === 'open'
                                                ? 'text-emerald-700'
                                                : 'text-zinc-400'
                                            }`}
                                          >
                                            {s.status === 'open' ? '진행중' : '마감'}
                                          </span>
                                          {st && (
                                            <span
                                              className={`block text-[10px] tabular-nums ${
                                                isCurrent ? 'text-zinc-400' : 'text-zinc-400'
                                              }`}
                                            >
                                              {st.respondedCount}/{st.totalStudents}명
                                            </span>
                                          )}
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                                <div className="pt-1.5 mt-1 border-t border-zinc-100 space-y-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setClassSwitcherOpen(false);
                                      setActiveTab('classes');
                                    }}
                                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-zinc-900 hover:bg-zinc-100 inline-flex items-center gap-2 cursor-pointer"
                                  >
                                    <FolderKanban className="w-3.5 h-3.5 text-zinc-600" />
                                    전체 학급 관리 허브 열기
                                  </button>
                                  <button
                                    type="button"
                                    disabled={seedingSample}
                                    onClick={() => {
                                      setClassSwitcherOpen(false);
                                      void handleSeedSample();
                                    }}
                                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                                  >
                                    <Database className="w-3.5 h-3.5 text-violet-600" />
                                    {seedingSample ? '샘플 추가 중...' : '샘플 학급 추가하기'}
                                  </button>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>

                        <button
                          type="button"
                          onClick={() => openCreateSurveyModal(null)}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-white hover:bg-[#18181B] text-zinc-700 hover:text-white border border-black/[0.08] shadow-2xs text-[11.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />새 학급
                        </button>
                      </>
                    )}
                  </div>

                  {/* Greeting on Bento Home vs Concise Back-Header on Subtabs */}
                  {activeTab === 'bento' ? (
                    <h1 className="text-[26px] sm:text-[32px] lg:text-[34px] font-bold tracking-[-0.025em] text-zinc-900 leading-tight truncate">
                      안녕하세요, {teacherName}
                    </h1>
                  ) : (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setActiveTab('bento')}
                        className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-white hover:bg-zinc-100 border border-black/[0.06] text-xs font-semibold text-zinc-700 shadow-2xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        벤토 홈
                      </button>
                      <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-zinc-900 truncate">
                        {activeNavMeta.label}
                      </h1>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Inline AI Search Bar (Cmd+K) + Notification Bell + Share/More */}
              {activeSurvey && (
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                  <BentoSearchBar
                    classNameLabel={activeSurvey.className}
                    students={students}
                    analytics={analytics}
                    externalTriggerQuery={searchTriggerQuery}
                    onConsumeExternalTrigger={() => setSearchTriggerQuery(null)}
                    onNavigateTab={(tab) => setActiveTab(tab)}
                    onInspectStudent={handleViewStudentResponse}
                  />

                  <div className="flex items-center gap-2 shrink-0">
                    {/* Circular Notification Bell Button with Live Red Dot */}
                    <div className="relative" ref={notificationsRef}>
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen((o) => !o)}
                        aria-label="학급 알림 보기"
                        aria-expanded={notificationsOpen}
                        className="relative w-11 h-11 rounded-full bg-white border border-black/[0.06] shadow-[0_6px_20px_-8px_rgba(0,0,0,0.06)] hover:border-black/[0.14] inline-flex items-center justify-center text-zinc-700 hover:text-zinc-950 transition-colors cursor-pointer"
                      >
                        <Bell className="w-[18px] h-[18px]" />
                        {totalAlertsCount > 0 && (
                          <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
                        )}
                      </button>

                      <AnimatePresence>
                        {notificationsOpen && (
                          <motion.div
                            initial={{ opacity: 0, y: 8, scale: 0.97 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 6, scale: 0.97 }}
                            transition={{ duration: 0.18, ease: EASE_SPRING }}
                            className="absolute right-0 mt-2.5 w-80 bg-white rounded-[20px] border border-black/[0.07] shadow-[0_24px_48px_-14px_rgba(15,23,42,0.2)] p-4 z-50 space-y-3"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-zinc-900">학급 실시간 알림</span>
                              <span className="text-[11px] font-semibold text-violet-700 tabular-nums">
                                {totalAlertsCount}건
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              {pendingReviewCount > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNotificationsOpen(false);
                                    const firstPending = reviewQueue.find(
                                      (i) => !currentReviewedSet.has(i.id)
                                    );
                                    if (firstPending) setDrawerItem(firstPending);
                                  }}
                                  className="w-full text-left p-2.5 rounded-xl bg-[#F7F8FA] hover:bg-zinc-100 transition-colors cursor-pointer"
                                >
                                  <p className="text-xs font-semibold text-zinc-900">
                                    관심·갈등 확인 대기 {pendingReviewCount}건
                                  </p>
                                  <p className="text-[11px] text-zinc-500 mt-0.5">
                                    클릭하여 우선 검토 드로어 열기
                                  </p>
                                </button>
                              )}
                              {unrespondedCount > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNotificationsOpen(false);
                                    setActiveTab('roster');
                                  }}
                                  className="w-full text-left p-2.5 rounded-xl bg-[#F7F8FA] hover:bg-zinc-100 transition-colors cursor-pointer"
                                >
                                  <p className="text-xs font-semibold text-zinc-900">
                                    미응답 학생 {unrespondedCount}명
                                  </p>
                                  <p className="text-[11px] text-zinc-500 mt-0.5">
                                    명단에서 개인 코드 확인 및 설문 독려
                                  </p>
                                </button>
                              )}
                              {totalAlertsCount === 0 && (
                                <p className="text-xs text-zinc-500 py-3 text-center">
                                  현재 확인이 필요한 새로운 알림이 없습니다.
                                </p>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Share Student Entry Window Button */}
                    <button
                      type="button"
                      onClick={() => setShowShareModal(true)}
                      title="학생 입장 창 공유"
                      className="inline-flex items-center gap-1.5 h-11 px-4 rounded-full bg-[#18181B] hover:bg-zinc-800 text-white text-xs font-semibold shadow-[0_8px_20px_-8px_rgba(24,24,27,0.5)] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">학생 창 공유</span>
                    </button>

                    {/* Overflow Settings / Code / Status Menu */}
                    <div className="relative" ref={overflowRef}>
                      <button
                        type="button"
                        onClick={() => setOverflowMenuOpen((o) => !o)}
                        aria-label="조사 설정 더보기"
                        aria-expanded={overflowMenuOpen}
                        className="w-11 h-11 rounded-full bg-white border border-black/[0.06] shadow-[0_6px_20px_-8px_rgba(0,0,0,0.06)] hover:border-black/[0.14] inline-flex items-center justify-center text-zinc-600 hover:text-zinc-950 transition-colors cursor-pointer"
                      >
                        <MoreHorizontal className="w-[18px] h-[18px]" />
                      </button>

                      <AnimatePresence>
                        {overflowMenuOpen && (
                          <motion.div
                            role="menu"
                            initial={{ opacity: 0, y: 8, scale: 0.97 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 6, scale: 0.97 }}
                            transition={{ duration: 0.16, ease: EASE_SPRING }}
                            className="absolute right-0 mt-2 w-56 bg-white rounded-2xl border border-black/[0.07] shadow-[0_24px_48px_-14px_rgba(15,23,42,0.2)] p-1.5 z-50"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOverflowMenuOpen(false);
                                void handleCopyJoinCode();
                              }}
                              className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-2">
                                {copiedJoinCode ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5 text-zinc-500" />
                                )}
                                학급 코드 복사
                              </span>
                              <span className="font-mono text-[11px] text-zinc-500">
                                {activeSurvey.joinCode}
                              </span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              disabled={togglingSurveyId === activeSurvey.id}
                              onClick={() => {
                                setOverflowMenuOpen(false);
                                void handleToggleStatusForSurvey(activeSurvey);
                              }}
                              className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span>조사 상태 전환</span>
                              <span
                                className={`text-[11px] font-semibold ${
                                  activeSurvey.status === 'open'
                                    ? 'text-emerald-700'
                                    : 'text-zinc-500'
                                }`}
                              >
                                {activeSurvey.status === 'open' ? '진행중' : '마감됨'}
                              </span>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOverflowMenuOpen(false);
                                setEditingSurvey(activeSurvey);
                              }}
                              className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-zinc-700 hover:bg-zinc-100 flex items-center gap-2 cursor-pointer"
                            >
                              <Settings className="w-3.5 h-3.5 text-zinc-500" />
                              조사 문항 및 설정
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOverflowMenuOpen(false);
                                openCreateSurveyModal(activeSurvey.id);
                              }}
                              className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-violet-700 hover:bg-violet-50 flex items-center gap-2 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              이 학급 명단 복사해 새 조사
                            </button>
                            <div className="my-1 border-t border-zinc-100" />
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOverflowMenuOpen(false);
                                setSurveyPendingDelete(activeSurvey);
                              }}
                              className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              학급 조사 영구 삭제
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>
              )}
            </header>

            {/* Main Workspace Viewport */}
            <main className="flex-1 px-4 sm:px-7 pb-7 space-y-4">
              {actionError && (
                <div className="px-4 py-3 bg-rose-50 border border-rose-200 rounded-2xl text-sm text-rose-700 flex items-center justify-between gap-3">
                  <span>{actionError}</span>
                  <button
                    type="button"
                    onClick={() => setActionError(null)}
                    aria-label="오류 알림 닫기"
                    className="w-8 h-8 inline-flex items-center justify-center rounded-full text-rose-600 hover:bg-rose-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {loadingSurveys ? (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                  <div className="xl:col-span-8 h-56 bg-white rounded-[22px] animate-pulse" />
                  <div className="xl:col-span-4 h-56 bg-white rounded-[22px] animate-pulse" />
                  <div className="xl:col-span-3 h-56 bg-white rounded-[22px] animate-pulse" />
                  <div className="xl:col-span-3 h-56 bg-white rounded-[22px] animate-pulse" />
                  <div className="xl:col-span-6 h-56 bg-white rounded-[22px] animate-pulse" />
                </div>
              ) : activeTab === 'classes' ? (
                <motion.div
                  key="classes"
                  initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.34, ease: EASE_SPRING }}
                >
                  <ClassSurveysManager
                    surveys={surveys}
                    activeSurveyId={activeSurveyId}
                    surveyStatsById={surveyStatsById}
                    seedingSample={seedingSample}
                    togglingSurveyId={togglingSurveyId}
                    onSelectSurvey={(surveyId, targetTab = 'bento') => {
                      setActiveSurveyId(surveyId);
                      setActiveTab(targetTab);
                    }}
                    onCreateNew={(sourceId = null) => openCreateSurveyModal(sourceId)}
                    onSeedSample={() => void handleSeedSample()}
                    onOpenShare={(surveyId) => {
                      setActiveSurveyId(surveyId);
                      setShowShareModal(true);
                    }}
                    onEditSurvey={(survey) => setEditingSurvey(survey)}
                    onToggleStatus={(survey) => void handleToggleStatusForSurvey(survey)}
                    onRequestDelete={(survey) => setSurveyPendingDelete(survey)}
                    onCopyJoinCode={(code) => void handleCopyJoinCodeValue(code)}
                  />
                </motion.div>
              ) : !activeSurvey ? (
                <div className="bg-white rounded-[22px] border border-black/[0.05] shadow-[0_12px_32px_-12px_rgba(0,0,0,0.06)] p-8 sm:p-12 max-w-2xl mx-auto mt-6 text-center space-y-5">
                  <div className="space-y-2">
                    <h2 className="text-xl font-bold text-zinc-900">
                      첫 교우관계 조사를 시작해 보세요
                    </h2>
                    <p className="text-sm text-zinc-600 leading-relaxed max-w-lg mx-auto">
                      새 학급 조사를 여러 개 만들어 동시에 운영할 수 있습니다. 구글 시트 명단을
                      붙여넣거나, 16명 샘플 학급 데이터를 불러와 바로 체험해 보세요.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                    <Button
                      variant="primary"
                      size="md"
                      onClick={() => openCreateSurveyModal(null)}
                    >
                      <Plus className="w-4 h-4" />
                      새 학급 조사 만들기
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={handleSeedSample}
                      disabled={seedingSample}
                    >
                      <Database className="w-4 h-4 text-violet-700" />
                      {seedingSample ? '샘플 생성 중...' : '샘플 학급 불러오기 (5학년 3반)'}
                    </Button>
                  </div>
                </div>
              ) : loadingSurveyData ? (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                  <div className="xl:col-span-8 h-56 bg-white rounded-[22px] animate-pulse" />
                  <div className="xl:col-span-4 h-56 bg-white rounded-[22px] animate-pulse" />
                  <div className="xl:col-span-12 h-56 bg-white rounded-[22px] animate-pulse" />
                </div>
              ) : activeTab === 'bento' ? (
                <BentoOverview
                  survey={activeSurvey}
                  students={students}
                  analytics={analytics}
                  reviewQueue={reviewQueue}
                  reviewedIds={currentReviewedSet}
                  onApproveItem={handleApproveReviewItem}
                  onResetReviewed={handleResetReviewed}
                  onOpenReviewDrawer={(item) => setDrawerItem(item)}
                  onTriggerSearchPrompt={(q) => setSearchTriggerQuery(q)}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                  onOpenShareModal={() => setShowShareModal(true)}
                  introReady={introReady}
                />
              ) : (
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.34, ease: EASE_SPRING }}
                  className="space-y-4 print:p-0"
                >
                  {activeTab === 'report' && (
                    <SociometryReportPanel
                      survey={activeSurvey}
                      students={students}
                      responses={responses}
                      onInspectStudent={handleViewStudentResponse}
                      onNavigateTab={(tab) => setActiveTab(tab)}
                      onOpenShareModal={() => setShowShareModal(true)}
                    />
                  )}

                  {activeTab === 'sociogram' && (
                    <SociogramCanvas
                      survey={activeSurvey}
                      students={students}
                      responses={responses}
                      onSaveMemo={async (studentId, memo) => {
                        await runSafe(
                          () => updateStudentMemo(activeSurvey.id, studentId, memo),
                          '상담 메모를 저장했습니다.'
                        );
                      }}
                      onViewStudentResponse={handleViewStudentResponse}
                      onNavigateTab={(tab) => setActiveTab(tab)}
                      onOpenShareModal={() => setShowShareModal(true)}
                    />
                  )}

                  {activeTab === 'heatmap' && (
                    <ClosenessHeatmap
                      survey={activeSurvey}
                      students={students}
                      responses={responses}
                      onInspectStudent={handleViewStudentResponse}
                      onNavigateTab={(tab) => setActiveTab(tab)}
                      onOpenShareModal={() => setShowShareModal(true)}
                    />
                  )}

                  {activeTab === 'placement' && (
                    <ClassPlacementSimulator
                      survey={activeSurvey}
                      students={students}
                      responses={responses}
                      onInspectStudent={handleViewStudentResponse}
                      onNavigateTab={(tab) => setActiveTab(tab)}
                      onOpenShareModal={() => setShowShareModal(true)}
                    />
                  )}

                  {activeTab === 'roster' && (
                    <RosterManager
                      survey={activeSurvey}
                      students={students}
                      responses={responses}
                      onAddStudent={async (data: {
                        studentCode: string;
                        number: number;
                        name: string;
                        gender: Gender;
                        accessCode?: string;
                      }) => {
                        await runSafe(
                          () => addStudent(activeSurvey, data, students, respondedIds),
                          `${data.name} 학생을 등록했습니다.`
                        );
                      }}
                      onUpdateStudent={async (student, updates) => {
                        await runSafe(
                          () =>
                            updateStudentInfo(activeSurvey, student, updates, students, respondedIds),
                          `${updates.name} 학생 정보를 저장했습니다.`
                        );
                      }}
                      onDeleteStudent={async (student) => {
                        await runSafe(
                          () => deleteStudent(activeSurvey, student, students, respondedIds),
                          `${student.name} 학생을 명단에서 삭제했습니다.`
                        );
                      }}
                      onResetResponse={async (student) => {
                        await runSafe(
                          () => resetStudentResponse(activeSurvey, student, students, respondedIds),
                          `${student.name} 학생의 응답을 초기화했습니다.`
                        );
                      }}
                      onBulkImport={async (rows: ParsedRosterRow[], replace: boolean) => {
                        await runSafe(
                          () => bulkImportStudents(activeSurvey, rows, students, respondedIds, replace),
                          `${rows.length}명의 학생 명단을 일괄 등록했습니다.`
                        );
                      }}
                      onOpenStudentSurvey={(accessCode) =>
                        onOpenStudentPortal(activeSurvey.joinCode, accessCode, true)
                      }
                      onViewStudentResponse={handleViewStudentResponse}
                    />
                  )}

                  {activeTab === 'analytics' && (
                    <AnalyticsView
                      survey={activeSurvey}
                      students={students}
                      responses={responses}
                      initialSelectedStudentId={focusedResponseStudentId}
                      onSaveMemo={async (studentId, memo) => {
                        await runSafe(
                          () => updateStudentMemo(activeSurvey.id, studentId, memo),
                          '교사 관찰 메모를 저장했습니다.'
                        );
                      }}
                      onNavigateTab={(tab) => setActiveTab(tab)}
                      onOpenShareModal={() => setShowShareModal(true)}
                    />
                  )}
                </motion.div>
              )}
            </main>
          </div>
        </div>
      </div>

      {/* Right Floating Review Drawer (rounded-[24px]) */}
      <ReviewDrawer
        item={drawerItem}
        classAvgBelonging={analytics.sociometryReport.classAvgBelonging}
        studentsById={studentsById}
        onClose={() => setDrawerItem(null)}
        onApprove={handleApproveReviewItem}
        onInspectStudent={handleViewStudentResponse}
      />

      {/* Create Survey Modal */}
      {showCreateModal && (
        <SurveySettingsModal
          mode="create"
          existingSurveys={surveys}
          surveyStatsById={surveyStatsById}
          initialCloneFromSurveyId={cloneSourceSurveyId}
          onClose={() => {
            setShowCreateModal(false);
            setCloneSourceSurveyId(null);
          }}
          onSubmit={handleCreateSurveySubmit}
        />
      )}

      {/* Edit Survey Modal */}
      {editingSurvey && (
        <SurveySettingsModal
          mode="edit"
          initialSurvey={editingSurvey}
          existingSurveys={surveys}
          surveyStatsById={surveyStatsById}
          onClose={() => setEditingSurvey(null)}
          onSubmit={handleEditSurveySubmit}
        />
      )}

      {/* Student Entry Window Share Modal */}
      {showShareModal && activeSurvey && (
        <StudentShareModal
          survey={activeSurvey}
          totalStudents={
            loadingSurveyData
              ? surveyStatsById[activeSurvey.id]?.totalStudents ?? students.length
              : students.length
          }
          respondedCount={
            loadingSurveyData
              ? surveyStatsById[activeSurvey.id]?.respondedCount ?? respondedIds.size
              : respondedIds.size
          }
          onClose={() => setShowShareModal(false)}
          onOpenKioskInCurrentTab={() => onOpenStudentPortal(activeSurvey.joinCode, '', true)}
        />
      )}

      {/* Delete Survey Confirmation Modal */}
      <ConfirmDialog
        open={Boolean(surveyPendingDelete)}
        title="이 교우관계 조사를 영구 삭제할까요?"
        description={
          surveyPendingDelete ? (
            <>
              <strong className="text-zinc-900">
                {surveyPendingDelete.className} — {surveyPendingDelete.title}
              </strong>
              의 학생 명단(
              {surveyStatsById[surveyPendingDelete.id]?.totalStudents ??
                (surveyPendingDelete.id === activeSurvey?.id ? students.length : 0)}
              명)과 제출된 응답(
              {surveyStatsById[surveyPendingDelete.id]?.respondedCount ??
                (surveyPendingDelete.id === activeSurvey?.id ? responses.length : 0)}
              건)이 영구적으로 삭제되며 복구할 수 없습니다.
            </>
          ) : null
        }
        confirmLabel="영구 삭제"
        destructive
        loading={deletingSurvey}
        onConfirm={handleDeleteTargetSurvey}
        onCancel={() => setSurveyPendingDelete(null)}
      />
    </LayoutGroup>
  );
};
