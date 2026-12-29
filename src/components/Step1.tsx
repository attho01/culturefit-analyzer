/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback, useRef } from 'react';
import * as pdfjs from 'pdfjs-dist';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle,
  ChevronDown,
  ExternalLink,
  FileUp,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { STARStory, AIProfile } from '../types';
import { GEMINI_MODEL } from '../services/geminiService';
import { callWithRetry, classifyGeminiError, describeGeminiError, describeWait } from '../services/geminiRetry';

// PDF.js worker setup
pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface Step1Props {
  userApiKey: string | null;
  onComplete: (stories: STARStory[], profile: AIProfile, file: File) => void;
  onApiKeySave: (key: string) => void;
}

export default function Step1({ userApiKey, onComplete }: Step1Props) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [waitNote, setWaitNote] = useState<string | null>(null);
  const [stories, setStories] = useState<STARStory[]>([]);
  const [profile, setProfile] = useState<AIProfile | null>(null);
  const [expandedStory, setExpandedStory] = useState<number | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (selectedFile: File) => {
    setError(null);
    if (!selectedFile.name.match(/\.(pdf|xlsx|xls)$/i)) {
      setError("PDF 또는 Excel 파일만 올릴 수 있습니다. 파일 형식을 확인해 주세요.");
      return;
    }
    if (selectedFile.size > 10 * 1024 * 1024) {
      setError("파일이 10MB를 넘습니다. 10MB 이하 파일로 다시 올려 주세요.");
      return;
    }

    setFile(selectedFile);
    await parseFile(selectedFile);
  };

  const extractStoriesWithAI = async (text: string, apiKey: string): Promise<any> => {
    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
당신은 취업 컨설턴트 보조 AI입니다. 다음 텍스트에서 취업용 '경험 스토리'를 읽고, 그 안의 행동과 선택에서 드러나는 지원자의 '인성·가치관'을 도출해 JSON으로 변환하십시오.

[인성·가치관 키워드]
- 스토리 속 행동과 선택에서 드러나는 인성(사람됨, 일하는 태도)과 가치관(중요하게 여기는 것)을 5~8개 키워드로 도출합니다.
- 역량·기술·직무 지식(예: 데이터 분석, 엑셀 활용, 마케팅 기획)은 넣지 않습니다. "무엇을 할 줄 아는가"가 아니라 "어떤 사람인가"를 적습니다.
- 스토리에 근거가 있는 것만 넣습니다. basis 에는 어느 스토리의 어떤 행동에서 드러났는지 한 문장으로 적습니다.
- 듣기 좋은 말을 고르지 말고, 이 사람이 다른 사람과 구별되는 점이 드러나게 적습니다.

[가치 체계 정의]
1. 핵심가치(Core Values): 지원자가 인생과 일에서 가장 중요하게 생각하는 근본적인 원칙 (예: 정직, 도전, 성실)
2. 목표가치(Target Values): 지원자가 업무나 프로젝트를 통해 궁극적으로 달성하고자 하는 목표 (예: 고객 만족, 혁신적 성과, 사회적 공헌)
3. 수단가치(Instrumental Values): 목표를 달성하기 위해 지원자가 주로 사용하는 방법이나 태도 (예: 꼼꼼한 확인, 먼저 의견 구하기, 빠른 실행)

[출력 형식]
{
  "stories": [
    {
      "competency": "역량 제목",
      "situation": "상황 설명",
      "task": "당시 목표나 어려움",
      "action": "구체적인 행동",
      "result": "결과 및 수치 성과",
      "keywords": ["키워드1", "키워드2"]
    }
  ],
  "valueKeywords": [
    { "keyword": "책임감", "basis": "어느 스토리의 어떤 행동에서 드러났는지 한 문장" }
  ],
  "valueSystem": {
    "core": ["핵심가치1", "핵심가치2"],
    "target": ["목표가치1", "목표가치2"],
    "instrumental": ["수단가치1", "수단가치2"]
  },
  "patterns": "스토리 전반에서 반복되는 행동 방식 요약",
  "resultStyle": "일하는 태도와 사람을 대하는 방식 요약"
}

[데이터]
${text.substring(0, 10000)}
`;

    // 분당 한도나 서버 과부하는 기다렸다가 자동으로 다시 시도한다.
    const response = await callWithRetry(
      () => ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: { responseMimeType: "application/json" }
      }),
      { onWait: (wait) => setWaitNote(wait ? describeWait(wait) : null) }
    );

    const jsonText = response.text;
    if (!jsonText) return null;
    return JSON.parse(jsonText);
  };

  const parsePDF = async (file: File): Promise<{ text: string, stories: STARStory[] }> => {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    let fullText = "";

    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map((item: any) => item.str).join(' ');
        fullText += pageText + "\n";
    }

    const segments = fullText.split(/역량명|Competency|\[핵심역량\]|제목|Title|경험\d+|스토리\d+|항목\d+|경험명|경험제목/i)
      .filter(s => s.trim().length > 30);
    
    const stories: any[] = [];

    segments.forEach((segment) => {
        const sMatch = segment.match(/(상황|Situation|맥락|Context|문제|Problem|배경|Background)[:\s]+([\s\S]*?)(?=(과업|Task|분석|Analysis|장애|Obstacle|어려움|목표|Goal|행동|Action|결과|Result|성과|$))/i);
        const tMatch = segment.match(/(과업|Task|분석|Analysis|장애|Obstacle|어려움|목표|Goal)[:\s]+([\s\S]*?)(?=(행동|Action|노력|대응|결과|Result|성과|$))/i);
        const aMatch = segment.match(/(행동|Action|노력|대응|Response|수행)[:\s]+([\s\S]*?)(?=(결과|Result|성과|배운점|성취|$))/i);
        const rMatch = segment.match(/(결과|Result|성과|Outcome|성취|Achievement)[:\s]+([\s\S]*?)(?=(역량명|Competency|\[|경험|스토리|항목|$))/i);

        if (aMatch && rMatch) {
            const lines = segment.split('\n').map(l => l.trim()).filter(l => l.length > 0);
            const competencyLine = lines[0].replace(/^[:\s-]+/, '').substring(0, 50);
            
            stories.push({
                competency: competencyLine || "경험 분석",
                situation: (sMatch?.[2] || tMatch?.[2] || "").trim().substring(0, 500),
                task: (tMatch?.[2] || "").trim().substring(0, 500),
                action: aMatch[2].trim().substring(0, 1000),
                result: rMatch[2].trim().substring(0, 600),
                keywords: competencyLine.split(/[,\s]+/).filter(k => k.length >= 2).slice(0, 3)
            });
        }
    });

    const filtered = stories
        .filter((s) => 
            s.competency && 
            !s.competency.toUpperCase().includes('AGE') && 
            !s.competency.toUpperCase().includes('나이') &&
            (s.situation.length > 5 || s.action.length > 5)
        )
        .map((s, idx) => ({ ...s, no: idx + 1, keywords: s.keywords.length > 0 ? s.keywords : ["역량강점"] }));

    return { text: fullText, stories: filtered };
  };

  const parseExcel = async (file: File): Promise<{ text: string, stories: STARStory[] }> => {
    const data = await file.arrayBuffer();
    const workbook = XLSX.read(data);
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const json = XLSX.utils.sheet_to_json(worksheet) as any[];
    const text = XLSX.utils.sheet_to_csv(worksheet);

    const stories = json
      .map((row) => {
        const competency = row.Competency || row['역량명'] || row.Title || row['제목'] || "미지정";
        const keywords = (row.Keywords || row['키워드'] || "").split(/[,\s]+/).filter((k: string) => k.length > 0);

        const situation = row.Situation || row['상황'] || row.Context || row['맥락'] || row.Problem || row['문제'] || "";
        const task = row.Task || row['과업'] || row.Analysis || row['분석'] || row.Obstacle || row['장애'] || "";
        const action = row.Action || row['행동'] || row.Effort || row['노력'] || "";
        const result = row.Result || row['결과'] || row.Outcome || row['성과'] || "";

        return {
          competency,
          situation: String(situation),
          task: String(task),
          action: String(action),
          result: String(result),
          keywords: keywords.length > 0 ? keywords : [competency.substring(0, 4)]
        };
      })
      .filter((s) => 
        s.competency && 
        !s.competency.toUpperCase().includes('AGE') && 
        !s.competency.toUpperCase().includes('나이') &&
        (s.situation.length > 2 || s.action.length > 2)
      )
      .map((s, idx) => ({ ...s, no: idx + 1 }));

    return { text, stories };
  };

  const parseFile = async (file: File) => {
    setIsParsing(true);
    setWaitNote(null);
    try {
      let extractedStories: STARStory[] = [];
      let rawText = "";
      
      if (/\.pdf$/i.test(file.name)) {
        const { text, stories } = await parsePDF(file);
        extractedStories = stories;
        rawText = text;
      } else {
        const { text, stories } = await parseExcel(file);
        extractedStories = stories;
        rawText = text;
      }

      let aiResult: any = null;
      const isPdf = /\.pdf$/i.test(file.name);
      if (userApiKey && rawText.trim()) {
        try {
          aiResult = await extractStoriesWithAI(rawText, userApiKey);
          // 엑셀은 열 구조로 이미 정확히 파싱되므로, 로컬 파싱이 실패했을 때만 AI 추출 결과로 대체한다.
          if (aiResult?.stories?.length > 0 && (isPdf || extractedStories.length === 0)) {
              extractedStories = aiResult.stories.map((s: any, idx: number) => ({
                competency: String(s.competency || "경험 분석"),
                situation: String(s.situation || ""),
                task: String(s.task || ""),
                action: String(s.action || ""),
                result: String(s.result || ""),
                keywords: Array.isArray(s.keywords) ? s.keywords.map(String) : [],
                no: idx + 1
              }));
          }
        } catch (aiErr: any) {
          const kind = classifyGeminiError(aiErr);
          // 키·계정·하루 한도 문제는 다음 단계에서도 똑같이 막히므로 여기서 알린다.
          if (kind === 'key' || kind === 'access' || kind === 'quota-daily' || kind === 'quota') {
            const info = describeGeminiError(kind);
            throw new Error(`${info.title}. ${info.body} ${info.tips[0]}`);
          }
          // 기타 AI 오류는 무시하고 진행 (로컬 파싱 결과가 있다면)
        }
      }

      if (extractedStories.length === 0) {
        throw new Error("파일에서 스토리를 찾지 못했습니다. STAR, CAR, PAR, SOAR, SAR 같은 형식의 항목(상황, 행동, 결과 등)이 들어 있는지, 파일의 글자를 복사할 수 있는 상태인지 확인해 주세요.");
      }

      setStories(extractedStories);
      
      // 인성·가치관은 스토리에서 도출한 것만 쓴다. AI가 도출하지 못하면 비워 두고 화면에서 그 사실을 알린다.
      const strList = (v: unknown): string[] =>
        Array.isArray(v) ? v.map(x => String(x).trim()).filter(Boolean) : [];
      const valueKeywords = (Array.isArray(aiResult?.valueKeywords) ? aiResult.valueKeywords : [])
        .map((v: any) => ({ keyword: String(v?.keyword || '').trim(), basis: String(v?.basis || '').trim() }))
        .filter((v: { keyword: string }) => v.keyword)
        .slice(0, 8);

      const generatedProfile: AIProfile = {
        keywords: valueKeywords.map((v: { keyword: string }) => v.keyword),
        valueKeywords,
        patterns: typeof aiResult?.patterns === 'string' ? aiResult.patterns : "",
        valueSystem: {
          core: strList(aiResult?.valueSystem?.core),
          target: strList(aiResult?.valueSystem?.target),
          instrumental: strList(aiResult?.valueSystem?.instrumental)
        },
        resultStyle: typeof aiResult?.resultStyle === 'string' ? aiResult.resultStyle : ""
      };
      setProfile(generatedProfile);

    } catch (err: any) {
      console.error(err);
      setError(err.message || "파일을 읽는 중 오류가 발생했습니다. 파일을 확인한 뒤 다시 올려 주세요.");
    } finally {
      setIsParsing(false);
    }
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  }, []);

  const valueGroups = profile
    ? [
        { name: '핵심가치', help: '일에서 가장 중요하게 여기는 원칙', items: profile.valueSystem.core },
        { name: '목표가치', help: '일을 통해 이루려는 것', items: profile.valueSystem.target },
        { name: '수단가치', help: '목표를 이루려고 주로 쓰는 방식', items: profile.valueSystem.instrumental }
      ].filter(group => group.items.length > 0)
    : [];

  return (
    <div className="space-y-10">
      <section className="space-y-6">
        <div className="plate">
          <div className="plate-band ink" aria-hidden="true" />
          <div className="plate-body space-y-2">
            <h2 className="title-xl">스토리뱅크 파일 올리기</h2>
            <p className="text-base text-ink-2 max-w-[40em]">
              경험 스토리를 정리한 PDF나 Excel 파일을 올리면, 스토리 속 행동에서 드러나는 인성과 가치관을 키워드로 도출합니다.
            </p>
          </div>
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`min-h-[220px] rounded-2xl border border-dashed px-6 py-10 flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
            error
              ? 'border-stop bg-stop-soft'
              : file
                ? 'border-ink bg-paper'
                : 'border-rule bg-paper hover:border-ink'
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept=".pdf,.xlsx,.xls"
            aria-label="스토리뱅크 파일 선택"
            onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          />

          {isParsing ? (
            <div className="flex flex-col items-center gap-3" role="status">
              <Loader2 className="w-9 h-9 text-ink animate-spin" aria-hidden="true" />
              <p className="text-lg font-bold text-ink">파일을 읽는 중입니다</p>
              {waitNote && <p className="text-base text-ink-2" role="status">{waitNote}</p>}
              <p className="text-base text-ink-2">스토리와 가치를 정리하고 있습니다. 잠시 기다려 주세요.</p>
            </div>
          ) : file ? (
            <div className="flex flex-col items-center gap-3">
              <p className="text-lg font-bold text-ink break-all">{file.name}</p>
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
                <span className="text-sm text-ink-2">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                {!error && (
                  <span className="badge ok">
                    <CheckCircle className="w-4 h-4" aria-hidden="true" />
                    읽기 완료
                  </span>
                )}
              </div>
              <p className="text-sm text-ink-2">다른 파일로 바꾸려면 여기를 누르거나 파일을 끌어다 놓으세요.</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <FileUp className="w-9 h-9 text-ink-2" aria-hidden="true" />
              <p className="text-lg font-bold text-ink">여기를 눌러 파일을 고르거나, 파일을 끌어다 놓으세요</p>
              <p className="text-base text-ink-2">PDF, Excel(xlsx, xls) · 10MB 이하</p>
            </div>
          )}
        </div>

        {error && (
          <motion.div
            role="alert"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="notice stop"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-stop" aria-hidden="true" />
            <span className="min-w-0 break-words">{error}</span>
          </motion.div>
        )}
      </section>

      {stories.length > 0 && profile && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-8"
        >
          <section className="space-y-5">
            <div className="space-y-1">
              <h3 className="text-xl font-bold text-ink">스토리에서 도출한 인성·가치관</h3>
              <p className="text-base text-ink-2">
                스토리 속 행동과 선택에서 읽어 낸 추정입니다. 이 키워드를 회사의 조직문화, CEO 철학, 재직자 평판과 견주게 되니, 본인과 맞는지 확인하세요.
              </p>
            </div>

            {profile.valueKeywords.length === 0 ? (
              <p className="notice warn">
                이 파일에서는 인성·가치관 키워드를 도출하지 못했습니다. 다음 단계로 넘어가면 분석할 때 스토리에서 다시 도출합니다.
              </p>
            ) : (
            <div className="card p-6 md:p-8 space-y-6">
              <ul className="grid gap-x-10 gap-y-5 md:grid-cols-2">
                {profile.valueKeywords.map((v, i) => (
                  <li key={i} className="border-l-2 border-accent pl-4">
                    <span className="block text-lg font-bold text-ink">{v.keyword}</span>
                    {v.basis && <span className="block mt-1 text-base text-ink-2">{v.basis}</span>}
                  </li>
                ))}
              </ul>

              <dl className="border-t border-rule">
                {valueGroups.map((group) => (
                  <div
                    key={group.name}
                    className="grid gap-x-8 gap-y-2 py-5 border-b border-rule last:border-b-0 last:pb-0 md:grid-cols-[220px_minmax(0,1fr)]"
                  >
                    <dt>
                      <span className="block text-lg font-bold text-ink">{group.name}</span>
                      <span className="block text-sm text-ink-2">{group.help}</span>
                    </dt>
                    <dd className="text-base text-ink">
                      <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
                        {group.items.map((v, i) => (
                          <li key={i} className="font-semibold">{v}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <h3 className="text-xl font-bold text-ink">읽은 스토리 {stories.length}건</h3>
              <button
                type="button"
                onClick={() => setShowDetails(!showDetails)}
                aria-expanded={showDetails}
                className="btn-quiet"
              >
                {showDetails ? '스토리 목록 접기' : '스토리 목록 펼치기'}
                <ChevronDown className={`w-5 h-5 transition-transform ${showDetails ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
            </div>

            <AnimatePresence>
              {showDetails && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <ul className="space-y-3">
                    {stories.map((s, idx) => (
                      <li key={idx} className="card p-5 md:p-6">
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 space-y-1">
                            <h4 className="text-lg font-bold text-ink">{s.competency}</h4>
                            <p className="text-base text-ink-2">{s.result || s.action}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setExpandedStory(expandedStory === idx ? null : idx)}
                            aria-expanded={expandedStory === idx}
                            aria-label={`${s.competency} 스토리 ${expandedStory === idx ? '접기' : '자세히 보기'}`}
                            className="shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-full border border-rule text-ink hover:border-ink transition-colors cursor-pointer"
                          >
                            <ChevronDown className={`w-5 h-5 transition-transform ${expandedStory === idx ? 'rotate-180' : ''}`} />
                          </button>
                        </div>
                        <AnimatePresence>
                          {expandedStory === idx && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.25 }}
                              className="overflow-hidden"
                            >
                              <dl className="mt-5 pt-5 border-t border-rule space-y-4">
                                {[
                                  { label: '상황', content: s.situation },
                                  { label: '과업', content: s.task },
                                  { label: '행동', content: s.action },
                                  { label: '결과', content: s.result }
                                ].map((part) => (
                                  <div key={part.label} className="grid gap-x-6 gap-y-1 md:grid-cols-[72px_minmax(0,1fr)]">
                                    <dt className="label">{part.label}</dt>
                                    <dd className="text-base text-ink whitespace-pre-line">{part.content || '-'}</dd>
                                  </div>
                                ))}
                              </dl>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          <button
            type="button"
            onClick={() => onComplete(stories, profile, file!)}
            className="btn-primary w-full text-lg"
          >
            다음: 목표 정하기
            <ArrowRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </motion.div>
      )}

      <section className="panel-tint p-6 md:p-8 flex flex-col md:flex-row md:items-center gap-6">
        <div className="flex-1 space-y-2">
          <h3 className="text-xl font-bold text-ink">스토리뱅크 파일이 아직 없다면</h3>
          <p className="text-base text-ink-2 max-w-[38em]">
            스토리뱅크 사이트에서 경험 스토리를 정리해 파일로 만든 뒤, 이 화면에 올리면 됩니다.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.open('https://thestorybank.co.kr/', '_blank')}
          className="btn-secondary whitespace-nowrap"
        >
          스토리뱅크 사이트 열기
          <ExternalLink className="w-5 h-5" aria-hidden="true" />
        </button>
      </section>
    </div>
  );
}
