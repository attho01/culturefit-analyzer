/**
 * 개발 서버 전용 화면 미리보기.
 * 주소에 ?preview=1~4 를 붙이면 API 키 없이 각 단계 화면을 예시 데이터로 볼 수 있다.
 * 배포 빌드에서는 import.meta.env.DEV 가 false 이므로 동작하지 않는다.
 */
import { AIProfile, CompanyAnalysis, STARStory, TargetConditions } from './types';

export const PREVIEW_KEY = '__preview__';

export const getPreviewStep = (): number | null => {
  if (!import.meta.env.DEV) return null;
  const value = Number(new URLSearchParams(window.location.search).get('preview'));
  return value >= 1 && value <= 4 ? value : null;
};

export const PREVIEW_STORIES: STARStory[] = [
  {
    no: 1,
    competency: '문제해결력',
    situation: '담당 상품군의 매출이 두 분기 연속 하락했다.',
    task: '하락 원인을 찾아 다음 분기 안에 회복시켜야 했다.',
    action: '구매 데이터를 고객군별로 나눠 분석하고, 이탈이 큰 고객군에 맞춘 타겟 마케팅을 진행했다.',
    result: '다음 분기 매출이 20% 올랐다.',
    keywords: ['데이터 분석', '문제해결']
  },
  {
    no: 2,
    competency: '협업',
    situation: '개발팀과 영업팀의 일정이 맞지 않아 출시가 밀리고 있었다.',
    task: '두 팀이 합의할 수 있는 일정을 다시 잡아야 했다.',
    action: '주 1회 공유 회의를 만들고 우선순위 표를 함께 정리했다.',
    result: '출시를 3주 앞당겼다.',
    keywords: ['협업', '조율']
  }
];

export const PREVIEW_PROFILE: AIProfile = {
  keywords: ['근거 중심', '책임감', '조율', '끈기'],
  valueKeywords: [
    { keyword: '근거 중심', basis: '매출 하락의 원인을 짐작하지 않고 구매 자료를 고객군별로 나눠 확인했습니다.' },
    { keyword: '책임감', basis: '담당 상품군의 하락을 다음 분기 안에 회복시키는 일을 스스로 맡았습니다.' },
    { keyword: '조율', basis: '일정이 엇갈린 두 팀이 함께 볼 우선순위 표를 만들어 합의를 이끌었습니다.' },
    { keyword: '끈기', basis: '두 분기 동안 이어진 문제를 끝까지 추적해 결과를 냈습니다.' }
  ],
  patterns: '문제의 원인을 자료로 확인한 뒤, 관련된 사람들과 기준을 맞춰 가며 해결하는 편입니다.',
  valueSystem: {
    core: ['근거 있는 판단', '맡은 일의 완수'],
    target: ['고객에게 돌아가는 가치', '함께 내는 성과'],
    instrumental: ['자료로 확인하기', '먼저 의견 구하기']
  },
  resultStyle: '혼자 밀어붙이기보다 기준을 공유하고 합의를 만든 뒤 움직입니다.'
};

export const PREVIEW_CONDITIONS: TargetConditions = {
  jobs: ['물류·유통·커머스', 'IT·소프트웨어'],
  customJob: '',
  companySizes: ['대기업', '스타트업·벤처']
};

const company = (rank: number, name: string, industry: string, size: string, culture: number, ceo: number, review: number, verified: boolean): CompanyAnalysis => ({
  rank,
  name,
  industry,
  size,
  score: culture + ceo + review,
  subScores: { culture, ceo, review },
  matchedValues: rank <= 2 ? ['근거 중심', '책임감', '조율'] : ['근거 중심'],
  traits: {
    culture: ['자료로 결정', '빠른 실행', '수평적 토론'],
    ceo: ['고객 문제 우선', '장기 관점'],
    review: ['자율과 책임', '빠른 업무 속도']
  },
  matchedStories: rank % 2 ? ['문제해결력'] : ['협업', '문제해결력'],
  matchedExperienceDetail: '문제해결력 스토리에서 드러난 근거 중심 태도는, 자료를 놓고 토론해 결정하는 이 회사의 방식과 맞닿습니다.',
  cultureAnalysis: '직급보다 자료를 놓고 토론해 결정하고, 정해지면 빠르게 실행하는 문화입니다. 지원자의 근거 중심 태도와 가깝습니다.',
  ceoAnalysis: '대표는 신년 메시지에서 고객의 문제를 자료로 확인하고 길게 보고 푸는 태도를 반복해 말합니다. 책임감, 끈기와 닿습니다.',
  reviewAnalysis: '재직자들은 맡은 일의 범위가 넓고 스스로 결정할 일이 많으며, 일의 속도가 빠르다고 말합니다. 합의를 거쳐 움직이는 지원자의 방식과는 속도에서 차이가 날 수 있습니다.',
  evidenceSummary: '판단 방식과 책임 범위는 가깝고, 일의 속도에서는 차이가 있습니다.',
  reliability: verified ? 'Verified' : 'Reference',
  searchUsed: true,
  sources: verified
    ? [{ title: `${name} 채용 페이지`, url: 'https://example.com/careers', reliability: 'verified' }]
    : [{ title: `${name} 소개 글`, url: 'https://example.com/about', reliability: 'unverified' }],
  appealPoint: '원인을 자료로 확인한 과정을 들어 근거 중심 태도를 보여 주세요.',
  caution: '합의를 만든 뒤 움직이는 편이라, 빠른 단독 결정을 요구하는 상황이 부담일 수 있습니다.'
});

export const PREVIEW_RESULTS: CompanyAnalysis[] = [
  company(1, '예시 기업 A', '이커머스·물류', '대기업', 36, 26, 25, true),
  company(2, '예시 기업 B', '핀테크', '스타트업·벤처', 34, 25, 23, true),
  company(3, '예시 기업 C', 'IT·소프트웨어', '대기업', 31, 24, 22, false),
  company(4, '예시 기업 D', '유통', '중견기업', 28, 21, 20, false),
  company(5, '예시 기업 E', '물류', '외국계 기업', 24, 18, 16, false)
];
