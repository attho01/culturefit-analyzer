/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  Loader2,
  ArrowUpDown,
  AlertTriangle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Info,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CompanyAnalysis, TargetConditions, STARStory, AIProfile } from '../types';
import { analyzeCultureFit, isSafeHttpUrl } from '../services/geminiService';
import { classifyGeminiError, describeGeminiError, describeWait, GeminiErrorKind, RetryWait } from '../services/geminiRetry';

interface Step3Props {
  conditions: TargetConditions;
  stories: STARStory[];
  profile?: AIProfile | null;
  userApiKey?: string;
  onComplete: (results: CompanyAnalysis[]) => void;
  onRequestApiKeyChange?: () => void;
}

const LOADING_MESSAGES = [
  "스토리에서 도출한 인성·가치관 키워드를 정리하고 있습니다.",
  "회사가 밝힌 인재상과 일하는 방식을 찾아보고 있습니다.",
  "CEO가 강조하는 것을 찾아보고 있습니다.",
  "재직자가 말하는 일하는 방식과 분위기를 찾아보고 있습니다.",
  "내 가치관과 회사의 특성을 견주고 있습니다.",
  "분석 결과를 기다리고 있습니다."
];

const MICRO_LOGS = [
  "분석 요청을 보냈습니다",
  "기업 정보를 확인하고 있습니다",
  "가치관과 조직문화를 견주고 있습니다",
  "CEO 메시지를 검토하고 있습니다",
  "재직자가 말하는 일하는 방식을 검토하고 있습니다",
  "항목별 적합도를 매기고 있습니다",
  "응답을 기다리고 있습니다"
];

// 세 기준: 이름, 배점, 색 이름(.track / .line-tag 에 붙는 클래스)
const LINES = [
  { key: 'culture', name: '조직문화', max: 40 },
  { key: 'ceo', name: 'CEO 철학', max: 30 },
  { key: 'review', name: '재직자 평판', max: 30 }
] as const;

