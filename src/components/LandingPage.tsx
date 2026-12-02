import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  Network,
  Shuffle,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { AuthErrorState } from '../App';
import { DotMatrixNumber, EqualizerBars } from './bento/DotMatrixNumber';

interface LandingPageProps {
  onSignIn: () => Promise<void>;
  onSignInRedirect: () => Promise<void>;
  onOpenStudentEntry: () => void;
  authError: AuthErrorState | null;
  signingIn: boolean;
}

const EASE_SPRING = [0.16, 1, 0.3, 1] as const;

const PREVIEW_NODES = [
  { id: '1', label: '김도윤', x: 175, y: 112, r: 21, gender: '남', mutual: 3, score: 88 },
  { id: '2', label: '이서준', x: 95, y: 74, r: 16, gender: '남', mutual: 2, score: 79 },
  { id: '3', label: '박하준', x: 105, y: 172, r: 16, gender: '남', mutual: 2, score: 74 },
  { id: '4', label: '김서연', x: 278, y: 126, r: 20, gender: '여', mutual: 3, score: 91 },
  { id: '5', label: '이하윤', x: 358, y: 78, r: 17, gender: '여', mutual: 2, score: 84 },
  { id: '6', label: '박지우', x: 365, y: 184, r: 16, gender: '여', mutual: 2, score: 78 },
  { id: '7', label: '최은우', x: 224, y: 218, r: 14, gender: '남', mutual: 0, score: 34 },
];

