import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { Gender, Student, Survey, SurveyResponse } from '../types';
import {
  exportRosterToCsv,
  generateAccessCode,
  ParsedRosterRow,
  parseRosterText,
  triggerCsvDownload,
} from '../utils/sociometry';
import { GENDER_STYLE } from '../constants/closenessTheme';
import { buildStudentEntryUrl } from './StudentShareModal';
import { PageHeader } from './ui/PageHeader';
import { Button } from './ui/Button';
import { SegmentedControl } from './ui/SegmentedControl';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { useToast } from './ui/ToastProvider';

interface RosterManagerProps {
  survey: Survey;
  students: Student[];
  responses: SurveyResponse[];
  onAddStudent: (data: {
    studentCode: string;
    number: number;
    name: string;
    gender: Gender;
    accessCode?: string;
  }) => Promise<void>;
  onUpdateStudent: (
    student: Student,
    updates: {
      studentCode: string;
      number: number;
      name: string;
      gender: Gender;
      accessCode: string;
    }
  ) => Promise<void>;
  onDeleteStudent: (student: Student) => Promise<void>;
  onResetResponse: (student: Student) => Promise<void>;
  onBulkImport: (rows: ParsedRosterRow[], replaceExisting: boolean) => Promise<void>;
  onOpenStudentSurvey: (accessCode: string) => void;
  onViewStudentResponse?: (studentId: string) => void;
}

const INPUT_CLASS =
  'w-full h-10 px-3 text-sm text-zinc-900 placeholder:text-zinc-400 bg-white border border-black/[0.08] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600/20 focus-visible:border-violet-600 transition-colors';

