import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { ClassAnalytics, Student, StudentMetrics } from '../../types';

export interface SearchPresetResult {
  id: string;
  query: string;
  summary: string;
  items: Array<{
    id: string;
    title: string;
    subtitle: string;
    statusLabel: string;
    statusTone: 'emerald' | 'amber' | 'rose' | 'violet' | 'slate';
    studentId?: string;
  }>;
  ctaLabel: string;
  targetTab: 'report' | 'sociogram' | 'heatmap' | 'placement' | 'analytics' | 'roster';
}

interface BentoSearchBarProps {
  classNameLabel: string;
  students: Student[];
  analytics: ClassAnalytics;
  externalTriggerQuery?: string | null;
  onConsumeExternalTrigger?: () => void;
  onNavigateTab: (
    tab: 'bento' | 'report' | 'sociogram' | 'heatmap' | 'placement' | 'analytics' | 'roster'
  ) => void;
  onInspectStudent: (studentId: string) => void;
}

const EASE_SPRING = [0.16, 1, 0.3, 1] as const;

const TONE_CLASS: Record<SearchPresetResult['items'][number]['statusTone'], string> = {
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
  amber: 'bg-amber-50 text-amber-800 border-amber-200/70',
  rose: 'bg-rose-50 text-rose-700 border-rose-200/70',
  violet: 'bg-violet-50 text-violet-700 border-violet-200/70',
  slate: 'bg-zinc-100 text-zinc-700 border-zinc-200/80',
};