export default function Step3({ conditions, stories, profile, userApiKey, onComplete, onRequestApiKeyChange }: Step3Props) {
  const [isLoading, setIsLoading] = useState(true);
  const [loadingStep, setLoadingStep] = useState(0);
  const [microLogStep, setMicroLogStep] = useState(0);
  const [results, setResults] = useState<CompanyAnalysis[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'high' | 'low'>('high');
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<GeminiErrorKind>('other');
  const [wait, setWait] = useState<RetryWait | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setError(null);
    setWait(null);
    setLoadingStep(0);
    setMicroLogStep(0);

    // 타임아웃과 응답 중 먼저 끝난 쪽만 화면에 반영한다.
    let settled = false;
    const timeoutId = setTimeout(() => {
      if (isMounted && !settled) {
        settled = true;
        setErrorKind('timeout');
        setError("정해 둔 시간(4분) 안에 응답을 받지 못했습니다.");
        setIsLoading(false);
      }
    }, 240000); // 한도·과부하로 기다렸다가 다시 시도하는 시간을 포함한다

    const runAnalysis = async () => {
      try {
        const data = await analyzeCultureFit(stories, conditions, userApiKey, profile, (w) => {
          if (isMounted && !settled) setWait(w);
        });
        if (isMounted && !settled) {
          settled = true;
          clearTimeout(timeoutId);
          setResults(data);
          onComplete(data);
        }
      } catch (err: any) {
        if (isMounted && !settled) {
          settled = true;
          clearTimeout(timeoutId);
          console.error("Gemini Error:", err);
          setErrorKind(classifyGeminiError(err));
          setError(err?.message || "알 수 없는 오류가 발생했습니다.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    runAnalysis();

    const interval = setInterval(() => {
      setLoadingStep(prev => {
        if (prev < LOADING_MESSAGES.length - 1) return prev + 1;
        return prev;
      });
    }, 3500);

    const logInterval = setInterval(() => {
      setMicroLogStep(prev => (prev + 1) % MICRO_LOGS.length);
    }, 800);

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
      clearInterval(interval);
      clearInterval(logInterval);
    };
  }, [stories, conditions, userApiKey, retryCount]);

  const sortedData = useMemo(() => {
    let data = [...results];
    if (sortBy === 'high') data.sort((a, b) => b.score - a.score);
    else data.sort((a, b) => a.score - b.score);
    return data;
  }, [results, sortBy]);

  if (error) {
    const info = describeGeminiError(errorKind);
    const isQuotaError = errorKind === 'quota' || errorKind === 'quota-daily';

    return (
      <div className="card-strong p-6 md:p-10 space-y-6 max-w-2xl mx-auto" role="alert">
        <div className="flex items-start gap-3">
          <AlertTriangle className={`w-7 h-7 shrink-0 mt-1 ${isQuotaError || errorKind === 'overload' ? 'text-accent' : 'text-stop'}`} aria-hidden="true" />
          <h3 className="title-lg">{info.title}</h3>
        </div>

        <div className="space-y-5">
          <p className="text-base text-ink">{info.body}</p>
          <div className="panel-tint p-5 space-y-3">
            <p className="label">이렇게 해 보세요</p>
            <ul className="list-disc pl-5 space-y-2 text-base text-ink">
              {info.tips.map(tip => <li key={tip}>{tip}</li>)}
            </ul>
          </div>
          <details className="text-sm text-ink-2">
            <summary className="cursor-pointer font-bold">오류 원문 보기</summary>
            <p className="mt-2 whitespace-pre-line break-words">{error}</p>
          </details>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-4 pt-2">
          <button
            type="button"
            onClick={() => setRetryCount(prev => prev + 1)}
            className="btn-primary w-full sm:w-auto"
          >
            다시 시도
          </button>
          {onRequestApiKeyChange && (
            <button
              type="button"
              onClick={onRequestApiKeyChange}
              className="btn-secondary w-full sm:w-auto"
            >
              API 키 바꾸기
            </button>
          )}
          <button
            type="button"
            onClick={() => window.open('https://aistudio.google.com/app/apikey', '_blank')}
            className="btn-quiet"
          >
            새 키 발급받기
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="fixed inset-0 z-[100] bg-paper flex flex-col items-center justify-center p-8 pointer-events-auto">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
          className="w-full max-w-xl text-center space-y-6"
        >
          <Loader2 className="w-10 h-10 mx-auto text-ink animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <h2 className="title-lg">분석하고 있습니다</h2>
          <p className="text-lg text-ink min-h-[3.5rem]" role="status" aria-live="polite">
            {wait ? describeWait(wait) : LOADING_MESSAGES[loadingStep]}
          </p>
          <p className="text-base text-ink-2">
            {wait ? '키나 파일의 문제가 아닙니다. 이 화면을 닫지 말고 기다려 주세요.' : '보통 1분 안팎 걸립니다. 이 화면을 닫지 말고 기다려 주세요.'}
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {results.length > 0 && !results[0].searchUsed && (
        <div className="notice warn">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-accent" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold">검색 없이 분석됨</p>
            <p className="font-normal">
              이번 분석은 Google 검색 없이 AI가 이미 아는 내용만으로 작성했습니다. API 키의 검색 할당량이 부족할 때 이렇게 됩니다. 기업 정보와 출처가 최신이 아니거나 틀릴 수 있으니 직접 확인해 주세요.
            </p>
          </div>
        </div>
      )}

      <header className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
          <div className="space-y-3">
            <h2 className="title-xl">내 가치관과 가까운 회사 다섯 곳</h2>
            <p className="text-lg text-ink max-w-[38em]">
              적합도는 회사가 좋고 나쁜 정도가 아니라, 내 인성·가치관과 그 회사의 모습이 가까운 정도입니다. 근거를 펼치면 회사가 어떤 곳인지와 어디가 맞닿는지 볼 수 있습니다. 점수와 문장은 AI의 추정입니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSortBy(s => s === 'high' ? 'low' : 'high')}
            className="btn-secondary shrink-0 self-start lg:self-auto px-5 py-2.5 text-base"
          >
            <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
            정렬: {sortBy === 'high' ? '적합도 높은 순' : '적합도 낮은 순'}
          </button>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 border-t border-ink pt-4" aria-label="기준별 적합도 배점">
          {LINES.map(line => (
            <li key={line.key} className={`line-tag ${line.key}`}>{line.name} {line.max}점</li>
          ))}
        </ul>
      </header>

      <div className="card-strong overflow-hidden">
        <table className="block md:table w-full text-left border-collapse">
          <caption className="sr-only">회사별 적합도와 기준별 적합도. 근거 보기를 누르면 회사가 어떤 곳인지와 맞닿는 가치관이 펼쳐집니다.</caption>
          <thead className="hidden md:table-header-group">
            <tr className="border-b border-ink">
              <th scope="col" className="px-6 py-4 label">순위</th>
              <th scope="col" className="px-6 py-4 label">회사</th>
              <th scope="col" className="px-6 py-4 label">적합도</th>
              <th scope="col" className="px-6 py-4 label">기준별 적합도</th>
              <th scope="col" className="px-6 py-4 label">근거 확인</th>
            </tr>
          </thead>
          <tbody className="block md:table-row-group">
            {sortedData.map((company, idx) => {
              const isOpen = expandedId === company.name;
              const detailId = `company-detail-${idx}`;
              return (
                <React.Fragment key={company.name}>
                  <tr
                    onClick={() => setExpandedId(expandedId === company.name ? null : company.name)}
                    className={`block md:table-row cursor-pointer transition-colors border-t border-rule first:border-t-0 ${isOpen ? 'bg-paper-2' : 'hover:bg-paper-2'}`}
                  >
                    <td className="block md:table-cell px-6 pt-5 md:py-6 align-top text-lg font-bold text-ink-2 tabular-nums whitespace-nowrap">
                      {idx + 1}위
                    </td>
                    <th scope="row" className="block md:table-cell px-6 pt-1 md:py-6 align-top font-normal md:min-w-[200px]">
                      <div className="title-lg text-ink">{company.name}</div>
                      <div className="mt-1 text-sm text-ink-2">{company.industry}</div>
                      {company.matchedValues.length > 0 && (
                        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="맞닿은 내 가치관">
                          {company.matchedValues.map(v => (
                            <li key={v} className="tag">{v}</li>
                          ))}
                        </ul>
                      )}
                    </th>
                    <td className="block md:table-cell px-6 pt-3 md:py-6 align-top whitespace-nowrap">
                      <span className="text-4xl font-bold text-ink tabular-nums leading-none">{company.score}</span>
                      <span className="text-base text-ink-2"> /100</span>
                    </td>
                    <td className="block md:table-cell px-6 pt-4 md:py-6 align-top md:min-w-[280px]">
                      <ul className="space-y-2">
                        {LINES.map(line => {
                          const value = company.subScores[line.key];
                          return (
                            <li key={line.key} className="grid grid-cols-[5.5rem_minmax(0,1fr)_3.75rem] items-center gap-3 text-sm">
                              <span className="font-semibold text-ink">{line.name}</span>
                              <span className={`track block ${line.key}`} aria-hidden="true">
                                <i style={{ width: `${Math.max(0, Math.min(100, (value / line.max) * 100))}%` }} />
                              </span>
                              <span className="text-right tabular-nums text-ink">
                                <span className="font-bold">{value}</span>
                                <span className="text-ink-2">/{line.max}</span>
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </td>
                    <td className="block md:table-cell px-6 pt-4 pb-5 md:py-6 align-top">
                      <div className="flex flex-row md:flex-col items-center md:items-start justify-between gap-3">
                        {company.reliability === 'Verified' ? (
                          <span className="badge ok">
                            <ShieldCheck className="w-4 h-4" aria-hidden="true" /> 검색 확인
                          </span>
                        ) : (
                          <span className="badge warn">
                            <Info className="w-4 h-4" aria-hidden="true" /> 참고용
                          </span>
                        )}
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={detailId}
                          className="btn-quiet text-base whitespace-nowrap"
                        >
                          {isOpen ? '근거 접기' : '근거 보기'}
                          {isOpen
                            ? <ChevronUp className="w-5 h-5" aria-hidden="true" />
                            : <ChevronDown className="w-5 h-5" aria-hidden="true" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                  <tr className="block md:table-row">
                    <td colSpan={5} className="block md:table-cell p-0">
                      <AnimatePresence>
                        {isOpen && (
                          <motion.div
                            id={detailId}
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25 }}
                            className="overflow-hidden border-t border-rule"
                          >
                            <div className="p-6 md:p-8 space-y-8">
                              <section className="space-y-5">
                                <div className="space-y-1">
                                  <h4 className="text-xl font-bold text-ink">이 회사는 어떤 곳인가</h4>
                                  <p className="text-base text-ink-2">좋고 나쁨이 아니라, 찾아본 자료에 드러난 회사의 성격입니다.</p>
                                </div>
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                  {LINES.map((line, lineIdx) => {
                                    const text = line.key === 'culture' ? company.cultureAnalysis : line.key === 'ceo' ? company.ceoAnalysis : company.reviewAnalysis;
                                    const traits = company.traits[line.key];
                                    return (
                                      <div key={line.key} className={`space-y-3 ${lineIdx > 0 ? 'lg:border-l lg:border-rule lg:pl-8' : ''}`}>
                                        <p className={`line-tag ${line.key}`}>{line.name}</p>
                                        {traits.length > 0 && (
                                          <ul className="flex flex-wrap gap-1.5">
                                            {traits.map(t => (
                                              <li key={t} className="badge bg-paper-2 text-ink">{t}</li>
                                            ))}
                                          </ul>
                                        )}
                                        <p className="text-base text-ink">{text || '확인하지 못했습니다.'}</p>
                                      </div>
                                    );
                                  })}
                                </div>
                              </section>

                              <section className="space-y-4 border-t border-rule pt-8">
                                <h4 className="text-xl font-bold text-ink">내 가치관과 맞닿는 곳</h4>
                                {company.matchedValues.length > 0 && (
                                  <ul className="flex flex-wrap gap-2">
                                    {company.matchedValues.map(v => (
                                      <li key={v} className="tag">{v}</li>
                                    ))}
                                  </ul>
                                )}
                                <p className="text-base text-ink whitespace-pre-line max-w-[46em]">{company.matchedExperienceDetail}</p>
                                <p className="text-base text-ink whitespace-pre-line max-w-[46em]">{company.evidenceSummary}</p>
                              </section>

                              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 border-t border-rule pt-8">
                                <section className="space-y-2">
                                  <h4 className="text-lg font-bold text-ink">어필할 점</h4>
                                  <p className="text-base text-ink">{company.appealPoint}</p>
                                </section>
                                <section className="notice warn flex-col gap-2">
                                  <h4 className="text-lg font-bold text-ink">어긋날 수 있는 점</h4>
                                  <p className="font-normal">{company.caution}</p>
                                </section>
                              </div>

                              <section className="space-y-3 border-t border-rule pt-8">
                                <h4 className="text-lg font-bold text-ink">출처</h4>
                                {company.sources.length === 0 && (
                                  <p className="text-base text-ink-2">제시된 출처가 없습니다.</p>
                                )}
                                <ul className="space-y-2">
                                  {company.sources.map(ref => (
                                    <li key={ref.title} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                      <button
                                        type="button"
                                        onClick={() => { if (isSafeHttpUrl(ref.url)) window.open(ref.url, '_blank', 'noopener,noreferrer'); }}
                                        className="btn-quiet text-left text-base"
                                      >
                                        <span>{ref.title}</span>
                                        <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                                      </button>
                                      <span className={`badge ${ref.reliability === 'verified' ? 'ok' : 'warn'}`}>
                                        {ref.reliability === 'verified' ? '검색으로 확인됨' : 'AI 제시 · 미확인'}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              </section>

                              <p className="text-base text-ink-2 border-t border-rule pt-6">
                                스토리에 행동과 선택의 이유가 구체적일수록 가치관을 더 정확히 읽어 낼 수 있습니다.{' '}
                                <button
                                  type="button"
                                  onClick={() => window.open('https://thestorybank.co.kr/', '_blank')}
                                  className="btn-quiet"
                                >
                                  스토리뱅크에서 스토리 다듬기
                                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </p>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </td>
                  </tr>
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
