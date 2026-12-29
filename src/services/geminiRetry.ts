/**
 * Gemini 호출의 오류 분류와 자동 재시도.
 * - 분당 한도(429)와 서버 과부하(503)는 기다리면 풀리는 경우가 많아 자동으로 다시 시도한다.
 * - 잘못된 키, 접근 권한 없음, 하루 한도 소진은 기다려도 풀리지 않으므로 바로 알린다.
 */

export type GeminiErrorKind =
  | 'key'          // 키가 잘못되었거나 만료됨
  | 'access'       // 이 계정·지역에서 모델을 쓸 수 없음
  | 'quota-daily'  // 하루 한도 소진
  | 'quota'        // 분당 한도 등 잠시 뒤 풀리는 한도
  | 'overload'     // Google 서버 과부하·일시 오류
  | 'network'      // 인터넷 연결 문제
  | 'timeout'      // 앱이 정한 대기 시간 초과
  | 'other';

export interface RetryWait {
  kind: GeminiErrorKind;
  seconds: number;
  attempt: number;
}

/** SDK 오류에서 사람이 읽을 메시지를 꺼낸다. (메시지가 JSON 문자열로 오는 경우가 있다) */
export const readableGeminiMessage = (err: any): string => {
  let msg: string = typeof err === 'string' ? err : (err?.message || '');
  try {
    if (msg.trim().startsWith('{')) {
      const parsed = JSON.parse(msg);
      if (parsed?.error?.message) msg = `${parsed.error.status || ''} ${parsed.error.message}`.trim();
    }
  } catch {
    // JSON이 아니면 원문을 그대로 쓴다.
  }
  return msg || '알 수 없는 오류';
};

const rawText = (err: any): string =>
  `${typeof err === 'string' ? err : (err?.message || '')} ${err?.status ?? ''} ${err?.code ?? ''}`;

export const classifyGeminiError = (err: any): GeminiErrorKind => {
  if (err?.kind) return err.kind as GeminiErrorKind;
  const t = rawText(err);
  const has = (...words: string[]) => words.some(w => t.includes(w));

  if (has('API_KEY_INVALID', 'API key not valid', 'API key expired', 'API_KEY_SERVICE_BLOCKED')) return 'key';
  if (has('429', 'RESOURCE_EXHAUSTED', 'quota', 'Quota')) {
    return has('PerDay', 'per day', 'daily', 'Daily') ? 'quota-daily' : 'quota';
  }
  if (has('PERMISSION_DENIED', '403', 'NOT_FOUND', 'not found', 'location is not supported', 'FAILED_PRECONDITION')) return 'access';
  if (has('503', 'UNAVAILABLE', 'overloaded', 'high demand', '500', 'INTERNAL', '504', 'DEADLINE_EXCEEDED')) return 'overload';
  if (has('Failed to fetch', 'NetworkError', 'fetch failed', 'Load failed')) return 'network';
  return 'other';
};

/** 서버가 알려 준 재시도 대기 시간(초). 없으면 null. */
const serverRetrySeconds = (err: any): number | null => {
  const t = rawText(err);
  const m = t.match(/retryDelay"?\s*:\s*"?(\d+(?:\.\d+)?)s/) || t.match(/retry in (\d+(?:\.\d+)?)\s*s/i);
  return m ? Math.ceil(Number(m[1])) : null;
};

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

interface RetryOptions {
  /** 기다리기 시작할 때 호출된다. 다시 시도를 시작하면 null 로 한 번 더 호출된다. */
  onWait?: (wait: RetryWait | null) => void;
  /** false 면 한도 오류(429)에서는 기다리지 않고 바로 던진다. */
  retryQuota?: boolean;
}

const OVERLOAD_DELAYS = [4, 10, 20]; // 초
const QUOTA_RETRIES = 2;
const QUOTA_MAX_WAIT = 65; // 분당 한도는 1분이 지나면 풀린다

export async function callWithRetry<T>(fn: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const { onWait, retryQuota = true } = options;
  let overloadTries = 0;
  let quotaTries = 0;

  for (;;) {
    try {
      return await fn();
    } catch (err: any) {
      const kind = classifyGeminiError(err);
      let seconds: number | null = null;

      if (kind === 'overload' || kind === 'network') {
        if (overloadTries < OVERLOAD_DELAYS.length) seconds = OVERLOAD_DELAYS[overloadTries++];
      } else if (kind === 'quota' && retryQuota) {
        // "limit: 0" 은 이 키에 해당 기능의 할당이 아예 없다는 뜻이라 기다려도 소용없다.
        const zeroLimit = /limit:\s*0\b/.test(rawText(err));
        if (!zeroLimit && quotaTries < QUOTA_RETRIES) {
          quotaTries++;
          seconds = Math.min(QUOTA_MAX_WAIT, (serverRetrySeconds(err) ?? 30) + 2);
        }
      }

      if (seconds === null) {
        if (err && typeof err === 'object') err.kind = kind;
        throw err;
      }

      onWait?.({ kind, seconds, attempt: overloadTries + quotaTries });
      await sleep(seconds * 1000);
      onWait?.(null);
    }
  }
}

