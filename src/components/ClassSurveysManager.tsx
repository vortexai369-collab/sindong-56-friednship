import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Database,
  FolderKanban,
  Layers,
  Lock,
  Plus,
  Search,
  Settings,
  Share2,
  Table2,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { Survey } from '../types';
import { Button } from './ui/Button';

export interface SurveyLiveStats {
  totalStudents: number;
  respondedCount: number;
}

interface ClassSurveysManagerProps {
  surveys: Survey[];
  activeSurveyId: string | null;
  surveyStatsById: Record<string, SurveyLiveStats>;
  seedingSample: boolean;
  togglingSurveyId: string | null;
  onSelectSurvey: (surveyId: string, targetTab?: 'bento' | 'roster') => void;
  onCreateNew: (cloneFromSurveyId?: string | null) => void;
  onSeedSample: () => void;
  onOpenShare: (surveyId: string) => void;
  onEditSurvey: (survey: Survey) => void;
  onToggleStatus: (survey: Survey) => void;
  onRequestDelete: (survey: Survey) => void;
  onCopyJoinCode: (joinCode: string) => void;
}

const EASE_SPRING = [0.16, 1, 0.3, 1] as const;

type FilterStatus = 'all' | 'open' | 'closed';

export const ClassSurveysManager: React.FC<ClassSurveysManagerProps> = ({
  surveys,
  activeSurveyId,
  surveyStatsById,
  seedingSample,
  togglingSurveyId,
  onSelectSurvey,
  onCreateNew,
  onSeedSample,
  onOpenShare,
  onEditSurvey,
  onToggleStatus,
  onRequestDelete,
  onCopyJoinCode,
}) => {
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  const summary = useMemo(() => {
    let openCount = 0;
    let closedCount = 0;
    let totalStudents = 0;
    let totalResponded = 0;

    for (const s of surveys) {
      if (s.status === 'open') openCount += 1;
      else closedCount += 1;
      const stats = surveyStatsById[s.id];
      if (stats) {
        totalStudents += stats.totalStudents;
        totalResponded += stats.respondedCount;
      }
    }

    const overallRate = totalStudents > 0 ? Math.round((totalResponded / totalStudents) * 100) : 0;
    return {
      totalClasses: surveys.length,
      openCount,
      closedCount,
      totalStudents,
      totalResponded,
      overallRate,
    };
  }, [surveys, surveyStatsById]);

  const filteredSurveys = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return surveys.filter((s) => {
      if (statusFilter === 'open' && s.status !== 'open') return false;
      if (statusFilter === 'closed' && s.status !== 'closed') return false;
      if (!q) return true;
      return (
        s.className.toLowerCase().includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.joinCode.toLowerCase().includes(q) ||
        s.academicYear.toLowerCase().includes(q)
      );
    });
  }, [surveys, statusFilter, searchQuery]);

  const handleCopyCodeClick = (survey: Survey) => {
    onCopyJoinCode(survey.joinCode);
    setCopiedCodeId(survey.id);
    window.setTimeout(() => {
      setCopiedCodeId((prev) => (prev === survey.id ? null : prev));
    }, 1600);
  };

  return (
    <div className="space-y-4">
      {/* Top Multi-Class Summary Bento Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bento-card p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-zinc-500">운영 중인 학급 조사</p>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-zinc-900 tabular-nums">
                {summary.totalClasses}
              </span>
              <span className="text-sm font-medium text-zinc-500">개 학급</span>
            </div>
            <p className="text-xs text-zinc-500 tabular-nums">
              진행중 <strong className="text-emerald-700 font-semibold">{summary.openCount}</strong> ·
              마감 <strong className="text-zinc-700 font-semibold">{summary.closedCount}</strong>
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#18181B] text-white inline-flex items-center justify-center shadow-[0_10px_22px_-8px_rgba(24,24,27,0.45)] shrink-0">
            <FolderKanban className="w-5 h-5" />
          </div>
        </div>

        <div className="bento-card p-5 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-zinc-500">전체 학급 등록 학생</p>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-zinc-900 tabular-nums">
                {summary.totalStudents}
              </span>
              <span className="text-sm font-medium text-zinc-500">명</span>
            </div>
            <p className="text-xs text-zinc-500 tabular-nums">
              응답 완료 <strong className="text-zinc-900 font-semibold">{summary.totalResponded}명</strong>
            </p>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#F7F8FA] border border-black/[0.05] text-zinc-800 inline-flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bento-card p-5 flex items-center justify-between gap-4">
          <div className="space-y-1 flex-1 min-w-0">
            <p className="text-xs font-semibold text-zinc-500">전체 평균 응답률</p>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tracking-tight text-zinc-900 tabular-nums">
                {summary.overallRate}%
              </span>
              <span className="text-xs font-medium text-emerald-700">실시간 집계</span>
            </div>
            <div className="w-full h-2 rounded-full bg-zinc-100 overflow-hidden mt-1.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#A3E635] to-[#16A34A] transition-all duration-300"
                style={{ width: `${summary.overallRate}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Primary Creation Toolbar */}
      <div className="bento-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-full bg-[#F5F6F8] border border-black/[0.05]">
            {(
              [
                { id: 'all', label: `전체 ${summary.totalClasses}` },
                { id: 'open', label: `진행중 ${summary.openCount}` },
                { id: 'closed', label: `마감 ${summary.closedCount}` },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`h-8 px-3.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap tabular-nums ${
                    active
                      ? 'bg-[#18181B] text-white shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 sm:flex-initial sm:w-64">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="학급명 · 조사 제목 · 학급 코드 검색"
              className="w-full h-9 pl-9 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 bg-[#F7F8FA] border border-black/[0.06] rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600/20 focus-visible:border-violet-600 transition-colors"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="secondary"
            size="md"
            onClick={onSeedSample}
            disabled={seedingSample}
            className="rounded-full"
          >
            <Database className="w-4 h-4 text-violet-700" />
            {seedingSample ? '샘플 추가 중...' : '샘플 학급 추가'}
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => onCreateNew(null)}
            className="rounded-full"
          >
            <Plus className="w-4 h-4" />새 학급 조사 만들기
          </Button>
        </div>
      </div>

      {/* Multi-Class Bento Card Grid */}
      {filteredSurveys.length === 0 ? (
        <div className="bento-card p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#F7F8FA] border border-black/[0.06] text-zinc-500 inline-flex items-center justify-center mx-auto">
            <Layers className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-zinc-900">
              {surveys.length === 0
                ? '아직 등록된 학급 조사가 없습니다'
                : '검색 조건에 맞는 학급 조사가 없습니다'}
            </h3>
            <p className="text-sm text-zinc-500">
              {surveys.length === 0
                ? '새 학급 조사를 만들거나 샘플 학급을 불러와 여러 학급을 동시에 관리해 보세요.'
                : '필터를 초기화하거나 새 학급 조사를 추가해 보세요.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {surveys.length > 0 && (
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setStatusFilter('all');
                  setSearchQuery('');
                }}
              >
                필터 초기화
              </Button>
            )}
            <Button variant="primary" size="md" onClick={() => onCreateNew(null)}>
              <Plus className="w-4 h-4" />새 학급 조사 만들기
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredSurveys.map((survey, idx) => {
            const isActive = survey.id === activeSurveyId;
            const stats = surveyStatsById[survey.id] || { totalStudents: 0, respondedCount: 0 };
            const rate =
              stats.totalStudents > 0
                ? Math.round((stats.respondedCount / stats.totalStudents) * 100)
                : 0;
            const isToggling = togglingSurveyId === survey.id;

            return (
              <motion.article
                key={survey.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: Math.min(idx * 0.04, 0.24), ease: EASE_SPRING }}
                className={`bento-card p-5 flex flex-col justify-between gap-4 transition-all ${
                  isActive
                    ? 'ring-2 ring-[#18181B] shadow-[0_18px_40px_-16px_rgba(24,24,27,0.18)]'
                    : 'hover:border-black/[0.12] hover:-translate-y-0.5'
                }`}
              >
                {/* Card Top: Academic Year + Status Toggle + Active Pill */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[11px] font-semibold text-zinc-500 tabular-nums">
                        {survey.academicYear}학년도
                      </span>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#18181B] text-white text-[10.5px] font-semibold whitespace-nowrap">
                          현재 선택됨
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isToggling}
                      onClick={() => onToggleStatus(survey)}
                      title={survey.status === 'open' ? '클릭하여 조사 마감' : '클릭하여 조사 재개'}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                        survey.status === 'open'
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80'
                          : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80 border border-black/[0.06]'
                      }`}
                    >
                      {survey.status === 'open' ? (
                        <Unlock className="w-3 h-3" />
                      ) : (
                        <Lock className="w-3 h-3" />
                      )}
                      {isToggling ? '변경중...' : survey.status === 'open' ? '진행중' : '마감됨'}
                    </button>
                  </div>

                  {/* Class Name & Survey Title */}
                  <div>
                    <h3 className="text-lg font-bold tracking-tight text-zinc-900 truncate">
                      {survey.className}
                    </h3>
                    <p className="text-xs text-zinc-500 truncate mt-0.5">{survey.title}</p>
                  </div>

                  {/* Join Code + Questions Metadata Strip */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#F7F8FA] border border-black/[0.04]">
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-medium text-zinc-500">학급 입장 코드</p>
                      <p className="text-xs font-mono font-bold tracking-wider text-zinc-900">
                        {survey.joinCode}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyCodeClick(survey)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-white border border-black/[0.07] hover:border-black/[0.15] text-[11px] font-semibold text-zinc-700 hover:text-zinc-950 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copiedCodeId === survey.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          복사됨
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          코드 복사
                        </>
                      )}
                    </button>
                  </div>

                  {/* Live Response Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-medium text-zinc-600">
                        응답 현황{' '}
                        <strong className="text-zinc-900 font-bold">
                          {stats.respondedCount}
                        </strong>{' '}
                        / {stats.totalStudents}명
                      </span>
                      <span
                        className={`font-bold ${
                          stats.totalStudents === 0
                            ? 'text-zinc-400'
                            : rate >= 80
                            ? 'text-emerald-700'
                            : 'text-orange-600'
                        }`}
                      >
                        {stats.totalStudents === 0 ? '명단 미등록' : `${rate}%`}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          rate >= 80
                            ? 'bg-gradient-to-r from-[#A3E635] to-[#16A34A]'
                            : 'bg-gradient-to-r from-[#FDBA74] to-[#EA580C]'
                        }`}
                        style={{ width: `${rate}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-3 border-t border-black/[0.05] space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectSurvey(survey.id, 'bento')}
                      className={`h-9 px-3 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-[#18181B] text-white hover:bg-zinc-800'
                          : 'bg-zinc-900 text-white hover:bg-zinc-800'
                      }`}
                    >
                      <span>대시보드 열기</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSurvey(survey.id, 'roster')}
                      className="h-9 px-3 rounded-full bg-[#F5F6F8] hover:bg-zinc-200/70 text-zinc-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      <span>학생 명단</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenShare(survey.id)}
                        title="학생 입장 창 공유"
                        className="h-8 px-2.5 rounded-full text-[11.5px] font-medium text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        공유
                      </button>
                      <button
                        type="button"
                        onClick={() => onCreateNew(survey.id)}
                        title="이 학급 명단을 복사해 후속 조사(예: 2학기) 만들기"
                        className="h-8 px-2.5 rounded-full text-[11.5px] font-medium text-violet-700 hover:text-violet-900 hover:bg-violet-50 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        명단 복사
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditSurvey(survey)}
                        title="조사 설정 수정"
                        aria-label={`${survey.className} 설정 수정`}
                        className="w-8 h-8 rounded-full text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Settings className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDelete(survey)}
                        title="학급 조사 삭제"
                        aria-label={`${survey.className} 삭제`}
                        className="w-8 h-8 rounded-full text-zinc-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          })}

          {/* Add New Class Dashed Bento Card */}
          <button
            type="button"
            onClick={() => onCreateNew(null)}
            className="min-h-[260px] rounded-[22px] border-2 border-dashed border-zinc-300/90 hover:border-zinc-900 bg-white/60 hover:bg-white p-6 flex flex-col items-center justify-center text-center gap-3 transition-all cursor-pointer group"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#F5F6F8] group-hover:bg-[#18181B] text-zinc-700 group-hover:text-white inline-flex items-center justify-center transition-colors">
              <Plus className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-zinc-900">새 학급 조사 추가하기</p>
              <p className="text-xs text-zinc-500 max-w-[210px] leading-relaxed">
                다른 반을 새로 추가하거나 기존 학급 명단을 복사해 2학기 조사를 시작할 수 있습니다.
              </p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
};
