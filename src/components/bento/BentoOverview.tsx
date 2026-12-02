import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  CheckCircle2,
  FileText,
  Grid3X3,
  Network,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Split,
  Table2,
  UserCheck,
} from 'lucide-react';
import { ClassAnalytics, Student, Survey } from '../../types';
import { DotMatrixNumber, EqualizerBars } from './DotMatrixNumber';
import { ReviewQueueItem } from './ReviewDrawer';

type DashboardTab =
  | 'bento'
  | 'report'
  | 'sociogram'
  | 'heatmap'
  | 'placement'
  | 'analytics'
  | 'roster';

interface BentoOverviewProps {
  survey: Survey;
  students: Student[];
  analytics: ClassAnalytics;
  reviewQueue: ReviewQueueItem[];
  reviewedIds: Set<string>;
  onApproveItem: (itemId: string) => void;
  onResetReviewed: () => void;
  onOpenReviewDrawer: (item: ReviewQueueItem) => void;
  onTriggerSearchPrompt: (query: string) => void;
  onNavigateTab: (tab: DashboardTab) => void;
  onOpenShareModal: () => void;
  introReady: boolean;
}

const EASE_SPRING = [0.16, 1, 0.3, 1] as const;

const cardVariants = {
  hidden: { opacity: 0, y: 16, filter: 'blur(8px)' },
  visible: (delay: number) => ({
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: {
      duration: 0.52,
      delay,
      ease: EASE_SPRING,
    },
  }),
};

interface TimelineBlock {
  id: string;
  label: string;
  sublabel: string;
  leftPct: number;
  widthPct: number;
  row: 0 | 1 | 2;
  bgClass: string;
  barClass: string;
  textClass: string;
  targetTab: DashboardTab;
  tooltipTitle: string;
  tooltipStatus: string;
  tooltipDetail: string;
  tooltipMeta: string;
  progressPct: number;
}

interface ModuleChip {
  id: string;
  label: string;
  metricText: string;
  dotColor: string;
  icon: React.ReactNode;
  targetTab: DashboardTab;
  tooltipTitle: string;
  tooltipDesc: string;
  progressPct: number;
  progressBarColor: string;
}

