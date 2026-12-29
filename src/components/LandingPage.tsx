import React from 'react';
import { ArrowRight, ArrowUpRight, Moon, Sun } from 'lucide-react';

interface LandingPageProps {
  onStart: () => void;
  darkMode: boolean;
  onToggleTheme: () => void;
}

const STEPS = [
  {
    name: '스토리뱅크 올리기',
    body: 'PDF나 Excel로 정리해 둔 경험 스토리를 올리면, 그 안의 행동에서 인성과 가치관 키워드를 도출합니다.'
  },
  {
    name: '업종과 규모 고르기',
    body: '가고 싶은 업종과 기업 규모를 고르거나, 마음에 둔 회사 한 곳을 적습니다.'
  },
  {
    name: '회사의 모습과 대조',
    body: '회사의 조직문화, CEO 철학, 재직자 평판이 실제로 어떤지 찾아보고 내 가치관 키워드와 하나씩 견줍니다.'
  },
  {
    name: '리포트 받기',
    body: '가치관이 가까운 회사 다섯 곳과 맞닿는 점, 어긋날 수 있는 점을 화면에서 보고 파일로 내려받습니다.'
  }
];

const CRITERIA = [
  {
    name: '조직문화',
    points: 40,
    color: 'var(--m-culture-line)',
    body: '회사가 밝힌 인재상과 일하는 방식이 어떤 성격인지 찾아보고, 내 가치관과 얼마나 가까운지 봅니다.'
  },
  {
    name: 'CEO 철학',
    points: 30,
    color: 'var(--m-ceo-line)',
    body: '신년사와 인터뷰에서 CEO가 되풀이해 강조하는 것이 무엇인지 찾아보고, 내가 중요하게 여기는 것과 견줍니다.'
  },
  {
    name: '재직자 평판',
    points: 30,
    color: 'var(--m-review-line)',
    body: '평판이 좋은지 나쁜지가 아니라, 재직자가 말하는 실제 일하는 방식과 분위기가 어떤지 찾아보고 내 태도와 견줍니다.'
  }
];

const NOTICES = [
  {
    title: 'Gemini API 키가 필요합니다',
    body: '앱 사용은 무료이고, Google AI Studio에서 발급받은 본인 키로 분석합니다. 키는 이 브라우저에만 머물고 어디에도 저장되지 않아, 새로고침하면 다시 입력해야 합니다.'
  },
  {
    title: '적합도는 AI의 추정입니다',
    body: '적합도는 회사가 좋고 나쁜 정도가 아니라 내 가치관과 가까운 정도이며, 점수와 분석 문장은 AI가 작성한 것입니다. 지원을 결정하기 전에 회사 홈페이지와 채용 공고에서 직접 확인하세요.'
  },
  {
    title: '실시간 검색은 키에 따라 다릅니다',
    body: '검색 할당량이 있는 키에서는 Google 검색으로 최신 정보를 확인합니다. 그렇지 않으면 AI가 이미 아는 내용만으로 분석하고, 결과 화면에 그 사실을 표시합니다.'
  }
];

// 40 / 30 / 30 배점을 고리 모양으로 나타낸다. 둘레를 100으로 맞춰 길이가 곧 배점이다.
function Donut() {
  let offset = 0;
  return (
    <svg className="lp-donut" viewBox="0 0 200 200" role="img" aria-label="적합도 배점: 조직문화 40점, CEO 철학 30점, 재직자 평판 30점">
      <g transform="rotate(-90 100 100)">
        {CRITERIA.map((c) => {
          const el = (
            <circle
              key={c.name}
              cx={100}
              cy={100}
              r={76}
              fill="none"
              stroke={c.color}
              strokeWidth={22}
              pathLength={100}
              strokeDasharray={`${c.points - 1} ${100 - c.points + 1}`}
              strokeDashoffset={-offset}
            />
          );
          offset += c.points;
          return el;
        })}
      </g>
      <text x={100} y={108} textAnchor="middle" fontSize={44}>100</text>
      <text className="s" x={100} y={130} textAnchor="middle" fontSize={12}>적합도 만점</text>
    </svg>
  );
}

