import React, { useMemo, useState } from 'react';
import { AlertCircle, Copy, Plus, Trash2, Users } from 'lucide-react';
import {
  DEFAULT_QUESTIONS,
  QuestionCategory,
  SCHEMA_LIMITS,
  Survey,
  SurveyQuestion,
} from '../types';
import { generateJoinCode } from '../utils/sociometry';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';

export interface SurveySettingsSubmitData {
  title: string;
  className: string;
  academicYear: string;
  joinCode: string;
  questions: SurveyQuestion[];
  allowTeacherNote: boolean;
  cloneRosterFromSurveyId?: string;
}

interface SurveySettingsModalProps {
  mode: 'create' | 'edit';
  initialSurvey?: Survey;
  existingSurveys?: Survey[];
  surveyStatsById?: Record<string, { totalStudents: number; respondedCount: number }>;
  initialCloneFromSurveyId?: string | null;
  onClose: () => void;
  onSubmit: (data: SurveySettingsSubmitData) => Promise<void>;
}

const INPUT_CLASS =
  'w-full h-10 px-3 text-sm text-zinc-900 placeholder:text-zinc-400 bg-white border border-black/[0.08] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600/20 focus-visible:border-violet-600 transition-colors';

function suggestNextClassName(existingSurveys: Survey[]): string {
  if (existingSurveys.length === 0) return '5학년 1반';
  const existingNames = new Set(existingSurveys.map((s) => s.className.trim()));
  const latest = existingSurveys[0]?.className || '';
  const match = latest.match(/(\d+)\s*학년\s*(\d+)\s*반/);
  if (match) {
    const grade = Number(match[1]);
    let room = Number(match[2]) + 1;
    for (let i = 0; i < 20; i++) {
      const candidate = `${grade}학년 ${room}반`;
      if (!existingNames.has(candidate)) return candidate;
      room += 1;
    }
  }
  for (let room = 1; room <= 20; room++) {
    const candidate = `5학년 ${room}반`;
    if (!existingNames.has(candidate)) return candidate;
  }
  return `학급 ${existingSurveys.length + 1}`;
}

function generateUniqueJoinCode(usedJoinCodes: Set<string>): string {
  for (let i = 0; i < 30; i++) {
    const candidate = generateJoinCode();
    if (!usedJoinCodes.has(candidate)) return candidate;
  }
  return generateJoinCode();
}

