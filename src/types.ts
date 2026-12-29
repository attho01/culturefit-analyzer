/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface STARStory {
  no: number;
  competency: string;
  situation: string;
  task: string;
  action: string;
  result: string;
  keywords: string[];
}

/** 스토리에서 도출한 인성·가치관 키워드 하나와, 그것이 드러난 스토리 근거 */
export interface ValueKeyword {
  keyword: string;
  basis: string;
}

export interface AIProfile {
  keywords: string[]; // 인성·가치관 키워드 (valueKeywords 의 keyword 목록)
  valueKeywords: ValueKeyword[];
  patterns: string;
  valueSystem: {
    core: string[];        // 핵심가치
    target: string[];      // 목표가치
    instrumental: string[]; // 수단가치
  };
  resultStyle: string;
}

export interface TargetConditions {
  jobs: string[];
  customJob: string;
  companySizes: string[];
  targetCompany?: string;
}

export interface CompanyAnalysis {
  rank: number;
  name: string;
  industry: string;
  size: string;
  score: number;
  subScores: {
    culture: number;
    ceo: number;
    review: number;
  };
  matchedValues: string[]; // 지원자의 인성·가치관 키워드 중 이 회사와 맞닿는 것
  traits: { culture: string[]; ceo: string[]; review: string[] }; // 회사가 어떤 곳인지 나타내는 특성 키워드
  matchedStories: string[];
  matchedExperienceDetail: string; // 지원자의 가치관이 이 회사의 특성과 어떻게 맞닿는지
  cultureAnalysis: string; // 이 회사의 조직문화가 어떤지 (평가가 아니라 서술)
  ceoAnalysis: string; // CEO가 무엇을 중요하게 말하는지
  reviewAnalysis: string; // 재직자가 말하는 실제 일하는 방식과 분위기 (좋다/나쁘다가 아님)
  evidenceSummary: string; // 종합 근거 요약
  reliability: 'Verified' | 'Reference'; // 검색 근거와 일치하는 출처가 하나 이상 있으면 Verified
  searchUsed: boolean; // 이번 분석에 Google 검색 근거가 실제로 사용되었는지
  sources: { title: string; url: string; reliability: 'verified' | 'unverified' }[];
  appealPoint: string;
  caution: string; // 지원자의 가치관과 어긋날 수 있는 점
}
