import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ClipboardCopy,
  Compass,
  FileText,
  Grid3X3,
  Network,
  Printer,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { ClassAnalytics, IsolationRiskLevel, Student, Survey, SurveyResponse } from '../types';
import { computeClassAnalytics } from '../utils/sociometry';
import { PageHeader } from './ui/PageHeader';
import { Button } from './ui/Button';
import { EmptyState } from './ui/EmptyState';
import { useToast } from './ui/ToastProvider';
import { DotMatrixNumber, EqualizerBars } from './bento/DotMatrixNumber';

interface SociometryReportPanelProps {
  survey: Survey;
  students: Student[];
  responses: SurveyResponse[];
  onInspectStudent: (studentId: string) => void;
  onNavigateTab: (tab: 'roster' | 'sociogram' | 'heatmap' | 'analytics') => void;
  onOpenShareModal?: () => void;
}

type IndexSortKey = 'belongingAsc' | 'influenceDesc' | 'bridgeDesc' | 'number';

const RISK_TEXT_STYLE: Record<IsolationRiskLevel, string> = {
  높음: 'text-red-700 font-semibold',
  주의: 'text-amber-700 font-semibold',
  안정: 'text-emerald-700 font-medium',
};

function buildPlainTextReport(survey: Survey, analytics: ClassAnalytics): string {
  const r = analytics.sociometryReport;
  const fmtList = (list: ClassAnalytics['metricsList']) =>
    list.length > 0
      ? list
          .map(
            (m) =>
              `${m.student.number}번 ${m.student.name}(소속감 ${m.belongingScore}, 영향력 ${m.influenceScore})`
          )
          .join(', ')
      : '해당 없음';

  const lines: string[] = [
    `[7942 교우관계 소시오메트리 요약 리포트]`,
    `학급: ${survey.className} (${survey.academicYear}) / 조사명: ${survey.title}`,
    `응답 현황: ${analytics.respondedCount} / ${analytics.totalStudents}명 (${analytics.responseRate}%)`,
    ``,
    `1. 핵심 학급 지표`,
    `- 학급 평균 소속감: ${r.classAvgBelonging}점 / 100점`,
    `- 학급 평균 친밀도: ${
      analytics.closenessSummary.classAvgCloseness !== null
        ? `${analytics.closenessSummary.classAvgCloseness > 0 ? '+' : ''}${analytics.closenessSummary.classAvgCloseness.toFixed(2)}`
        : '—'
    }`,
    `- 상호 호혜율: ${analytics.reciprocityRate}% (상호 친구 ${analytics.mutualPairCount}쌍, 핵심 단짝 ${analytics.closenessSummary.bestMutualPairs.length}쌍)`,
    `- 긍정 네트워크 밀도: ${r.networkDensity}% · 또래 그룹 ${r.clusterCount}개 · 영향력 분포: ${r.influenceConcentration}`,
    ``,
    `2. 주요 소시오메트리 역할군`,
    `- 핵심 영향력 리더: ${fmtList(r.topInfluencers)}`,
    `- 집단 간 가교 학생: ${fmtList(r.bridgeStudents)}`,
    `- 고립·소속감 저하 학생(${r.isolatedStudents.length}명): ${fmtList(r.isolatedStudents)}`,
    `- 불편·갈등 주의 관찰 학생(${r.conflictRiskStudents.length}명): ${fmtList(r.conflictRiskStudents)}`,
    ``,
    `3. 자동 진단 핵심 소견`,
    ...r.findings.map((f, i) => `${i + 1}) [${f.severity}] ${f.title} — ${f.detail}`),
    ``,
    `4. 학급 지도 및 모둠 배정 제언`,
    ...r.recommendations.map((rec, i) => `${i + 1}) [${rec.priority}] ${rec.title} — ${rec.detail}`),
  ];
  return lines.join('\n');
}