export const SurveySettingsModal: React.FC<SurveySettingsModalProps> = ({
  mode,
  initialSurvey,
  existingSurveys = [],
  surveyStatsById = {},
  initialCloneFromSurveyId = null,
  onClose,
  onSubmit,
}) => {
  const usedJoinCodes = useMemo(
    () =>
      new Set(
        existingSurveys
          .filter((s) => s.id !== initialSurvey?.id)
          .map((s) => s.joinCode.toUpperCase())
      ),
    [existingSurveys, initialSurvey?.id]
  );

  const initialCloneSource = useMemo(
    () =>
      initialCloneFromSurveyId
        ? existingSurveys.find((s) => s.id === initialCloneFromSurveyId) || null
        : null,
    [existingSurveys, initialCloneFromSurveyId]
  );

  const [title, setTitle] = useState(() => {
    if (initialSurvey?.title) return initialSurvey.title;
    if (initialCloneSource) {
      if (initialCloneSource.title.includes('1학기')) {
        return initialCloneSource.title.replace('1학기', '2학기');
      }
      return `${initialCloneSource.title} (후속 조사)`;
    }
    return '1학기 교우관계 조사';
  });

  const [className, setClassName] = useState(() => {
    if (initialSurvey?.className) return initialSurvey.className;
    if (initialCloneSource) return initialCloneSource.className;
    return suggestNextClassName(existingSurveys);
  });

  const [academicYear, setAcademicYear] = useState(
    initialSurvey?.academicYear ||
      initialCloneSource?.academicYear ||
      String(new Date().getFullYear())
  );

  const [joinCode, setJoinCode] = useState(() =>
    initialSurvey?.joinCode || generateUniqueJoinCode(usedJoinCodes)
  );

  const [allowTeacherNote, setAllowTeacherNote] = useState(
    initialSurvey?.allowTeacherNote ?? initialCloneSource?.allowTeacherNote ?? true
  );

  const [questions, setQuestions] = useState<SurveyQuestion[]>(() => {
    if (initialSurvey?.questions?.length) return initialSurvey.questions;
    if (initialCloneSource?.questions?.length) return initialCloneSource.questions;
    return DEFAULT_QUESTIONS;
  });

  const [cloneRosterFromSurveyId, setCloneRosterFromSurveyId] = useState<string>(
    mode === 'create' && initialCloneSource ? initialCloneSource.id : ''
  );

  const [saving, setSaving] = useState(false);

  const cleanJoinCode = joinCode.trim().toUpperCase();
  const isDuplicateJoinCode = cleanJoinCode.length >= 4 && usedJoinCodes.has(cleanJoinCode);

  const handleSelectCloneSource = (sourceId: string) => {
    setCloneRosterFromSurveyId(sourceId);
    const source = existingSurveys.find((s) => s.id === sourceId);
    if (source) {
      setClassName(source.className);
      if (source.questions?.length) {
        setQuestions(source.questions);
      }
      setAllowTeacherNote(source.allowTeacherNote);
    }
  };

  const handleQuestionChange = (
    idx: number,
    field: keyof SurveyQuestion,
    value: string | number
  ) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, [field]: value } : q)));
  };

  const handleAddQuestion = () => {
    if (questions.length >= SCHEMA_LIMITS.MAX_QUESTIONS) return;
    setQuestions((prev) => [
      ...prev,
      {
        id: `q${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 4)}`,
        text: '',
        category: 'positive',
        maxSelect: 3,
      },
    ]);
  };

  const handleRemoveQuestion = (idx: number) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validQuestions = questions.filter((q) => q.text.trim().length > 0);
    if (
      !title.trim() ||
      !className.trim() ||
      validQuestions.length === 0 ||
      cleanJoinCode.length < 4 ||
      isDuplicateJoinCode
    ) {
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        className: className.trim(),
        academicYear: academicYear.trim() || String(new Date().getFullYear()),
        joinCode: cleanJoinCode,
        questions: validQuestions,
        allowTeacherNote,
        cloneRosterFromSurveyId:
          mode === 'create' && cloneRosterFromSurveyId ? cloneRosterFromSurveyId : undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title={mode === 'create' ? '새 학급 조사 만들기' : '조사 기본 정보 및 문항 설정'}
      subtitle={
        mode === 'create'
          ? '여러 학급이나 1·2학기 조사를 개수 제한 없이 동시에 운영할 수 있습니다.'
          : '학급 정보와 긍정·불편 조사 문항(최대 8문항)을 설정하세요.'
      }
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-5">
        {mode === 'create' && existingSurveys.length > 0 && (
          <div className="p-4 rounded-2xl bg-[#F7F8FA] border border-black/[0.06] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="clone-roster-select"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800"
              >
                <Users className="w-3.5 h-3.5 text-violet-700" />
                기존 학급 명단 복사해서 시작하기 (선택)
              </label>
              <span className="text-[11px] text-zinc-500">1학기 → 2학기 추적 조사에 유용</span>
            </div>
            <select
              id="clone-roster-select"
              value={cloneRosterFromSurveyId}
              onChange={(e) => handleSelectCloneSource(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="">빈 명단으로 새 학급 만들기 (새로 명단 등록)</option>
              {existingSurveys.map((s) => {
                const count = surveyStatsById[s.id]?.totalStudents;
                return (
                  <option key={s.id} value={s.id}>
                    {s.className} · {s.title}
                    {typeof count === 'number' ? ` (학생 ${count}명 복사)` : ' (명단 복사)'}
                  </option>
                );
              })}
            </select>
            {cloneRosterFromSurveyId && (
              <p className="text-[11.5px] text-violet-700 flex items-center gap-1.5">
                <Copy className="w-3 h-3 shrink-0" />
                선택한 학급의 학생 명단과 조사 문항을 복사하며, 새 조사 전용 개인 코드가 자동
                발급됩니다.
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">조사 제목</label>
            <input
              type="text"
              required
              maxLength={SCHEMA_LIMITS.TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 1학기 교우관계 조사"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">학년도</label>
            <input
              type="text"
              required
              maxLength={SCHEMA_LIMITS.ACADEMIC_YEAR_MAX}
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="2026"
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">학급명</label>
            <input
              type="text"
              required
              maxLength={SCHEMA_LIMITS.CLASS_NAME_MAX}
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="예: 5학년 3반"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              학급 코드 (학급별 고유 코드 · 4~16자)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                minLength={4}
                maxLength={16}
                value={joinCode}
                onChange={(e) =>
                  setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                }
                className={`${INPUT_CLASS} flex-1 font-mono tracking-wider ${
                  isDuplicateJoinCode
                    ? 'border-rose-400 focus-visible:border-rose-500 focus-visible:ring-rose-500/20'
                    : ''
                }`}
              />
              <Button
                variant="secondary"
                size="md"
                onClick={() => setJoinCode(generateUniqueJoinCode(usedJoinCodes))}
              >
                재생성
              </Button>
            </div>
            {isDuplicateJoinCode && (
              <p className="mt-1.5 text-[11.5px] font-medium text-rose-600 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                이미 다른 학급 조사에서 사용 중인 코드입니다. 재생성해 주세요.
              </p>
            )}
          </div>
        </div>

        <div className="space-y-3 pt-3 border-t border-black/[0.06]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-zinc-800 tabular-nums">
              조사 문항 ({questions.length} / {SCHEMA_LIMITS.MAX_QUESTIONS})
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleAddQuestion}
              disabled={questions.length >= SCHEMA_LIMITS.MAX_QUESTIONS}
              className="text-violet-700 hover:text-violet-900"
            >
              <Plus className="w-4 h-4" />
              문항 추가
            </Button>
          </div>

          <div className="space-y-3">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="p-4 border border-black/[0.05] rounded-2xl space-y-2.5 bg-[#F7F8FA]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-600 tabular-nums">
                    문항 {idx + 1}
                  </span>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`문항 ${idx + 1} 유형`}
                      value={q.category}
                      onChange={(e) =>
                        handleQuestionChange(idx, 'category', e.target.value as QuestionCategory)
                      }
                      className="h-9 text-xs font-medium border border-black/[0.08] rounded-xl px-2.5 bg-white text-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600/20 focus-visible:border-violet-600"
                    >
                      <option value="positive">긍정 지명</option>
                      <option value="negative">불편·갈등 지명</option>
                    </select>

                    <label className="inline-flex items-center gap-1.5 text-xs text-zinc-700">
                      최대
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={q.maxSelect}
                        onChange={(e) =>
                          handleQuestionChange(
                            idx,
                            'maxSelect',
                            Math.max(1, Math.min(10, Number(e.target.value) || 1))
                          )
                        }
                        className="w-14 h-9 px-2 text-center border border-black/[0.08] rounded-xl bg-white text-zinc-900 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600/20 focus-visible:border-violet-600"
                      />
                      명
                    </label>

                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveQuestion(idx)}
                        title="문항 삭제"
                        aria-label={`문항 ${idx + 1} 삭제`}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-md text-zinc-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.QUESTION_TEXT_MAX}
                  value={q.text}
                  onChange={(e) => handleQuestionChange(idx, 'text', e.target.value)}
                  placeholder="학생들에게 보여질 질문을 입력하세요"
                  className={INPUT_CLASS}
                />
              </div>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2.5 pt-3 border-t border-black/[0.06] cursor-pointer">
          <input
            type="checkbox"
            checked={allowTeacherNote}
            onChange={(e) => setAllowTeacherNote(e.target.checked)}
            className="w-4 h-4 rounded border-zinc-300 text-zinc-900"
          />
          <span className="text-sm text-zinc-700">
            마지막 단계에 &ldquo;선생님께 전하고 싶은 말&rdquo; 비공개 자유 서술란 포함
          </span>
        </label>

        <div className="pt-3 border-t border-black/[0.06] flex justify-end gap-2">
          <Button variant="secondary" size="md" onClick={onClose}>
            취소
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={saving || isDuplicateJoinCode || cleanJoinCode.length < 4}
          >
            {saving
              ? cloneRosterFromSurveyId
                ? '학급 생성 · 명단 복사 중...'
                : '저장 중...'
              : mode === 'create'
              ? cloneRosterFromSurveyId
                ? '새 학급 만들기 + 명단 복사'
                : '새 학급 조사 만들기'
              : '변경사항 저장'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