export const BentoSearchBar: React.FC<BentoSearchBarProps> = ({
  classNameLabel,
  students,
  analytics,
  externalTriggerQuery,
  onConsumeExternalTrigger,
  onNavigateTab,
  onInspectStudent,
}) => {
  const [open, setOpen] = useState(false);
  const [queryText, setQueryText] = useState('');
  const [activeResult, setActiveResult] = useState<SearchPresetResult | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const studentNameMap = useMemo(() => {
    const map: Record<string, Student> = {};
    students.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [students]);

  const suggestedPrompts = useMemo(
    () => [
      {
        id: 'isolated',
        label: '고립·관심 위험 학생 요약',
        dotColor: 'bg-amber-500',
        countHint: `${analytics.attentionStudents.length}명`,
      },
      {
        id: 'conflicts',
        label: '불편·갈등 지명 쌍 확인',
        dotColor: 'bg-rose-500',
        countHint: `${analytics.closenessSummary.conflictPairs.length}쌍`,
      },
      {
        id: 'best_pairs',
        label: '단짝·핵심 영향력 학생 보기',
        dotColor: 'bg-emerald-500',
        countHint: `${analytics.closenessSummary.bestMutualPairs.length}쌍`,
      },
      {
        id: 'unresponded',
        label: '미응답 학생 명단 확인',
        dotColor: 'bg-violet-500',
        countHint: `${Math.max(0, analytics.totalStudents - analytics.respondedCount)}명`,
      },
    ],
    [analytics]
  );

  const buildResultForQuery = (raw: string): SearchPresetResult => {
    const q = raw.trim();
    const lower = q.toLowerCase();

    // 1. Direct student name match
    const matchedStudents = analytics.metricsList.filter(
      (m) =>
        m.student.name.toLowerCase().includes(lower) ||
        String(m.student.number) === lower ||
        m.student.studentCode.toLowerCase().includes(lower)
    );

    if (
      q.length > 0 &&
      matchedStudents.length > 0 &&
      !q.includes('고립') &&
      !q.includes('갈등') &&
      !q.includes('단짝') &&
      !q.includes('미응답') &&
      !q.includes('반배정')
    ) {
      return {
        id: `student-${q}`,
        query: q,
        summary: `'${q}' 검색 결과 ${matchedStudents.length}명의 소시오메트리 지표를 찾았습니다.`,
        items: matchedStudents.slice(0, 4).map((m: StudentMetrics) => ({
          id: m.student.id,
          title: `${m.student.number}번 ${m.student.name}`,
          subtitle: `소속감 ${m.belongingScore}점 · 상호 친구 ${m.mutualIds.length}명 · ${m.sociometricType}`,
          statusLabel: m.responded ? '응답 완료' : '미응답',
          statusTone: m.isolationRisk === '높음' ? 'rose' : m.responded ? 'emerald' : 'amber',
          studentId: m.student.id,
        })),
        ctaLabel: '학생 세부 분석 열기',
        targetTab: 'analytics',
      };
    }

    // 2. Conflict pairs query
    if (q.includes('갈등') || q.includes('불편') || q.includes('분리')) {
      const conflicts = analytics.closenessSummary.conflictPairs;
      return {
        id: 'conflicts',
        query: q,
        summary:
          conflicts.length > 0
            ? `${classNameLabel}에서 불편·갈등(-1/-2) 지명이 확인된 주요 관계 ${conflicts.length}쌍입니다.`
            : `${classNameLabel}에서는 현재 심각한 갈등(-2) 관계가 보고되지 않았습니다.`,
        items:
          conflicts.length > 0
            ? conflicts.slice(0, 4).map((p, i) => {
                const a = studentNameMap[p.aId];
                const b = studentNameMap[p.bId];
                return {
                  id: `${p.aId}-${p.bId}-${i}`,
                  title: `${a?.name || '학생'} ↔ ${b?.name || '학생'}`,
                  subtitle:
                    p.tags.length > 0
                      ? `주요 사유: ${p.tags.slice(0, 2).join(', ')}`
                      : `친밀도 점수 ${p.scoreAB} / ${p.scoreBA ?? '미평가'}`,
                  statusLabel: p.category === 'mutual_conflict' ? '상호 갈등' : '일방 불편',
                  statusTone: 'rose',
                  studentId: p.aId,
                };
              })
            : [
                {
                  id: 'no-conflict',
                  title: '감지된 갈등 쌍 없음',
                  subtitle: '친밀도 히트맵에서 전체 학생 간 점수를 세부 확인할 수 있습니다.',
                  statusLabel: '안정',
                  statusTone: 'emerald',
                },
              ],
        ctaLabel: '친밀도 히트맵에서 확인',
        targetTab: 'heatmap',
      };
    }

    // 3. Best pairs / Influencers
    if (q.includes('단짝') || q.includes('영향력') || q.includes('핵심') || q.includes('인기')) {
      const influencers = analytics.sociometryReport.topInfluencers;
      return {
        id: 'best_pairs',
        query: q,
        summary: `학급 내 긍정적 영향력이 높고 상호 유대가 탄탄한 핵심 학생 ${influencers.length}명입니다.`,
        items:
          influencers.length > 0
            ? influencers.slice(0, 4).map((m) => ({
                id: m.student.id,
                title: `${m.student.number}번 ${m.student.name}`,
                subtitle: `영향력 ${m.influenceScore}점 · 단짝 ${m.bestFriendPairIds.length}명 · 긍정 지명 ${m.positiveIn}회`,
                statusLabel: m.sociometricType,
                statusTone: 'emerald',
                studentId: m.student.id,
              }))
            : [
                {
                  id: 'no-inf',
                  title: '응답 데이터 대기 중',
                  subtitle: '학생 응답이 수집되면 핵심 영향력 학생이 자동 산출됩니다.',
                  statusLabel: '대기',
                  statusTone: 'slate',
                },
              ],
        ctaLabel: '교우관계망(소시오그램) 열기',
        targetTab: 'sociogram',
      };
    }

    // 4. Unresponded students
    if (q.includes('미응답') || q.includes('명단') || q.includes('코드')) {
      const pending = analytics.metricsList.filter((m) => !m.responded);
      return {
        id: 'unresponded',
        query: q,
        summary:
          pending.length > 0
            ? `전체 ${analytics.totalStudents}명 중 아직 제출하지 않은 학생이 ${pending.length}명 있습니다.`
            : `전체 ${analytics.totalStudents}명이 모두 설문 응답을 완료했습니다.`,
        items:
          pending.length > 0
            ? pending.slice(0, 4).map((m) => ({
                id: m.student.id,
                title: `${m.student.number}번 ${m.student.name}`,
                subtitle: `개인 코드 ${m.student.accessCode} · ${m.student.gender}학생`,
                statusLabel: '미응답',
                statusTone: 'amber',
                studentId: m.student.id,
              }))
            : [
                {
                  id: 'all-done',
                  title: '전원 응답 완료',
                  subtitle: '모든 학생이 응답을 마쳐 전체 지표 분석이 가능합니다.',
                  statusLabel: '100% 완료',
                  statusTone: 'emerald',
                },
              ],
        ctaLabel: '학생 명단 · 시트 관리로 이동',
        targetTab: 'roster',
      };
    }

    // 5. Class placement query
    if (q.includes('반배정') || q.includes('분반')) {
      const isolatedCount = analytics.sociometryReport.isolatedStudents.length;
      const conflictCount = analytics.closenessSummary.conflictPairs.length;
      return {
        id: 'placement',
        query: q,
        summary: `교육심리학 기반 반배정 시 분리 권장 갈등 쌍 ${conflictCount}건과 지지 친구 배정 대상 ${isolatedCount}명을 반영할 수 있습니다.`,
        items: [
          {
            id: 'p-1',
            title: '갈등 관계 자동 분리 제약',
            subtitle: `불편(-2/-1) 관계 ${conflictCount}쌍이 서로 다른 반에 배정되도록 가중치 적용`,
            statusLabel: conflictCount > 0 ? '분리 권장' : '충돌 없음',
            statusTone: conflictCount > 0 ? 'rose' : 'emerald',
          },
          {
            id: 'p-2',
            title: '고립·관심 학생 지지 친구 보장',
            subtitle: `관심 필요 학생 ${isolatedCount}명에게 긍정 상호 친구 최소 1명 동반 배정`,
            statusLabel: '적응 지원',
            statusTone: 'violet',
          },
          {
            id: 'p-3',
            title: '성비 · 영향력 균형 최적화',
            subtitle: `학급 평균 소속감 ${analytics.sociometryReport.classAvgBelonging}점 기준 균등 배분`,
            statusLabel: '시뮬레이션 가능',
            statusTone: 'emerald',
          },
        ],
        ctaLabel: '반배정 시뮬레이션 시작',
        targetTab: 'placement',
      };
    }

    // Default: Attention / Isolated students summary
    const attention = analytics.attentionStudents;
    return {
      id: 'isolated',
      query: q || '고립·관심 위험 학생 요약',
      summary:
        attention.length > 0
          ? `${classNameLabel}에서 우선 관찰이 필요한 학생 ${attention.length}명이 감지되었습니다.`
          : `${classNameLabel}의 모든 학생이 안정적인 교우 연결망을 유지하고 있습니다.`,
      items:
        attention.length > 0
          ? attention.slice(0, 4).map((m) => ({
              id: m.student.id,
              title: `${m.student.number}번 ${m.student.name}`,
              subtitle: `소속감 ${m.belongingScore}점 · 상호 친구 ${m.mutualIds.length}명 · 불편 지명 ${m.negativeIn}회`,
              statusLabel: m.sociometricType,
              statusTone: m.isolationRisk === '높음' ? 'rose' : 'amber',
              studentId: m.student.id,
            }))
          : [
              {
                id: 'safe-all',
                title: '고위험 고립 학생 없음',
                subtitle: `학급 평균 소속감 ${analytics.sociometryReport.classAvgBelonging}점, 상호 연결 ${analytics.mutualPairCount}쌍`,
                statusLabel: '안정',
                statusTone: 'emerald',
              },
            ],
      ctaLabel: '소시오메트리 전체 리포트 보기',
      targetTab: 'report',
    };
  };

  // Support external triggers (e.g., clicking "학급 질문하기" or quick chips on Briefing card)
  useEffect(() => {
    if (externalTriggerQuery === undefined || externalTriggerQuery === null) return;
    setOpen(true);
    if (externalTriggerQuery === '') {
      setQueryText('');
      setActiveResult(null);
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQueryText(externalTriggerQuery);
      setActiveResult(buildResultForQuery(externalTriggerQuery));
    }
    onConsumeExternalTrigger?.();
  }, [externalTriggerQuery]);

  // Global Cmd+K / Ctrl+K shortcut and outside click handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
        setTimeout(() => inputRef.current?.focus(), 20);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryText.trim()) return;
    setActiveResult(buildResultForQuery(queryText));
  };

  const handleSelectPrompt = (label: string) => {
    setQueryText(label);
    setActiveResult(buildResultForQuery(label));
  };

  const liveStudentMatches = useMemo(() => {
    const trimmed = queryText.trim().toLowerCase();
    if (!trimmed || activeResult) return [];
    return analytics.metricsList
      .filter(
        (m) =>
          m.student.name.toLowerCase().includes(trimmed) ||
          String(m.student.number) === trimmed
      )
      .slice(0, 4);
  }, [queryText, activeResult, analytics.metricsList]);

  return (
    <div ref={containerRef} className="relative w-full sm:w-[320px] lg:w-[360px]">
      <form
        onSubmit={handleSubmit}
        className={`flex items-center gap-2.5 h-11 px-3.5 rounded-full bg-white transition-all duration-200 ${
          open
            ? 'border border-violet-400 ring-4 ring-violet-500/15 shadow-[0_12px_32px_-10px_rgba(124,58,237,0.18)]'
            : 'border border-black/[0.06] shadow-[0_6px_20px_-8px_rgba(0,0,0,0.06)] hover:border-black/[0.12]'
        }`}
      >
        <Sparkles
          className={`w-4 h-4 shrink-0 transition-colors ${
            open ? 'text-violet-600' : 'text-zinc-500'
          }`}
        />
        <input
          ref={inputRef}
          type="text"
          value={queryText}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQueryText(e.target.value);
            if (activeResult) setActiveResult(null);
          }}
          placeholder="7942에게 학급 관계 물어보기..."
          aria-label="학급 관계 및 학생 빠른 검색"
          className="flex-1 min-w-0 bg-transparent text-[13.5px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
        />
        {queryText ? (
          <button
            type="button"
            onClick={() => {
              setQueryText('');
              setActiveResult(null);
              inputRef.current?.focus();
            }}
            aria-label="검색어 지우기"
            className="w-6 h-6 rounded-full inline-flex items-center justify-center text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 text-[11px] font-mono font-medium text-zinc-500 bg-zinc-100 border border-zinc-200/80 rounded-md shrink-0">
            ⌘ K
          </kbd>
        )}
      </form>

      {/* Inline Expanding AI Search Dropdown */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE_SPRING }}
            className="absolute right-0 left-0 sm:left-auto sm:w-[420px] mt-2.5 bg-white rounded-[22px] border border-black/[0.07] shadow-[0_24px_48px_-14px_rgba(15,23,42,0.18)] overflow-hidden z-50"
          >
            <AnimatePresence mode="wait">
              {activeResult ? (
                <motion.div
                  key={`result-${activeResult.id}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: EASE_SPRING }}
                  className="p-4 space-y-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700">
                      <Sparkles className="w-3.5 h-3.5" />
                      실시간 학급 분석 요약
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveResult(null);
                        setQueryText('');
                        inputRef.current?.focus();
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      다른 질문
                    </button>
                  </div>

                  <p className="text-[13.5px] font-medium text-zinc-800 leading-relaxed">
                    {activeResult.summary}
                  </p>

                  <div className="space-y-1.5">
                    {activeResult.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          if (item.studentId) {
                            onInspectStudent(item.studentId);
                          } else {
                            onNavigateTab(activeResult.targetTab);
                          }
                        }}
                        className="w-full text-left px-3 py-2.5 rounded-2xl bg-[#F7F8FA] hover:bg-zinc-100/90 transition-colors flex items-center justify-between gap-3 cursor-pointer group"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-zinc-900 truncate">
                            {item.title}
                          </p>
                          <p className="text-xs text-zinc-500 truncate mt-0.5">{item.subtitle}</p>
                        </div>
                        <span
                          className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border shrink-0 whitespace-nowrap ${
                            TONE_CLASS[item.statusTone]
                          }`}
                        >
                          {item.statusLabel}
                        </span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onNavigateTab(activeResult.targetTab);
                    }}
                    className="w-full h-10 px-4 rounded-xl bg-[#18181B] hover:bg-zinc-800 text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {activeResult.ctaLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="suggestions"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: EASE_SPRING }}
                  className="p-3.5 space-y-3"
                >
                  {liveStudentMatches.length > 0 && (
                    <div className="space-y-1">
                      <p className="px-2 text-[11px] font-semibold text-zinc-500">
                        일치하는 학생 바로 보기
                      </p>
                      {liveStudentMatches.map((m) => (
                        <button
                          key={m.student.id}
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            onInspectStudent(m.student.id);
                          }}
                          className="w-full px-2.5 py-2 rounded-xl hover:bg-zinc-100 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-7 h-7 rounded-full bg-zinc-900 text-white text-xs font-semibold inline-flex items-center justify-center shrink-0">
                              {m.student.number}
                            </span>
                            <div className="min-w-0">
                              <p className="text-[13px] font-semibold text-zinc-900 truncate">
                                {m.student.name}
                              </p>
                              <p className="text-xs text-zinc-500 truncate">
                                소속감 {m.belongingScore}점 · {m.sociometricType}
                              </p>
                            </div>
                          </div>
                          <ArrowUpRight className="w-4 h-4 text-zinc-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1">
                    <p className="px-2 text-[11px] font-semibold text-zinc-500">
                      추천 학급 질문
                    </p>
                    {suggestedPrompts.map((prompt) => (
                      <button
                        key={prompt.id}
                        type="button"
                        onClick={() => handleSelectPrompt(prompt.label)}
                        className="w-full px-2.5 py-2.5 rounded-xl hover:bg-[#F5F6F8] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
                      >
                        <span className="inline-flex items-center gap-2.5 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${prompt.dotColor}`} />
                          <span className="text-[13px] font-medium text-zinc-800 group-hover:text-zinc-950 truncate">
                            {prompt.label}
                          </span>
                        </span>
                        <span className="text-xs font-mono text-zinc-500 tabular-nums shrink-0">
                          {prompt.countHint}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-zinc-100 px-2 flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <Search className="w-3 h-3" />
                      학생 이름 또는 키워드 입력 후 Enter
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {students.length}명 분석 중
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const CheckIconTiny: React.FC = () => <CheckCircle2 className="w-3.5 h-3.5" />;