export const RosterManager: React.FC<RosterManagerProps> = ({
  survey,
  students,
  responses,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onResetResponse,
  onBulkImport,
  onOpenStudentSurvey,
  onViewStudentResponse,
}) => {
  const { showToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | '응답완료' | '미응답'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Destructive confirmation state (P0-1)
  const [pendingAction, setPendingAction] = useState<{
    type: 'delete' | 'reset';
    student: Student;
  } | null>(null);
  const [confirmingAction, setConfirmingAction] = useState(false);

  // Add / Edit Student modal
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [formCode, setFormCode] = useState('');
  const [formNumber, setFormNumber] = useState(1);
  const [formName, setFormName] = useState('');
  const [formGender, setFormGender] = useState<Gender>('남');
  const [formAccessCode, setFormAccessCode] = useState('');
  const [submittingStudent, setSubmittingStudent] = useState(false);

  // Sheet / CSV Bulk Import modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [importing, setImporting] = useState(false);

  // Print code slips overlay
  const [showPrintView, setShowPrintView] = useState(false);

  const respondedIds = useMemo(
    () => new Set(responses.map((r) => r.studentDocId)),
    [responses]
  );

  const sortedStudents = useMemo(
    () => [...students].sort((a, b) => a.number - b.number),
    [students]
  );

  const filteredStudents = useMemo(() => {
    return sortedStudents.filter((s) => {
      const liveDone = respondedIds.has(s.id) || s.status === '응답완료';
      if (statusFilter === '응답완료' && !liveDone) return false;
      if (statusFilter === '미응답' && liveDone) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.studentCode.toLowerCase().includes(q) ||
          s.accessCode.toLowerCase().includes(q) ||
          String(s.number).includes(q)
        );
      }
      return true;
    });
  }, [sortedStudents, respondedIds, statusFilter, searchQuery]);

  const parsedPreview = useMemo(() => {
    if (!importText.trim()) return [];
    const used = replaceExisting
      ? new Set<string>()
      : new Set(students.map((s) => s.accessCode));
    return parseRosterText(importText, used);
  }, [importText, replaceExisting, students]);

  const openAddModal = () => {
    const nextNum =
      sortedStudents.length > 0
        ? Math.min(100, sortedStudents[sortedStudents.length - 1].number + 1)
        : 1;
    setEditingStudent(null);
    setFormCode(`S${String(nextNum).padStart(2, '0')}`);
    setFormNumber(nextNum);
    setFormName('');
    setFormGender('남');
    setFormAccessCode(generateAccessCode(5));
    setShowStudentModal(true);
  };

  const openEditModal = (student: Student) => {
    setEditingStudent(student);
    setFormCode(student.studentCode);
    setFormNumber(student.number);
    setFormName(student.name);
    setFormGender(student.gender);
    setFormAccessCode(student.accessCode);
    setShowStudentModal(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setSubmittingStudent(true);
    try {
      if (editingStudent) {
        await onUpdateStudent(editingStudent, {
          studentCode: formCode.trim() || editingStudent.studentCode,
          number: formNumber,
          name: formName.trim(),
          gender: formGender,
          accessCode: formAccessCode.trim().toUpperCase(),
        });
      } else {
        await onAddStudent({
          studentCode: formCode.trim() || `S${String(formNumber).padStart(2, '0')}`,
          number: formNumber,
          name: formName.trim(),
          gender: formGender,
          accessCode: formAccessCode.trim().toUpperCase(),
        });
      }
      setShowStudentModal(false);
    } finally {
      setSubmittingStudent(false);
    }
  };

  const handleCopyStudentLink = async (student: Student) => {
    const url = buildStudentEntryUrl(survey.joinCode, student.accessCode);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(student.id);
      showToast(`${student.number}번 ${student.name} 학생의 개별 입장 주소를 복사했습니다.`, 'success');
      setTimeout(() => setCopiedId((prev) => (prev === student.id ? null : prev)), 1800);
    } catch {
      showToast('클립보드 복사가 제한되었습니다. 코드표 인쇄로 확인해 주세요.', 'error');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText(reader.result);
      }
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleImportSubmit = async () => {
    if (parsedPreview.length === 0) return;
    setImporting(true);
    try {
      await onBulkImport(parsedPreview, replaceExisting);
      setImportText('');
      setShowImportModal(false);
    } finally {
      setImporting(false);
    }
  };

  const handleExportCsv = () => {
    const csv = exportRosterToCsv(students, respondedIds);
    triggerCsvDownload(csv, `${survey.className}_7942명단.csv`);
    showToast('명단 CSV 파일을 다운로드했습니다.', 'success');
  };

  const handleRegenerateCode = async (student: Student) => {
    setBusyId(student.id);
    try {
      await onUpdateStudent(student, {
        studentCode: student.studentCode,
        number: student.number,
        name: student.name,
        gender: student.gender,
        accessCode: generateAccessCode(5),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingAction) return;
    setConfirmingAction(true);
    setBusyId(pendingAction.student.id);
    try {
      if (pendingAction.type === 'delete') {
        await onDeleteStudent(pendingAction.student);
      } else {
        await onResetResponse(pendingAction.student);
      }
      setPendingAction(null);
    } finally {
      setConfirmingAction(false);
      setBusyId(null);
    }
  };

  const doneCount = useMemo(
    () => students.filter((s) => respondedIds.has(s.id) || s.status === '응답완료').length,
    [students, respondedIds]
  );

  return (
    <div className="space-y-5">
      <div className="no-print">
        <PageHeader
          title="학생 명단 · 시트"
          subtitle={`학급 코드 ${survey.joinCode} · 전체 ${students.length}명 중 ${doneCount}명 응답 완료`}
          actions={
            <>
              <Button variant="secondary" size="sm" onClick={() => setShowImportModal(true)}>
                <Upload className="w-4 h-4" />
                시트 / CSV 가져오기
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowPrintView(true)}
                disabled={students.length === 0}
              >
                <Printer className="w-4 h-4" />
                코드표 인쇄
              </Button>
              <Button variant="primary" size="sm" onClick={openAddModal}>
                <Plus className="w-4 h-4" />
                학생 추가
              </Button>
            </>
          }
        />
      </div>

      {/* Filter & Export Toolbar */}
      <div className="bento-card px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="이름, 번호, 학생ID, 개인 코드 검색"
              className="h-9 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 bg-[#F7F8FA] border border-black/[0.06] rounded-xl w-60 focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600/20 focus-visible:border-violet-600 transition-colors"
            />
          </div>

          <SegmentedControl
            ariaLabel="응답 상태 필터"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: '전체', badge: students.length },
              { value: '응답완료', label: '응답완료', badge: doneCount },
              { value: '미응답', label: '미응답', badge: students.length - doneCount },
            ]}
          />
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={handleExportCsv}
          disabled={students.length === 0}
        >
          <Download className="w-4 h-4" />
          CSV 내보내기
        </Button>
      </div>

      {/* Sheet Table */}
      <div className="bento-card overflow-hidden no-print">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="h-10 border-b border-black/[0.05] bg-[#F7F8FA] text-left text-xs font-semibold text-zinc-500">
                <th className="px-4 whitespace-nowrap">학생ID</th>
                <th className="px-3 whitespace-nowrap text-right">번호</th>
                <th className="px-4 whitespace-nowrap">이름</th>
                <th className="px-3 whitespace-nowrap">성별</th>
                <th className="px-4 whitespace-nowrap">개인 코드</th>
                <th className="px-4 whitespace-nowrap">상태</th>
                <th className="px-4 whitespace-nowrap text-right">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04]">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-zinc-500">
                    {students.length === 0
                      ? '등록된 학생이 없습니다. 상단의 "시트 / CSV 가져오기" 또는 "학생 추가"를 눌러 명단을 구성하세요.'
                      : '검색 조건에 해당하는 학생이 없습니다.'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => {
                  const isDone = respondedIds.has(s.id) || s.status === '응답완료';
                  return (
                    <tr key={s.id} className="hover:bg-[#F7F8FA] transition-colors h-11">
                      <td className="py-2 px-4 font-mono text-xs text-slate-600 tabular-nums">
                        {s.studentCode}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {s.number}
                      </td>
                      <td className="py-2 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {s.name}
                      </td>
                      <td className="py-2 px-3 text-xs font-medium">
                        <span className={GENDER_STYLE[s.gender].textClass}>{s.gender}</span>
                      </td>
                      <td className="py-2 px-4">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-slate-900 tracking-wider">
                            {s.accessCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRegenerateCode(s)}
                            disabled={busyId === s.id}
                            title="개인 코드 재발급"
                            aria-label={`${s.name} 개인 코드 재발급`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="py-2 px-4 whitespace-nowrap text-xs font-semibold">
                        {isDone ? (
                          <span className="text-emerald-700">응답완료</span>
                        ) : (
                          <span className="text-slate-500">미응답</span>
                        )}
                      </td>
                      <td className="py-2 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {isDone && onViewStudentResponse && (
                            <button
                              type="button"
                              onClick={() => onViewStudentResponse(s.id)}
                              className="h-9 px-2.5 text-xs font-semibold text-blue-700 hover:text-blue-900 hover:bg-blue-50 rounded-md whitespace-nowrap cursor-pointer"
                            >
                              응답 보기
                            </button>
                          )}
                          {!isDone && survey.status === 'open' && (
                            <button
                              type="button"
                              onClick={() => onOpenStudentSurvey(s.accessCode)}
                              className="h-9 px-2.5 text-xs font-semibold text-blue-700 hover:text-blue-900 hover:bg-blue-50 rounded-md whitespace-nowrap cursor-pointer"
                            >
                              설문 열기
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopyStudentLink(s)}
                            title="개별 입장 주소 복사"
                            aria-label={`${s.name} 개별 입장 주소 복사`}
                            className="w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                          >
                            {copiedId === s.id ? (
                              <Check className="w-4 h-4 text-emerald-700" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(s)}
                            title="학생 정보 수정"
                            aria-label={`${s.name} 정보 수정`}
                            className="w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {isDone && (
                            <button
                              type="button"
                              onClick={() => setPendingAction({ type: 'reset', student: s })}
                              disabled={busyId === s.id}
                              title="응답 초기화 (재응답 허용)"
                              aria-label={`${s.name} 응답 초기화`}
                              className="w-9 h-9 inline-flex items-center justify-center rounded-md text-amber-700 hover:bg-amber-50 cursor-pointer"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPendingAction({ type: 'delete', student: s })}
                            disabled={busyId === s.id}
                            title="학생 삭제"
                            aria-label={`${s.name} 삭제`}
                            className="ml-1.5 w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-black/[0.05] bg-[#F7F8FA] flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 tabular-nums">
          <span>
            학급 코드 <strong className="font-mono text-zinc-900">{survey.joinCode}</strong> · 시트
            형식 호환 (학생ID, 번호, 이름, 성별, 개인 코드, 상태)
          </span>
          <span>
            표시 {filteredStudents.length}명 / 전체 {students.length}명
          </span>
        </div>
      </div>

      {/* Destructive Action Confirmation Dialog (P0-1) */}
      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction?.type === 'delete'
            ? `${pendingAction.student.number}번 ${pendingAction.student.name} 학생을 삭제할까요?`
            : `${pendingAction?.student.number}번 ${pendingAction?.student.name} 학생의 응답을 초기화할까요?`
        }
        description={
          pendingAction?.type === 'delete' ? (
            <>
              명단에서 <strong className="text-slate-900">{pendingAction.student.name}</strong>{' '}
              학생과 제출된 응답 기록이 함께 삭제되며 복구할 수 없습니다.
            </>
          ) : (
            <>
              <strong className="text-slate-900">{pendingAction?.student.name}</strong> 학생의 기존
              응답이 삭제되고 상태가 <strong>미응답</strong>으로 변경되어 개인 코드로 다시 응답할
              수 있습니다.
            </>
          )
        }
        confirmLabel={pendingAction?.type === 'delete' ? '학생 삭제' : '응답 초기화'}
        destructive
        loading={confirmingAction}
        onConfirm={handleConfirmPendingAction}
        onCancel={() => setPendingAction(null)}
      />

      {/* Add / Edit Student Modal */}
      <Modal
        open={showStudentModal}
        onClose={() => setShowStudentModal(false)}
        title={editingStudent ? '학생 정보 수정' : '새 학생 등록'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveStudent} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">학생ID</label>
              <input
                type="text"
                required
                maxLength={32}
                value={formCode}
                onChange={(e) => setFormCode(e.target.value)}
                placeholder="S01"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">출석번호</label>
              <input
                type="number"
                required
                min={1}
                max={100}
                value={formNumber}
                onChange={(e) => setFormNumber(Number(e.target.value))}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">이름</label>
              <input
                type="text"
                required
                maxLength={40}
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="홍길동"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">성별</label>
              <select
                value={formGender}
                onChange={(e) => setFormGender(e.target.value as Gender)}
                className={INPUT_CLASS}
              >
                <option value="남">남</option>
                <option value="여">여</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              개인 코드 (영문 대문자·숫자 4~16자)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                minLength={4}
                maxLength={16}
                value={formAccessCode}
                onChange={(e) =>
                  setFormAccessCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                }
                className={`${INPUT_CLASS} flex-1 font-mono tracking-wider`}
              />
              <Button
                variant="secondary"
                size="md"
                onClick={() => setFormAccessCode(generateAccessCode(5))}
              >
                자동 생성
              </Button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <Button variant="secondary" size="md" onClick={() => setShowStudentModal(false)}>
              취소
            </Button>
            <Button type="submit" variant="primary" size="md" disabled={submittingStudent}>
              {submittingStudent ? '저장 중...' : '저장'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Google Sheet / CSV Import Modal */}
      <Modal
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
        title="구글 시트 / CSV 명단 일괄 가져오기"
        subtitle="구글 시트에서 셀을 복사해 그대로 붙여넣거나 CSV 파일을 업로드하세요. (개인 코드가 비어있으면 자동 발급됩니다)"
        maxWidthClass="max-w-2xl"
        footer={
          <div className="w-full flex items-center justify-between gap-3">
            <span className="text-xs text-slate-600 tabular-nums">
              인식된 학생: <strong>{parsedPreview.length}명</strong> (학급당 최대 60명)
            </span>
            <div className="flex gap-2">
              <Button variant="secondary" size="md" onClick={() => setShowImportModal(false)}>
                취소
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={handleImportSubmit}
                disabled={importing || parsedPreview.length === 0}
              >
                {importing ? '등록 중...' : `${parsedPreview.length}명 일괄 등록`}
              </Button>
            </div>
          </div>
        }
      >
        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 h-9 px-3.5 text-[13px] font-medium text-zinc-800 bg-white border border-black/[0.08] rounded-xl hover:bg-[#F5F6F8] cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              CSV 파일 선택
              <input
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            <label className="inline-flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="w-4 h-4 rounded border-zinc-300 text-zinc-900"
              />
              기존 명단 덮어쓰기 (기존 응답 초기화)
            </label>
          </div>

          <textarea
            rows={6}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={`학생ID,번호,이름,성별,코드,상태\nS01,1,김도윤,남,K7M2P,미응답\nS02,2,이서연,여,,미응답`}
            className="w-full p-3.5 text-xs font-mono text-zinc-900 placeholder:text-zinc-400 border border-black/[0.08] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600/20 focus-visible:border-violet-600"
          />

          {parsedPreview.length > 0 && (
            <div className="max-h-56 overflow-y-auto border border-black/[0.06] rounded-xl">
              <table className="w-full text-xs">
                <thead className="bg-[#F7F8FA] border-b border-black/[0.05] text-left text-zinc-500 sticky top-0">
                  <tr className="h-9">
                    <th className="px-3">학생ID</th>
                    <th className="px-2">번호</th>
                    <th className="px-3">이름</th>
                    <th className="px-2">성별</th>
                    <th className="px-3">개인 코드</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsedPreview.map((r, i) => (
                    <tr key={i} className="h-9">
                      <td className="px-3 font-mono text-slate-600">{r.studentCode}</td>
                      <td className="px-2 tabular-nums text-slate-700">{r.number}</td>
                      <td className="px-3 font-semibold text-slate-900">{r.name}</td>
                      <td className="px-2 text-slate-700">{r.gender}</td>
                      <td className="px-3 font-mono font-semibold text-blue-700">{r.accessCode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>

      {/* Printable Student Code Slips Overlay */}
      {showPrintView && (
        <div className="fixed inset-0 z-50 bg-white overflow-y-auto p-6">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-200 no-print">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {survey.className} 학생 개인 코드표
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  인쇄 후 점선을 따라 잘라 학생들에게 나누어 주세요.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="primary" size="md" onClick={() => window.print()}>
                  <Printer className="w-4 h-4" />
                  인쇄하기
                </Button>
                <Button variant="secondary" size="md" onClick={() => setShowPrintView(false)}>
                  닫기
                </Button>
              </div>
            </div>

            <div className="mb-5 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 space-y-1">
              <p className="font-semibold text-slate-900">
                학생 전용 설문 입장 주소 (Google 로그인 불필요)
              </p>
              <p className="font-mono text-blue-700 break-all">
                {buildStudentEntryUrl(survey.joinCode)}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {sortedStudents.map((s) => (
                <div
                  key={s.id}
                  className="border border-dashed border-slate-400 rounded-lg p-4 space-y-2 print-avoid-break"
                >
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>{survey.className}</span>
                    <span className="font-mono">{s.studentCode}</span>
                  </div>
                  <p className="text-base font-bold text-slate-900">
                    {s.number}번 {s.name}
                  </p>
                  <div className="pt-2 border-t border-slate-200 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-600">학급 코드</span>
                      <span className="font-mono font-bold text-slate-900">{survey.joinCode}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">개인 코드</span>
                      <span className="font-mono font-bold text-blue-700 text-sm">
                        {s.accessCode}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