export const SociometryReportPanel: React.FC<SociometryReportPanelProps> = ({
  survey,
  students,
  responses,
  onInspectStudent,
  onNavigateTab,
  onOpenShareModal,
}) => {
  const { showToast } = useToast();
  const [sortBy, setSortBy] = useState<IndexSortKey>('belongingAsc');
  const [copiedReport, setCopiedReport] = useState(false);

  const analytics = useMemo(
    () => computeClassAnalytics(students, responses, 'all'),
    [students, responses]
  );

  const report = analytics.sociometryReport;

  const sortedStudents = useMemo(() => {
    const arr = [...analytics.metricsList];
    arr.sort((a, b) => {
      switch (sortBy) {
        case 'belongingAsc':
          return a.belongingScore - b.belongingScore || a.positiveIn - b.positiveIn;
        case 'influenceDesc':
          return b.influenceScore - a.influenceScore || b.positiveInTotal - a.positiveInTotal;
        case 'bridgeDesc':
          return b.bridgeScore - a.bridgeScore || b.influenceScore - a.influenceScore;
        case 'number':
        default:
          return a.student.number - b.student.number;
      }
    });
    return arr;
  }, [analytics.metricsList, sortBy]);

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextReport(survey, analytics));
      setCopiedReport(true);
      showToast('소시오메트리 요약 리포트를 클립보드에 복사했습니다.', 'success');
      setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      showToast('클립보드 복사가 제한되었습니다. 리포트 인쇄 기능을 이용해 주세요.', 'error');
    }
  };

  if (students.length === 0 || responses.length < 2) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="소시오메트리 리포트"
          subtitle={`${survey.className} · ${survey.title}`}
        />
        <EmptyState
          icon={<FileText className="w-6 h-6" />}
          title="소시오메트리 요약 리포트를 생성하려면 최소 2명 이상의 응답이 필요합니다"
          description="학생 명단을 등록하고 설문 응답이 수집되면 소속감·영향력·가교 지수와 고립·갈등 위험군 진단 리포트가 자동으로 생성됩니다."
          actionLabel={students.length === 0 ? '학생 명단 등록하기' : '학생 입장 창 공유하기'}
          onAction={
            students.length === 0
              ? () => onNavigateTab('roster')
              : onOpenShareModal || (() => onNavigateTab('roster'))
          }
          secondaryActionLabel={students.length > 0 ? '학생 명단 확인' : undefined}
          onSecondaryAction={students.length > 0 ? () => onNavigateTab('roster') : undefined}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Unified Page Header */}
      <PageHeader
        title={`소시오메트리 리포트 · ${survey.className}`}
        subtitle={`${survey.academicYear} · ${survey.title} · 응답 ${analytics.respondedCount}/${analytics.totalStudents}명 (${analytics.responseRate}%)`}
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <Button variant="secondary" size="sm" onClick={() => onNavigateTab('sociogram')}>
              <Network className="w-4 h-4 text-blue-700" />
              연결 강도망
            </Button>
            <Button variant="secondary" size="sm" onClick={() => onNavigateTab('heatmap')}>
              <Grid3X3 className="w-4 h-4 text-emerald-700" />
              친밀도 히트맵
            </Button>
            <Button variant="secondary" size="sm" onClick={handleCopyReport}>
              {copiedReport ? (
                <Check className="w-4 h-4 text-emerald-700" />
              ) : (
                <ClipboardCopy className="w-4 h-4" />
              )}
              {copiedReport ? '요약 복사됨' : '요약 복사'}
            </Button>
            <Button variant="primary" size="sm" onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              리포트 인쇄
            </Button>
          </div>
        }
      />

      {/* 4-Column Core Sociometry KPI Strip — Signature Mesh + White Bento Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Green Mesh KPI: Class Belonging */}
        <div className="bento-mesh-green rounded-[22px] p-5 text-white relative overflow-hidden flex flex-col justify-between min-h-[158px] print-avoid-break">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[12px] font-semibold text-white/90">학급 평균 소속감</p>
              <p className="text-[11px] text-white/75 mt-0.5 tabular-nums">
                안정 소속 {analytics.metricsList.filter((m) => m.isolationRisk === '안정').length}명 · 친밀도{' '}
                {analytics.closenessSummary.classAvgCloseness !== null
                  ? `${analytics.closenessSummary.classAvgCloseness > 0 ? '+' : ''}${analytics.closenessSummary.classAvgCloseness.toFixed(2)}`
                  : '—'}
              </p>
            </div>
            <span className="text-[11px] font-semibold text-white/90 bg-white/15 px-2 py-0.5 rounded-lg tabular-nums">
              / 100
            </span>
          </div>
          <div className="my-2.5">
            <DotMatrixNumber value={report.classAvgBelonging} size="sm" />
          </div>
          <EqualizerBars count={28} />
        </div>

        {/* Orange Mesh KPI: Reciprocity & Cohesion */}
        <div className="bento-mesh-orange rounded-[22px] p-5 text-white relative overflow-hidden flex flex-col justify-between min-h-[158px] print-avoid-break">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[12px] font-semibold text-white/90">네트워크 응집 · 호혜율</p>
              <p className="text-[11px] text-white/80 mt-0.5 tabular-nums">
                연결 밀도 {report.networkDensity}% · 또래 그룹 {report.clusterCount}개
              </p>
            </div>
            <span className="text-[11px] font-semibold text-white/90 bg-white/15 px-2 py-0.5 rounded-lg tabular-nums">
              %
            </span>
          </div>
          <div className="my-2.5">
            <DotMatrixNumber value={analytics.reciprocityRate} size="sm" />
          </div>
          <EqualizerBars count={28} />
        </div>

        {/* White Bento KPI: Influence Structure */}
        <div className="bento-card p-5 flex flex-col justify-between min-h-[158px] print-avoid-break">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-semibold text-zinc-500">영향력 구조</p>
            <div className="w-8 h-8 rounded-xl bg-[#F5F6F8] border border-black/[0.04] flex items-center justify-center text-zinc-700">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-[26px] font-bold text-zinc-900 tracking-tight tabular-nums my-2">
            {report.influenceConcentration}
          </p>
          <p className="text-xs text-zinc-500 tabular-nums">
            핵심 리더 <strong className="text-zinc-800">{report.topInfluencers.length}명</strong> · 가교 역할{' '}
            <strong className="text-zinc-800">{report.bridgeStudents.length}명</strong>
          </p>
        </div>

        {/* White Bento KPI: Isolation & Conflict Watch */}
        <div className="bento-card p-5 flex flex-col justify-between min-h-[158px] print-avoid-break">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-semibold text-zinc-500">고립 · 갈등 관찰 필요</p>
            <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200/60 flex items-center justify-center text-amber-600">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-[26px] font-bold text-amber-600 tracking-tight tabular-nums my-2">
            {report.isolatedStudents.length + report.conflictRiskStudents.length}건
          </p>
          <p className="text-xs text-zinc-500 tabular-nums">
            고립 위험 <strong className="text-zinc-800">{report.isolatedStudents.length}명</strong> · 갈등 주의{' '}
            <strong className="text-zinc-800">{report.conflictRiskStudents.length}명</strong>
          </p>
        </div>
      </div>

      {/* Main Grid: Diagnostic Findings & Actionable Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Automated Diagnostic Findings */}
        <section className="lg:col-span-6 bento-card p-5 sm:p-6 flex flex-col space-y-4 print-avoid-break">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#F5F6F8] border border-black/[0.05] flex items-center justify-center text-zinc-800 shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-zinc-900">학급 관계망 자동 진단 소견</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                소속감·영향력·연결 밀도·갈등 데이터를 종합해 자동으로 도출한 요약입니다.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {report.findings.map((finding) => (
              <div key={finding.id} className="py-3.5 first:pt-1 last:pb-0 space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      finding.severity === '주의'
                        ? 'text-red-700'
                        : finding.severity === '관찰'
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {finding.severity}
                  </span>
                  <span className="text-slate-300">·</span>
                  <h3 className="text-sm font-semibold text-slate-900">{finding.title}</h3>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{finding.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Actionable Classroom Guidance */}
        <section className="lg:col-span-6 bento-card p-5 sm:p-6 flex flex-col space-y-4 print-avoid-break">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200/60 flex items-center justify-center text-emerald-700 shrink-0">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-zinc-900">
                맞춤형 학급 지도 · 모둠 배정 제언
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                고립 학생의 긍정 접점과 가교 학생 데이터를 기반으로 제안하는 실천 방안입니다.
              </p>
            </div>
          </div>

          {report.recommendations.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-xs text-slate-600">
              현재 시급한 개입이 필요한 위험 신호가 없습니다. 기존 학급 활동을 안정적으로 유지해
              주세요.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 flex-1">
              {report.recommendations.map((rec) => (
                <div key={rec.id} className="py-3.5 first:pt-1 last:pb-0 space-y-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`font-semibold ${
                        rec.priority === '우선'
                          ? 'text-red-700'
                          : rec.priority === '권장'
                          ? 'text-blue-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {rec.priority}
                    </span>
                    <span className="text-slate-300">·</span>
                    <h3 className="text-sm font-semibold text-slate-900">{rec.title}</h3>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{rec.detail}</p>
                  {rec.targetStudentIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2.5 pt-0.5 no-print">
                      {Array.from(new Set(rec.targetStudentIds)).map((sid) => {
                        const m = analytics.metricsById[sid];
                        if (!m) return null;
                        return (
                          <button
                            key={sid}
                            type="button"
                            onClick={() => onInspectStudent(sid)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                          >
                            {m.student.number}번 {m.student.name}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom 2-Column Split: Student Sociometry Index Table + Key Role Groups */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <section className="xl:col-span-8 bento-card overflow-hidden">
          <div className="px-5 py-4 border-b border-black/[0.05] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-zinc-900">
                학생별 소속감 · 영향력 · 가교 지표 분포
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                소속감(상호 유대·긍정 수용), 영향력(가중 호감·2단계 중심성), 가교(이질 집단 연결)를
                0~100점으로 산출했습니다.
              </p>
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as IndexSortKey)}
              aria-label="소시오메트리 지표 정렬"
              className="h-9 text-xs font-medium border border-black/[0.08] rounded-xl px-3 bg-white text-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600/20 focus-visible:border-violet-600 no-print"
            >
              <option value="belongingAsc">소속감 낮은 순 (고립 우선 점검)</option>
              <option value="influenceDesc">영향력 높은 순 (리더 파악)</option>
              <option value="bridgeDesc">가교 지수 높은 순</option>
              <option value="number">출석 번호순</option>
            </select>
          </div>

          <div className="overflow-x-auto print-expand">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="h-10 bg-[#F7F8FA] border-b border-black/[0.05] text-xs text-zinc-500 font-semibold">
                  <th className="px-4 text-left whitespace-nowrap">학생</th>
                  <th className="px-3 text-left whitespace-nowrap min-w-[145px]">소속감 지수</th>
                  <th className="px-3 text-left whitespace-nowrap min-w-[145px]">영향력 지수</th>
                  <th className="px-3 text-right whitespace-nowrap">가교</th>
                  <th className="px-3 text-left whitespace-nowrap">고립 위험</th>
                  <th className="px-3 text-left whitespace-nowrap">관계 유형</th>
                  <th className="px-4 text-right whitespace-nowrap no-print">상세</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.04]">
                {sortedStudents.map((m) => (
                  <tr key={m.student.id} className="hover:bg-[#F7F8FA] transition-colors h-11">
                    <td className="py-2 px-4 whitespace-nowrap">
                      <span className="font-mono text-xs text-slate-500 mr-2 tabular-nums">
                        {String(m.student.number).padStart(2, '0')}
                      </span>
                      <span className="font-semibold text-slate-900">{m.student.name}</span>
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              m.belongingScore >= 60
                                ? 'bg-emerald-600'
                                : m.belongingScore >= 35
                                ? 'bg-blue-600'
                                : 'bg-amber-600'
                            }`}
                            style={{ width: `${m.belongingScore}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-800 w-7 text-right tabular-nums">
                          {m.belongingScore}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full bg-slate-800"
                            style={{ width: `${m.influenceScore}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-800 w-7 text-right tabular-nums">
                          {m.influenceScore}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {m.bridgeScore}
                    </td>
                    <td
                      className={`py-2 px-3 text-xs whitespace-nowrap ${RISK_TEXT_STYLE[m.isolationRisk]}`}
                    >
                      {m.isolationRisk}
                    </td>
                    <td className="py-2 px-3 text-xs whitespace-nowrap text-slate-700">
                      {m.sociometricType}
                    </td>
                    <td className="py-2 px-4 text-right whitespace-nowrap no-print">
                      <button
                        type="button"
                        onClick={() => onInspectStudent(m.student.id)}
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
        </section>

        {/* Right (4 cols): Role-Based Key Student Summary */}
        <section className="xl:col-span-4 bento-card divide-y divide-black/[0.05] print-avoid-break">
          {/* Top Influencers */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Users className="w-4 h-4 text-blue-700" />
                핵심 영향력 리더
              </span>
              <span className="text-xs font-mono text-slate-600 tabular-nums">
                {report.topInfluencers.length}명
              </span>
            </div>
            {report.topInfluencers.length === 0 ? (
              <p className="text-xs text-slate-500">해당 학생 없음</p>
            ) : (
              <div className="space-y-1">
                {report.topInfluencers.map((m) => (
                  <button
                    key={m.student.id}
                    type="button"
                    onClick={() => onInspectStudent(m.student.id)}
                    className="w-full flex items-center justify-between text-xs py-1.5 px-2 -mx-2 rounded-md hover:bg-slate-50 hover:text-blue-700 cursor-pointer tabular-nums"
                  >
                    <span className="font-semibold text-slate-900">
                      {m.student.number}번 {m.student.name}
                    </span>
                    <span className="text-slate-600">
                      영향력 <strong className="text-blue-700">{m.influenceScore}</strong> · 매우친함{' '}
                      {m.veryCloseIn}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bridge Students */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <Network className="w-4 h-4 text-emerald-700" />
                집단 간 가교 학생
              </span>
              <span className="text-xs font-mono text-slate-600 tabular-nums">
                {report.bridgeStudents.length}명
              </span>
            </div>
            <p className="text-xs text-slate-600">
              서로 다른 또래 그룹·성별을 연결하는 소통 허브 역할을 합니다.
            </p>
            {report.bridgeStudents.length === 0 ? (
              <p className="text-xs text-slate-500">해당 학생 없음</p>
            ) : (
              <div className="space-y-1">
                {report.bridgeStudents.map((m) => (
                  <button
                    key={m.student.id}
                    type="button"
                    onClick={() => onInspectStudent(m.student.id)}
                    className="w-full flex items-center justify-between text-xs py-1.5 px-2 -mx-2 rounded-md hover:bg-slate-50 hover:text-blue-700 cursor-pointer tabular-nums"
                  >
                    <span className="font-semibold text-slate-900">
                      {m.student.number}번 {m.student.name}
                    </span>
                    <span className="text-slate-600">
                      가교 <strong className="text-emerald-700">{m.bridgeScore}</strong> · 상호{' '}
                      {m.mutualIds.length}명
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Isolated Students */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                고립 · 소속감 저하 학생
              </span>
              <span className="text-xs font-mono text-amber-700 font-semibold tabular-nums">
                {report.isolatedStudents.length}명
              </span>
            </div>
            {report.isolatedStudents.length === 0 ? (
              <p className="text-xs text-emerald-700">고립 위험 학생이 감지되지 않았습니다.</p>
            ) : (
              <div className="space-y-2">
                {report.isolatedStudents.map((m) => {
                  const partners = m.recommendedPeerIds
                    .map((id) => analytics.metricsById[id]?.student.name)
                    .filter(Boolean);
                  return (
                    <div key={m.student.id} className="space-y-0.5">
                      <button
                        type="button"
                        onClick={() => onInspectStudent(m.student.id)}
                        className="w-full flex items-center justify-between text-xs py-1 px-2 -mx-2 rounded-md hover:bg-slate-50 hover:text-blue-700 cursor-pointer tabular-nums"
                      >
                        <span className="font-semibold text-slate-900">
                          {m.student.number}번 {m.student.name}
                        </span>
                        <span className="text-amber-700 font-mono font-semibold">
                          소속감 {m.belongingScore} · 상호 {m.mutualIds.length}
                        </span>
                      </button>
                      {partners.length > 0 && (
                        <p className="text-xs text-slate-600">
                          추천 모둠 파트너: {partners.join(', ')}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Conflict Risk Students */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800">
                <ShieldAlert className="w-4 h-4 text-red-600" />
                불편 · 갈등 주의 관찰 학생
              </span>
              <span className="text-xs font-mono text-red-700 font-semibold tabular-nums">
                {report.conflictRiskStudents.length}명
              </span>
            </div>
            {report.conflictRiskStudents.length === 0 ? (
              <p className="text-xs text-slate-500">갈등 주의 학생이 없습니다.</p>
            ) : (
              <div className="space-y-1">
                {report.conflictRiskStudents.map((m) => (
                  <button
                    key={m.student.id}
                    type="button"
                    onClick={() => onInspectStudent(m.student.id)}
                    className="w-full flex items-center justify-between text-xs py-1.5 px-2 -mx-2 rounded-md hover:bg-slate-50 hover:text-blue-700 cursor-pointer tabular-nums"
                  >
                    <span className="font-semibold text-slate-900">
                      {m.student.number}번 {m.student.name}
                    </span>
                    <span className="text-red-700 font-mono">
                      불편(-2) {m.receivedScoreCounts[-2]} · 어색 {m.receivedScoreCounts[-1]}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
