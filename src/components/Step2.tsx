/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AIProfile, TargetConditions } from '../types';

interface Step2Props {
  fileName: string;
  storyCount: number;
  profile: AIProfile;
  onComplete: (conditions: TargetConditions) => void;
}

const INDUSTRY_OPTIONS = [
  "IT·소프트웨어",
  "전자·전기·반도체",
  "자동차·모빌리티",
  "바이오·제약·의료",
  "물류·유통·커머스",
  "금융·은행·보험",
  "게임·메타버스",
  "콘텐츠·미디어·광고",
  "화학·에너지·소재",
  "패션·뷰티·라이프스타일",
  "건설·중장비·플랜트",
  "종합상사·무역",
  "식음료·F&B",
  "기계·설비·제조",
  "교육·에듀테크",
  "여행·호텔·관광",
  "공공·공기관·비영리",
  "컨설팅·전문서비스",
  "직접 입력"
];

const SIZE_OPTIONS = [
  "대기업",
  "중견기업",
  "외국계 기업",
  "스타트업·벤처",
  "공기업·공공기관",
  "상관없음"
];

export default function Step2({ fileName, storyCount, profile, onComplete }: Step2Props) {
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([]);
  const [customIndustry, setCustomIndustry] = useState("");
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [targetCompany, setTargetCompany] = useState("");

  const toggleIndustry = (industry: string) => {
    setSelectedIndustries(prev =>
      prev.includes(industry) ? prev.filter(i => i !== industry) : [...prev, industry]
    );
  };

  const toggleSize = (size: string) => {
    if (size === "상관없음") {
      setSelectedSizes(["상관없음"]);
      return;
    }

    setSelectedSizes(prev => {
      const removedNone = prev.filter(s => s !== "상관없음");
      return removedNone.includes(size)
        ? removedNone.filter(s => s !== size)
        : [...removedNone, size];
    });
  };

  const isFormValid = ((selectedIndustries.length > 0 || customIndustry.trim() !== "") && selectedSizes.length > 0) || targetCompany.trim() !== "";

  // 아래 요약 줄에 보여 줄 글자. 선택 상태를 읽기만 한다.
  const industrySummary = [
    ...selectedIndustries.filter(i => i !== "직접 입력"),
    ...(selectedIndustries.includes("직접 입력") && customIndustry ? [customIndustry] : [])
  ];

  return (
    <div className="space-y-12 pb-10">
      <header className="space-y-5">
        <div className="plate">
          <div className="plate-band" />
          <div className="plate-body">
            <h2 className="title-xl">어떤 회사를 찾으시나요?</h2>
          </div>
        </div>
        <p className="text-lg text-ink max-w-[38em]">
          업종과 기업 규모를 고르면, 그 범위의 회사들이 어떤 조직문화와 CEO 철학을 갖고 있고 재직자는 어떻게 말하는지 찾아본 뒤 내 가치관과 가까운 곳을 고릅니다. 염두에 둔 회사가 있다면 이름만 적어도 시작할 수 있습니다.
        </p>
        <p className="text-base text-ink-2 break-all">
          올린 파일: <span className="font-semibold text-ink">{fileName}</span> · 스토리 {storyCount}건
        </p>
        {profile.keywords.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="label">회사와 견줄 내 인성·가치관</span>
            <ul className="flex flex-wrap gap-1.5">
              {profile.keywords.map(k => (
                <li key={k} className="tag">{k}</li>
              ))}
            </ul>
          </div>
        )}
      </header>

      <section className="space-y-4" aria-labelledby="step2-industry">
        <h3 id="step2-industry" className="text-xl font-bold text-ink">
          업종 <span className="text-base font-normal text-ink-2">여러 개 고를 수 있습니다</span>
        </h3>
        <div className="flex flex-wrap gap-2.5">
          {INDUSTRY_OPTIONS.map(industry => (
            <button
              key={industry}
              type="button"
              aria-pressed={selectedIndustries.includes(industry)}
              onClick={() => toggleIndustry(industry)}
              className="chip"
            >
              {industry}
            </button>
          ))}
        </div>
        <AnimatePresence>
          {selectedIndustries.includes("직접 입력") && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-2 pt-1"
            >
              <label htmlFor="step2-custom-industry" className="label block">직접 입력한 업종</label>
              <input
                id="step2-custom-industry"
                type="text"
                value={customIndustry}
                onChange={(e) => setCustomIndustry(e.target.value)}
                placeholder="예: 핀테크, 2차전지 소재"
                className="input-field"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <section className="space-y-4" aria-labelledby="step2-size">
        <h3 id="step2-size" className="text-xl font-bold text-ink">
          기업 규모 <span className="text-base font-normal text-ink-2">여러 개 고를 수 있습니다</span>
        </h3>
        <div className="flex flex-wrap gap-2.5">
          {SIZE_OPTIONS.map(size => (
            <button
              key={size}
              type="button"
              aria-pressed={selectedSizes.includes(size)}
              onClick={() => toggleSize(size)}
              className="chip"
            >
              {size}
            </button>
          ))}
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="step2-company">
        <h3 id="step2-company" className="text-xl font-bold text-ink">
          <label htmlFor="step2-target-company">염두에 둔 회사</label>{' '}
          <span className="text-base font-normal text-ink-2">선택 사항</span>
        </h3>
        <input
          id="step2-target-company"
          type="text"
          value={targetCompany}
          onChange={(e) => setTargetCompany(e.target.value)}
          placeholder="예: 삼성전자, CJ대한통운"
          aria-describedby="step2-company-help"
          className="input-field"
        />
        <p id="step2-company-help" className="text-base text-ink-2">
          회사 이름을 적으면 그 회사가 어떤 곳인지 먼저 찾아보고 내 가치관과 견줍니다. 한 곳만 적어 주세요.
        </p>
      </section>

      <AnimatePresence>
        {(selectedIndustries.length > 0 || selectedSizes.length > 0 || targetCompany.trim() !== "") && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="border-t-[3px] border-ink pt-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5"
          >
            <div className="min-w-0 space-y-1">
              <p className="text-base text-ink">
                <span className="font-bold">업종</span>{' '}
                {industrySummary.length > 0 ? industrySummary.join(", ") : "고르지 않음"}
                <span className="text-ink-2"> · </span>
                <span className="font-bold">규모</span>{' '}
                {selectedSizes.length > 0 ? selectedSizes.join(", ") : "고르지 않음"}
                <span className="text-ink-2"> · </span>
                <span className="font-bold">회사</span>{' '}
                {targetCompany.trim() ? targetCompany : "적지 않음"}
              </p>
              {!isFormValid && (
                <p className="text-base text-ink-2">
                  업종과 기업 규모를 모두 고르거나, 회사 이름을 적으면 시작할 수 있습니다.
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={!isFormValid}
              onClick={() => onComplete({
                jobs: selectedIndustries,
                customJob: customIndustry,
                companySizes: selectedSizes,
                targetCompany: targetCompany.trim() || undefined
              })}
              className="btn-primary shrink-0 w-full md:w-auto"
            >
              분석 시작
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