const PREVIEW_EDGES = [
  { from: 0, to: 1, type: 'mutual' },
  { from: 0, to: 2, type: 'mutual' },
  { from: 1, to: 2, type: 'mutual' },
  { from: 0, to: 3, type: 'mutual' },
  { from: 3, to: 4, type: 'mutual' },
  { from: 3, to: 5, type: 'mutual' },
  { from: 4, to: 5, type: 'mutual' },
  { from: 6, to: 0, type: 'oneway' },
  { from: 6, to: 3, type: 'oneway' },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onSignIn,
  onSignInRedirect,
  onOpenStudentEntry,
  authError,
  signingIn,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const isEmbeddedIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  const hoveredNode = PREVIEW_NODES.find((n) => n.id === hoveredId) || null;

  return (
    <div className="min-h-screen bg-[#E5E7EB] p-2 sm:p-3.5 lg:p-5 text-zinc-900">
      {/* Main Floating Bento Shell (#F5F6F8, rounded-[28px]) */}
      <div className="max-w-[1380px] mx-auto min-h-[calc(100vh-1rem)] sm:min-h-[calc(100vh-1.75rem)] lg:min-h-[calc(100vh-2.5rem)] bg-[#F5F6F8] rounded-[24px] sm:rounded-[28px] border border-white/80 shadow-[0_28px_70px_-24px_rgba(15,23,42,0.16)] flex flex-col overflow-hidden">
        {/* 3-Zone Top Bar */}
        <header className="px-4 sm:px-7 h-18 flex items-center justify-between gap-4 border-b border-black/[0.04] bg-[#F5F6F8]/90 backdrop-blur-sm sticky top-0 z-30">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="w-9 h-9 rounded-[12px] bg-[#18181B] flex items-center justify-center shadow-[0_8px_18px_-6px_rgba(24,24,27,0.45)] shrink-0">
              <svg viewBox="0 0 32 32" className="w-5 h-5" fill="none" aria-hidden="true">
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
            </span>
            <span className="text-base sm:text-lg font-bold tracking-tight text-zinc-900">
              7942 친구사이
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600">
            <a
              href="#workflow"
              className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0"
            >
              조사 흐름
            </a>
            <a
              href="#sociogram"
              className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0"
            >
              소시오그램·히트맵
            </a>
            <a
              href="#placement"
              className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0"
            >
              반배정 시뮬레이션
            </a>
            <a
              href="#privacy"
              className="hover:text-zinc-950 transition-colors whitespace-nowrap shrink-0"
            >
              데이터 보안
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenStudentEntry}
              className="inline-flex items-center gap-1.5 h-9.5 px-3 sm:px-3.5 text-xs sm:text-sm font-semibold text-zinc-700 bg-white border border-black/[0.08] rounded-full hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
            >
              <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="hidden sm:inline">학생 설문 입장</span>
              <span className="sm:hidden">학생 입장</span>
            </button>
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="inline-flex items-center justify-center h-9.5 px-4 text-xs sm:text-sm font-semibold text-white bg-[#18181B] rounded-full hover:bg-zinc-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[0_8px_18px_-8px_rgba(24,24,27,0.45)]"
            >
              {signingIn ? '로그인 중...' : '교사 로그인'}
            </button>
          </div>
        </header>

        <main id="top" className="flex-1 px-4 sm:px-7 py-6 sm:py-8 space-y-5">
          {/* Top Auth Feedback Banner */}
          {authError && (
            <div className="bento-card border-rose-200/80 bg-rose-50/90 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-0.5 text-sm text-rose-900">
                <p className="font-semibold">{authError.message}</p>
                {authError.code && (
                  <p className="text-xs font-mono text-rose-700">오류 코드: {authError.code}</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {authError.suggestRedirectOrNewTab && (
                  <>
                    <a
                      href={typeof window !== 'undefined' ? window.location.href : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-[#18181B] rounded-xl hover:bg-zinc-800 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      새 탭에서 열기
                    </a>
                    {!isEmbeddedIframe && (
                      <button
                        type="button"
                        onClick={onSignInRedirect}
                        disabled={signingIn}
                        className="h-9 px-3.5 text-xs font-semibold text-rose-900 bg-white border border-rose-200 rounded-xl hover:bg-rose-100 whitespace-nowrap cursor-pointer"
                      >
                        현재 창에서 로그인
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="h-9 px-3.5 text-xs font-semibold text-zinc-800 bg-white border border-black/[0.08] rounded-xl hover:bg-zinc-50 whitespace-nowrap cursor-pointer"
                >
                  팝업 다시 시도
                </button>
              </div>
            </div>
          )}

          {/* Hero Bento Split Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left Primary Hero Bento Card */}
            <motion.div
              initial={{ opacity: 0, y: 16, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.5, ease: EASE_SPRING }}
              className="lg:col-span-6 bento-card p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-8"
            >
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2.5">
                  <div
                    className="w-9 h-9 rounded-full shrink-0 shadow-[0_6px_16px_-4px_rgba(234,88,12,0.4)] flex items-center justify-center"
                    style={{
                      background:
                        'radial-gradient(circle at 30% 25%, #FDE68A 0%, #FB923C 42%, #EA580C 85%, #C2410C 100%)',
                    }}
                    aria-hidden="true"
                  >
                    <Sparkles className="w-4 h-4 text-white" />
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-zinc-600">
                    초·중·고 학급 경영을 위한 교우관계 · 반배정 플랫폼
                  </p>
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[2.5rem] font-bold tracking-[-0.025em] text-zinc-900 leading-[1.2]">
                  시트 명단 등록부터 소시오메트리 분석과 반배정까지 한 화면에서
                </h1>

                <p className="text-[15px] sm:text-base text-zinc-600 leading-[1.6] max-w-xl">
                  교사는 Google 계정으로 학급 명단과 문항을 관리하고, 학생은 별도 로그인 없이 전용
                  입장 창에서 학급 코드와 개인 코드만으로 안전하게 응답합니다.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={signingIn}
                    className="inline-flex items-center gap-2.5 h-12 px-5 text-sm font-semibold text-white bg-[#18181B] rounded-2xl hover:bg-zinc-800 disabled:opacity-60 transition-all active:scale-[0.985] whitespace-nowrap cursor-pointer shadow-[0_12px_24px_-8px_rgba(24,24,27,0.45)]"
                  >
                    <span className="w-5 h-5 rounded-md bg-white inline-flex items-center justify-center shrink-0">
                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#EA4335"
                          d="M12 5.04c1.94 0 3.51.68 4.75 1.81l3.48-3.48C18.14 1.38 15.33 0 12 0 7.31 0 3.25 2.69 1.28 6.6l4.06 3.15C6.31 6.86 8.92 5.04 12 5.04z"
                        />
                        <path
                          fill="#4285F4"
                          d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.72 2.89c2.17-2 3.7-4.95 3.7-8.71z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.34 14.25c-.24-.73-.38-1.51-.38-2.25s.14-1.52.38-2.25L1.28 6.6C.46 8.24 0 10.06 0 12s.46 3.76 1.28 5.4l4.06-3.15z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.72-2.89c-1.07.72-2.45 1.15-4.21 1.15-3.08 0-5.69-1.82-6.66-4.71L1.28 17.4C3.25 21.31 7.31 24 12 24z"
                        />
                      </svg>
                    </span>
                    {signingIn ? 'Google 로그인 창 여는 중...' : '교사 Google 로그인'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenStudentEntry}
                    className="inline-flex items-center gap-2 h-12 px-5 text-sm font-semibold text-zinc-800 bg-[#F5F6F8] hover:bg-zinc-200/70 border border-black/[0.06] rounded-2xl transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4 text-emerald-700" />
                    학생 설문 입장 (코드 입력)
                  </button>
                </div>

                <div className="pt-4 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    샘플 5학년 3반 학급 데이터 즉시 체험 가능
                  </span>
                  {isEmbeddedIframe && (
                    <a
                      href={typeof window !== 'undefined' ? window.location.href : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-zinc-600 hover:text-zinc-950 underline underline-offset-2 whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      새 탭에서 열기
                    </a>
                  )}
                </div>
              </div>
            </motion.div>

            {/* Right Bento Stack: Sociogram Preview + Green/Orange Dot-Matrix KPI Preview */}
            <div className="lg:col-span-6 flex flex-col gap-4">
              {/* Interactive Sociogram Preview Bento Card */}
              <motion.div
                initial={{ opacity: 0, y: 16, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 0.52, delay: 0.08, ease: EASE_SPRING }}
                className="bento-card p-5 sm:p-6 flex-1 flex flex-col justify-between relative"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                  <div>
                    <p className="text-sm font-bold text-zinc-900">학급 교우관계망 미리보기</p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      노드에 마우스를 올려 상호 친구와 일방 선택을 확인하세요
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-zinc-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 bg-emerald-600 inline-block" />
                      상호 선택
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 bg-zinc-400 inline-block" />
                      일방 선택
                    </span>
                  </div>
                </div>

                <div className="flex-1 flex items-center justify-center min-h-[210px] relative">
                  <svg
                    viewBox="0 0 460 258"
                    className="w-full h-auto max-h-[245px]"
                    role="img"
                    aria-label="학급 교우관계망 예시 그래프"
                  >
                    <defs>
                      <marker
                        id="landing-arrow"
                        viewBox="0 0 10 10"
                        refX="22"
                        refY="5"
                        markerWidth="5"
                        markerHeight="5"
                        orient="auto"
                      >
                        <path d="M 0 0 L 10 5 L 0 10 z" fill="#94A3B8" />
                      </marker>
                    </defs>
                    {PREVIEW_EDGES.map((edge, idx) => {
                      const a = PREVIEW_NODES[edge.from];
                      const b = PREVIEW_NODES[edge.to];
                      const isHighlighted =
                        !hoveredId || hoveredId === a.id || hoveredId === b.id;
                      return (
                        <line
                          key={idx}
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke={edge.type === 'mutual' ? '#16A34A' : '#94A3B8'}
                          strokeWidth={edge.type === 'mutual' ? 2.4 : 1.4}
                          strokeDasharray={edge.type === 'oneway' ? '4 3' : undefined}
                          markerEnd={edge.type === 'oneway' ? 'url(#landing-arrow)' : undefined}
                          opacity={isHighlighted ? 0.9 : 0.16}
                          className="transition-opacity duration-150"
                        />
                      );
                    })}

                    {PREVIEW_NODES.map((node) => {
                      const isHighlighted = !hoveredId || hoveredId === node.id;
                      const fill =
                        node.mutual === 0
                          ? '#EA580C'
                          : node.gender === '남'
                          ? '#4338CA'
                          : '#9D174D';
                      return (
                        <g
                          key={node.id}
                          transform={`translate(${node.x}, ${node.y})`}
                          onMouseEnter={() => setHoveredId(node.id)}
                          onMouseLeave={() => setHoveredId(null)}
                          className="cursor-pointer transition-opacity duration-150"
                          opacity={isHighlighted ? 1 : 0.28}
                        >
                          <circle
                            r={node.r}
                            fill={fill}
                            stroke="#FFFFFF"
                            strokeWidth={2.5}
                          />
                          <text
                            y={node.r + 14}
                            textAnchor="middle"
                            className="fill-zinc-800 text-[12px] font-medium select-none"
                          >
                            {node.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  {/* Dark Floating Hover Insight Pill */}
                  {hoveredNode && (
                    <div className="pointer-events-none absolute top-2 right-2 px-3 py-2 rounded-xl bg-[#18181B] text-white text-xs shadow-lg border border-white/10">
                      <p className="font-bold">{hoveredNode.label}</p>
                      <p className="text-[11px] text-zinc-300 tabular-nums mt-0.5">
                        소속감 {hoveredNode.score}점 · 상호 친구 {hoveredNode.mutual}명
                      </p>
                    </div>
                  )}
                </div>

                <div className="pt-2.5 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 tabular-nums">
                  <span className="inline-flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-indigo-700 inline-block" />남
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-pink-800 inline-block" />여
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-orange-600 inline-block" />
                      관심 필요
                    </span>
                  </span>
                  <span>상호 연결 7쌍 · 관심 대상 1명</span>
                </div>
              </motion.div>

              {/* Signature Green & Orange Dot-Matrix Preview Strip */}
              <div className="grid grid-cols-2 gap-4">
                <motion.div
                  initial={{ opacity: 0, y: 16, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.52, delay: 0.16, ease: EASE_SPRING }}
                  className="bento-mesh-green rounded-[22px] p-5 text-white flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white/95">학급 소속감 예시</span>
                    <span className="text-[11px] text-white/80">100점 만점</span>
                  </div>
                  <DotMatrixNumber value={82} suffix="점" animateDelayMs={240} />
                  <EqualizerBars bars={[44, 62, 78, 86, 70, 92, 80, 64, 74, 88, 76, 68]} />
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 16, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.52, delay: 0.22, ease: EASE_SPRING }}
                  className="bento-mesh-orange rounded-[22px] p-5 text-white flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white/95">상호 친구 연결</span>
                    <span className="text-[11px] text-white/80">호혜율 72%</span>
                  </div>
                  <DotMatrixNumber value={14} suffix="쌍" animateDelayMs={340} />
                  <EqualizerBars bars={[38, 54, 72, 60, 84, 76, 52, 68, 90, 64, 58, 72]} />
                </motion.div>
              </div>
            </div>
          </section>

          {/* 4-Card Bento Feature Grid */}
          <section id="workflow" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              id="sheet-sync"
              className="bento-card p-6 space-y-3 hover:-translate-y-0.5 transition-transform duration-200"
            >
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200/60 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
              </div>
              <h3 className="text-[15px] font-bold text-zinc-900">
                01. 시트 명단 · 학생 포털
              </h3>
              <p className="text-[13.5px] text-zinc-600 leading-relaxed">
                구글 시트 명단을 그대로 붙여넣고 개인 코드를 자동 생성합니다. 인쇄용 코드표와 학급
                코드 입장 창을 제공합니다.
              </p>
            </div>

            <div
              id="sociogram"
              className="bento-card p-6 space-y-3 hover:-translate-y-0.5 transition-transform duration-200"
            >
              <div className="w-10 h-10 rounded-2xl bg-sky-50 border border-sky-200/60 flex items-center justify-center">
                <Network className="w-5 h-5 text-sky-700" />
              </div>
              <h3 className="text-[15px] font-bold text-zinc-900">
                02. 소시오그램 · 5단계 히트맵
              </h3>
              <p className="text-[13.5px] text-zinc-600 leading-relaxed">
                상호·일방·불편 관계를 네트워크 그래프로 확인하고, 5단계(+2~-2) 친밀도 교차 히트맵으로
                짝·모둠 관계를 파악합니다.
              </p>
            </div>

            <div
              id="placement"
              className="bento-card p-6 space-y-3 hover:-translate-y-0.5 transition-transform duration-200"
            >
              <div className="w-10 h-10 rounded-2xl bg-violet-50 border border-violet-200/60 flex items-center justify-center">
                <Shuffle className="w-5 h-5 text-violet-700" />
              </div>
              <h3 className="text-[15px] font-bold text-zinc-900">
                03. 자동 리포트 · 반배정
              </h3>
              <p className="text-[13.5px] text-zinc-600 leading-relaxed">
                소속감·영향력·고립 지표를 자동 산출하고, 갈등 분리와 상호 지지 친구 보장을 반영한
                반배정을 시뮬레이션합니다.
              </p>
            </div>

            <div
              id="privacy"
              className="bento-card p-6 space-y-3 hover:-translate-y-0.5 transition-transform duration-200"
            >
              <div className="w-10 h-10 rounded-2xl bg-orange-50 border border-orange-200/60 flex items-center justify-center">
                <Lock className="w-5 h-5 text-orange-700" />
              </div>
              <h3 className="text-[15px] font-bold text-zinc-900">
                04. 담임 교사 전용 격리
              </h3>
              <p className="text-[13.5px] text-zinc-600 leading-relaxed">
                모든 응답과 상담 메모는 Firebase 보안 규칙으로 담임 교사 계정에서만 열람되며, 학생은
                타인의 응답을 볼 수 없습니다.
              </p>
            </div>
          </section>

          {/* Bottom Schema Strip */}
          <footer className="bento-card px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-zinc-500">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-zinc-800">지원 시트 열 구조</span>
              <span className="font-mono text-zinc-600">
                학생ID · 번호 · 이름 · 성별 · 개인 코드 · 상태
              </span>
            </div>
            <span>7942 친구사이 · 학급 교우관계 조사 · 소시오메트리 분석 · 반배정 도구</span>
          </footer>
        </main>
      </div>
    </div>
  );
};
