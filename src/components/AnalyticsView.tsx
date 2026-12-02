import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BarChart3,
  Download,
  Grid3X3,
  MessageSquare,
  Save,
  Scale,
  UserSearch,
} from 'lucide-react';
import {
  ClosenessScore,
  PeerRating,
  SociometricType,
  Student,
  Survey,
  SurveyResponse,
} from '../types';
import {
  computeClassAnalytics,
  exportAnalyticsToCsv,
  formatScoreLabel,
  triggerCsvDownload,
} from '../utils/sociometry';
import { GENDER_STYLE } from '../constants/closenessTheme';
import { ClosenessAnalysisPanel } from './ClosenessAnalysisPanel';
import { PageHeader } from './ui/PageHeader';
import { Button } from './ui/Button';
import { SegmentedControl } from './ui/SegmentedControl';
import { EmptyState } from './ui/EmptyState';
import { useToast } from './ui/ToastProvider';

interface AnalyticsViewProps {
  survey: Survey;
  students: Student[];
  responses: SurveyResponse[];
  initialSelectedStudentId?: string | null;
  onSaveMemo: (studentId: string, memo: string) => Promise<void>;
  onNavigateTab?: (tab: 'roster' | 'heatmap' | 'sociogram' | 'report') => void;
  onOpenShareModal?: () => void;
}

type SortKey =
  | 'number'
  | 'belonging'
  | 'influence'
  | 'avgCloseness'
  | 'positiveIn'
  | 'mutual'
  | 'negativeIn';
type AnalyticsSubTab = 'closeness' | 'responses' | 'asymmetric' | 'metrics' | 'notes';

const TYPE_TEXT_COLOR: Record<SociometricType, string> = {
  인기형: 'text-emerald-700',
  평균형: 'text-blue-700',
  '고립·관심형': 'text-amber-700',
  '갈등·주의형': 'text-red-700',
  양면형: 'text-violet-700',
  미분류: 'text-slate-600',
};

