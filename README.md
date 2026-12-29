# CultureFit Analyzer

스토리뱅크(STAR 경험 스토리) 파일을 올리면 Gemini가 가치 체계를 분석하고, 조직문화·CEO 철학·재직자 평판 기준으로 컬쳐핏이 높은 기업 5곳을 추천하는 웹 앱입니다.

## 사용 방법

1. [Google AI Studio](https://aistudio.google.com/app/apikey)에서 Gemini API 키를 발급받습니다.
2. 앱을 열고 "시작"을 누른 뒤 API 키를 입력합니다.
3. 스토리뱅크 파일(PDF 또는 Excel)을 올리고 목표 업종·기업 규모를 선택합니다.
4. 분석 결과를 확인하고 리포트(ZIP)를 내려받습니다.

## API 키 처리

- 키는 브라우저 메모리에만 보관되며 새로고침하면 사라집니다. 서버나 localStorage에 저장하지 않습니다.
- 키와 업로드한 스토리 내용은 브라우저에서 Google Gemini API로 직접 전송됩니다.
- 빌드·배포 시 환경변수로 키를 넣을 필요가 없습니다.

## 분석 결과의 신뢰도

- 유료 등 검색 할당량이 있는 키에서는 Google 검색 근거(Search Grounding)를 사용합니다. 검색을 쓸 수 없으면 AI의 기존 지식만으로 분석하며, 결과 화면에 안내가 표시됩니다.
- "VERIFIED"는 AI가 제시한 출처 중 실제 검색 근거와 도메인이 일치하는 것이 있다는 뜻입니다. 점수와 분석 내용은 AI의 추정이므로 지원 전 직접 확인하세요.

## 로컬 실행

Node.js가 필요합니다.

```
npm install
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다. 타입 검사는 `npm run lint`, 빌드는 `npm run build`입니다.
