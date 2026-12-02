import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  HeartHandshake,
  ShieldAlert,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { Student, StudentMetrics } from '../../types';

export interface ReviewQueueItem {
  id: string;
  studentId: string;
  title: string;
  subtitle: string;
  categoryLabel: string;
  priorityLabel: string;
  priorityTone: 'rose' | 'amber' | 'violet';
  metrics: StudentMetrics;
  reasons: string[];
  recommendedNames: string[];
}

interface ReviewDrawerProps {
  item: ReviewQueueItem | null;
  classAvgBelonging: number;
  studentsById: Record<string, Student>;
  onClose: () => void;
  onApprove: (itemId: string) => void;
  onInspectStudent: (studentId: string) => void;
}

const EASE_SPRING = [0.16, 1, 0.3, 1] as const;

export const ReviewDrawer: React.FC<ReviewDrawerProps> = ({
  item,
  classAvgBelonging,
  studentsById,
  onClose,
  onApprove,
  onInspectStudent,
}) => {
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  const belongingDelta = item
    ? Math.round(item.metrics.belongingScore - classAvgBelonging)
    : 0;

  const breakdownBars = item
    ? [
        {
          label: '학급 소속감 지수',
          value: item.metrics.belongingScore,
          color: item.metrics.belongingScore >= 55 ? 'bg-emerald-500' : 'bg-amber-500',
          detail: `${item.metrics.belongingScore} / 100`,
        },
        {
          label: '긍정 영향력 지수',
          value: item.metrics.influenceScore,
          color: 'bg-blue-500',
          detail: `${item.metrics.influenceScore} / 100`,
        },
        {
          label: '관계 가교 지수',
          value: item.metrics.bridgeScore,
          color: 'bg-violet-500',
          detail: `${item.metrics.bridgeScore} / 100`,
        },
        {
          label: '긍정 수용 비율',
          value:
            item.metrics.positiveIn + item.metrics.negativeIn > 0
              ? Math.round(
                  (item.metrics.positiveIn /
                    (item.metrics.positiveIn + item.metrics.negativeIn)) *
                    100
                )
              : 0,
          color: item.metrics.negativeIn > 0 ? 'bg-rose-500' : 'bg-emerald-500',
          detail: `긍정 ${item.metrics.positiveIn} · 불편 ${item.metrics.negativeIn}`,
        },
      ]
    : [];

  return (
    <AnimatePresence>
      {item && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-drawer-title"
        >
          {/* Dimmed Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-zinc-950/28 backdrop-blur-[2px]"
          />

          {/* Floating Inset Rounded Drawer */}
          <motion.aside
            initial={{ x: '105%', opacity: 0.7 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '105%', opacity: 0.6 }}
            transition={{ duration: 0.34, ease: EASE_SPRING }}
            className="relative z-10 m-3 sm:m-4 w-[calc(100%-1.5rem)] max-w-[440px] bg-white rounded-[24px] border border-black/[0.06] shadow-[0_28px_60px_-16px_rgba(15,23,42,0.28)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 pt-5 pb-4 border-b border-zinc-100 flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0 mt-0.5">
                  {item.priorityTone === 'rose' ? (
                    <ShieldAlert className="w-5 h-5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-violet-700">{item.categoryLabel}</p>
                  <h2
                    id="review-drawer-title"
                    className="text-lg font-bold text-zinc-900 tracking-tight truncate mt-0.5"
                  >
                    {item.title}
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">{item.subtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="검토 패널 닫기"
                className="w-9 h-9 rounded-full inline-flex items-center justify-center text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* Hero Metric Summary */}
              <div className="p-4 rounded-[18px] bg-[#F6F7F9] border border-black/[0.04] flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-zinc-500">소속감 종합 점수</p>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-3xl font-bold tracking-tight text-zinc-900 tabular-nums">
                      {item.metrics.belongingScore}
                    </span>
                    <span className="text-sm font-medium text-zinc-400">/ 100점</span>
                  </div>
                </div>
                <div className="text-right space-y-1.5">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums ${
                      belongingDelta < 0
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    학급 평균 대비 {belongingDelta >= 0 ? `+${belongingDelta}` : belongingDelta}점
                  </span>
                  <p className="text-[11px] text-zinc-500 tabular-nums">
                    상호 친구 {item.metrics.mutualIds.length}명 · 단짝{' '}
                    {item.metrics.bestFriendPairIds.length}명
                  </p>
                </div>
              </div>

              {/* 3-Point Analysis Evidence Checklist */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                  <Sparkles className="w-3.5 h-3.5 text-violet-600" />
                  소시오메트리 분석 근거
                </div>
                <ul className="space-y-2">
                  {item.reasons.map((reason, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-[13px] text-zinc-700 leading-relaxed"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Metric Breakdown Progress Bars */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-zinc-800">세부 지표 구성</p>
                <div className="space-y-3">
                  {breakdownBars.map((bar) => (
                    <div key={bar.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-700">{bar.label}</span>
                        <span className="font-mono text-zinc-500 tabular-nums">{bar.detail}</span>
                      </div>
                      <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(4, Math.min(100, bar.value))}%` }}
                          transition={{ duration: 0.55, ease: EASE_SPRING }}
                          className={`h-full rounded-full ${bar.color}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommended Peer Partners */}
              {item.recommendedNames.length > 0 && (
                <div className="p-4 rounded-[18px] bg-violet-50/70 border border-violet-200/60 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-900">
                    <HeartHandshake className="w-4 h-4 text-violet-700" />
                    추천 모둠 · 짝 파트너
                  </div>
                  <p className="text-xs text-violet-800/90 leading-relaxed">
                    긍정 성향과 가교 역할을 고려해 함께 활동하면 좋은 학급 친구:{' '}
                    <strong className="font-semibold text-violet-950">
                      {item.recommendedNames.join(', ')}
                    </strong>
                  </p>
                </div>
              )}

              {/* Teacher Note Preview & Deep Link */}
              <div className="pt-1 flex items-center justify-between gap-3 text-xs">
                <span className="text-zinc-500 truncate">
                  {studentsById[item.studentId]?.memo
                    ? `상담 메모: "${studentsById[item.studentId].memo}"`
                    : '아직 작성된 교사 상담 메모가 없습니다.'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const sid = item.studentId;
                    onClose();
                    onInspectStudent(sid);
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-zinc-900 hover:text-violet-700 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  응답 원문 보기
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Sticky Bottom Action Bar */}
            <div className="px-6 py-4 border-t border-zinc-100 bg-white flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-4 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-sm font-semibold transition-colors cursor-pointer"
              >
                닫기
              </button>
              <button
                type="button"
                onClick={() => {
                  onApprove(item.id);
                  onClose();
                }}
                className="flex-1 h-11 px-4 rounded-xl bg-[#18181B] hover:bg-zinc-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Check className="w-4 h-4" />
                확인 완료 처리
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

export const UserCheckIconTiny: React.FC = () => <UserCheck className="w-4 h-4" />;
