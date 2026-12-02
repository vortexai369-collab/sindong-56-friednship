import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Send,
} from 'lucide-react';
import {
  CLOSENESS_OPTIONS,
  ClosenessScore,
  NEGATIVE_RELATION_TAGS,
  PeerRating,
  POSITIVE_RELATION_TAGS,
  SCHEMA_LIMITS,
  SurveyAnswer,
  SurveyInvite,
} from '../types';
import { fetchInviteByCodes, submitStudentResponse } from '../services/firestoreService';
import { sanitizeCode } from '../utils/sociometry';
import { CLOSENESS_SCALE } from '../constants/closenessTheme';
import { Button } from './ui/Button';

interface StudentSurveyPortalProps {
  initialJoinCode?: string;
  initialAccessCode?: string;
  isKioskMode?: boolean;
  standaloneMode?: boolean;
  onExitToTeacher?: () => void;
  onExitToLanding?: () => void;
}

interface DraftRating {
  score: ClosenessScore;
  tags: string[];
  note: string;
}

type PortalStage = 'questions' | 'rating' | 'review';

function getScoreBadgeClasses(score: ClosenessScore | undefined): string {
  switch (score) {
    case 2:
      return 'text-emerald-700 font-semibold';
    case 1:
      return 'text-blue-700 font-semibold';
    case 0:
      return 'text-slate-600 font-medium';
    case -1:
      return 'text-amber-700 font-semibold';
    case -2:
      return 'text-red-700 font-semibold';
    default:
      return 'text-slate-500';
  }
}

function getScoreShortText(score: ClosenessScore | undefined): string {
  if (score === undefined) return '미선택';
  const meta = CLOSENESS_SCALE[score];
  return `${meta.label} ${meta.shortLabel}`;
}

function getOptionActiveStyle(score: ClosenessScore): string {
  switch (score) {
    case 2:
      return 'bg-emerald-50 border-emerald-600 text-emerald-950 shadow-[0_6px_16px_-8px_rgba(5,150,105,0.3)]';
    case 1:
      return 'bg-blue-50 border-blue-600 text-blue-950 shadow-[0_6px_16px_-8px_rgba(37,99,235,0.28)]';
    case 0:
      return 'bg-zinc-100 border-zinc-700 text-zinc-900';
    case -1:
      return 'bg-amber-50 border-amber-500 text-amber-950 shadow-[0_6px_16px_-8px_rgba(217,119,6,0.28)]';
    case -2:
      return 'bg-rose-50 border-rose-600 text-rose-950 shadow-[0_6px_16px_-8px_rgba(225,29,72,0.3)]';
  }
}

