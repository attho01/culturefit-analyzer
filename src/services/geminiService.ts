/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from "@google/genai";
import { AIProfile, CompanyAnalysis, STARStory, TargetConditions } from "../types";
import { PREVIEW_KEY, PREVIEW_RESULTS } from "../devPreview";
import { callWithRetry, classifyGeminiError, readableGeminiMessage, RetryWait } from "./geminiRetry";

export const GEMINI_MODEL = "gemini-2.5-flash";

export const isSafeHttpUrl = (url: unknown): url is string => {
  if (typeof url !== 'string') return false;
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

export const analyzeCultureFit = async (
  stories: STARStory[],
  conditions: TargetConditions,
  userApiKey?: string,
  profile?: AIProfile | null,
  onWait?: (wait: RetryWait | null) => void
): Promise<CompanyAnalysis[]> => {
  // 개발 서버의 화면 미리보기(?preview=3)에서는 API를 부르지 않고 예시 결과를 돌려준다.
  if (import.meta.env.DEV && userApiKey === PREVIEW_KEY) {
    await new Promise(resolve => setTimeout(resolve, 2500));
    return PREVIEW_RESULTS;
  }

  if (!userApiKey) {
    throw new Error("Gemini API 키가 입력되지 않았습니다. API 키를 입력한 뒤 다시 시도해주세요.");
  }
  const ai = new GoogleGenAI({ apiKey: userApiKey });

  // 구체적인 분석을 위해 스토리 요약 정보를 강화
  const clip = (v: string | undefined, max: number) => {
    const t = (v || '').replace(/\s+/g, ' ').trim();
    return t.length > max ? `${t.substring(0, max)}...` : t;
  };
  const storySummary = stories.map(s => [
    `- [${clip(s.competency, 80)}]`,
    `  상황: ${clip(s.situation, 400)}`,
    `  과업: ${clip(s.task, 300)}`,
    `  행동: ${clip(s.action, 600)}`,
    `  결과: ${clip(s.result, 400)}`
  ].join('\n')).join('\n');
  const jobCondition = [
    ...conditions.jobs.filter(j => j !== '직접 입력'),
    conditions.customJob.trim()
  ].filter(Boolean).join(', ') || '제한 없음';
  const sizeCondition = conditions.companySizes.join(', ') || '상관없음';
  const targetCompanyText = conditions.targetCompany ? `[목표 특정 기업: ${conditions.targetCompany}]` : "";

  // 스토리에서 이미 도출해 둔 인성·가치관 키워드. 없으면 모델이 스토리에서 직접 도출한다.
  const valueKeywordText = (profile?.valueKeywords || [])
    .filter(v => v.keyword)
    .map(v => `- ${clip(v.keyword, 30)}${v.basis ? `: ${clip(v.basis, 200)}` : ''}`)
    .join('\n');
  const valueSystemText = profile
    ? [
        profile.valueSystem.core.length ? `- 핵심가치: ${profile.valueSystem.core.join(', ')}` : '',
        profile.valueSystem.target.length ? `- 목표가치: ${profile.valueSystem.target.join(', ')}` : '',
        profile.valueSystem.instrumental.length ? `- 수단가치: ${profile.valueSystem.instrumental.join(', ')}` : ''
      ].filter(Boolean).join('\n')
    : '';

  const systemInstruction = `
당신은 지원자의 인성·가치관과 기업의 실제 모습을 대조해 적합도를 판단하는 분석가입니다.
이 분석은 "좋은 회사"를 고르는 일이 아닙니다. 지원자가 어떤 사람인지와 회사가 어떤 곳인지를 각각 파악한 뒤, 둘이 얼마나 가까운지를 보는 일입니다.

[1단계: 지원자의 인성·가치관]
아래 키워드는 지원자의 경험 스토리에서 도출한 인성·가치관입니다. 키워드가 비어 있으면 스토리의 행동과 선택에서 직접 5~8개를 도출해 사용하세요. 역량·기술·직무 지식은 가치관이 아니므로 대조 기준으로 쓰지 않습니다.
${valueKeywordText || '(도출된 키워드 없음: 스토리에서 직접 도출할 것)'}
${valueSystemText ? `\n[가치 체계]\n${valueSystemText}` : ''}

[지원자의 경험 스토리]
${storySummary}

[목표 조건]
- 업종: ${jobCondition}
- 기업규모: ${sizeCondition}
${conditions.targetCompany ? `- 목표 특정 기업: ${conditions.targetCompany}` : ""}
${targetCompanyText ? `**중요: 사용자가 '${conditions.targetCompany}'을 지정했습니다. 반드시 이 기업을 1순위(rank 1)로 포함해 분석하세요. 적합도가 낮으면 낮은 점수를 그대로 주고 이유를 적으세요.**` : ""}

[2단계: 회사가 어떤 곳인지 실제로 찾아보기]
Google Search로 각 기업의 다음 세 가지를 확인하세요. 세 항목 모두 "좋다/나쁘다"나 평점이 아니라 "어떤 성격인지"를 서술합니다.
1. 조직문화: 회사가 밝힌 인재상·핵심가치와 일하는 방식. 예) 수평적인지 위계적인지, 속도와 안정 중 무엇을 중시하는지, 개인 주도인지 팀 합의인지, 실험을 장려하는지 절차를 중시하는지.
2. CEO 철학: 신년사·인터뷰·주주서한 등에서 CEO가 반복해서 강조하는 것과 경영 방향.
3. 재직자 평판: 재직자·퇴직자가 말하는 실제 일하는 방식과 분위기. 의사결정 방식, 업무 강도와 속도, 자율과 통제의 정도, 평가·보상 방식, 구성원 관계. "평판이 좋다", "평점이 높다", "복지가 좋다" 같은 평가는 쓰지 말고 어떤 곳인지 묘사하세요. 회사가 밝힌 문화와 재직자가 말하는 모습이 다르면 그 차이를 적으세요.
- 각 항목마다 그 회사의 성격을 나타내는 특성 키워드를 2~4개씩 뽑으세요.
- 검색으로 확인하지 못한 항목은 지어내지 말고 "확인하지 못했습니다"라고 적으세요.

[3단계: 대조와 적합도]
- 지원자의 인성·가치관 키워드와 회사의 특성 키워드를 하나씩 견주어, 맞닿는 것과 어긋나는 것을 구분하세요.
- 점수는 "가까움의 정도"입니다. 회사의 규모·인지도·평판이 좋다는 이유로 점수를 올리지 마세요. 평판이 좋은 회사라도 지원자의 가치관과 방향이 다르면 낮게 줍니다.
  - culture_match (0~40): 지원자의 가치관과 조직문화의 가까움
  - ceo_match (0~30): 지원자의 가치관과 CEO 철학의 가까움
  - review_match (0~30): 지원자의 가치관·일하는 태도와, 재직자가 말하는 실제 일하는 방식의 가까움
  - culture_fit_score: 위 세 점수의 합
- 목표 조건 안에서 적합도가 높은 기업 5곳을 고르세요.

[작성 규칙]
- 결과 기업 수는 반드시 5개입니다.
- culture_analysis, ceo_analysis, review_analysis: 먼저 이 회사가 어떤 곳인지 서술하고, 이어서 지원자의 어떤 가치관과 맞닿거나 어긋나는지 적습니다.
- matched_values: 지원자의 인성·가치관 키워드 중 이 회사와 맞닿는 것만 그대로 옮겨 적습니다.
- matched_experience_detail: 그 가치관이 드러난 스토리를 짚어 "[스토리]에서 드러난 [가치관]은 이 회사의 [특성]과 맞닿습니다" 형식으로 씁니다.
- caution: 지원자의 가치관과 이 회사의 특성이 어긋날 수 있는 지점을 적습니다. 회사의 단점 나열이 아닙니다.
- appeal_point: 자기소개서·면접에서 어떤 가치관을 어떤 스토리로 보여 주면 좋은지 적습니다.
- 각 텍스트 필드는 2~3문장으로 씁니다.
- sources: 실제로 확인한 페이지만 적습니다.
- [cite: X] 같은 인용 태그를 쓰지 마세요. 순수한 JSON만 반환하세요.

[결과 JSON 형식]
{
  "companies": [
    {
      "rank": 1,
      "name": "기업명",
      "industry": "산업군",
      "size": "기업규모",
      "culture_fit_score": 82,
      "culture_match": 34,
      "ceo_match": 25,
      "review_match": 23,
      "culture_keywords": ["수평적 소통", "빠른 실행"],
      "ceo_keywords": ["고객 중심", "장기 관점"],
      "review_keywords": ["자율과 책임", "빠른 업무 속도"],
      "matched_values": ["책임감", "근거 중심"],
      "matched_stories": ["스토리의 역량명"],
      "matched_experience_detail": "...",
      "culture_analysis": "...",
      "ceo_analysis": "...",
      "review_analysis": "...",
      "evidence_summary": "지원자의 가치관과 이 회사가 가까운 정도에 대한 종합 판단",
      "sources": [{"title": "출처명", "url": "링크"}],
      "appeal_point": "...",
      "caution": "..."
    }
  ]
}
`;

  try {
    const callAI = async (useSearch: boolean) => {
      return await (ai as any).models.generateContent({
        model: GEMINI_MODEL,
        contents: [{ role: "user", parts: [{ text: "각 기업의 조직문화, CEO 철학, 재직자가 말하는 일하는 방식을 검색으로 확인하고, 지원자의 인성·가치관 키워드와 대조해 적합도가 높은 기업 5곳을 JSON으로 출력하세요. 좋다/나쁘다 평가가 아니라 어떤 곳인지 서술하세요. 인용 태그([cite:X])는 쓰지 마세요." }] }],
        config: {
          systemInstruction,
          tools: useSearch ? [{ googleSearch: {} }] : undefined
        }
      });
    };

    let response;
    let searchRequested = true;
    try {
      // 검색 한도(429)는 기다려도 풀리지 않는 경우가 많아, 기다리지 않고 바로 검색 없는 분석으로 넘어간다.
      response = await callWithRetry(() => callAI(true), { onWait, retryQuota: false });
    } catch (err: any) {
      const kind = classifyGeminiError(err);
      if (kind === 'quota' || kind === 'quota-daily') {
        console.warn("Search Grounding quota exceeded or not available. Falling back to base model without search.");
        searchRequested = false;
        response = await callWithRetry(() => callAI(false), { onWait });
      } else {
        throw err;
      }
    }

    const text = response.text || '';

    // 모델이 실제로 검색해 근거로 삼은 페이지 목록. 모델이 JSON에 스스로 적은 출처와 구분하기 위해 사용한다.
    const groundingChunks: any[] = searchRequested
      ? (response.candidates?.[0]?.groundingMetadata?.groundingChunks || [])
      : [];
    const hostOf = (value: unknown): string => {
      if (typeof value !== 'string' || !value.trim()) return '';
      try {
        return new URL(value.includes('://') ? value : `https://${value}`).hostname.toLowerCase().replace(/^www\./, '');
      } catch {
        return '';
      }
    };
    const groundedHosts = new Set<string>();
    groundingChunks.forEach((chunk: any) => {
      // Gemini API의 검색 근거는 uri가 리다이렉트 주소이고 title에 도메인이 담기는 경우가 많다.
      [chunk?.web?.domain, chunk?.web?.title, chunk?.web?.uri].forEach((v) => {
        const host = hostOf(v);
        if (host && host.includes('.') && !host.endsWith('vertexaisearch.cloud.google.com')) groundedHosts.add(host);
      });
    });
    const searchUsed = groundingChunks.length > 0;
    const isGroundedUrl = (url: string) => {
      const host = hostOf(url);
      if (!host) return false;
      for (const g of groundedHosts) {
        if (host === g || host.endsWith(`.${g}`) || g.endsWith(`.${host}`)) return true;
      }
      return false;
    };
    
    // Robust JSON extraction and repair
    const extractAndRepairJson = (rawText: string) => {
      // 1. Remove [cite: X] tags which often break JSON parsing if they appear inside strings without proper escaping or as raw text
      let cleanedText = rawText.replace(/\[cite: \d+\]/g, '');

      // 2. Find the JSON block (prefer ```json ... ``` blocks)
      const jsonMatch = cleanedText.match(/```json\s*([\s\S]*?)\s*```/) || 
                        cleanedText.match(/```\s*([\s\S]*?)\s*```/);
      
      let candidate = jsonMatch ? jsonMatch[1] : cleanedText;

      // 3. Find the first '{' and the last '}' if we don't have a clean block
      if (!jsonMatch) {
        const firstBrace = candidate.indexOf('{');
        const lastBrace = candidate.lastIndexOf('}');
        if (firstBrace !== -1) {
          candidate = candidate.slice(firstBrace, lastBrace !== -1 ? lastBrace + 1 : undefined);
        }
      }
      
      // 4. Escape raw control characters in strings (newlines, tabs etc inside quotes)
      candidate = candidate.replace(/"((?:[^"\\]|\\.)*)"/g, (match) => {
        return match
          .replace(/\n/g, '\\n')
          .replace(/\r/g, '\\r')
          .replace(/\t/g, '\\t');
      });

      // 5. Simple repair for truncated JSON
      const lastBrace = candidate.lastIndexOf('}');
      if (lastBrace === -1 || !candidate.trim().endsWith('}')) {
        // Count open characters and close them
        let openBraces = 0;
        let openBrackets = 0;
        let inString = false;
        let i = 0;
        for (; i < candidate.length; i++) {
          if (candidate[i] === '"' && candidate[i-1] !== '\\') inString = !inString;
          if (!inString) {
            if (candidate[i] === '{') openBraces++;
            if (candidate[i] === '}') openBraces--;
            if (candidate[i] === '[') openBrackets++;
            if (candidate[i] === ']') openBrackets--;
          }
        }
        
        // If it ended abruptly in the middle of a string or key, we might need to back up
        if (inString) {
          candidate += '"';
        }

        while (openBrackets > 0) { candidate += ']'; openBrackets--; }
        while (openBraces > 0) { candidate += '}'; openBraces--; }
      }

      try {
        return JSON.parse(candidate);
      } catch (e) {
        console.error("JSON Parse Error on candidate:", candidate);
        return null;
      }
    };

    const data = text ? extractAndRepairJson(text) : null;
    const companies: any[] = Array.isArray(data?.companies) ? data.companies.filter((c: any) => c && c.name) : [];
    if (companies.length === 0) {
      throw new Error("AI 응답에서 기업 분석 결과를 읽지 못했습니다. 응답이 중간에 끊겼거나 형식이 올바르지 않습니다. 다시 시도해주세요.");
    }

    const num = (v: unknown, max: number) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n))) : 0;
    };

    const strList = (v: unknown): string[] =>
      Array.isArray(v) ? v.map(x => String(x).trim()).filter(Boolean).slice(0, 8) : [];

    return companies.map((c: any, idx: number) => {
      const sources = (Array.isArray(c.sources) ? c.sources : [])
        .filter((s: any) => isSafeHttpUrl(s?.url))
        .map((s: any) => ({
          title: String(s.title || s.url),
          url: s.url as string,
          reliability: (isGroundedUrl(s.url) ? 'verified' : 'unverified') as 'verified' | 'unverified'
        }));

      return {
      rank: num(c.rank, 99) || idx + 1,
      name: String(c.name),
      industry: String(c.industry || ""),
      size: String(c.size || ""),
      score: num(c.culture_fit_score, 100),
      subScores: {
        culture: num(c.culture_match, 40),
        ceo: num(c.ceo_match, 30),
        review: num(c.review_match, 30),
      },
      matchedValues: strList(c.matched_values),
      traits: {
        culture: strList(c.culture_keywords),
        ceo: strList(c.ceo_keywords),
        review: strList(c.review_keywords),
      },
      matchedStories: strList(c.matched_stories),
      matchedExperienceDetail: c.matched_experience_detail || "",
      cultureAnalysis: c.culture_analysis || "",
      ceoAnalysis: c.ceo_analysis || "",
      reviewAnalysis: c.review_analysis || "",
      evidenceSummary: c.evidence_summary || "",
      reliability: (sources.some((s: { reliability: string }) => s.reliability === 'verified') ? 'Verified' : 'Reference') as 'Verified' | 'Reference',
      searchUsed,
      sources,
      appealPoint: c.appeal_point || "",
      caution: c.caution || ""
      };
    });
  } catch (error: any) {
    console.error("Analysis failed:", error);
    const kind = classifyGeminiError(error);
    if (error && typeof error === 'object') {
      error.kind = kind;
      error.message = readableGeminiMessage(error);
    }
    throw error;
  }
};
