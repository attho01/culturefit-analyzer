/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Loader2,
  RotateCcw
} from 'lucide-react';
import JSZip from 'jszip';
import { AIProfile, STARStory, CompanyAnalysis } from '../types';

interface Step4Props {
  fileName: string;
  stories: STARStory[];
  profile: AIProfile;
  results: CompanyAnalysis[];
  onRestart: () => void;
}

const esc = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// 세 기준의 배점. 막대 길이는 배점 대비 비율로 그린다.
const LINES = [
  { key: 'culture', name: '조직문화', max: 40 },
  { key: 'ceo', name: 'CEO 철학', max: 30 },
  { key: 'review', name: '재직자 평판', max: 30 }
] as const;

const toPercent = (value: number, max: number): number => {
  const ratio = (Number(value) / max) * 100;
  if (!Number.isFinite(ratio)) return 0;
  return Math.max(0, Math.min(100, Math.round(ratio)));
};

export default function Step4({ fileName, stories, profile, results, onRestart }: Step4Props) {
  const [copySuccess, setCopySuccess] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const top5 = results.slice(0, 5);

  const valueGroups = [
    { name: '핵심가치', items: profile.valueSystem.core },
    { name: '목표가치', items: profile.valueSystem.target },
    { name: '수단가치', items: profile.valueSystem.instrumental }
  ].filter(group => group.items.length > 0);

  const generateHTMLReport = () => {
    return `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>컬쳐핏 분석 리포트</title>
    <style>
        @import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css');
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@800&display=swap');

        * { box-sizing: border-box; }
        body { margin: 0 auto; padding: 40px 24px 56px; max-width: 920px; background: #ffffff; color: #33373d; font-family: "Pretendard", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif; font-size: 16px; line-height: 1.65; word-break: keep-all; font-feature-settings: "tnum"; }
        h1, h2, h3, p, dl, dd, ol { margin: 0; padding: 0; }
        h1, h2, .name, .score b { font-family: "Montserrat", "Pretendard", "Malgun Gothic", sans-serif; font-weight: 800; letter-spacing: -0.02em; line-height: 1.15; }

        .plate { border-top: 4px solid #4a80c8; background: #f1f2f4; }
        .plate-band { display: none; }
        .plate-body { padding: 20px 28px 22px; }
        h1 { font-size: 40px; }
        .plate-body p { margin-top: 8px; color: #6b717a; }

        .legend { display: flex; flex-wrap: wrap; gap: 8px 24px; margin-top: 16px; font-size: 14px; font-weight: 700; }
        .legend span, .line-name { display: inline-flex; align-items: center; gap: 8px; }
        .swatch { display: inline-block; width: 10px; height: 10px; border-radius: 50%; }
        .culture .swatch, .culture .fill { background: #4a80c8; }
        .ceo .swatch, .ceo .fill { background: #1f3a63; }
        .review .swatch, .review .fill { background: #9cc0ec; }

        section { margin-top: 48px; }
        h2 { font-size: 28px; padding-bottom: 10px; border-bottom: 2px solid #33373d; }

        .profile { margin-top: 8px; }
        .profile div { display: grid; grid-template-columns: 150px 1fr; gap: 16px; padding: 14px 0; border-bottom: 1px solid #dcdfe4; }
        dt { font-size: 14px; font-weight: 700; color: #6b717a; }

        .companies { list-style: none; margin-top: 20px; }
        .company { border: 1px solid #dcdfe4; border-radius: 2px; padding: 26px 28px 28px; margin-bottom: 24px; break-inside: avoid; page-break-inside: avoid; }
        .company-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; }
        .rank { font-size: 15px; font-weight: 700; color: #2f66b0; }
        .name { font-size: 30px; margin-top: 4px; }
        .meta { margin-top: 6px; font-size: 15px; color: #6b717a; }
        .badge { display: inline-block; margin-top: 10px; padding: 3px 10px; border-radius: 2px; font-size: 14px; font-weight: 700; }
        .badge.ok { background: #e9f0fa; color: #2f66b0; }
        .badge.warn { background: #f1f2f4; color: #6b717a; }
        .score { white-space: nowrap; font-weight: 700; color: #6b717a; }
        .score b { font-size: 52px; color: #33373d; }

        .lines { margin-top: 22px; display: grid; gap: 10px; }
        .line { display: grid; grid-template-columns: 150px 1fr 70px; align-items: center; gap: 14px; }
        .line-name { font-size: 14px; font-weight: 700; }
        .bar { height: 6px; border-radius: 2px; background: #dcdfe4; overflow: hidden; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .fill { height: 100%; border-radius: 2px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .line-num { text-align: right; font-weight: 700; }
        .line-num small { font-size: 14px; font-weight: 500; color: #6b717a; }

        .block { margin-top: 22px; padding-top: 18px; border-top: 1px solid #dcdfe4; }
        h3 { font-size: 15px; font-weight: 700; color: #6b717a; margin-bottom: 6px; }
        .grounds p { margin-top: 10px; font-size: 15px; }
        .grounds b { display: block; font-size: 14px; }
        .traits { display: block; font-weight: 700; }
        .traits:empty, .matched:empty { display: none; }
        .matched { font-weight: 700; font-size: 17px; margin-bottom: 6px; }
        .block p + p { margin-top: 6px; }
        .values { list-style: none; margin: 16px 0 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 16px 32px; }
        .values li { border-left: 2px solid #4a80c8; padding-left: 14px; break-inside: avoid; }
        .values b { display: block; font-size: 18px; }
        .values span { display: block; font-size: 15px; color: #6b717a; }
        .grounds .culture b { color: #2f66b0; }
        .grounds .ceo b { color: #1f3a63; }
        .grounds .review b { color: #3d73b3; }
        .appeal { background: #f1f2f4; border-radius: 2px; padding: 18px 20px; margin-top: 22px; }
        .appeal p { font-size: 17px; font-weight: 600; }

        footer { margin-top: 48px; padding-top: 16px; border-top: 2px solid #33373d; font-size: 14px; color: #6b717a; }
        footer p + p { margin-top: 4px; }

        @media (max-width: 640px) {
            h1 { font-size: 32px; }
            .profile div, .line, .values { grid-template-columns: 1fr; gap: 4px; }
            .values { gap: 14px; }
            .line-num { text-align: left; }
        }
        @media print {
            body { padding: 0; max-width: none; font-size: 12pt; }
            .appeal { background: none; border: 1px solid #dcdfe4; }
            .badge { background: none !important; padding-left: 0; }
            .company, .plate, .profile div { break-inside: avoid; page-break-inside: avoid; }
            h2 { break-after: avoid; page-break-after: avoid; }
        }
    </style>
</head>
<body>
    <header class="plate">
        <div class="plate-band"></div>
        <div class="plate-body">
            <h1>컬쳐핏 분석 리포트</h1>
            <p>${esc(new Date().toLocaleDateString())} 작성 · 스토리에서 도출한 인성·가치관을 회사의 조직문화(40), CEO 철학(30), 재직자 평판(30)과 견준 적합도입니다. 회사가 좋고 나쁜 정도가 아니라 나와 가까운 정도를 뜻합니다.</p>
            <div class="legend">
                <span class="culture"><i class="swatch"></i>조직문화</span>
                <span class="ceo"><i class="swatch"></i>CEO 철학</span>
                <span class="review"><i class="swatch"></i>재직자 평판</span>
            </div>
        </div>
    </header>

    <section>
        <h2>스토리에서 도출한 인성·가치관</h2>
        <ul class="values">
        ${profile.valueKeywords.map(v => `
            <li><b>${esc(v.keyword)}</b><span>${esc(v.basis)}</span></li>
        `).join('')}
        </ul>
        <dl class="profile">
            ${valueGroups.map(g => `
            <div>
                <dt>${esc(g.name)}</dt>
                <dd>${esc(g.items.join(', '))}</dd>
            </div>
            `).join('')}
        </dl>
    </section>

    <section>
        <h2>내 가치관과 가까운 회사 ${esc(results.length)}곳</h2>
        <ol class="companies">
        ${results.map(c => `
            <li class="company">
                <div class="company-head">
                    <div>
                        <div class="rank">${esc(c.rank)}순위</div>
                        <div class="name">${esc(c.name)}</div>
                        <div class="meta">${esc(c.industry)} · ${esc(c.size)}</div>
                        <span class="badge ${esc(c.reliability === 'Verified' ? 'ok' : 'warn')}">${esc(c.reliability === 'Verified' ? '검색 확인' : '참고용')}</span>
                    </div>
                    <div class="score"><b>${esc(c.score)}</b> / 100</div>
                </div>

                <div class="lines">
                    <div class="line culture">
                        <span class="line-name"><i class="swatch"></i>조직문화</span>
                        <div class="bar"><div class="fill" style="width: ${esc(toPercent(c.subScores.culture, 40))}%"></div></div>
                        <span class="line-num">${esc(c.subScores.culture)}<small> / 40</small></span>
                    </div>
                    <div class="line ceo">
                        <span class="line-name"><i class="swatch"></i>CEO 철학</span>
                        <div class="bar"><div class="fill" style="width: ${esc(toPercent(c.subScores.ceo, 30))}%"></div></div>
                        <span class="line-num">${esc(c.subScores.ceo)}<small> / 30</small></span>
                    </div>
                    <div class="line review">
                        <span class="line-name"><i class="swatch"></i>재직자 평판</span>
                        <div class="bar"><div class="fill" style="width: ${esc(toPercent(c.subScores.review, 30))}%"></div></div>
                        <span class="line-num">${esc(c.subScores.review)}<small> / 30</small></span>
                    </div>
                </div>

                <div class="block grounds">
                    <h3>이 회사는 어떤 곳인가</h3>
                    <p class="culture"><b>조직문화</b><span class="traits">${esc(c.traits.culture.join(' · '))}</span>${esc(c.cultureAnalysis)}</p>
                    <p class="ceo"><b>CEO 철학</b><span class="traits">${esc(c.traits.ceo.join(' · '))}</span>${esc(c.ceoAnalysis)}</p>
                    <p class="review"><b>재직자 평판</b><span class="traits">${esc(c.traits.review.join(' · '))}</span>${esc(c.reviewAnalysis)}</p>
                </div>

                <div class="block">
                    <h3>내 가치관과 맞닿는 곳</h3>
                    <p class="matched">${esc(c.matchedValues.join(' · '))}</p>
                    <p>${esc(c.matchedExperienceDetail)}</p>
                    <p>${esc(c.evidenceSummary)}</p>
                </div>

                <div class="appeal">
                    <h3>어필할 점</h3>
                    <p>${esc(c.appealPoint)}</p>
                </div>

                <div class="block">
                    <h3>어긋날 수 있는 점</h3>
                    <p>${esc(c.caution)}</p>
                </div>
            </li>
        `).join('')}
        </ol>
    </section>

    <footer>
        <p>적합도와 분석은 AI의 추정입니다. 지원 전 회사 자료로 직접 확인하세요.</p>
        <p>CultureFit Analyzer · &copy; 2026 ACLPro</p>
    </footer>
</body>
</html>
    `;
  };

  const handleDownloadZIP = async () => {
    setIsExporting(true);
    try {
      const zip = new JSZip();
      
      // 1. HTML Report
      const htmlContent = generateHTMLReport();
      zip.file(`CultureFit_Report_${fileName.split('.')[0]}.html`, htmlContent);
      
      // 2. CSV Summary
      const q = (v: string) => v.replace(/"/g, '""');
      const csvContent = [
        "Rank,Company,Industry,Size,FitScore,MatchedValues,CultureTraits,CeoTraits,ReviewTraits,AppealPoint,Evidence",
        ...results.map(r => `${r.rank},"${r.name}","${r.industry}","${r.size}",${r.score},"${q(r.matchedValues.join(', '))}","${q(r.traits.culture.join(', '))}","${q(r.traits.ceo.join(', '))}","${q(r.traits.review.join(', '))}","${r.appealPoint.replace(/"/g, '""')}","${r.evidenceSummary.replace(/"/g, '""')}"`)
      ].join('\n');
      zip.file("Results_Summary.csv", "\ufeff" + csvContent); // BOM for Excel UTF-8

      // 3. User Profile Info
      const profileInfo = [
        `Analysis Report: ${fileName}`,
        `Personality & Value Keywords: ${profile.keywords.join(', ')}`,
        ...profile.valueKeywords.map(v => `- ${v.keyword}: ${v.basis}`),
        `Core Values: ${profile.valueSystem.core.join(', ')}`,
        `Target Values: ${profile.valueSystem.target.join(', ')}`,
        `Instrumental Values: ${profile.valueSystem.instrumental.join(', ')}`
      ].join('\n');
      zip.file("My_Profile.txt", profileInfo);

      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `CultureFit_Export_${fileName.split('.')[0]}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopy = () => {
    const markdown = [
      `# 컬쳐핏 분석 리포트`,
      `분석 일시: ${new Date().toLocaleString()}`,
      `파일명: ${fileName} (${stories.length}개 스토리)`,
      `인성·가치관 키워드: ${profile.keywords.join(', ')}`,
      '',
      `## 내 가치관과 가까운 회사 ${results.length}곳`,
      `| 순위 | 기업명 | 산업군 | 적합도 | 맞닿은 가치관 | 근거 확인 | 어필할 점 |`,
      `|---|---|---|---|---|---|---|`,
      ...results.map(r => `| ${r.rank} | ${r.name} | ${r.industry} | ${r.score}점 | ${r.matchedValues.join(', ')} | ${r.reliability === 'Verified' ? '검색 확인' : '참고용'} | ${r.appealPoint} |`),
      '',
      `---`,
      `Generated by CultureFit Analyzer`
    ].join('\n');

    navigator.clipboard.writeText(markdown).then(() => {
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    });
  };

  const countLabel = top5.length === 5 ? '다섯 곳' : `${top5.length}곳`;

  return (
    <div className="space-y-14">
      {/* 역명판: 제목과 내려받기 */}
      <header className="plate">
        <div className="plate-band" />
        <div className="plate-body flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h2 className="title-xl">컬쳐핏 분석 리포트</h2>
            <p className="mt-2 text-ink-2 break-words">
              {fileName ? `${fileName} 파일의 ` : ''}스토리 {stories.length}건에서 도출한 인성·가치관을, 찾아본 회사의 조직문화, CEO 철학, 재직자 평판과 견준 결과입니다.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <button
              type="button"
              onClick={handleDownloadZIP}
              disabled={isExporting}
              className="btn-primary"
            >
              {isExporting
                ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                : <Download className="w-5 h-5" aria-hidden="true" />}
              {isExporting ? '파일을 만드는 중입니다' : '리포트 내려받기 (ZIP)'}
            </button>
            <button type="button" onClick={handleCopy} className="btn-secondary">
              {copySuccess
                ? <Check className="w-5 h-5" aria-hidden="true" />
                : <Copy className="w-5 h-5" aria-hidden="true" />}
              <span aria-live="polite">{copySuccess ? '복사했습니다' : '요약 복사'}</span>
            </button>
            <button type="button" onClick={onRestart} className="btn-quiet">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              처음부터 다시
            </button>
          </div>
        </div>
      </header>

      {/* 내 프로필 */}
      <section aria-labelledby="report-profile">
        <h3 id="report-profile" className="title-lg pb-3 border-b-2 border-ink">스토리에서 도출한 인성·가치관</h3>
        {profile.valueKeywords.length > 0 ? (
          <ul className="grid gap-x-10 gap-y-5 md:grid-cols-2 py-6 border-b border-rule">
            {profile.valueKeywords.map((v) => (
              <li key={v.keyword} className="border-l-2 border-accent pl-4">
                <span className="block text-lg font-bold text-ink">{v.keyword}</span>
                {v.basis && <span className="block mt-1 text-ink-2">{v.basis}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-5 border-b border-rule text-ink-2">
            업로드 단계에서는 키워드를 도출하지 못해, 분석할 때 스토리에서 직접 읽어 견주었습니다.
          </p>
        )}
        <dl>
          {valueGroups.map((group) => (
            <div key={group.name} className="grid gap-2 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-8 py-5 border-b border-rule">
              <dt className="label">{group.name}</dt>
              <dd className="text-lg font-medium text-ink">{group.items.join(', ')}</dd>
            </div>
          ))}
          {profile.patterns && (
            <div className="grid gap-2 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-8 py-5 border-b border-rule">
              <dt className="label">반복되는 행동 방식</dt>
              <dd className="text-ink max-w-[46em]">{profile.patterns}</dd>
            </div>
          )}
          {profile.resultStyle && (
            <div className="grid gap-2 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-8 py-5 border-b border-rule">
              <dt className="label">일하는 태도</dt>
              <dd className="text-ink max-w-[46em]">{profile.resultStyle}</dd>
            </div>
          )}
        </dl>
      </section>

      {/* 맞는 회사 */}
      <section aria-labelledby="report-companies">
        <div className="pb-3 border-b-2 border-ink flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <h3 id="report-companies" className="title-lg">내 가치관과 가까운 회사 {countLabel}</h3>
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-ink-2">
            <span className="line-tag culture">조직문화 40점</span>
            <span className="line-tag ceo">CEO 철학 30점</span>
            <span className="line-tag review">재직자 평판 30점</span>
          </p>
        </div>

        <ol className="mt-6 space-y-6">
          {top5.map((company, index) => (
            <li key={company.name} className={`${index === 0 ? 'card-strong' : 'card'} p-6 md:p-8`}>
              <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12">
                <div className="flex items-start justify-between gap-6">
                  <div className="min-w-0">
                    <p className="font-bold text-accent">{company.rank}순위</p>
                    <h4 className="title-lg mt-1 break-words">{company.name}</h4>
                    <p className="mt-2 text-ink-2">{company.industry} · {company.size}</p>
                    <p className="mt-3">
                      <span className={`badge ${company.reliability === 'Verified' ? 'ok' : 'warn'}`}>
                        {company.reliability === 'Verified' ? '검색 확인' : '참고용'}
                      </span>
                    </p>
                  </div>
                  <p className="shrink-0 whitespace-nowrap font-bold text-ink-2">
                    <span className="display text-5xl text-ink tabular-nums">{company.score}</span> / 100
                  </p>
                </div>

                <ul className="space-y-3 self-center w-full">
                  {LINES.map((line) => (
                    <li key={line.key} className="grid grid-cols-[7.5rem_minmax(0,1fr)_4rem] items-center gap-3 sm:grid-cols-[9rem_minmax(0,1fr)_4.5rem] sm:gap-4">
                      <span className={`line-tag ${line.key}`}>{line.name}</span>
                      <div className={`track ${line.key}`} aria-hidden="true">
                        <i style={{ width: `${toPercent(company.subScores[line.key], line.max)}%` }} />
                      </div>
                      <span className="text-right font-bold text-ink tabular-nums">
                        {company.subScores[line.key]}
                        <span className="text-sm font-medium text-ink-2"> / {line.max}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7 pt-6 border-t border-rule">
                <h5 className="label">이 회사는 어떤 곳인가</h5>
                <ul className="mt-3 grid gap-6 lg:grid-cols-3 lg:gap-8">
                  {LINES.map((line) => {
                    const text = line.key === 'culture' ? company.cultureAnalysis : line.key === 'ceo' ? company.ceoAnalysis : company.reviewAnalysis;
                    const traits = company.traits[line.key];
                    return (
                      <li key={line.key} className="space-y-2">
                        <p className={`line-tag ${line.key}`}>{line.name}</p>
                        {traits.length > 0 && <p className="font-bold text-ink">{traits.join(' · ')}</p>}
                        <p className="text-ink">{text || '확인하지 못했습니다.'}</p>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <dl className="mt-7 pt-6 border-t border-rule grid gap-6 lg:grid-cols-2 lg:gap-12">
                <div className="lg:col-span-2">
                  <dt className="label">내 가치관과 맞닿는 곳</dt>
                  <dd className="mt-2 space-y-2">
                    {company.matchedValues.length > 0 && (
                      <ul className="flex flex-wrap gap-2">
                        {company.matchedValues.map((v) => (
                          <li key={v} className="tag">{v}</li>
                        ))}
                      </ul>
                    )}
                    <p className="text-ink max-w-[46em]">{company.matchedExperienceDetail}</p>
                  </dd>
                </div>
                <div>
                  <dt className="label">어필할 점</dt>
                  <dd className="mt-1.5 text-lg font-semibold text-ink">{company.appealPoint}</dd>
                </div>
                <div>
                  <dt className="label">어긋날 수 있는 점</dt>
                  <dd className="mt-1.5 text-ink">{company.caution}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ol>
      </section>

      {/* 마무리 안내 */}
      <section className="pt-6 border-t border-rule flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <p className="text-ink-2 max-w-[40em]">
          적합도는 회사의 좋고 나쁨이 아니라 내 가치관과 가까운 정도이며, AI의 추정입니다. 지원 전 회사 자료로 직접 확인하세요.
        </p>
        <a
          className="btn-quiet"
          href="https://thestorybank.co.kr/"
          target="_blank"
          rel="noopener noreferrer"
        >
          스토리뱅크에서 스토리 다듬기
          <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
        </a>
      </section>
    </div>
  );
}