export const StudentSurveyPortal: React.FC<StudentSurveyPortalProps> = ({
  initialJoinCode = '',
  initialAccessCode = '',
  isKioskMode = false,
  standaloneMode = false,
  onExitToTeacher,
  onExitToLanding,
}) => {
  const [joinCodeInput, setJoinCodeInput] = useState(sanitizeCode(initialJoinCode));
  const [accessCodeInput, setAccessCodeInput] = useState(sanitizeCode(initialAccessCode));
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [loadingInvite, setLoadingInvite] = useState(false);

  const [invite, setInvite] = useState<SurveyInvite | null>(null);
  const [stage, setStage] = useState<PortalStage>('questions');
  const [activeQuestionIndex, setActiveQuestionIndex] = useState<number>(0);
  const [questionSelections, setQuestionSelections] = useState<Record<string, string[]>>({});
  const [questionConfirmedEmpty, setQuestionConfirmedEmpty] = useState<Record<string, boolean>>({});

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [ratingsMap, setRatingsMap] = useState<Record<string, DraftRating>>({});
  const [teacherNote, setTeacherNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedDone, setSubmittedDone] = useState(false);

  const accessCodeRef = useRef<HTMLInputElement | null>(null);
  const hasPrefilledJoin = Boolean(sanitizeCode(initialJoinCode));

  const loadInvite = async (jCode: string, aCode: string) => {
    const cleanJoin = sanitizeCode(jCode);
    const cleanAccess = sanitizeCode(aCode);
    if (cleanJoin.length < 4 || cleanAccess.length < 4) {
      setLookupError('학급 코드와 개인 코드를 모두 정확히 입력해 주세요.');
      return;
    }

    setLoadingInvite(true);
    setLookupError(null);
    try {
      const found = await fetchInviteByCodes(cleanJoin, cleanAccess);
      if (!found) {
        setLookupError('일치하는 학생 정보를 찾을 수 없습니다. 코드를 다시 확인해 주세요.');
        return;
      }
      if (found.surveyStatus !== 'open') {
        setLookupError('현재 마감된 조사입니다. 선생님께 문의해 주세요.');
        return;
      }
      if (found.submitted) {
        setLookupError(
          `${found.studentNumber}번 ${found.studentName} 학생은 이미 응답을 완료했습니다.`
        );
        return;
      }

      setInvite(found);
      setStage(found.questions && found.questions.length > 0 ? 'questions' : 'rating');
      setActiveQuestionIndex(0);
      setQuestionSelections({});
      setQuestionConfirmedEmpty({});
      setActiveIndex(0);
      setRatingsMap({});
      setTeacherNote('');
      setSubmittedDone(false);
    } catch {
      setLookupError('조사 정보를 불러오는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setLoadingInvite(false);
    }
  };

  useEffect(() => {
    const cleanJoin = sanitizeCode(initialJoinCode);
    const cleanAccess = sanitizeCode(initialAccessCode);
    setJoinCodeInput(cleanJoin);
    setAccessCodeInput(cleanAccess);

    if (cleanJoin && cleanAccess) {
      void loadInvite(cleanJoin, cleanAccess);
    } else if (cleanJoin && !cleanAccess) {
      setTimeout(() => accessCodeRef.current?.focus(), 60);
    }
  }, [initialJoinCode, initialAccessCode]);

  const surveyQuestions = useMemo(() => invite?.questions || [], [invite]);
  const hasQuestions = surveyQuestions.length > 0;
  const activeQuestion = surveyQuestions[activeQuestionIndex] || null;

  const selectableClassmates = useMemo(() => {
    if (!invite) return [];
    return invite.classmates
      .filter((c) => c.id !== invite.studentDocId)
      .sort((a, b) => a.number - b.number);
  }, [invite]);

  const classmateById = useMemo(() => {
    const map: Record<string, { number: number; name: string }> = {};
    selectableClassmates.forEach((c) => {
      map[c.id] = { number: c.number, name: c.name };
    });
    return map;
  }, [selectableClassmates]);

  const answeredQuestionsCount = useMemo(() => {
    return surveyQuestions.filter((q) => {
      const picked = questionSelections[q.id] || [];
      return picked.length > 0 || Boolean(questionConfirmedEmpty[q.id]);
    }).length;
  }, [surveyQuestions, questionSelections, questionConfirmedEmpty]);

  const allQuestionsAnswered =
    !hasQuestions || answeredQuestionsCount === surveyQuestions.length;

  const activeClassmate = selectableClassmates[activeIndex] || null;
  const activeRating = activeClassmate ? ratingsMap[activeClassmate.id] : undefined;

  const ratedCount = useMemo(
    () => selectableClassmates.filter((c) => ratingsMap[c.id] !== undefined).length,
    [selectableClassmates, ratingsMap]
  );
  const allRated = selectableClassmates.length > 0 && ratedCount === selectableClassmates.length;

  const summaryCounts = useMemo(() => {
    const counts: Record<ClosenessScore, number> = { 2: 0, 1: 0, 0: 0, [-1]: 0, [-2]: 0 };
    selectableClassmates.forEach((c) => {
      const r = ratingsMap[c.id];
      if (r) counts[r.score] += 1;
    });
    return counts;
  }, [selectableClassmates, ratingsMap]);

  const handleToggleQuestionPeer = (questionId: string, maxSelect: number, peerId: string) => {
    setQuestionConfirmedEmpty((prev) =>
      prev[questionId] ? { ...prev, [questionId]: false } : prev
    );
    setQuestionSelections((prev) => {
      const current = prev[questionId] || [];
      if (current.includes(peerId)) {
        return { ...prev, [questionId]: current.filter((id) => id !== peerId) };
      }
      if (current.length >= maxSelect) {
        return prev;
      }
      return { ...prev, [questionId]: [...current, peerId] };
    });
  };

  const handleToggleQuestionEmpty = (questionId: string) => {
    setQuestionConfirmedEmpty((prev) => {
      const nextVal = !prev[questionId];
      if (nextVal) {
        setQuestionSelections((selPrev) => ({ ...selPrev, [questionId]: [] }));
      }
      return { ...prev, [questionId]: nextVal };
    });
  };

  const handleNextQuestionOrStage = () => {
    if (surveyQuestions.length === 0) {
      setStage('rating');
      return;
    }
    for (let offset = 1; offset <= surveyQuestions.length; offset++) {
      const idx = (activeQuestionIndex + offset) % surveyQuestions.length;
      const q = surveyQuestions[idx];
      const answered =
        (questionSelections[q.id]?.length || 0) > 0 || Boolean(questionConfirmedEmpty[q.id]);
      if (!answered) {
        setActiveQuestionIndex(idx);
        return;
      }
    }
    if (activeQuestionIndex < surveyQuestions.length - 1) {
      setActiveQuestionIndex(activeQuestionIndex + 1);
    } else {
      setStage('rating');
    }
  };

  const handleSelectScore = (targetId: string, score: ClosenessScore) => {
    setRatingsMap((prev) => {
      const existing = prev[targetId];
      const prevPolarity = existing ? Math.sign(existing.score) : 0;
      const nextPolarity = Math.sign(score);
      const nextTags =
        nextPolarity === 0 || prevPolarity !== nextPolarity ? [] : existing?.tags || [];
      return {
        ...prev,
        [targetId]: {
          score,
          tags: nextTags,
          note: existing?.note || '',
        },
      };
    });
  };

  const handleToggleTag = (targetId: string, tag: string) => {
    setRatingsMap((prev) => {
      const existing = prev[targetId];
      if (!existing) return prev;
      const has = existing.tags.includes(tag);
      const nextTags = has
        ? existing.tags.filter((t) => t !== tag)
        : existing.tags.length < SCHEMA_LIMITS.MAX_PEER_TAGS
        ? [...existing.tags, tag]
        : existing.tags;
      return {
        ...prev,
        [targetId]: { ...existing, tags: nextTags },
      };
    });
  };

  const handlePeerNoteChange = (targetId: string, note: string) => {
    setRatingsMap((prev) => {
      const existing = prev[targetId];
      if (!existing) return prev;
      return {
        ...prev,
        [targetId]: { ...existing, note: note.slice(0, SCHEMA_LIMITS.PEER_NOTE_MAX) },
      };
    });
  };

  const handleFillRemainingNeutral = () => {
    setRatingsMap((prev) => {
      const next = { ...prev };
      selectableClassmates.forEach((c) => {
        if (!next[c.id]) {
          next[c.id] = { score: 0, tags: [], note: '' };
        }
      });
      return next;
    });
  };

  const handleNextUnratedOrNext = () => {
    if (selectableClassmates.length === 0) return;
    for (let offset = 1; offset <= selectableClassmates.length; offset++) {
      const idx = (activeIndex + offset) % selectableClassmates.length;
      if (!ratingsMap[selectableClassmates[idx].id]) {
        setActiveIndex(idx);
        return;
      }
    }
    if (activeIndex < selectableClassmates.length - 1) {
      setActiveIndex(activeIndex + 1);
    } else {
      setStage('review');
    }
  };

  const handleFinalSubmit = async () => {
    if (!invite) return;
    setSubmitting(true);
    setLookupError(null);
    try {
      const peerRatings: PeerRating[] = selectableClassmates.map((c) => {
        const draft = ratingsMap[c.id];
        return {
          targetId: c.id,
          score: draft ? draft.score : 0,
          tags: draft ? draft.tags : [],
          note: draft ? draft.note : '',
        };
      });
      const explicitAnswers: SurveyAnswer[] | undefined = hasQuestions
        ? surveyQuestions.map((q) => ({
            questionId: q.id,
            category: q.category,
            selectedIds: questionSelections[q.id] || [],
          }))
        : undefined;
      await submitStudentResponse(invite, peerRatings, teacherNote, explicitAnswers);
      setSubmittedDone(true);
    } catch {
      setLookupError('응답을 저장하지 못했습니다. 이미 제출되었거나 네트워크 연결을 확인해 주세요.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForNextStudent = () => {
    setInvite(null);
    setAccessCodeInput('');
    setQuestionSelections({});
    setQuestionConfirmedEmpty({});
    setActiveQuestionIndex(0);
    setRatingsMap({});
    setTeacherNote('');
    setSubmittedDone(false);
    setLookupError(null);
    setStage('questions');
    setActiveIndex(0);
  };

  const isCenteredCard = !invite || submittedDone || stage === 'review';

  return (
    <div className="min-h-screen bg-[#E5E7EB] p-2 sm:p-3.5 lg:p-5 flex flex-col">
      <div className="max-w-[1160px] w-full mx-auto flex-1 bg-[#F5F6F8] rounded-[24px] sm:rounded-[28px] border border-white/80 shadow-[0_28px_70px_-24px_rgba(15,23,42,0.16)] flex flex-col overflow-hidden">
        {/* Minimal Bento Header */}
        <header className="px-4 sm:px-7 h-16 border-b border-black/[0.04] bg-[#F5F6F8]/95 backdrop-blur-sm sticky top-0 z-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-[12px] bg-[#18181B] flex items-center justify-center shadow-[0_6px_16px_-6px_rgba(24,24,27,0.45)] shrink-0">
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
            <span className="text-base font-bold tracking-tight text-zinc-900 whitespace-nowrap">
              7942 친구사이
            </span>
            <span className="text-xs text-zinc-400">·</span>
            <span className="text-xs font-medium text-zinc-500 truncate">
              {isKioskMode
                ? '교실 키오스크 모드'
                : standaloneMode
                ? '학생 전용 설문 창'
                : '학생 교우관계 조사'}
            </span>
          </div>

          {onExitToTeacher ? (
            <button
              type="button"
              onClick={onExitToTeacher}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white border border-black/[0.07] text-xs font-semibold text-zinc-700 hover:text-zinc-950 hover:bg-zinc-50 whitespace-nowrap cursor-pointer shadow-2xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              교사 대시보드
            </button>
          ) : onExitToLanding ? (
            <button
              type="button"
              onClick={onExitToLanding}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white border border-black/[0.07] text-xs font-semibold text-zinc-700 hover:text-zinc-950 hover:bg-zinc-50 whitespace-nowrap cursor-pointer shadow-2xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              처음 화면으로
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 whitespace-nowrap">
              <Lock className="w-3.5 h-3.5 text-emerald-700" />
              비공개 학생 전용 창
            </span>
          )}
        </header>

        <main
          className={`flex-1 flex justify-center p-4 sm:p-7 ${
            isCenteredCard ? 'items-center' : 'items-start'
          }`}
        >
          {/* Step 0: Enter Class & Personal Code */}
          {!invite && (
            <div className="w-full max-w-md bento-card p-6 sm:p-7 space-y-5">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-violet-700">
                  Google 로그인 없이 코드만으로 참여
                </p>
                <h1 className="text-xl font-bold tracking-[-0.02em] text-zinc-900">
                  학생 교우관계 설문 입장
                </h1>
                <p className="text-sm text-zinc-600 leading-relaxed">
                  선생님께 안내받은 학급 코드와 본인의 개인 코드를 입력하면 설문이 바로 시작됩니다.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 py-3 px-2 bento-inner text-center text-xs text-zinc-600">
                <div>
                  <span className="block font-bold text-zinc-900">1. 조사 문항</span>
                  <span className="text-zinc-500">선생님 질문</span>
                </div>
                <div>
                  <span className="block font-bold text-zinc-900">2. 친구 친밀도</span>
                  <span className="text-zinc-500">5단계 선택</span>
                </div>
                <div>
                  <span className="block font-bold text-zinc-900">3. 비공개 제출</span>
                  <span className="text-zinc-500">담임만 열람</span>
                </div>
              </div>

              {hasPrefilledJoin && joinCodeInput === sanitizeCode(initialJoinCode) && (
                <div className="px-3.5 py-2.5 bg-violet-50 border border-violet-200/80 rounded-2xl text-xs text-violet-950 leading-relaxed">
                  학급 코드(<strong className="font-mono">{joinCodeInput}</strong>)가 자동으로
                  입력되었습니다. 선생님께 받은 <strong>개인 코드</strong>만 입력해 주세요.
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadInvite(joinCodeInput, accessCodeInput);
                }}
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="join-code"
                    className="block text-xs font-semibold text-zinc-700 mb-1.5"
                  >
                    학급 코드
                  </label>
                  <input
                    id="join-code"
                    type="text"
                    required
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(sanitizeCode(e.target.value))}
                    placeholder="예: C5A8K2"
                    className="w-full h-11 px-4 text-base font-mono tracking-widest uppercase text-zinc-900 placeholder:text-zinc-400 bg-[#F7F8FA] border border-black/[0.08] rounded-xl focus:bg-white focus:outline-none focus:ring-4 focus:ring-violet-500/15 focus:border-violet-400 transition-all"
                  />
                </div>

                <div>
                  <label
                    htmlFor="access-code"
                    className="block text-xs font-semibold text-zinc-700 mb-1.5"
                  >
                    개인 코드
                  </label>
                  <input
                    ref={accessCodeRef}
                    id="access-code"
                    type="text"
                    required
                    value={accessCodeInput}
                    onChange={(e) => setAccessCodeInput(sanitizeCode(e.target.value))}
                    placeholder="예: Y6Q2M"
                    className="w-full h-11 px-4 text-base font-mono tracking-widest uppercase text-zinc-900 placeholder:text-zinc-400 bg-[#F7F8FA] border border-black/[0.08] rounded-xl focus:bg-white focus:outline-none focus:ring-4 focus:ring-violet-500/15 focus:border-violet-400 transition-all"
                  />
                </div>

                {lookupError && (
                  <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
                    {lookupError}
                  </p>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={loadingInvite}
                  className="w-full h-11"
                >
                  {loadingInvite ? '확인 중...' : '설문 시작하기'}
                </Button>
              </form>

              <div className="pt-4 border-t border-zinc-100 flex items-start gap-2 text-xs text-zinc-500 leading-relaxed">
                <Lock className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                <span>
                  응답 내용은 담임 선생님만 열람할 수 있으며, 다른 친구의 응답은 볼 수 없습니다.
                </span>
              </div>
            </div>
          )}

          {/* Submitted Screen */}
          {invite && submittedDone && (
            <div className="w-full max-w-md bento-card overflow-hidden text-center">
              <div className="bento-mesh-green px-6 py-8 text-white space-y-2">
                <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-xs text-white flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h2 className="text-xl font-bold tracking-tight">응답이 안전하게 제출되었습니다</h2>
                <p className="text-xs text-white/90">
                  {invite.className} {invite.studentNumber}번 {invite.studentName} 학생
                </p>
              </div>
              <div className="p-6 space-y-4">
                <p className="text-sm text-zinc-600 leading-relaxed">
                  솔직하게 응답해 주어 고맙습니다. 작성한 내용은 담임 선생님께만 비공개로 전달됩니다.
                </p>
                {!isKioskMode && (
                  <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/70 rounded-xl px-3.5 py-2.5">
                    제출이 완료되었습니다. 개인 기기라면 이제 브라우저 창을 닫아도 됩니다.
                  </p>
                )}
                <div className="pt-1 flex flex-col gap-2">
                  <Button
                    variant={isKioskMode ? 'primary' : 'secondary'}
                    size="md"
                    onClick={handleResetForNextStudent}
                    className="w-full"
                  >
                    {isKioskMode ? '다음 학생 응답하기' : '같은 기기에서 다른 학생 응답하기'}
                  </Button>
                  {onExitToTeacher && (
                    <Button variant="ghost" size="sm" onClick={onExitToTeacher} className="w-full">
                      교사 대시보드로 돌아가기
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Step 1: Teacher-Configured Survey Questions */}
          {invite && !submittedDone && stage === 'questions' && hasQuestions && (
            <div className="w-full max-w-5xl space-y-4">
              {/* Step Progress & Identity Header */}
              <div className="bento-card p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-zinc-500">
                      {invite.className} · {invite.surveyTitle}
                    </p>
                    <h1 className="text-base font-bold text-zinc-900 mt-0.5">
                      {invite.studentNumber}번 {invite.studentName} 학생의 교우관계 설문
                    </h1>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-semibold text-zinc-700 tabular-nums">
                      조사 문항 {answeredQuestionsCount} / {surveyQuestions.length} 완료
                    </span>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!allQuestionsAnswered}
                      onClick={() => setStage('rating')}
                    >
                      2단계 · 친구별 친밀도 평가로
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {/* 3-Step Bar */}
                <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-zinc-100 text-xs">
                  <div className="font-bold text-zinc-900 flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-[#18181B] text-white inline-flex items-center justify-center text-xs font-bold shrink-0">
                      1
                    </span>
                    <span className="truncate">
                      조사 문항 ({answeredQuestionsCount}/{surveyQuestions.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!allQuestionsAnswered}
                    onClick={() => setStage('rating')}
                    className="text-left text-zinc-500 hover:text-zinc-900 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer disabled:cursor-default"
                  >
                    <span className="w-5 h-5 rounded-full bg-zinc-200 text-zinc-700 inline-flex items-center justify-center text-xs font-bold shrink-0">
                      2
                    </span>
                    <span className="truncate">
                      친구별 친밀도 ({ratedCount}/{selectableClassmates.length})
                    </span>
                  </button>
                  <div className="text-zinc-400 flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-zinc-100 text-zinc-500 inline-flex items-center justify-center text-xs font-bold shrink-0">
                      3
                    </span>
                    <span className="truncate">최종 확인 · 제출</span>
                  </div>
                </div>

                <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#18181B] rounded-full transition-all duration-300"
                    style={{
                      width: `${
                        surveyQuestions.length > 0
                          ? (answeredQuestionsCount / surveyQuestions.length) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              {/* Mobile Horizontal Question Strip (< 1024px) */}
              <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1">
                {surveyQuestions.map((q, idx) => {
                  const picked = questionSelections[q.id] || [];
                  const done = picked.length > 0 || Boolean(questionConfirmedEmpty[q.id]);
                  const isActive = idx === activeQuestionIndex;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setActiveQuestionIndex(idx)}
                      className={`h-9 px-3.5 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                        isActive
                          ? 'bg-[#18181B] border-[#18181B] text-white'
                          : done
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-white border-black/[0.08] text-zinc-700'
                      }`}
                    >
                      <span>문항 {idx + 1}</span>
                      {done && <Check className="w-3.5 h-3.5" />}
                    </button>
                  );
                })}
              </div>

              {/* 2-Column Question Workspace: Active Question renders FIRST on mobile (order-1 lg:order-2) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Active Question Card */}
                <div className="order-1 lg:order-2 lg:col-span-8 bento-card p-5 sm:p-6 space-y-5">
                {activeQuestion ? (() => {
                  const pickedIds = questionSelections[activeQuestion.id] || [];
                  const isEmptyConfirmed = Boolean(questionConfirmedEmpty[activeQuestion.id]);
                  const isNeg = activeQuestion.category === 'negative';
                  const atMax = pickedIds.length >= activeQuestion.maxSelect;
                  const activeAnswered = pickedIds.length > 0 || isEmptyConfirmed;

                  return (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-blue-700 tabular-nums">
                              문항 {activeQuestionIndex + 1} / {surveyQuestions.length}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span
                              className={`font-semibold ${
                                isNeg ? 'text-red-700' : 'text-emerald-700'
                              }`}
                            >
                              {isNeg ? '불편·갈등 질문 (선생님만 확인)' : '긍정 교우 질문'}
                            </span>
                          </div>
                          <h2 className="text-lg font-bold text-slate-900 leading-snug">
                            {activeQuestion.text}
                          </h2>
                          <p className="text-xs text-slate-600 tabular-nums">
                            최대 <strong>{activeQuestion.maxSelect}명</strong>까지 선택할 수 있습니다
                            (현재 <strong>{pickedIds.length}명</strong> 선택됨)
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              setActiveQuestionIndex((i) =>
                                i > 0 ? i - 1 : surveyQuestions.length - 1
                              )
                            }
                          >
                            <ChevronLeft className="w-4 h-4" />
                            이전
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              setActiveQuestionIndex((i) =>
                                i < surveyQuestions.length - 1 ? i + 1 : 0
                              )
                            }
                          >
                            다음
                            <ChevronRight className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>

                      {/* Classmate Multi-Select Grid */}
                      <div className="space-y-3">
                        {selectableClassmates.length === 0 ? (
                          <p className="text-sm text-slate-600 py-4">
                            선택할 학급 친구 명단이 없습니다.
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                            {selectableClassmates.map((mate) => {
                              const isPicked = pickedIds.includes(mate.id);
                              const isDisabled = !isPicked && atMax;
                              return (
                                <button
                                  key={mate.id}
                                  type="button"
                                  disabled={isDisabled}
                                  onClick={() =>
                                    handleToggleQuestionPeer(
                                      activeQuestion.id,
                                      activeQuestion.maxSelect,
                                      mate.id
                                    )
                                  }
                                  className={`min-h-[44px] px-3 py-2.5 rounded-md border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                    isPicked
                                      ? isNeg
                                        ? 'bg-red-50 border-red-600 text-red-950 font-semibold'
                                        : 'bg-blue-50 border-blue-700 text-blue-950 font-semibold'
                                      : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50 hover:border-slate-300'
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                                      {mate.number}
                                    </span>
                                    <span className="text-sm truncate">{mate.name}</span>
                                  </div>
                                  {isPicked && (
                                    <Check
                                      className={`w-4 h-4 shrink-0 ${
                                        isNeg ? 'text-red-600' : 'text-blue-700'
                                      }`}
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {atMax && (
                          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                            최대 선택 인원({activeQuestion.maxSelect}명)을 모두 선택했습니다. 다른
                            친구를 선택하려면 이미 선택한 친구를 한 번 더 눌러 해제해 주세요.
                          </p>
                        )}

                        {/* Explicit None Option */}
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => handleToggleQuestionEmpty(activeQuestion.id)}
                            className={`w-full sm:w-auto h-10 px-4 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                              isEmptyConfirmed
                                ? 'bg-slate-900 border-slate-900 text-white'
                                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {isEmptyConfirmed && <Check className="w-3.5 h-3.5" />}
                            해당하는 친구가 없어요 (선택 안 함)
                          </button>
                        </div>
                      </div>

                      {/* Bottom Action Footer */}
                      <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                        <Button variant="ghost" size="sm" onClick={() => setInvite(null)}>
                          코드 다시 입력
                        </Button>

                        {allQuestionsAnswered ? (
                          <Button variant="primary" size="md" onClick={() => setStage('rating')}>
                            문항 완료 · 친구별 친밀도 평가로
                            <ArrowRight className="w-4 h-4" />
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            size="md"
                            disabled={!activeAnswered}
                            onClick={handleNextQuestionOrStage}
                          >
                            다음 문항으로 이동
                            <ArrowRight className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </>
                  );
                })() : null}
              </div>

              {/* Left Sidebar on Desktop / Below on Mobile: Question Navigation List */}
              <div className="order-2 lg:order-1 lg:col-span-4 bento-card overflow-hidden">
                <div className="px-4 py-3.5 border-b border-zinc-100 bg-[#F7F8FA] flex items-center justify-between">
                  <p className="text-xs font-bold text-zinc-800">조사 문항 목록</p>
                  <span className="text-xs text-zinc-500 tabular-nums">
                    총 {surveyQuestions.length}문항
                  </span>
                </div>
                <div className="divide-y divide-zinc-100 max-h-[540px] overflow-y-auto">
                  {surveyQuestions.map((q, idx) => {
                    const picked = questionSelections[q.id] || [];
                    const isEmptyConfirmed = Boolean(questionConfirmedEmpty[q.id]);
                    const isActive = idx === activeQuestionIndex;
                    const isNeg = q.category === 'negative';
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setActiveQuestionIndex(idx)}
                        className={`w-full px-4 py-3 text-left transition-colors cursor-pointer space-y-1 ${
                          isActive
                            ? 'bg-violet-50/80 text-zinc-950'
                            : 'bg-white hover:bg-zinc-50 text-zinc-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold tabular-nums">
                            문항 {idx + 1}
                            <span
                              className={`ml-1.5 font-semibold ${
                                isNeg ? 'text-red-700' : 'text-blue-700'
                              }`}
                            >
                              {isNeg ? '불편·갈등' : '긍정'}
                            </span>
                          </span>
                          <span
                            className={`text-xs font-medium whitespace-nowrap tabular-nums ${
                              picked.length > 0
                                ? isNeg
                                  ? 'text-red-700'
                                  : 'text-emerald-700'
                                : isEmptyConfirmed
                                ? 'text-slate-700'
                                : 'text-slate-500'
                            }`}
                          >
                            {picked.length > 0
                              ? `${picked.length}/${q.maxSelect}명 선택`
                              : isEmptyConfirmed
                              ? '해당 없음'
                              : '미응답'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {q.text}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: 1-by-1 Classmate Clickable Rating Workspace */}
        {invite && !submittedDone && stage === 'rating' && (
          <div className="w-full max-w-5xl space-y-4">
            {/* Progress & Identity Header */}
            <div className="bento-card p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-zinc-500">
                    {invite.className} · {invite.surveyTitle}
                  </p>
                  <h1 className="text-base font-bold text-zinc-900 mt-0.5">
                    {invite.studentNumber}번 {invite.studentName} 학생의 친구별 친밀도 평가
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-zinc-700 tabular-nums mr-1">
                    완료 {ratedCount} / {selectableClassmates.length}명
                  </span>
                  {!allRated && selectableClassmates.length > 0 && (
                    <Button variant="secondary" size="sm" onClick={handleFillRemainingNeutral}>
                      남은 친구 모두 &lsquo;보통(0)&rsquo;
                    </Button>
                  )}
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={!allRated}
                    onClick={() => setStage('review')}
                  >
                    마지막 단계로
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {hasQuestions && (
                <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-zinc-100 text-xs">
                  <button
                    type="button"
                    onClick={() => setStage('questions')}
                    className="text-left text-emerald-700 hover:text-emerald-900 font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center text-xs font-bold shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                    <span className="truncate">
                      조사 문항 ({answeredQuestionsCount}/{surveyQuestions.length})
                    </span>
                  </button>
                  <div className="font-bold text-zinc-900 flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-[#18181B] text-white inline-flex items-center justify-center text-xs font-bold shrink-0">
                      2
                    </span>
                    <span className="truncate">
                      친구별 친밀도 ({ratedCount}/{selectableClassmates.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!allRated}
                    onClick={() => setStage('review')}
                    className="text-left text-zinc-500 hover:text-zinc-900 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer disabled:cursor-default"
                  >
                    <span className="w-5 h-5 rounded-full bg-zinc-200 text-zinc-700 inline-flex items-center justify-center text-xs font-bold shrink-0">
                      3
                    </span>
                    <span className="truncate">최종 확인 · 제출</span>
                  </button>
                </div>
              )}

              <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#18181B] rounded-full transition-all duration-300"
                  style={{
                    width: `${
                      selectableClassmates.length > 0
                        ? (ratedCount / selectableClassmates.length) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            {/* Mobile Horizontal Classmate Strip (< 1024px) */}
            <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1">
              {selectableClassmates.map((mate, idx) => {
                const r = ratingsMap[mate.id];
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={mate.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`h-9 px-3.5 rounded-full border text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                      isActive
                        ? 'bg-[#18181B] border-[#18181B] text-white font-semibold'
                        : r
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-white border-black/[0.08] text-zinc-700'
                    }`}
                  >
                    <span className="font-mono tabular-nums">{mate.number}</span>
                    <span>{mate.name}</span>
                    {r && !isActive && <Check className="w-3.5 h-3.5 text-emerald-700" />}
                  </button>
                );
              })}
            </div>

            {/* 2-Column Interactive Rating Body: Rating Card FIRST on mobile */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Active Classmate Evaluation Card */}
              <div className="order-1 lg:order-2 lg:col-span-8 bento-card p-5 sm:p-6 space-y-5">
                {activeClassmate ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-100">
                      <div>
                        <p className="text-xs font-semibold text-violet-700 tabular-nums">
                          {activeIndex + 1} / {selectableClassmates.length}번째 친구
                        </p>
                        <h2 className="text-xl font-bold tracking-[-0.02em] text-zinc-900 mt-0.5">
                          {activeClassmate.number}번 {activeClassmate.name} 친구와는 어떤 사이인가요?
                        </h2>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setActiveIndex((i) =>
                              i > 0 ? i - 1 : selectableClassmates.length - 1
                            )
                          }
                        >
                          <ChevronLeft className="w-4 h-4" />
                          이전
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setActiveIndex((i) =>
                              i < selectableClassmates.length - 1 ? i + 1 : 0
                            )
                          }
                        >
                          다음
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>

                    {/* 1. 5-Level Closeness Selector */}
                    <div className="space-y-2.5">
                      <p className="text-xs font-semibold text-slate-700">1. 친밀도 선택 (필수)</p>
                      <div className="space-y-2">
                        {CLOSENESS_OPTIONS.map((opt) => {
                          const selected = activeRating?.score === opt.score;
                          const scale = CLOSENESS_SCALE[opt.score];
                          return (
                            <button
                              key={opt.score}
                              type="button"
                              onClick={() => handleSelectScore(activeClassmate.id, opt.score)}
                              className={`w-full min-h-[56px] px-4 py-3 rounded-md border text-left transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                                selected
                                  ? getOptionActiveStyle(opt.score)
                                  : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50 hover:border-slate-300'
                              }`}
                            >
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-bold tabular-nums">
                                    {scale.shortLabel}
                                  </span>
                                  <span className="text-sm font-semibold">{scale.label}</span>
                                </div>
                                <p className="text-xs text-slate-600">{opt.description}</p>
                              </div>
                              {selected && <Check className="w-4 h-4 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 2. Conditional Relationship Tags */}
                    {activeRating && activeRating.score !== 0 && (
                      <div className="pt-4 border-t border-slate-100 space-y-4">
                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-slate-700">
                            2.{' '}
                            {activeRating.score > 0
                              ? '함께할 때 어떤 점이 좋은가요? (복수 선택 · 선택 사항)'
                              : '어색하거나 불편한 이유가 있다면 선택해 주세요 (복수 선택 · 선생님만 확인)'}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {(activeRating.score > 0
                              ? POSITIVE_RELATION_TAGS
                              : NEGATIVE_RELATION_TAGS
                            ).map((tag) => {
                              const isPicked = activeRating.tags.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => handleToggleTag(activeClassmate.id, tag)}
                                  className={`h-9 px-3 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                                    isPicked
                                      ? activeRating.score > 0
                                        ? 'bg-blue-700 border-blue-700 text-white'
                                        : 'bg-red-600 border-red-600 text-white'
                                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  #{tag}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="peer-note-input"
                            className="block text-xs font-medium text-slate-700"
                          >
                            이 친구와 관련해 선생님께만 알리고 싶은 짧은 메모 (선택 · 최대 200자)
                          </label>
                          <input
                            id="peer-note-input"
                            type="text"
                            maxLength={SCHEMA_LIMITS.PEER_NOTE_MAX}
                            value={activeRating.note}
                            onChange={(e) =>
                              handlePeerNoteChange(activeClassmate.id, e.target.value)
                            }
                            placeholder="예: 모둠 활동 때 잘 도와줘요 / 최근 체육 시간에 다퉜어요"
                            className="w-full h-10 px-3 text-sm text-slate-900 placeholder:text-slate-500 border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700/25 focus-visible:border-blue-700"
                          />
                        </div>
                      </div>
                    )}

                    {/* Bottom Action Footer */}
                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      {hasQuestions ? (
                        <Button variant="ghost" size="sm" onClick={() => setStage('questions')}>
                          <ArrowLeft className="w-4 h-4" />
                          조사 문항으로
                        </Button>
                      ) : (
                        <Button variant="ghost" size="sm" onClick={() => setInvite(null)}>
                          코드 다시 입력
                        </Button>
                      )}

                      {allRated ? (
                        <Button variant="primary" size="md" onClick={() => setStage('review')}>
                          모든 친구 완료 · 최종 확인하기
                          <ArrowRight className="w-4 h-4" />
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          size="md"
                          disabled={!activeRating}
                          onClick={handleNextUnratedOrNext}
                        >
                          다음 미응답 친구로 이동
                          <ArrowRight className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-slate-600">응답할 학급 친구 명단이 없습니다.</p>
                )}
              </div>

              {/* Left on Desktop / Below on Mobile: Clickable Classmate Roster */}
              <div className="order-2 lg:order-1 lg:col-span-4 bento-card overflow-hidden">
                <div className="px-4 py-3.5 border-b border-zinc-100 bg-[#F7F8FA] flex items-center justify-between">
                  <p className="text-xs font-bold text-zinc-800">
                    반 친구 목록 (클릭하여 응답)
                  </p>
                  <span className="text-xs text-zinc-500 tabular-nums">
                    {selectableClassmates.length}명
                  </span>
                </div>
                <div className="divide-y divide-zinc-100 max-h-[540px] overflow-y-auto">
                  {selectableClassmates.map((mate, idx) => {
                    const r = ratingsMap[mate.id];
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={mate.id}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className={`w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-violet-50/80 text-zinc-950'
                            : 'bg-white hover:bg-zinc-50 text-zinc-800'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-xs text-zinc-400 w-5 tabular-nums">
                            {mate.number}
                          </span>
                          <span className="text-sm font-medium truncate">{mate.name}</span>
                        </div>
                        <span
                          className={`text-xs whitespace-nowrap ${getScoreBadgeClasses(r?.score)}`}
                        >
                          {getScoreShortText(r?.score)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Summary Review & Teacher Note */}
        {invite && !submittedDone && stage === 'review' && (
          <div className="w-full max-w-2xl bento-card p-6 sm:p-7 space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-violet-700">마지막 단계 · 최종 제출</p>
              <h2 className="text-xl font-bold tracking-[-0.02em] text-zinc-900">
                응답 요약을 확인하고 제출해 주세요
              </h2>
              <p className="text-sm text-zinc-600">
                {invite.className} {invite.studentNumber}번 {invite.studentName} 학생의 응답은 담임
                선생님만 확인할 수 있습니다.
              </p>
            </div>

            {hasQuestions && (
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-700">
                    조사 문항 응답 요약 ({surveyQuestions.length}문항)
                  </p>
                  <button
                    type="button"
                    onClick={() => setStage('questions')}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    문항 수정
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {surveyQuestions.map((q, idx) => {
                    const picked = questionSelections[q.id] || [];
                    return (
                      <div
                        key={q.id}
                        className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs"
                      >
                        <span className="text-slate-700">
                          <strong className="font-mono text-slate-500 mr-1.5">Q{idx + 1}</strong>
                          {q.text}
                        </span>
                        <span className="font-semibold text-slate-900 shrink-0">
                          {picked.length > 0
                            ? picked
                                .map((id) => {
                                  const m = classmateById[id];
                                  return m ? `${m.number}번 ${m.name}` : id;
                                })
                                .join(', ')
                            : '해당 없음'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-700">친구별 친밀도 응답 요약</p>
                <button
                  type="button"
                  onClick={() => setStage('rating')}
                  className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  친밀도 수정
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2 text-center py-4 border-y border-slate-200 tabular-nums">
                <div>
                  <p className="text-xs text-emerald-700 font-semibold">매우 친함</p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">{summaryCounts[2]}명</p>
                </div>
                <div>
                  <p className="text-xs text-blue-700 font-semibold">친한 편</p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">{summaryCounts[1]}명</p>
                </div>
                <div>
                  <p className="text-xs text-slate-600 font-semibold">보통</p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">{summaryCounts[0]}명</p>
                </div>
                <div>
                  <p className="text-xs text-amber-700 font-semibold">어색한 편</p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">{summaryCounts[-1]}명</p>
                </div>
                <div>
                  <p className="text-xs text-red-700 font-semibold">불편·갈등</p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">{summaryCounts[-2]}명</p>
                </div>
              </div>
            </div>

            {invite.allowTeacherNote && (
              <div className="space-y-2">
                <label
                  htmlFor="final-teacher-note"
                  className="block text-sm font-semibold text-slate-900"
                >
                  선생님께 전하고 싶은 말 (선택 사항)
                </label>
                <p className="text-xs text-slate-600">
                  학급 생활이나 친구 관계에 대해 고민이 있거나 짝·모둠 활동 바람이 있다면 편하게
                  적어 주세요.
                </p>
                <textarea
                  id="final-teacher-note"
                  rows={4}
                  maxLength={SCHEMA_LIMITS.NOTE_MAX}
                  value={teacherNote}
                  onChange={(e) => setTeacherNote(e.target.value)}
                  placeholder="비워두고 바로 제출해도 괜찮습니다."
                  className="w-full p-3.5 text-sm text-slate-900 placeholder:text-slate-500 border border-slate-300 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700/25 focus-visible:border-blue-700"
                />
                <p className="text-right text-xs text-slate-500 tabular-nums">
                  {teacherNote.length} / {SCHEMA_LIMITS.NOTE_MAX}자
                </p>
              </div>
            )}

            {lookupError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2.5">
                {lookupError}
              </p>
            )}

            <div className="pt-2 flex items-center justify-between gap-3">
              <Button variant="secondary" size="md" onClick={() => setStage('rating')}>
                <ArrowLeft className="w-4 h-4" />
                응답 수정하기
              </Button>

              <Button
                variant="primary"
                size="md"
                onClick={handleFinalSubmit}
                disabled={submitting}
              >
                <Send className="w-4 h-4" />
                {submitting ? '제출 중...' : '설문 최종 제출'}
              </Button>
            </div>
          </div>
        )}
        </main>
      </div>
    </div>
  );
};
