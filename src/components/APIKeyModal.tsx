/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { GEMINI_MODEL } from '../services/geminiService';
import { callWithRetry, classifyGeminiError, describeGeminiError, describeWait, readableGeminiMessage } from '../services/geminiRetry';
import { ArrowRight, ExternalLink, Eye, EyeOff, X } from 'lucide-react';

interface APIKeyModalProps {
  onSave: (key: string) => void;
  onClose: () => void;
}

export default function APIKeyModal({ onSave, onClose }: APIKeyModalProps) {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waitNote, setWaitNote] = useState<string | null>(null);

  const handleSave = async () => {
    if (!apiKey.trim()) return;

    setIsVerifying(true);
    setError(null);
    setWaitNote(null);
    try {
      // 키 확인은 모델 정보를 조회하는 것으로 한다. 글을 생성하지 않으므로 요청 한도를 쓰지 않고,
      // 한도가 찬 키나 서버가 바쁜 때에도 정상 키를 "확인 실패"로 잘못 막지 않는다.
      const verifyAi = new GoogleGenAI({ apiKey: apiKey.trim() });
      try {
        await callWithRetry(
          () => (verifyAi as any).models.get({ model: GEMINI_MODEL }),
          { onWait: (wait) => setWaitNote(wait ? describeWait(wait) : null) }
        );
      } catch (verifyErr: any) {
        const kind = classifyGeminiError(verifyErr);
        // 키 자체가 틀렸거나 계정이 막힌 경우만 여기서 멈춘다.
        // 한도·과부하·연결 문제는 키의 잘못이 아니므로 통과시키고, 이후 단계에서 자동으로 다시 시도한다.
        if (kind === 'key' || kind === 'access' || kind === 'other') throw verifyErr;
        console.warn('Key check skipped:', kind);
      }

      onSave(apiKey.trim());
    } catch (err: any) {
      console.error(err);
      const kind = classifyGeminiError(err);
      if (kind === 'key' || kind === 'access') {
        const info = describeGeminiError(kind);
        setError(`${info.title}. ${info.body} ${info.tips[0]}`);
      } else {
        setError(`API 키를 확인하지 못했습니다. 키를 다시 확인한 뒤 시도해 주세요. (${readableGeminiMessage(err)})`);
      }
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-8">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="absolute inset-0 bg-ink/60"
      />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="api-key-dialog-title"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.2 }}
        className="card-strong relative w-full max-w-lg max-h-full overflow-y-auto"
      >
        <div className="plate-band review" aria-hidden="true" />

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id="api-key-dialog-title" className="title-lg text-ink">
              Gemini API 키 입력
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="-mt-1 -mr-2 shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-full text-ink-2 hover:bg-paper-2 hover:text-ink transition-colors cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <p className="text-base text-ink-2">
            분석에는 본인의 Gemini API 키를 사용합니다. 키는 이 브라우저의 메모리에만 머물고 어디에도 저장되지 않아, 새로고침하면 다시 입력해야 합니다.
          </p>

          <div className="space-y-3">
            <label htmlFor="api-key-input" className="label block">
              API 키
            </label>
            <div className="relative">
              <input
                id="api-key-input"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIza..."
                autoComplete="off"
                spellCheck={false}
                className="input-field font-mono pr-14"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                aria-label={showKey ? '키 숨기기' : '키 보기'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-11 h-11 rounded-lg text-ink-2 hover:text-ink transition-colors cursor-pointer"
              >
                {showKey ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.open('https://aistudio.google.com/app/apikey', '_blank')}
              className="btn-quiet text-[0.95rem]"
            >
              Google AI Studio에서 키 발급받기
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {isVerifying && waitNote && (
            <p className="text-base text-ink-2" role="status">{waitNote}</p>
          )}

          {error && (
            <motion.div
              role="alert"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
              className="notice stop break-words"
            >
              <span className="min-w-0">{error}</span>
            </motion.div>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={!apiKey.trim() || isVerifying}
            className="btn-primary w-full"
          >
            {isVerifying ? (
              <>
                <span className="w-4 h-4 border border-current border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                키 확인 중
              </>
            ) : (
              <>
                키 확인하고 시작
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