export const BentoOverview: React.FC<BentoOverviewProps> = ({
  survey,
  students,
  analytics,
  reviewQueue,
  reviewedIds,
  onApproveItem,
  onResetReviewed,
  onOpenReviewDrawer,
  onTriggerSearchPrompt,
  onNavigateTab,
  onOpenShareModal,
  introReady,
}) => {
  const [hoveredTimelineId, setHoveredTimelineId] = useState<string | null>(null);
  const [hoveredModuleId, setHoveredModuleId] = useState<string | null>(null);

  const pendingItems = useMemo(
    () => reviewQueue.filter((item) => !reviewedIds.has(item.id)),
    [reviewQueue, reviewedIds]
  );

  const currentQueueItem = pendingItems[0] || null;
  const remainingCount = Math.max(0, pendingItems.length - 1);

  const hasResponses = analytics.respondedCount > 0;
  const avgBelonging = analytics.sociometryReport.classAvgBelonging;
  const mutualPairs = analytics.mutualPairCount;
  const conflictCount = analytics.closenessSummary.conflictPairs.length;
  const isolatedCount = analytics.sociometryReport.isolatedStudents.length;
  const clusterCount = analytics.sociometryReport.clusterCount;
  const memoCount = useMemo(
    () => students.filter((s) => (s.memo || '').trim().length > 0).length,
    [students]
  );

  // Build real histogram bars for the two signature gradient cards
  const greenBars = useMemo(() => {
    if (analytics.metricsList.length === 0) {
      return [24, 34, 28, 42, 36, 48, 40, 32, 44, 38, 30, 36, 42, 34];
    }
    const sorted = [...analytics.metricsList]
      .sort((a, b) => a.student.number - b.student.number)
      .slice(0, 18);
    return sorted.map((m) => Math.max(20, Math.min(100, m.belongingScore || 24)));
  }, [analytics.metricsList]);

  const orangeBars = useMemo(() => {
    const dist = analytics.closenessSummary.distribution;
    const total = Math.max(1, analytics.closenessSummary.totalRatingsCount);
    if (analytics.closenessSummary.totalRatingsCount === 0) {
      return [30, 44, 38, 52, 60, 48, 54, 42, 36, 48, 56, 40, 34, 46];
    }
    const base = [
      Math.round((dist[2] / total) * 180) + 28,
      Math.round((dist[1] / total) * 160) + 32,
      Math.round((dist[0] / total) * 130) + 24,
      Math.round((dist[-1] / total) * 190) + 22,
      Math.round((dist[-2] / total) * 220) + 20,
    ];
    return Array.from({ length: 16 }, (_, i) => {
      const seed = base[i % base.length];
      const wave = ((i * 17) % 28) - 10;
      return Math.max(20, Math.min(98, seed + wave));
    });
  }, [analytics.closenessSummary]);

  // Dynamic workflow progress position for the lime indicator line (12% ~ 92%)
  const workflowProgressPct = useMemo(() => {
    if (students.length === 0) return 14;
    if (analytics.respondedCount === 0) return 30;
    if (analytics.responseRate < 100) {
      return Math.round(35 + (analytics.responseRate / 100) * 28);
    }
    if (pendingItems.length > 0) return 72;
    return 88;
  }, [students.length, analytics.respondedCount, analytics.responseRate, pendingItems.length]);

  const workflowStageLabel = useMemo(() => {
    if (students.length === 0) return '명단 준비';
    if (analytics.respondedCount === 0) return '설문 대기';
    if (analytics.responseRate < 100) return `응답 ${analytics.responseRate}%`;
    if (pendingItems.length > 0) return `검토 ${pendingItems.length}건`;
    return '반배정 준비';
  }, [students.length, analytics.respondedCount, analytics.responseRate, pendingItems.length]);

  const timelineBlocks: TimelineBlock[] = useMemo(
    () => [
      {
        id: 'stage-collect',
        label: '명단 등록 · 학생 응답 수집',
        sublabel: `${analytics.respondedCount}/${students.length}명`,
        leftPct: 3,
        widthPct: 44,
        row: 0,
        bgClass: 'bg-emerald-50/90 hover:bg-emerald-100/80 border border-emerald-200/70',
        barClass: 'bg-emerald-500',
        textClass: 'text-emerald-950',
        targetTab: 'roster',
        tooltipTitle: '1~2단계 · 학생 명단 및 응답 수집',
        tooltipStatus:
          analytics.responseRate === 100 && students.length > 0
            ? '전원 응답 완료'
            : `응답률 ${analytics.responseRate}%`,
        tooltipDetail: `등록 학생 ${students.length}명 중 ${analytics.respondedCount}명이 5단계 친밀도 설문을 제출했습니다.`,
        tooltipMeta: `학급 코드 ${survey.joinCode} · 클릭하여 명단 관리`,
        progressPct: analytics.responseRate,
      },
      {
        id: 'stage-analyze',
        label: '관계망 · 5단계 히트맵 분석',
        sublabel: `${clusterCount}개 그룹`,
        leftPct: 31,
        widthPct: 42,
        row: 1,
        bgClass: 'bg-sky-50/95 hover:bg-sky-100/80 border border-sky-200/70',
        barClass: 'bg-sky-500',
        textClass: 'text-sky-950',
        targetTab: 'sociogram',
        tooltipTitle: '3단계 · 소시오그램 및 친밀도 분석',
        tooltipStatus: hasResponses ? `상호 연결 ${mutualPairs}쌍` : '응답 대기 중',
        tooltipDetail: `평균 소속감 ${avgBelonging}점 · 호혜율 ${analytics.reciprocityRate}% · 자연 교우 그룹 ${clusterCount}개 식별`,
        tooltipMeta: '클릭하여 교우관계망 캔버스 열기',
        progressPct: hasResponses ? Math.min(100, Math.max(35, analytics.responseRate)) : 10,
      },
      {
        id: 'stage-action',
        label: '관심 학생 상담 · 반배정 시뮬레이션',
        sublabel: `관찰 ${analytics.attentionStudents.length}명`,
        leftPct: 58,
        widthPct: 39,
        row: 2,
        bgClass: 'bg-violet-50/95 hover:bg-violet-100/80 border border-violet-200/70',
        barClass: 'bg-violet-500',
        textClass: 'text-violet-950',
        targetTab: 'placement',
        tooltipTitle: '4~5단계 · 개별 상담 및 반배정',
        tooltipStatus:
          conflictCount > 0 ? `갈등 분리 ${conflictCount}쌍` : '반배정 시뮬레이션 가능',
        tooltipDetail: `관심 필요 ${analytics.attentionStudents.length}명 · 상담 메모 ${memoCount}건 작성됨 · 교육심리학 기반 분반 지원`,
        tooltipMeta: '클릭하여 반배정 시뮬레이션 열기',
        progressPct:
          students.length > 0
            ? Math.min(
                100,
                Math.round(
                  ((reviewedIds.size + memoCount) /
                    Math.max(1, reviewQueue.length + Math.min(5, students.length))) *
                    100
                )
              )
            : 0,
      },
    ],
    [
      analytics,
      students.length,
      survey.joinCode,
      clusterCount,
      hasResponses,
      mutualPairs,
      avgBelonging,
      conflictCount,
      memoCount,
      reviewedIds.size,
      reviewQueue.length,
    ]
  );

  const moduleChips: ModuleChip[] = useMemo(
    () => [
      {
        id: 'mod-report',
        label: '소시오메트리 리포트',
        metricText: `${avgBelonging}점`,
        dotColor: 'bg-emerald-500',
        icon: <FileText className="w-3.5 h-3.5 text-zinc-700" />,
        targetTab: 'report',
        tooltipTitle: '자동 소시오메트리 요약 리포트',
        tooltipDesc: `소속감(${avgBelonging}점)·영향력·고립 위험(${isolatedCount}명) 지표를 자동 산출합니다.`,
        progressPct: hasResponses ? 100 : 15,
        progressBarColor: 'bg-emerald-400',
      },
      {
        id: 'mod-sociogram',
        label: '교우관계망',
        metricText: `${mutualPairs}쌍`,
        dotColor: 'bg-blue-500',
        icon: <Network className="w-3.5 h-3.5 text-zinc-700" />,
        targetTab: 'sociogram',
        tooltipTitle: '인터랙티브 소시오그램 그래프',
        tooltipDesc: `상호 연결 ${mutualPairs}쌍과 교우 그룹 ${clusterCount}개의 연결 강도를 탐색합니다.`,
        progressPct: hasResponses ? Math.min(100, analytics.reciprocityRate + 25) : 10,
        progressBarColor: 'bg-sky-400',
      },
      {
        id: 'mod-heatmap',
        label: '친밀도 히트맵',
        metricText: `${analytics.closenessSummary.totalRatingsCount}건`,
        dotColor: 'bg-amber-500',
        icon: <Grid3X3 className="w-3.5 h-3.5 text-zinc-700" />,
        targetTab: 'heatmap',
        tooltipTitle: '5단계(+2 ~ -2) 교차 친밀도 행렬',
        tooltipDesc: `전체 학생 간 ${analytics.closenessSummary.totalRatingsCount}건의 친밀도 평가와 갈등 쌍(${conflictCount}건)을 한눈에 봅니다.`,
        progressPct: analytics.responseRate,
        progressBarColor: 'bg-amber-400',
      },
      {
        id: 'mod-placement',
        label: '반배정 시뮬레이션',
        metricText: conflictCount > 0 ? `분리 ${conflictCount}` : '준비됨',
        dotColor: 'bg-violet-500',
        icon: <Split className="w-3.5 h-3.5 text-zinc-700" />,
        targetTab: 'placement',
        tooltipTitle: '교육심리학 기반 반배정 엔진',
        tooltipDesc: `갈등 분리(${conflictCount}쌍), 상호 지지 친구 보장, 성비·영향력 균형을 자동 최적화합니다.`,
        progressPct: hasResponses ? 92 : 20,
        progressBarColor: 'bg-violet-400',
      },
      {
        id: 'mod-analytics',
        label: '개별 응답 · 메모',
        metricText: `메모 ${memoCount}`,
        dotColor: 'bg-rose-500',
        icon: <BarChart3 className="w-3.5 h-3.5 text-zinc-700" />,
        targetTab: 'analytics',
        tooltipTitle: '학생별 응답 원문 및 상담 메모',
        tooltipDesc: `현재 ${memoCount}/${students.length}명의 교사 관찰 메모가 기록되어 있습니다.`,
        progressPct:
          students.length > 0 ? Math.max(12, Math.round((memoCount / students.length) * 100)) : 0,
        progressBarColor: 'bg-rose-400',
      },
      {
        id: 'mod-roster',
        label: '학생 명단 · 시트',
        metricText: `${students.length}명`,
        dotColor: 'bg-zinc-600',
        icon: <Table2 className="w-3.5 h-3.5 text-zinc-700" />,
        targetTab: 'roster',
        tooltipTitle: '구글 시트 호환 명단 및 개인 코드',
        tooltipDesc: `등록된 ${students.length}명 중 ${analytics.respondedCount}명이 응답을 완료했습니다.`,
        progressPct: analytics.responseRate,
        progressBarColor: 'bg-lime-400',
      },
    ],
    [
      avgBelonging,
      isolatedCount,
      hasResponses,
      mutualPairs,
      clusterCount,
      analytics.reciprocityRate,
      analytics.closenessSummary.totalRatingsCount,
      analytics.responseRate,
      analytics.respondedCount,
      conflictCount,
      memoCount,
      students.length,
    ]
  );

  // Brief prose copy dynamically synthesized from real class metrics
  const briefingSummary = useMemo(() => {
    if (students.length === 0) {
      return `${survey.className} 조사가 생성되었습니다. 먼저 학생 명단을 등록하고 학생 입장 창을 공유하면, 실시간 소시오메트리 브리핑과 반배정 시뮬레이션이 자동으로 활성화됩니다.`;
    }
    if (!hasResponses) {
      return `${survey.className}에 ${students.length}명의 학생 명단이 준비되었습니다. 학생 입장 창(학급 코드 ${survey.joinCode})을 공유해 응답을 수집하면 소속감 지수와 교우관계망이 즉시 계산됩니다.`;
    }
    const attentionPhrase =
      analytics.attentionStudents.length > 0
        ? `관찰이 필요한 관심·갈등 대상 ${analytics.attentionStudents.length}명이 감지되어 우측 대기열에서 바로 검토할 수 있습니다.`
        : `현재 고위험 고립 학생 없이 전반적으로 안정적인 교우 관계가 형성되어 있습니다.`;
    return `${survey.className}은 ${students.length}명 중 ${analytics.respondedCount}명(${analytics.responseRate}%)이 응답을 마쳤으며, 학급 평균 소속감은 ${avgBelonging}점, 상호 연결은 ${mutualPairs}쌍입니다. ${attentionPhrase}`;
  }, [
    students.length,
    survey.className,
    survey.joinCode,
    hasResponses,
    analytics.respondedCount,
    analytics.responseRate,
    analytics.attentionStudents.length,
    avgBelonging,
    mutualPairs,
  ]);

  const avatarStackStudents = useMemo(() => {
    const priority =
      analytics.attentionStudents.length > 0
        ? analytics.attentionStudents.map((m) => m.student)
        : students;
    return priority.slice(0, 4);
  }, [analytics.attentionStudents, students]);

  return (
    <div className="space-y-4">
      {/* ROW 1: Briefing Card (66% / 8 cols) + Pending Review Queue (34% / 4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left: AI / Sociometry Briefing Card */}
        <motion.section
          custom={0.04}
          initial="hidden"
          animate={introReady ? 'visible' : 'hidden'}
          variants={cardVariants}
          className="xl:col-span-8 bg-white rounded-[22px] border border-black/[0.05] shadow-[0_12px_32px_-12px_rgba(0,0,0,0.06)] p-6 sm:p-7 flex flex-col justify-between gap-6"
        >
          {/* Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {/* Orange Mesh Circular Orb Avatar */}
              <div
                className="w-10 h-10 rounded-full shrink-0 shadow-[0_6px_16px_-4px_rgba(234,88,12,0.45)] flex items-center justify-center"
                style={{
                  background:
                    'radial-gradient(circle at 30% 25%, #FDE68A 0%, #FB923C 42%, #EA580C 85%, #C2410C 100%)',
                }}
                aria-hidden="true"
              >
                <Sparkles className="w-4 h-4 text-white/95" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-[15px] font-bold text-zinc-900 tracking-tight">
                    7942 학급 브리핑
                  </h2>
                  <span className="text-xs text-zinc-400">·</span>
                  <span className="text-xs font-medium text-zinc-500 tabular-nums">
                    응답 {analytics.respondedCount}/{students.length}명
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {survey.className} · {survey.title}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onTriggerSearchPrompt('')}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#F5F6F8] hover:bg-zinc-200/80 border border-black/[0.06] text-xs font-semibold text-zinc-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-orange-600" />
              7942에게 질문하기
            </button>
          </div>

          {/* Center Core Summary Prose (18px~20px, line-height 1.48) */}
          <p className="text-[18px] sm:text-[20px] font-medium text-zinc-800 leading-[1.48] tracking-[-0.015em] max-w-3xl">
            {briefingSummary}
          </p>

          {/* Bottom Quick Prompt Chips + Full Brief Link */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onTriggerSearchPrompt('고립·관심 위험 학생 요약')}
                className="inline-flex items-center gap-2 h-8.5 px-3.5 rounded-full bg-[#F6F7F9] hover:bg-zinc-200/70 border border-black/[0.05] text-xs font-medium text-zinc-700 hover:text-zinc-950 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                고립·관심 학생 요약
              </button>
              <button
                type="button"
                onClick={() => onTriggerSearchPrompt('불편·갈등 지명 쌍 확인')}
                className="inline-flex items-center gap-2 h-8.5 px-3.5 rounded-full bg-[#F6F7F9] hover:bg-zinc-200/70 border border-black/[0.05] text-xs font-medium text-zinc-700 hover:text-zinc-950 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                불편·갈등 쌍 확인
              </button>
              <button
                type="button"
                onClick={() => onTriggerSearchPrompt('반배정 시 우선 고려할 조합')}
                className="inline-flex items-center gap-2 h-8.5 px-3.5 rounded-full bg-[#F6F7F9] hover:bg-zinc-200/70 border border-black/[0.05] text-xs font-medium text-zinc-700 hover:text-zinc-950 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="w-2 h-2 rounded-full bg-violet-500 shrink-0" />
                반배정 추천 조합
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab(hasResponses ? 'report' : 'roster')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-800 hover:text-violet-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              {hasResponses ? '전체 리포트 보기' : '학생 명단 등록하기'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.section>

        {/* Right: Pending Review Queue Card (34% / 4 cols) */}
        <motion.section
          custom={0.11}
          initial="hidden"
          animate={introReady ? 'visible' : 'hidden'}
          variants={cardVariants}
          className="xl:col-span-4 bg-white rounded-[22px] border border-black/[0.05] shadow-[0_12px_32px_-12px_rgba(0,0,0,0.06)] p-5 sm:p-6 flex flex-col justify-between gap-4"
        >
          {/* Header with Lavender Count Badge */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-zinc-900 tracking-tight">확인 대기</h2>
              <motion.span
                key={pendingItems.length}
                initial={{ scale: 0.8, opacity: 0.5 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.22, ease: EASE_SPRING }}
                className="inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full bg-violet-100 text-violet-700 text-xs font-bold tabular-nums"
              >
                {pendingItems.length}
              </motion.span>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              전체 보기
            </button>
          </div>

          {/* Active Pending Item Card with Smooth Queue Transition */}
          <div className="flex-1 flex flex-col justify-center">
            <AnimatePresence mode="wait">
              {currentQueueItem ? (
                <motion.div
                  key={currentQueueItem.id}
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.96 }}
                  transition={{ duration: 0.26, ease: EASE_SPRING }}
                  className="p-4 rounded-[18px] bg-[#F7F8FA] border border-black/[0.04] space-y-3.5"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                      {currentQueueItem.priorityTone === 'rose' ? (
                        <ShieldAlert className="w-4.5 h-4.5" />
                      ) : (
                        <AlertTriangle className="w-4.5 h-4.5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-zinc-900 truncate">
                        {currentQueueItem.title}
                      </p>
                      <p className="text-xs text-zinc-500 mt-0.5 truncate">
                        {currentQueueItem.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-semibold text-violet-700 bg-violet-100/80 px-2.5 py-1 rounded-full">
                      <Sparkles className="w-3 h-3" />
                      {currentQueueItem.priorityLabel}
                    </span>
                    <span className="text-zinc-500 font-mono tabular-nums">
                      소속감 {currentQueueItem.metrics.belongingScore}점
                    </span>
                  </div>

                  {/* 2-Column Action Buttons: Black Approve + Soft Gray Review */}
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onApproveItem(currentQueueItem.id)}
                      className="h-9.5 px-3 rounded-xl bg-[#18181B] hover:bg-zinc-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      확인 완료
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenReviewDrawer(currentQueueItem)}
                      className="h-9.5 px-3 rounded-xl bg-white hover:bg-zinc-100 border border-black/[0.08] text-zinc-800 text-xs font-semibold inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      상세 검토
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="queue-empty"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, ease: EASE_SPRING }}
                  className="p-5 rounded-[18px] bg-[#F7F8FA] border border-black/[0.04] text-center space-y-2.5"
                >
                  <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-zinc-900">
                      {reviewQueue.length > 0
                        ? '모든 관심 안건을 확인했습니다'
                        : hasResponses
                        ? '긴급 확인 대상이 없습니다'
                        : '응답을 기다리고 있습니다'}
                    </p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {reviewQueue.length > 0
                        ? `총 ${reviewQueue.length}건 검토 완료`
                        : hasResponses
                        ? '학급 관계가 안정적으로 유지되고 있습니다.'
                        : '학생 입장 창을 공유해 조사를 시작하세요.'}
                    </p>
                  </div>
                  {reviewQueue.length > 0 ? (
                    <button
                      type="button"
                      onClick={onResetReviewed}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-zinc-900 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      대기 목록 다시 보기
                    </button>
                  ) : !hasResponses ? (
                    <button
                      type="button"
                      onClick={onOpenShareModal}
                      className="inline-flex items-center gap-1.5 h-8.5 px-3.5 rounded-xl bg-[#18181B] text-white text-xs font-semibold hover:bg-zinc-800 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      학생 입장 창 공유
                    </button>
                  ) : null}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom Queued Preview Strip */}
          <div className="pt-1 border-t border-zinc-100 flex items-center justify-between gap-2 text-xs text-zinc-500">
            {remainingCount > 0 ? (
              <>
                <span className="truncate">
                  다음 대기:{' '}
                  <strong className="font-semibold text-zinc-700">
                    {pendingItems[1]?.title}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => onOpenReviewDrawer(pendingItems[1])}
                  className="font-semibold text-violet-700 hover:text-violet-900 tabular-nums whitespace-nowrap shrink-0 cursor-pointer"
                >
                  +{remainingCount}건 더보기
                </button>
              </>
            ) : (
              <>
                <span>추가 대기 안건 없음</span>
                <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                  {reviewedIds.size}/{reviewQueue.length} 완료
                </span>
              </>
            )}
          </div>
        </motion.section>
      </div>

      {/* ROW 2: Green Mesh KPI (25%) + Orange Mesh KPI (25%) + Horizontal Timeline (50%) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4 items-stretch">
        {/* Card 2A: Signature Green Mesh Gradient KPI (Dot Matrix) */}
        <motion.section
          custom={0.18}
          initial="hidden"
          animate={introReady ? 'visible' : 'hidden'}
          variants={cardVariants}
          className="xl:col-span-3 rounded-[22px] p-5 sm:p-6 text-white flex flex-col justify-between min-h-[238px] relative overflow-hidden shadow-[0_18px_36px_-14px_rgba(22,163,74,0.42)] group"
          style={{
            background:
              'radial-gradient(120% 110% at 15% 10%, #BEF264 0%, #84CC16 26%, #22C55E 64%, #16A34A 100%)',
          }}
        >
          <div className="flex items-start justify-between gap-2 relative z-10">
            <div>
              <p className="text-[13px] font-semibold text-white/95">학급 소속감</p>
              <p className="text-xs text-white/75 mt-0.5 tabular-nums">
                응답률 {analytics.responseRate}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('report')}
              aria-label="소시오메트리 리포트 자세히 보기"
              className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-xs inline-flex items-center justify-center text-white transition-transform duration-200 group-hover:scale-105 cursor-pointer shrink-0"
            >
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <div className="my-4 relative z-10">
            <DotMatrixNumber
              value={hasResponses ? avgBelonging : analytics.responseRate}
              suffix={hasResponses ? '점' : '%'}
              animateDelayMs={320}
              ariaLabel={`학급 소속감 ${hasResponses ? avgBelonging : analytics.responseRate}`}
            />
            <p className="text-xs text-white/85 font-medium mt-2 tabular-nums">
              {hasResponses
                ? `안정 소속 ${analytics.sociometryReport.highBelongingStudents.length}명 · 밀도 ${analytics.sociometryReport.networkDensity}%`
                : '설문 응답 후 자동 계산'}
            </p>
          </div>

          <div className="relative z-10">
            <EqualizerBars bars={greenBars} />
          </div>
        </motion.section>

        {/* Card 2B: Signature Orange Mesh Gradient KPI (Dot Matrix) */}
        <motion.section
          custom={0.25}
          initial="hidden"
          animate={introReady ? 'visible' : 'hidden'}
          variants={cardVariants}
          className="xl:col-span-3 rounded-[22px] p-5 sm:p-6 text-white flex flex-col justify-between min-h-[238px] relative overflow-hidden shadow-[0_18px_36px_-14px_rgba(234,88,12,0.42)] group"
          style={{
            background:
              'radial-gradient(120% 110% at 15% 10%, #FDE68A 0%, #FDBA74 28%, #F97316 64%, #EA580C 100%)',
          }}
        >
          <div className="flex items-start justify-between gap-2 relative z-10">
            <div>
              <p className="text-[13px] font-semibold text-white/95">상호 친구 연결</p>
              <p className="text-xs text-white/75 mt-0.5 tabular-nums">
                호혜율 {analytics.reciprocityRate}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('sociogram')}
              aria-label="교우관계망 자세히 보기"
              className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-xs inline-flex items-center justify-center text-white transition-transform duration-200 group-hover:scale-105 cursor-pointer shrink-0"
            >
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <div className="my-4 relative z-10">
            <DotMatrixNumber
              value={mutualPairs}
              suffix="쌍"
              animateDelayMs={420}
              ariaLabel={`상호 친구 연결 ${mutualPairs}쌍`}
            />
            <p className="text-xs text-white/85 font-medium mt-2 tabular-nums">
              단짝(+2) {analytics.closenessSummary.bestMutualPairs.length}쌍 · 그룹 {clusterCount}
              개
            </p>
          </div>

          <div className="relative z-10">
            <EqualizerBars bars={orangeBars} />
          </div>
        </motion.section>

        {/* Card 2C: Horizontal Workflow Timeline Card (50% / 6 cols) with Dark Floating Tooltips */}
        <motion.section
          custom={0.32}
          initial="hidden"
          animate={introReady ? 'visible' : 'hidden'}
          variants={cardVariants}
          className="md:col-span-2 xl:col-span-6 bg-white rounded-[22px] border border-black/[0.05] shadow-[0_12px_32px_-12px_rgba(0,0,0,0.06)] p-5 sm:p-6 flex flex-col justify-between gap-4"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-zinc-900 tracking-tight">
                학급 조사 운영 타임라인
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                각 단계 블록에 마우스를 올리면 상세 진행 현황이 표시됩니다
              </p>
            </div>
            <span className="text-xs font-medium text-zinc-500 tabular-nums whitespace-nowrap">
              {survey.status === 'open' ? '응답 접수 중' : '조사 마감'}
            </span>
          </div>

          {/* Horizontal Timeline Track */}
          <div className="relative pt-7 pb-1">
            {/* Step Ticks */}
            <div className="grid grid-cols-5 text-[11px] font-medium text-zinc-400 mb-3 select-none">
              <span>1. 명단</span>
              <span className="text-center">2. 배부</span>
              <span className="text-center">3. 분석</span>
              <span className="text-center">4. 상담</span>
              <span className="text-right">5. 반배정</span>
            </div>

            {/* Gridlines & Live Fluorescent Lime Current Progress Line */}
            <div className="relative h-[126px] rounded-2xl bg-[#FAFAFB] border border-zinc-100 px-2 py-2.5">
              {/* Vertical Subtle Gridlines */}
              <div
                className="absolute inset-0 grid grid-cols-4 pointer-events-none"
                aria-hidden="true"
              >
                <div className="border-r border-dashed border-zinc-200/70" />
                <div className="border-r border-dashed border-zinc-200/70" />
                <div className="border-r border-dashed border-zinc-200/70" />
                <div />
              </div>

              {/* Fluorescent Lime Current Marker Line + Pill */}
              <div
                className="absolute top-0 bottom-0 z-20 pointer-events-none transition-all duration-500"
                style={{ left: `${workflowProgressPct}%` }}
              >
                <div className="absolute -top-6 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#BEF264] text-zinc-900 text-[10.5px] font-bold whitespace-nowrap shadow-xs tabular-nums">
                  Now · {workflowStageLabel}
                </div>
                <div className="w-[2px] h-full bg-[#84CC16] -translate-x-1/2 opacity-85" />
              </div>

              {/* 3 Pastel Schedule Blocks */}
              {timelineBlocks.map((block) => {
                const isHovered = hoveredTimelineId === block.id;
                const topOffsets = [10, 48, 86];
                return (
                  <div
                    key={block.id}
                    className="absolute h-[30px] z-10"
                    style={{
                      left: `${block.leftPct}%`,
                      width: `${block.widthPct}%`,
                      top: `${topOffsets[block.row]}px`,
                    }}
                    onMouseEnter={() => setHoveredTimelineId(block.id)}
                    onMouseLeave={() => setHoveredTimelineId(null)}
                  >
                    <button
                      type="button"
                      onClick={() => onNavigateTab(block.targetTab)}
                      className={`w-full h-full px-2.5 rounded-xl flex items-center justify-between gap-1.5 text-left transition-all duration-150 cursor-pointer overflow-hidden ${block.bgClass}`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-1.5 h-3.5 rounded-full shrink-0 ${block.barClass}`}
                        />
                        <span className={`text-[11.5px] font-semibold truncate ${block.textClass}`}>
                          {block.label}
                        </span>
                      </span>
                      <span className="hidden sm:inline text-[10.5px] font-mono text-zinc-500 tabular-nums shrink-0">
                        {block.sublabel}
                      </span>
                    </button>

                    {/* Dark Floating Hover Tooltip (#18181B) */}
                    <AnimatePresence>
                      {isHovered && (
                        <motion.div
                          initial={{ opacity: 0, y: 6, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 4, scale: 0.96 }}
                          transition={{ duration: 0.16, ease: EASE_SPRING }}
                          className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 w-64 bg-[#18181B] text-white rounded-2xl p-3.5 shadow-[0_18px_36px_-10px_rgba(0,0,0,0.45)] border border-white/10 z-40"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-white truncate">
                              {block.tooltipTitle}
                            </p>
                            <span className="text-[10.5px] font-semibold text-lime-300 whitespace-nowrap shrink-0 tabular-nums">
                              {block.tooltipStatus}
                            </span>
                          </div>
                          <p className="text-[11.5px] text-zinc-300 leading-relaxed mt-1.5">
                            {block.tooltipDetail}
                          </p>
                          <div className="mt-2.5 h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-lime-400"
                              style={{ width: `${Math.max(8, block.progressPct)}%` }}
                            />
                          </div>
                          <p className="text-[10.5px] text-zinc-400 mt-2">{block.tooltipMeta}</p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Next-Step Summary & Overlapping Student Initial Stack */}
          <div className="pt-2 border-t border-zinc-100 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xs font-semibold text-zinc-900 whitespace-nowrap">
                다음 권장
              </span>
              <span className="text-xs text-zinc-500 truncate">
                {pendingItems.length > 0
                  ? `${pendingItems[0].title} 상세 검토 및 상담 메모 작성`
                  : hasResponses
                  ? '교육심리학 기반 차기 학년도 반배정 시뮬레이션'
                  : '학생 명단 확인 후 입장 창 공유하기'}
              </span>
            </div>

            {avatarStackStudents.length > 0 && (
              <div className="flex items-center -space-x-2 shrink-0">
                {avatarStackStudents.map((s, idx) => {
                  const bgColors = [
                    'bg-zinc-900 text-white',
                    'bg-violet-600 text-white',
                    'bg-emerald-600 text-white',
                    'bg-orange-500 text-white',
                  ];
                  return (
                    <span
                      key={s.id}
                      title={`${s.number}번 ${s.name}`}
                      className={`w-7 h-7 rounded-full border-2 border-white text-[10.5px] font-bold inline-flex items-center justify-center ${
                        bgColors[idx % bgColors.length]
                      }`}
                    >
                      {s.name.slice(0, 1)}
                    </span>
                  );
                })}
                {students.length > avatarStackStudents.length && (
                  <span className="w-7 h-7 rounded-full border-2 border-white bg-zinc-100 text-zinc-600 text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                    +{students.length - avatarStackStudents.length}
                  </span>
                )}
              </div>
            )}
          </div>
        </motion.section>
      </div>

      {/* ROW 3: Bottom Module Status Strip ("7942 분석 모듈") with Dark Floating Progress Tooltips */}
      <motion.section
        custom={0.38}
        initial="hidden"
        animate={introReady ? 'visible' : 'hidden'}
        variants={cardVariants}
        className="bg-white rounded-[22px] border border-black/[0.05] shadow-[0_12px_32px_-12px_rgba(0,0,0,0.06)] px-5 py-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5"
      >
        <div className="flex items-center gap-2.5 shrink-0">
          <h2 className="text-[14px] font-bold text-zinc-900 tracking-tight whitespace-nowrap">
            7942 분석 모듈
          </h2>
          <span className="text-xs text-zinc-400">·</span>
          <span className="text-xs text-zinc-500 whitespace-nowrap tabular-nums">
            6개 워크스페이스 연동
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {moduleChips.map((chip) => {
            const isHovered = hoveredModuleId === chip.id;
            return (
              <div
                key={chip.id}
                className="relative"
                onMouseEnter={() => setHoveredModuleId(chip.id)}
                onMouseLeave={() => setHoveredModuleId(null)}
              >
                <button
                  type="button"
                  onClick={() => onNavigateTab(chip.targetTab)}
                  className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full bg-[#F6F7F9] hover:bg-zinc-900 hover:text-white border border-black/[0.05] text-xs font-medium text-zinc-800 transition-colors cursor-pointer group whitespace-nowrap"
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${chip.dotColor}`} />
                  <span>{chip.label}</span>
                  <span className="font-mono text-[11px] text-zinc-500 group-hover:text-zinc-300 tabular-nums">
                    {chip.metricText}
                  </span>
                </button>

                {/* Dark Floating Hover Popover (#18181B) */}
                <AnimatePresence>
                  {isHovered && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.96 }}
                      transition={{ duration: 0.16, ease: EASE_SPRING }}
                      className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 w-60 bg-[#18181B] text-white rounded-2xl p-3.5 shadow-[0_18px_36px_-10px_rgba(0,0,0,0.45)] border border-white/10 z-40"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-white truncate">{chip.tooltipTitle}</p>
                        <span className="text-[11px] font-mono text-zinc-300 tabular-nums shrink-0">
                          {chip.progressPct}%
                        </span>
                      </div>
                      <p className="text-[11.5px] text-zinc-300 leading-relaxed mt-1">
                        {chip.tooltipDesc}
                      </p>
                      <div className="mt-2.5 h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(8, chip.progressPct)}%` }}
                          transition={{ duration: 0.35, ease: EASE_SPRING }}
                          className={`h-full rounded-full ${chip.progressBarColor}`}
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </motion.section>
    </div>
  );
};
