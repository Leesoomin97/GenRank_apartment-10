# Apartment 10

Next.js 기반 인터랙티브 아파트 프로토타입입니다. 현재는 **6층 이선의 방**만 구현되어 있으며, 나머지 층·데이터베이스·자동 갱신·배포는 아직 구현되지 않았습니다. 전체 개발 지침은 [상위 AGENTS.md](../AGENTS.md)를 따릅니다.

## 실행 환경

- Node.js 26.13.1 (`.node-version`), npm 11.20.0
- Next.js 16.5.3, React 19.3.1, TypeScript, CSS
- 프로젝트 루트: `D:\Genrank\apartment-10`

```powershell
cd D:\Genrank\apartment-10
$env:npm_config_cache = 'D:\npm-cache'
$env:TEMP = 'D:\npm-temp'
$env:TMP = 'D:\npm-temp'
npm install
npm run dev
```

브라우저에서 `http://localhost:3000`을 엽니다. 기존에 의존성이 설치되어 있으면 `npm install`은 생략할 수 있습니다. 위 환경변수 설정은 현재 PowerShell 세션에만 적용됩니다.

## 검증

```powershell
npm run lint
npm exec --no -- tsc --noEmit
npm run build
```

## 6층 데이터

화면은 커밋된 `data/room-06-public-snapshot.json`을 서버에서 읽습니다. 이 파일은 저장된 GenRank 응답에서 **화면 표시에 필요한 질문·추천 집계·AI 서비스 결과·인용 링크만 가공한 스냅샷**입니다. 추천 TOP 3은 최근 4주 언급 합계로 자체 집계하며 GenRank 공식 종합 순위가 아닙니다. GenRank API를 실시간 호출하지 않습니다.

원본 `data/api-responses/questions-results-6f-ko.json`은 Git에서 제외됩니다. 원본 응답을 이미 로컬에 보유한 경우에만 다음 명령으로 공개 스냅샷을 다시 생성할 수 있습니다. 생성된 파일에 비밀값이나 원문 전체가 포함되지 않았는지 검토 후 커밋해야 합니다.

```powershell
node scripts/export-room-06-snapshot.cjs
```

추천 카드 저장, 탐방 기록, 캐릭터 위치는 브라우저별 LocalStorage에만 저장되며 로그인·동기화·개인정보 DB는 없습니다. `.env.example`은 서버 측 변수 이름만 보여 주며 `.env.local`은 Git에서 제외됩니다. 비밀값을 브라우저 코드나 공개 저장소에 넣지 마세요.

## 현재 범위

6층 방·소품 6개·추천 대화창·근거 팝업·보관함·캐릭터 드래그를 제공합니다. DB 연결, 다른 층, 자동 갱신 및 배포는 후속 단계입니다.
