/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, lazy, Suspense } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sun, 
  Moon, 
  ChevronRight, 
  ChevronLeft, 
  FileText, 
  Target, 
  LayoutGrid, 
  Download,
  CheckCircle2,
  Loader2
} from 'lucide-react';
import LandingPage from './components/LandingPage';
import APIKeyModal from './components/APIKeyModal';
import { STARStory, AIProfile, TargetConditions, CompanyAnalysis } from './types';
import { getPreviewStep, PREVIEW_CONDITIONS, PREVIEW_KEY, PREVIEW_PROFILE, PREVIEW_RESULTS, PREVIEW_STORIES } from './devPreview';

// 단계별 화면은 필요할 때 내려받아 첫 화면 로딩을 가볍게 한다.
const Step1 = lazy(() => import('./components/Step1'));
const Step2 = lazy(() => import('./components/Step2'));
const Step3 = lazy(() => import('./components/Step3'));
const Step4 = lazy(() => import('./components/Step4'));

export default function App() {
  // 개발 서버에서 ?preview=1~4 로 열면 예시 데이터로 해당 단계를 바로 보여 준다.
  const preview = getPreviewStep();
  const [step, setStep] = useState(preview ?? 0); // 0 is Landing
  const [darkMode, setDarkMode] = useState(false);
  const [userApiKey, setUserApiKey] = useState<string | null>(preview ? PREVIEW_KEY : null);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);

  // App State
  const [fileName, setFileName] = useState(preview ? "예시_스토리뱅크.xlsx" : "");
  const [stories, setStories] = useState<STARStory[]>(preview ? PREVIEW_STORIES : []);
  const [profile, setProfile] = useState<AIProfile | null>(preview ? PREVIEW_PROFILE : null);
  const [conditions, setConditions] = useState<TargetConditions | null>(preview ? PREVIEW_CONDITIONS : null);
  const [analysisResults, setAnalysisResults] = useState<CompanyAnalysis[]>(preview === 4 ? PREVIEW_RESULTS : []);

  // darkMode effect
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const steps = [
    { id: 1, title: '스토리 올리기', short: '올리기', icon: <FileText className="w-5 h-5" /> },
    { id: 2, title: '목표 정하기', short: '목표', icon: <Target className="w-5 h-5" /> },
    { id: 3, title: '분석', short: '분석', icon: <LayoutGrid className="w-5 h-5" /> },
    { id: 4, title: '리포트', short: '리포트', icon: <Download className="w-5 h-5" /> },
  ];

  const handleStep1Complete = (extractedStories: STARStory[], extractedProfile: AIProfile, file?: File) => {
    setStories(extractedStories);
    setProfile(extractedProfile);
    if (file) setFileName(file.name);
    setStep(2);
  };

  const handleStep2Complete = (targetConditions: TargetConditions) => {
    setConditions(targetConditions);
    setStep(3);
  };

  const handleStep3Complete = (results: CompanyAnalysis[]) => {
    setAnalysisResults(results);
  };

  const nextStep = () => setStep((s) => Math.min(s + 1, 4));
  const prevStep = () => setStep((s) => Math.max(s - 1, 0));
  const restart = () => {
    setStep(0);
    setStories([]);
    setProfile(null);
    setConditions(null);
    setFileName("");
    setAnalysisResults([]);
  };

  const handleStart = () => {
    // Always show API Key modal if not already set in this session's state
    if (!userApiKey) {
      setShowApiKeyModal(true);
    } else {
      setStep(1);
    }
  };

  const handleApiKeySave = (key: string) => {
    // Only save to local state for this session, per user request
    setUserApiKey(key);
    setShowApiKeyModal(false);
    // 분석 도중(Step3) 키만 교체하는 경우에는 현재 단계를 유지한다.
    setStep((s) => (s === 0 ? 1 : s));
  };

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <AnimatePresence>
        {showApiKeyModal && (
          <APIKeyModal
            onSave={handleApiKeySave}
            onClose={() => setShowApiKeyModal(false)}
          />
        )}
      </AnimatePresence>

      {step === 0 ? (
        <LandingPage
          onStart={handleStart}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode(!darkMode)}
        />
      ) : (
        <>
          <header className="app-bar sticky top-0 z-50">
            <div className="max-w-7xl mx-auto px-6 md:px-12 min-h-16 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={restart}
                className="brand cursor-pointer"
                aria-label="CultureFit Analyzer 처음 화면으로"
              >
                CultureFit <span>Analyzer</span>
              </button>

              <div className="flex items-center gap-3">
                {step < 4 && (
                  <button
                    type="button"
                    onClick={prevStep}
                    className="hidden md:inline-flex items-center gap-1 text-sm font-bold px-3 py-2 hover:text-accent transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    이전 단계
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDarkMode(!darkMode)}
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full border border-ink hover:bg-ink hover:text-paper transition-colors cursor-pointer"
                  aria-label={darkMode ? '밝은 화면으로 바꾸기' : '어두운 화면으로 바꾸기'}
                >
                  {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </header>

          <main className={`flex-1 mx-auto w-full px-6 md:px-12 py-10 pb-32 md:pb-20 ${step >= 3 ? 'max-w-7xl' : 'max-w-4xl'}`}>
            {/* 진행 표시: 네 단계 */}
            <ol className="progress mb-12 hidden md:grid" aria-label="진행 단계">
              {steps.map((s) => (
                <li
                  key={s.id}
                  className={step === s.id ? 'now' : step > s.id ? 'done' : ''}
                  aria-current={step === s.id ? 'step' : undefined}
                >
                  {s.title}
                </li>
              ))}
            </ol>

            <div className="relative min-h-[400px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={step}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                >
                  <Suspense fallback={<div className="flex justify-center py-24"><Loader2 className="w-8 h-8 text-ink-2 animate-spin" /></div>}>
                    {step === 1 && (
                      <Step1
                        userApiKey={userApiKey}
                        onComplete={handleStep1Complete}
                        onApiKeySave={(key) => setUserApiKey(key)}
                      />
                    )}

                    {step === 2 && profile && (
                      <Step2
                        fileName={fileName}
                        storyCount={stories.length}
                        profile={profile}
                        onComplete={handleStep2Complete}
                      />
                    )}

                    {step === 3 && conditions && (
                      <div className="space-y-8">
                        <Step3
                          conditions={conditions}
                          stories={stories}
                          profile={profile}
                          userApiKey={userApiKey || undefined}
                          onComplete={handleStep3Complete}
                          onRequestApiKeyChange={() => setShowApiKeyModal(true)}
                        />
                        {analysisResults.length > 0 && (
                          <div className="flex justify-end pt-4">
                            <button
                              type="button"
                              onClick={() => setStep(4)}
                              className="btn-primary text-lg px-9 py-4"
                            >
                              리포트 보기
                              <ChevronRight className="w-5 h-5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {step === 4 && profile && (
                      <Step4
                        fileName={fileName}
                        stories={stories}
                        profile={profile}
                        results={analysisResults}
                        onRestart={restart}
                      />
                    )}
                  </Suspense>
                </motion.div>
              </AnimatePresence>
            </div>
          </main>

          {/* 모바일 하단 단계 이동 */}
          <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-paper border-t border-rule px-4 py-2" aria-label="진행 단계">
            <div className="grid grid-cols-4">
              {steps.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (s.id < step) setStep(s.id);
                  }}
                  disabled={s.id > step}
                  aria-current={step === s.id ? 'step' : undefined}
                  className={`flex flex-col items-center gap-1 py-1.5 text-xs font-bold cursor-pointer disabled:cursor-default ${
                    step === s.id ? 'text-accent' : s.id < step ? 'text-ink' : 'text-ink-2 opacity-50'
                  }`}
                >
                  {s.icon}
                  {s.short}
                </button>
              ))}
            </div>
          </nav>

          <footer className="hidden md:block border-t border-rule py-6 text-sm text-ink-2">
            <div className="max-w-7xl mx-auto px-6 md:px-12 flex flex-wrap justify-between gap-2">
              <span>&copy; 2026 ACLPro</span>
              <span>Google Gemini 2.5 Flash와 Google 검색 근거를 사용합니다. 적합도와 분석은 AI의 추정입니다.</span>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