function scoreColorClass(score: ClosenessScore | undefined | null): string {
  if (score === 2) return 'text-emerald-700 font-semibold';
  if (score === 1) return 'text-blue-700 font-semibold';
  if (score === 0) return 'text-slate-600';
  if (score === -1) return 'text-amber-700 font-semibold';
  if (score === -2) return 'text-red-700 font-semibold';
  return 'text-slate-500';
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  survey,
  students,
  responses,
  initialSelectedStudentId = null,
  onSaveMemo,
  onNavigateTab,
  onOpenShareModal,
}) => {
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState<AnalyticsSubTab>(
    initialSelectedStudentId ? 'responses' : 'closeness'
  );
  const [sortKey, setSortKey] = useState<SortKey>('number');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    initialSelectedStudentId
  );
  const [scoreFilter, setScoreFilter] = useState<'all' | 'positive' | 'negative' | 'neutral'>('all');
  const [memoDraft, setMemoDraft] = useState('');
  const [savingMemo, setSavingMemo] = useState(false);
  const [memoSaved, setMemoSaved] = useState(false);

  const analytics = useMemo(
    () => computeClassAnalytics(students, responses, 'all'),
    [students, responses]
  );

  const orderedStudents = useMemo(
    () => [...students].sort((a, b) => a.number - b.number),
    [students]
  );

  const responseByStudentId = useMemo(() => {
    const map: Record<string, SurveyResponse> = {};
    responses.forEach((r) => {
      map[r.studentDocId] = r;
    });
    return map;
  }, [responses]);

  useEffect(() => {
    if (initialSelectedStudentId) {
      setSelectedStudentId(initialSelectedStudentId);
      setSubTab('responses');
    }
  }, [initialSelectedStudentId]);

  useEffect(() => {
    if (!selectedStudentId && orderedStudents.length > 0) {
      const firstResponded = orderedStudents.find((s) => responseByStudentId[s.id]);
      setSelectedStudentId(firstResponded?.id || orderedStudents[0].id);
    }
  }, [selectedStudentId, orderedStudents, responseByStudentId]);

  const selectedStudent = orderedStudents.find((s) => s.id === selectedStudentId) || null;
  const selectedResponse = selectedStudent ? responseByStudentId[selectedStudent.id] : null;
  const selectedMetric = selectedStudent ? analytics.metricsById[selectedStudent.id] : null;

  useEffect(() => {
    if (selectedStudent) {
      setMemoDraft(selectedStudent.memo || '');
      setMemoSaved(false);
    }
  }, [selectedStudent?.id, selectedStudent?.memo]);

  const getRatingBetween = (fromId: string, toId: string): PeerRating | null => {
    const resp = responseByStudentId[fromId];
    if (!resp?.peerRatings?.length) return null;
    return resp.peerRatings.find((r) => r.targetId === toId) || null;
  };

  const selectedStudentRatingRows = useMemo(() => {
    if (!selectedStudent || !selectedResponse) return [];
    const peerRatings = selectedResponse.peerRatings || [];

    if (peerRatings.length > 0) {
      const ratingByTarget: Record<string, PeerRating> = {};
      peerRatings.forEach((r) => {
        ratingByTarget[r.targetId] = r;
      });

      return orderedStudents
        .filter((m) => m.id !== selectedStudent.id)
        .map((target) => {
          const given = ratingByTarget[target.id] || null;
          const reverse = getRatingBetween(target.id, selectedStudent.id);
          const gap = given && reverse ? Math.abs(given.score - reverse.score) : null;
          return { target, given, reverse, gap };
        })
        .filter((row) => {
          const sc = row.given?.score ?? 0;
          if (scoreFilter === 'positive') return sc >= 1;
          if (scoreFilter === 'negative') return sc <= -1;
          if (scoreFilter === 'neutral') return sc === 0;
          return true;
        })
        .sort(
          (a, b) =>
            (b.given?.score ?? -99) - (a.given?.score ?? -99) ||
            a.target.number - b.target.number
        );
    }

    return [];
  }, [selectedStudent, selectedResponse, orderedStudents, scoreFilter, responseByStudentId]);

  const sortedMetrics = useMemo(() => {
    const arr = [...analytics.metricsList];
    arr.sort((a, b) => {
      let diff = 0;
      switch (sortKey) {
        case 'number':
          diff = a.student.number - b.student.number;
          break;
        case 'belonging':
          diff = a.belongingScore - b.belongingScore;
          break;
        case 'influence':
          diff = a.influenceScore - b.influenceScore;
          break;
        case 'avgCloseness':
          diff = (a.avgClosenessReceived ?? -9) - (b.avgClosenessReceived ?? -9);
          break;
        case 'positiveIn':
          diff = a.positiveIn - b.positiveIn;
          break;
        case 'mutual':
          diff = a.mutualIds.length - b.mutualIds.length;
          break;
        case 'negativeIn':
          diff = a.negativeIn - b.negativeIn;
          break;
      }
      return sortAsc ? diff : -diff;
    });
    return arr;
  }, [analytics.metricsList, sortKey, sortAsc]);

  const allPrivateNotes = useMemo(() => {
    const list: Array<{
      id: string;
      student: Student;
      sociometricType: SociometricType;
      targetName?: string;
      score?: ClosenessScore;
      text: string;
    }> = [];

    orderedStudents.forEach((stu) => {
      const resp = responseByStudentId[stu.id];
      const metric = analytics.metricsById[stu.id];
      if (!resp || !metric) return;

      if (resp.teacherNote?.trim()) {
        list.push({
          id: `${stu.id}_general`,
          student: stu,
          sociometricType: metric.sociometricType,
          text: resp.teacherNote.trim(),
        });
      }

      (resp.peerRatings || []).forEach((pr) => {
        if (pr.note?.trim()) {
          const target = analytics.metricsById[pr.targetId]?.student;
          list.push({
            id: `${stu.id}_${pr.targetId}`,
            student: stu,
            sociometricType: metric.sociometricType,
            targetName: target ? `${target.number}번 ${target.name}` : pr.targetId,
            score: pr.score,
            text: pr.note.trim(),
          });
        }
      });
    });

    return list;
  }, [orderedStudents, responseByStudentId, analytics.metricsById]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === 'number');
    }
  };

  const handleDownloadCsv = () => {
    const csv = exportAnalyticsToCsv(analytics);
    triggerCsvDownload(csv, `${survey.className}_교우관계분석.csv`);
    showToast('분석 결과 CSV 파일을 다운로드했습니다.', 'success');
  };

  const handleSaveMemoClick = async () => {
    if (!selectedStudent) return;
    setSavingMemo(true);
    try {
      await onSaveMemo(selectedStudent.id, memoDraft);
      setMemoSaved(true);
    } finally {
      setSavingMemo(false);
    }
  };

  const nameOf = (id: string) => {
    const m = analytics.metricsById[id];
    return m ? `${m.student.number}번 ${m.student.name}` : id;
  };

  if (students.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="학생 응답 · 세부 분석"
          subtitle={`${survey.className} · 개별 상담 기록 및 관계 온도차 분석`}
        />
        <EmptyState
          icon={<BarChart3 className="w-6 h-6" />}
          title="분석할 학생 데이터가 없습니다"
          description="학생 명단을 등록하고 설문 응답이 수집되면 교사 전용 개별 응답표, 관계 온도차, 비공개 상담 메모가 자동으로 정리됩니다."
          actionLabel={onNavigateTab ? '학생 명단 등록하기' : undefined}
          onAction={onNavigateTab ? () => onNavigateTab('roster') : undefined}
          secondaryActionLabel={onOpenShareModal ? '학생 입장 창 공유' : undefined}
          onSecondaryAction={onOpenShareModal}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="학생 응답 · 세부 분석"
        subtitle={`${survey.className} · 응답 ${analytics.respondedCount}/${analytics.totalStudents}명 (${analytics.responseRate}%) · 개별 응답 열람 및 상담 메모 관리`}
        actions={
          <>
            {onNavigateTab && (
              <Button variant="secondary" size="sm" onClick={() => onNavigateTab('heatmap')}>
                <Grid3X3 className="w-4 h-4 text-emerald-700" />
                친밀도 히트맵으로 이동
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={handleDownloadCsv}>
              <Download className="w-4 h-4" />
              분석 CSV 다운로드
            </Button>
          </>
        }
      />

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bento-card p-5 space-y-1.5">
          <p className="text-[12px] font-semibold text-zinc-500">응답 완료율</p>
          <p className="text-[26px] font-bold text-zinc-900 tracking-tight tabular-nums">
            {analytics.responseRate}%
          </p>
          <p className="text-xs text-zinc-500 tabular-nums">
            {analytics.respondedCount} / {analytics.totalStudents}명 응답
          </p>
        </div>

        <div className="bento-card p-5 space-y-1.5">
          <p className="text-[12px] font-semibold text-zinc-500">학급 평균 친밀도</p>
          <p
            className={`text-[26px] font-bold tracking-tight tabular-nums ${
              (analytics.closenessSummary.classAvgCloseness ?? 0) >= 0.2
                ? 'text-emerald-600'
                : (analytics.closenessSummary.classAvgCloseness ?? 0) < 0
                ? 'text-red-600'
                : 'text-zinc-900'
            }`}
          >
            {analytics.closenessSummary.classAvgCloseness !== null
              ? `${analytics.closenessSummary.classAvgCloseness > 0 ? '+' : ''}${analytics.closenessSummary.classAvgCloseness.toFixed(2)}`
              : '—'}
          </p>
          <p className="text-xs text-zinc-500 tabular-nums">
            핵심 단짝(+2↔+2) {analytics.closenessSummary.bestMutualPairs.length}쌍 · 응집도{' '}
            {analytics.reciprocityRate}%
          </p>
        </div>

        <div className="bento-card p-5 space-y-1.5">
          <p className="text-[12px] font-semibold text-zinc-500">관계 온도차 감지</p>
          <p className="text-[26px] font-bold text-violet-600 tracking-tight tabular-nums">
            {analytics.asymmetricPairs.length}쌍
          </p>
          <p className="text-xs text-zinc-500">친밀도 인식 차이 2단계 이상</p>
        </div>

        <div className="bento-card p-5 space-y-1.5">
          <p className="text-[12px] font-semibold text-zinc-500">관심 관찰 대상</p>
          <p className="text-[26px] font-bold text-amber-600 tracking-tight tabular-nums">
            {analytics.attentionStudents.length}명
          </p>
          <p className="text-xs text-zinc-500 tabular-nums">
            고립 {analytics.typeCounts['고립·관심형']} · 갈등 {analytics.typeCounts['갈등·주의형']} ·
            양면 {analytics.typeCounts['양면형']}
          </p>
        </div>
      </div>

      {/* Unified Sub-navigation (Duplicate heatmap tab removed per P0-6) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          ariaLabel="세부 분석 하위 탭"
          value={subTab}
          onChange={setSubTab}
          options={[
            { value: 'closeness', label: '친밀도 분석' },
            { value: 'responses', label: '학생별 응답', badge: responses.length },
            { value: 'asymmetric', label: '관계 온도차', badge: analytics.asymmetricPairs.length },
            { value: 'metrics', label: '학생별 지표표' },
            { value: 'notes', label: '비공개 메모', badge: allPrivateNotes.length },
          ]}
        />
      </div>

      {/* SubTab 0: Comprehensive 5-Level Closeness Analytics */}
      {subTab === 'closeness' && (
        <ClosenessAnalysisPanel
          analytics={analytics}
          onInspectStudent={(studentId) => {
            setSelectedStudentId(studentId);
            setSubTab('responses');
          }}
        />
      )}

      {/* SubTab 1: Teacher Individual Student Response Viewer */}
      {subTab === 'responses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Student Picker */}
          <div className="lg:col-span-3 bento-card overflow-hidden">
            <div className="px-4 py-3 border-b border-black/[0.05] bg-[#F7F8FA] flex items-center gap-2 text-xs font-semibold text-zinc-700">
              <UserSearch className="w-4 h-4 text-zinc-500" />
              학생 선택 (교사 전용 열람)
            </div>
            <div className="divide-y divide-black/[0.04] max-h-[600px] overflow-y-auto">
              {orderedStudents.map((stu) => {
                const hasResp = Boolean(responseByStudentId[stu.id]);
                const isSelected = stu.id === selectedStudentId;
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => setSelectedStudentId(stu.id)}
                    className={`w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#18181B] text-white'
                        : 'bg-white hover:bg-[#F7F8FA] text-zinc-900'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-mono text-xs w-5 tabular-nums ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {stu.number}
                      </span>
                      <span className="text-sm font-medium truncate">{stu.name}</span>
                    </div>
                    <span
                      className={`text-xs whitespace-nowrap ${
                        isSelected
                          ? hasResp
                            ? 'text-emerald-300'
                            : 'text-slate-300'
                          : hasResp
                          ? 'text-emerald-700 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      {hasResp ? '응답완료' : '미응답'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Detailed Individual Response Sheet */}
          <div className="lg:col-span-9 bento-card p-5 sm:p-6 space-y-5">
            {selectedStudent ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-black/[0.06]">
                  <div>
                    <p className="text-xs text-slate-600 tabular-nums">
                      {selectedStudent.studentCode} · {selectedStudent.number}번 ·{' '}
                      <span className={GENDER_STYLE[selectedStudent.gender].textClass}>
                        {selectedStudent.gender}
                      </span>{' '}
                      ·{' '}
                      <span
                        className={`font-semibold ${
                          TYPE_TEXT_COLOR[selectedMetric?.sociometricType || '미분류']
                        }`}
                      >
                        {selectedMetric?.sociometricType || '미분류'}
                      </span>
                    </p>
                    <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                      {selectedStudent.name} 학생의 개별 설문 응답
                    </h2>
                  </div>

                  {selectedMetric && (
                    <div className="flex items-center gap-5 text-xs tabular-nums">
                      <div>
                        <span className="text-slate-600 block">받은 평균 친밀도</span>
                        <span className="text-base font-bold text-slate-900">
                          {selectedMetric.avgClosenessReceived !== null
                            ? `${selectedMetric.avgClosenessReceived > 0 ? '+' : ''}${selectedMetric.avgClosenessReceived.toFixed(2)}`
                            : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-600 block">상호 친구</span>
                        <span className="text-base font-bold text-emerald-700">
                          {selectedMetric.mutualIds.length}명
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-600 block">불편·어색 받음</span>
                        <span className="text-base font-bold text-red-700">
                          {selectedMetric.negativeIn}명
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {!selectedResponse ? (
                  <div className="py-10 text-center text-sm text-slate-600">
                    {selectedStudent.name} 학생은 아직 설문 응답을 제출하지 않았습니다.
                  </div>
                ) : (
                  <>
                    {/* Teacher-configured Survey Questions Answers */}
                    {selectedResponse.answers.length > 0 && (
                      <div className="border border-black/[0.06] rounded-2xl overflow-hidden">
                        <div className="px-4 py-2.5 bg-[#F7F8FA] border-b border-black/[0.05] flex items-center justify-between">
                          <p className="text-xs font-semibold text-zinc-800">
                            조사 문항별 응답 ({selectedResponse.answers.length}문항)
                          </p>
                          <span className="text-xs text-zinc-500">
                            설정한 문항별 학생 선택 결과
                          </span>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {selectedResponse.answers.map((ans, idx) => {
                            const qObj = survey.questions.find((q) => q.id === ans.questionId);
                            const isNeg = (qObj?.category || ans.category) === 'negative';
                            return (
                              <div
                                key={ans.questionId}
                                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-medium text-slate-700">
                                    <span className="font-mono text-slate-500 mr-1.5">
                                      Q{idx + 1}
                                    </span>
                                    <span
                                      className={`font-semibold mr-1.5 ${
                                        isNeg ? 'text-red-700' : 'text-blue-700'
                                      }`}
                                    >
                                      [{isNeg ? '불편·갈등' : '긍정'}]
                                    </span>
                                    {qObj?.text || ans.questionId}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs shrink-0">
                                  {ans.selectedIds.length > 0 ? (
                                    ans.selectedIds.map((targetId) => (
                                      <button
                                        key={targetId}
                                        type="button"
                                        onClick={() => setSelectedStudentId(targetId)}
                                        className={`font-semibold hover:underline cursor-pointer ${
                                          isNeg ? 'text-red-700' : 'text-slate-900'
                                        }`}
                                      >
                                        {nameOf(targetId)}
                                      </button>
                                    ))
                                  ) : (
                                    <span className="text-slate-500">해당 없음 (선택 안 함)</span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 1:1 Peer Ratings Section */}
                    {selectedResponse.peerRatings && selectedResponse.peerRatings.length > 0 && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <SegmentedControl
                            ariaLabel="친밀도 점수 필터"
                            value={scoreFilter}
                            onChange={setScoreFilter}
                            options={[
                              { value: 'all', label: '전체 친구' },
                              { value: 'positive', label: '친함 (+1/+2)' },
                              { value: 'negative', label: '불편·어색 (-1/-2)' },
                              { value: 'neutral', label: '보통 (0)' },
                            ]}
                          />
                          <span className="text-xs text-slate-600 tabular-nums">
                            표시 {selectedStudentRatingRows.length}명
                          </span>
                        </div>

                        <div className="overflow-x-auto border border-black/[0.06] rounded-2xl">
                          <table className="w-full text-sm border-collapse">
                            <thead>
                              <tr className="h-10 bg-[#F7F8FA] border-b border-black/[0.05] text-left text-xs font-semibold text-zinc-500">
                                <th className="px-3 whitespace-nowrap">대상 친구</th>
                                <th className="px-3 whitespace-nowrap">
                                  {selectedStudent.name}의 평가
                                </th>
                                <th className="px-3 whitespace-nowrap">상대방의 맞평가</th>
                                <th className="px-3 whitespace-nowrap">관계 태그</th>
                                <th className="px-3 whitespace-nowrap">개별 메모</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {selectedStudentRatingRows.length === 0 ? (
                                <tr>
                                  <td
                                    colSpan={5}
                                    className="py-8 text-center text-xs text-slate-600"
                                  >
                                    선택한 필터에 해당하는 친구가 없습니다.
                                  </td>
                                </tr>
                              ) : (
                                selectedStudentRatingRows.map(({ target, given, reverse, gap }) => (
                                  <tr key={target.id} className="hover:bg-slate-50/80 h-11">
                                    <td className="py-2 px-3 whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedStudentId(target.id)}
                                        className="text-left hover:text-blue-700 cursor-pointer"
                                      >
                                        <span className="font-mono text-xs text-slate-500 mr-1.5 tabular-nums">
                                          {target.number}
                                        </span>
                                        <span className="font-semibold text-slate-900">
                                          {target.name}
                                        </span>
                                      </button>
                                    </td>
                                    <td
                                      className={`py-2 px-3 text-xs whitespace-nowrap tabular-nums ${scoreColorClass(
                                        given?.score
                                      )}`}
                                    >
                                      {formatScoreLabel(given?.score)}
                                    </td>
                                    <td className="py-2 px-3 text-xs whitespace-nowrap tabular-nums">
                                      <span className={scoreColorClass(reverse?.score)}>
                                        {reverse ? formatScoreLabel(reverse.score) : '미응답'}
                                      </span>
                                      {gap !== null && gap >= 2 && (
                                        <span className="ml-2 text-amber-700 font-semibold">
                                          · 온도차 {gap}
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-2 px-3 text-xs text-slate-700">
                                      {given?.tags?.length
                                        ? given.tags.map((t) => `#${t}`).join('  ')
                                        : '—'}
                                    </td>
                                    <td className="py-2 px-3 text-xs text-slate-600 max-w-[220px]">
                                      {given?.note ? given.note : '—'}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Student General Note + Teacher Counseling Memo */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-black/[0.06]">
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-zinc-700">
                      {selectedStudent.name} 학생이 선생님께 남긴 말
                    </p>
                    <div className="p-4 rounded-2xl bg-[#F7F8FA] border border-black/[0.05] text-sm text-zinc-800 min-h-[96px] whitespace-pre-wrap">
                      {selectedResponse?.teacherNote?.trim()
                        ? selectedResponse.teacherNote
                        : '작성된 메시지가 없습니다.'}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="analytics-memo-input"
                        className="text-xs font-semibold text-zinc-800"
                      >
                        교사 비공개 상담 메모
                      </label>
                      {memoSaved && (
                        <span className="text-xs font-semibold text-emerald-700">저장됨</span>
                      )}
                    </div>
                    <textarea
                      id="analytics-memo-input"
                      rows={3}
                      maxLength={500}
                      value={memoDraft}
                      onChange={(e) => {
                        setMemoDraft(e.target.value);
                        setMemoSaved(false);
                      }}
                      placeholder="이 학생의 교우관계 관찰 내용이나 상담 기록을 남겨두세요..."
                      className="w-full p-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 border border-black/[0.08] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600/20 focus-visible:border-violet-600 resize-none"
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleSaveMemoClick}
                      disabled={savingMemo}
                    >
                      <Save className="w-4 h-4" />
                      {savingMemo ? '저장 중...' : '메모 저장'}
                    </Button>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* SubTab 2: Asymmetric Temperature-Gap Analysis */}
      {subTab === 'asymmetric' && (
        <div className="bento-card overflow-hidden">
          <div className="px-5 py-4 border-b border-black/[0.05] flex items-center gap-2.5">
            <Scale className="w-4 h-4 text-violet-600 shrink-0" />
            <div>
              <h2 className="text-[15px] font-semibold text-zinc-900">
                관계 온도차 (인식 비대칭 쌍) 자동 분석
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                서로 응답한 두 학생 사이에서 친밀도 평가가 2단계 이상 차이나는 쌍을 자동으로
                추출합니다.
              </p>
            </div>
          </div>

          {analytics.asymmetricPairs.length === 0 ? (
            <div className="p-10 text-center text-sm text-zinc-500">
              친밀도 평가가 2단계 이상 차이나는 비대칭 관계 쌍이 아직 발견되지 않았습니다.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="h-10 bg-[#F7F8FA] border-b border-black/[0.05] text-left text-xs font-semibold text-zinc-500">
                    <th className="px-4 whitespace-nowrap">학생 A ↔ 학생 B</th>
                    <th className="px-4 whitespace-nowrap">A의 평가</th>
                    <th className="px-4 whitespace-nowrap">B의 맞평가</th>
                    <th className="px-4 text-right whitespace-nowrap">온도차</th>
                    <th className="px-4 whitespace-nowrap">선택 태그 비교</th>
                    <th className="px-4 text-right whitespace-nowrap">상세</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.asymmetricPairs.map((pair) => (
                    <tr
                      key={`${pair.fromId}_${pair.toId}`}
                      className="hover:bg-slate-50/80 h-11"
                    >
                      <td className="py-2 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {nameOf(pair.fromId)} <span className="text-slate-500 mx-1">↔</span>{' '}
                        {nameOf(pair.toId)}
                      </td>
                      <td
                        className={`py-2 px-4 text-xs whitespace-nowrap tabular-nums ${scoreColorClass(
                          pair.scoreFromTo
                        )}`}
                      >
                        {formatScoreLabel(pair.scoreFromTo)}
                      </td>
                      <td
                        className={`py-2 px-4 text-xs whitespace-nowrap tabular-nums ${scoreColorClass(
                          pair.scoreToFrom
                        )}`}
                      >
                        {formatScoreLabel(pair.scoreToFrom)}
                      </td>
                      <td className="py-2 px-4 text-right font-mono text-xs font-bold text-amber-700 tabular-nums">
                        {pair.gap}단계
                      </td>
                      <td className="py-2 px-4 text-xs text-slate-600">
                        {pair.tagsFromTo.length > 0 && (
                          <span>A: {pair.tagsFromTo.map((t) => `#${t}`).join(' ')}</span>
                        )}
                        {pair.tagsFromTo.length > 0 && pair.tagsToFrom.length > 0 && (
                          <span className="mx-1.5 text-slate-300">/</span>
                        )}
                        {pair.tagsToFrom.length > 0 && (
                          <span>B: {pair.tagsToFrom.map((t) => `#${t}`).join(' ')}</span>
                        )}
                        {pair.tagsFromTo.length === 0 && pair.tagsToFrom.length === 0 && '—'}
                      </td>
                      <td className="py-2 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(pair.fromId);
                            setSubTab('responses');
                          }}
                          className="h-8 px-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                        >
                          응답 보기
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SubTab 3: Metrics Table */}
      {subTab === 'metrics' && (
        <div className="bento-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="h-10 border-b border-black/[0.05] bg-[#F7F8FA] text-xs font-semibold text-zinc-500">
                  <th className="px-4 text-left whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('number')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      번호 · 이름
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                  </th>
                  <th className="px-3 text-left whitespace-nowrap">성별</th>
                  <th className="px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('belonging')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      소속감
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                  </th>
                  <th className="px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('influence')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      영향력
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                  </th>
                  <th className="px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('avgCloseness')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      평균 친밀도
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                  </th>
                  <th className="px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('positiveIn')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      긍정 받음 (+2)
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                  </th>
                  <th className="px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('mutual')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      상호 친구
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                  </th>
                  <th className="px-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleSort('negativeIn')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      불편·어색 받음
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                  </th>
                  <th className="px-4 text-left whitespace-nowrap">관계 유형</th>
                  <th className="px-4 text-left whitespace-nowrap">주요 받은 태그</th>
                  <th className="px-4 text-right whitespace-nowrap">개별 응답</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedMetrics.map((m) => (
                  <tr key={m.student.id} className="hover:bg-slate-50/80 h-11">
                    <td className="py-2 px-4 whitespace-nowrap">
                      <span className="font-mono text-xs text-slate-500 mr-2 tabular-nums">
                        {String(m.student.number).padStart(2, '0')}
                      </span>
                      <span className="font-semibold text-slate-900">{m.student.name}</span>
                    </td>
                    <td className="py-2 px-3 text-xs font-medium">
                      <span className={GENDER_STYLE[m.student.gender].textClass}>
                        {m.student.gender}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-xs font-semibold tabular-nums">
                      <span
                        className={
                          m.belongingScore >= 60
                            ? 'text-emerald-700'
                            : m.belongingScore < 35
                            ? 'text-amber-700'
                            : 'text-slate-700'
                        }
                      >
                        {m.belongingScore}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-xs font-semibold text-blue-700 tabular-nums">
                      {m.influenceScore}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {m.avgClosenessReceived !== null ? (
                        <span
                          className={
                            m.avgClosenessReceived >= 0.4
                              ? 'text-emerald-700'
                              : m.avgClosenessReceived < 0
                              ? 'text-red-700'
                              : 'text-slate-700'
                          }
                        >
                          {m.avgClosenessReceived > 0 ? '+' : ''}
                          {m.avgClosenessReceived.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                      <strong>{m.positiveIn}</strong>
                      <span className="text-slate-500 ml-1">({m.veryCloseIn})</span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                      {m.mutualIds.length}
                    </td>
                    <td
                      className={`py-2 px-3 text-right font-mono text-sm tabular-nums ${
                        m.negativeIn >= 2
                          ? 'text-red-700 font-semibold'
                          : m.negativeIn > 0
                          ? 'text-red-600'
                          : 'text-slate-500'
                      }`}
                    >
                      {m.negativeIn}
                    </td>
                    <td
                      className={`py-2 px-4 text-xs font-semibold whitespace-nowrap ${
                        TYPE_TEXT_COLOR[m.sociometricType]
                      }`}
                    >
                      {m.sociometricType}
                    </td>
                    <td className="py-2 px-4 text-xs text-slate-600 max-w-[200px] truncate">
                      {m.topPositiveTags.length > 0
                        ? m.topPositiveTags.slice(0, 2).map((t) => `#${t.tag}`).join(' ')
                        : m.topNegativeTags.length > 0
                        ? m.topNegativeTags.slice(0, 2).map((t) => `#${t.tag}`).join(' ')
                        : '—'}
                    </td>
                    <td className="py-2 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStudentId(m.student.id);
                          setSubTab('responses');
                        }}
                        className="h-8 px-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                      >
                        {m.responded ? '응답 보기' : '미응답'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SubTab 4: All Private Messages & Per-Friend Notes */}
      {subTab === 'notes' && (
        <div className="bento-card divide-y divide-black/[0.05]">
          {allPrivateNotes.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-600">
              학생들이 선생님께 남긴 비공개 메시지나 친구별 메모가 아직 없습니다.
            </div>
          ) : (
            allPrivateNotes.map((item) => (
              <div key={item.id} className="p-5 flex items-start gap-4">
                <MessageSquare className="w-4 h-4 text-slate-500 mt-1 shrink-0" />
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="font-semibold text-slate-900 text-sm">
                      {item.student.number}번 {item.student.name}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-semibold ${TYPE_TEXT_COLOR[item.sociometricType]}`}>
                      {item.sociometricType}
                    </span>
                    {item.targetName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-700 font-medium">
                          대상: {item.targetName} ({formatScoreLabel(item.score)})
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {item.text}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