/** 화면에 보여 줄 원인별 제목과 대처 방법 */
export const describeGeminiError = (kind: GeminiErrorKind): { title: string; body: string; tips: string[] } => {
  switch (kind) {
    case 'key':
      return {
        title: 'API 키가 올바르지 않습니다',
        body: '입력한 키를 Google이 받아들이지 않았습니다. 키를 복사할 때 일부가 빠졌거나, 삭제·만료된 키일 수 있습니다.',
        tips: ['Google AI Studio에서 키를 다시 복사해 넣습니다.', '키가 삭제되었다면 새 키를 발급받습니다.']
      };
    case 'access':
      return {
        title: '이 계정으로는 모델을 쓸 수 없습니다',
        body: '키는 맞지만 이 계정이나 지역에서 Gemini 모델 사용이 막혀 있습니다. 회사·학교 계정은 관리자가 막아 둔 경우가 많습니다.',
        tips: ['개인 Google 계정으로 Google AI Studio에 들어가 새 키를 발급받습니다.', '회사·학교 계정을 써야 한다면 관리자에게 Gemini API 사용 허용을 요청합니다.']
      };
    case 'quota-daily':
      return {
        title: '오늘 쓸 수 있는 요청을 다 썼습니다',
        body: '이 키의 하루 무료 한도를 모두 썼습니다. 기다려도 오늘 안에는 풀리지 않습니다. 한도는 한국 시간으로 오후 4~5시쯤(태평양 시간 자정) 다시 채워집니다.',
        tips: ['다른 Google 계정에서 발급받은 키로 바꿔 넣습니다.', '결제를 연결한 키는 이 한도가 훨씬 큽니다.']
      };
    case 'quota':
      return {
        title: '요청 한도에 걸렸습니다',
        body: '이 키로 짧은 시간에 보낼 수 있는 요청 수를 넘었습니다. 자동으로 몇 번 기다렸다가 다시 시도했지만 풀리지 않았습니다.',
        tips: ['1~2분 뒤에 다시 시도합니다.', '계속 같으면 다른 Google 계정에서 발급받은 키로 바꿔 넣습니다.']
      };
    case 'overload':
      return {
        title: 'Google 서버가 잠시 바쁩니다',
        body: 'Gemini 서버에 요청이 몰려 응답을 받지 못했습니다. 키나 파일의 문제가 아닙니다. 자동으로 몇 번 다시 시도했지만 계속 바쁜 상태입니다.',
        tips: ['1~2분 뒤에 다시 시도합니다.']
      };
    case 'network':
      return {
        title: '인터넷 연결을 확인해 주세요',
        body: 'Google 서버에 연결하지 못했습니다. 와이파이가 끊겼거나, 기관 네트워크가 연결을 막고 있을 수 있습니다.',
        tips: ['인터넷 연결을 확인한 뒤 다시 시도합니다.', '기관 와이파이에서 계속 안 되면 휴대전화 테더링으로 바꿔 봅니다.']
      };
    case 'timeout':
      return {
        title: '분석이 너무 오래 걸립니다',
        body: '정해 둔 시간 안에 응답을 받지 못했습니다. 서버가 바쁘거나 스토리 분량이 많을 때 이렇게 됩니다.',
        tips: ['다시 시도합니다.', '계속 같으면 스토리 수를 줄인 파일로 시도합니다.']
      };
    default:
      return {
        title: '분석하지 못했습니다',
        body: '예상하지 못한 오류가 났습니다.',
        tips: ['잠시 뒤 다시 시도합니다.']
      };
  }
};

/** 기다리는 동안 보여 줄 한 줄 */
export const describeWait = (wait: RetryWait): string =>
  wait.kind === 'quota'
    ? `요청 한도에 걸려 약 ${wait.seconds}초 기다린 뒤 자동으로 다시 시도합니다.`
    : wait.kind === 'network'
      ? `연결이 불안정해 약 ${wait.seconds}초 뒤 자동으로 다시 시도합니다.`
      : `Google 서버가 바빠 약 ${wait.seconds}초 뒤 자동으로 다시 시도합니다.`;