export default function LandingPage({ onStart, darkMode, onToggleTheme }: LandingPageProps) {
  return (
    <div className="lp">
      <header className="lp-bar">
        <div className="lp-wrap">
          <span className="brand">CultureFit <span>Analyzer</span></span>
          <nav className="lp-nav" aria-label="이 페이지 안에서 이동">
            <a href="#criteria">세 기준</a>
            <a href="#compare">대조 예시</a>
            <a href="#steps">이용 순서</a>
            <a href="#notice">이용 안내</a>
          </nav>
          <button
            type="button"
            className="lp-toggle"
            onClick={onToggleTheme}
            aria-label={darkMode ? '밝은 화면으로 바꾸기' : '어두운 화면으로 바꾸기'}
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </header>

      <main>
        <section className="lp-hero">
          <svg className="lp-ghost" viewBox="0 0 640 560" aria-hidden="true">
            <text x={40} y={230} fontSize={250}>F</text>
            <text x={250} y={390} fontSize={250}>I</text>
            <text x={380} y={540} fontSize={250}>T</text>
            <circle cx={470} cy={170} r={92} strokeWidth={34} />
          </svg>
          <div className="lp-wrap lp-hero-grid">
            <div>
              <p className="lp-kicker">Culture Fit Analyzer</p>
              <h1>내 <em>가치관</em>과 가까운 회사를 찾습니다</h1>
              <p className="lp-lead">
                스토리뱅크 파일을 올리면 스토리에서 내 인성과 가치관을 키워드로 도출하고,
                회사의 조직문화, CEO 철학, 재직자 평판이 실제로 어떤지 찾아본 뒤 서로 견주어 가까운 회사 다섯 곳을 보여 드립니다.
              </p>
              <div className="lp-actions">
                <button type="button" className="btn-primary" onClick={onStart}>
                  내 스토리로 시작
                  <ArrowRight size={18} />
                </button>
                <a className="btn-quiet" href="https://thestorybank.co.kr/" target="_blank" rel="noopener noreferrer">
                  스토리뱅크가 처음이라면
                  <ArrowUpRight size={16} />
                </a>
              </div>
              <p className="lp-fine">Gemini API 키가 필요합니다. 키는 이 브라우저에만 머물고 저장되지 않습니다.</p>
            </div>
          </div>
        </section>

        <section id="criteria" className="lp-section">
          <div className="lp-wrap lp-criteria">
            <div>
              <h2 className="lp-head">
                <span className="en"><b>Three</b>Criteria</span>
                <span className="ko">회사를 세 기준으로 찾아봅니다</span>
              </h2>
              <p className="lp-sub">
                좋은 회사를 가리는 점수가 아닙니다. 회사가 어떤 곳인지 세 방향에서 찾아보고, 내 가치관과 가까운 만큼 점수를 줍니다.
              </p>
            </div>
            <Donut />
            <ul className="lp-feats">
              {CRITERIA.map((c) => (
                <li key={c.name}>
                  <span className="dot" style={{ background: c.color }} aria-hidden="true">{c.points}</span>
                  <div>
                    <h3>{c.name} · {c.points}점</h3>
                    <p>{c.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="compare" className="lp-split">
          <div className="lp-split-a">
            <div className="lp-split-in">
              <div className="lp-pair">
                <div>
                  <h3>내 가치관 · 근거 중심</h3>
                  <p className="q">매출이 떨어진 원인을 짐작하지 않고, 구매 자료를 고객군별로 나눠 확인했다.</p>
                </div>
                <div className="co">
                  <h3>회사의 모습 · 조직문화</h3>
                  <p className="q">직급보다 자료를 놓고 토론해 결정한다.</p>
                </div>
                <div>
                  <h3>이렇게 맞닿습니다</h3>
                  <p className="why">
                    스토리에서 드러난 근거 중심 태도는 자료를 놓고 토론해 결정하는 이 회사의 방식과 가깝습니다.
                    다만 재직자들은 일의 속도가 빠르다고 말하므로, 충분히 확인한 뒤 움직이는 편이라면 그 차이를 미리 생각해 두는 편이 좋습니다.
                  </p>
                </div>
              </div>
              <p className="lp-note">위 기업과 문장은 화면 구성을 설명하기 위한 예시입니다. 실제 결과는 올린 스토리와 선택한 조건에 따라 달라집니다.</p>
            </div>
          </div>
          <div className="lp-split-b">
            <div className="lp-split-in">
              <h2 className="lp-head">
                <span className="en"><b>Side</b>by Side</span>
                <span className="ko">내 가치관과 회사의 모습을 나란히 놓습니다</span>
              </h2>
              <p>
                어떤 가치관이 회사의 어떤 특성과 맞닿고 어디서 어긋나는지 문장으로 적어, 자기소개서와 면접에서 그대로 쓸 수 있게 합니다.
              </p>
            </div>
          </div>
        </section>

        <section id="steps" className="lp-section">
          <div className="lp-wrap lp-flow">
            <div>
              <h2 className="lp-head">
                <span className="en"><b>How</b>It Works</span>
                <span className="ko">네 단계로 진행합니다</span>
              </h2>
              <p className="lp-sub">스토리에서 가치관을 읽고, 회사가 어떤 곳인지 찾아보고, 둘을 견주는 순서입니다.</p>
            </div>
            <ol className="lp-steps">
              {STEPS.map((step, i) => (
                <li key={step.name}>
                  <div className="num" aria-hidden="true"><b>0{i + 1}</b></div>
                  <div className="txt">
                    <h3>{step.name}</h3>
                    <p>{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="notice" className="lp-section tint">
          <div className="lp-wrap lp-news">
            <div>
              <h2 className="lp-head">
                <span className="en"><b>Before</b>You Start</span>
                <span className="ko">시작하기 전에 알아 두세요</span>
              </h2>
            </div>
            <ul className="lp-news-list">
              {NOTICES.map((notice, i) => (
                <li key={notice.title}>
                  <span className="n" aria-hidden="true">0{i + 1}</span>
                  <div>
                    <h3>{notice.title}</h3>
                    <p>{notice.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lp-close">
          <div className="lp-wrap">
            <h2>내 스토리로 시작해 보세요</h2>
            <p>스토리뱅크 파일과 Gemini API 키만 준비하면 바로 시작할 수 있습니다.</p>
            <button type="button" className="btn-primary" onClick={onStart}>
              내 스토리로 시작
              <ArrowRight size={18} />
            </button>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap">
          <span>&copy; 2026 ACLPro</span>
          <span>CultureFit Analyzer</span>
        </div>
      </footer>
    </div>
  );
}
