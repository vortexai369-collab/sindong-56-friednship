import { ClosenessScore, Gender } from '../types';

export interface ClosenessScaleMeta {
  score: ClosenessScore;
  shortLabel: string;
  label: string;
  description: string;
  badgeClass: string;
  cellClass: string;
  swatchClass: string;
  hexBg: string;
  hexText: string;
  hexBorder: string;
}

export const CLOSENESS_SCALE: Record<ClosenessScore, ClosenessScaleMeta> = {
  2: {
    score: 2,
    shortLabel: '+2',
    label: '매우 친함',
    description: '가장 가까우며 함께 활동하고 싶은 친구',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    cellClass: 'bg-emerald-700 text-white border-emerald-800',
    swatchClass: 'bg-emerald-700',
    hexBg: '#ECFDF5',
    hexText: '#047857',
    hexBorder: '#A7F3D0',
  },
  1: {
    score: 1,
    shortLabel: '+1',
    label: '친한 편',
    description: '편하게 대화하고 잘 어울리는 친구',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    cellClass: 'bg-blue-100 text-blue-900 border-blue-200',
    swatchClass: 'bg-blue-600',
    hexBg: '#EFF6FF',
    hexText: '#1D4ED8',
    hexBorder: '#BFDBFE',
  },
  0: {
    score: 0,
    shortLabel: '0',
    label: '보통',
    description: '특별히 가깝지도 불편하지도 않은 사이',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    cellClass: 'bg-slate-50 text-slate-700 border-slate-200',
    swatchClass: 'bg-slate-200 border border-slate-300',
    hexBg: '#F8FAFC',
    hexText: '#475569',
    hexBorder: '#E2E8F0',
  },
  [-1]: {
    score: -1,
    shortLabel: '-1',
    label: '어색한 편',
    description: '아직 어색하거나 거리가 느껴지는 친구',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    cellClass: 'bg-amber-100 text-amber-900 border-amber-200',
    swatchClass: 'bg-amber-500',
    hexBg: '#FFFBEB',
    hexText: '#B45309',
    hexBorder: '#FDE68A',
  },
  [-2]: {
    score: -2,
    shortLabel: '-2',
    label: '불편·갈등',
    description: '함께 활동하기 부담스럽거나 갈등이 있는 친구',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    cellClass: 'bg-red-600 text-white border-red-700',
    swatchClass: 'bg-red-600',
    hexBg: '#FEF2F2',
    hexText: '#DC2626',
    hexBorder: '#FECACA',
  },
};

export const CLOSENESS_SCORES_DESC: ClosenessScore[] = [2, 1, 0, -1, -2];

export const GENDER_STYLE: Record<
  Gender,
  { label: string; textClass: string; badgeClass: string; hex: string }
> = {
  남: {
    label: '남',
    textClass: 'text-indigo-700',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    hex: '#4338CA',
  },
  여: {
    label: '여',
    textClass: 'text-pink-800',
    badgeClass: 'bg-pink-50 text-pink-800 border-pink-200',
    hex: '#9D174D',
  },
};
