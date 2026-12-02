import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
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

interface SurveySettingsModalProps {
  mode: 'create' | 'edit';
  initialSurvey?: Survey;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    className: string;
    academicYear: string;
    joinCode: string;
    questions: SurveyQuestion[];
    allowTeacherNote: boolean;
  }) => Promise<void>;
}

const INPUT_CLASS =
  'w-full h-10 px-3 text-sm text-zinc-900 placeholder:text-zinc-400 bg-white border border-black/[0.08] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600/20 focus-visible:border-violet-600 transition-colors';

export const SurveySettingsModal: React.FC<SurveySettingsModalProps> = ({
  mode,
  initialSurvey,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState(initialSurvey?.title || '1학기 교우관계 조사');
  const [className, setClassName] = useState(initialSurvey?.className || '5학년 1반');
  const [academicYear, setAcademicYear] = useState(initialSurvey?.academicYear || '2026');
  const [joinCode, setJoinCode] = useState(initialSurvey?.joinCode || generateJoinCode());
  const [allowTeacherNote, setAllowTeacherNote] = useState(
    initialSurvey?.allowTeacherNote ?? true
  );
  const [questions, setQuestions] = useState<SurveyQuestion[]>(
    initialSurvey?.questions?.length ? initialSurvey.questions : DEFAULT_QUESTIONS
  );
  const [saving, setSaving] = useState(false);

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
    if (!title.trim() || !className.trim() || validQuestions.length === 0) return;

    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        className: className.trim(),
        academicYear: academicYear.trim() || '2026',
        joinCode: joinCode.trim().toUpperCase(),
        questions: validQuestions,
        allowTeacherNote,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title={mode === 'create' ? '새 교우관계 조사 만들기' : '조사 기본 정보 및 문항 설정'}
      subtitle="학급 정보와 긍정·불편 조사 문항(최대 8문항)을 설정하세요."
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">조사 제목</label>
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
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">학년도</label>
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
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">학급명</label>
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
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              학급 코드 (영문 대문자·숫자 4~16자)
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
                className={`${INPUT_CLASS} flex-1 font-mono tracking-wider`}
              />
              <Button
                variant="secondary"
                size="md"
                onClick={() => setJoinCode(generateJoinCode())}
              >
                재생성
              </Button>
            </div>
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
                        className="w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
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
          <Button type="submit" variant="primary" size="md" disabled={saving}>
            {saving ? '저장 중...' : mode === 'create' ? '조사 만들기' : '변경사항 저장'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
