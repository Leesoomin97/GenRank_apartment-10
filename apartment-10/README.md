# APARTMENT-10

친구의 취향에 맞는 선물 아이디어를 발견하는 인터랙티브 AI 추천 서비스입니다.
사용자는 친구와 비슷한 취향의 주민을 찾고, 주민의 방에 있는 아이템을 탐색하며,
GenRank 기반 브랜드 추천과 다른 방문자의 평가를 함께 확인할 수 있습니다.

> 이 문서는 현재 저장소의 코드와 migration을 기준으로 작성되었습니다. 로컬 fallback,
> Production 배포, 운영 DB, GitHub Actions 자동 갱신처럼 실행 조건이 다른 항목은 구분해서
> 설명합니다. Secrets와 `GENRANK_SYNC_ENABLED=true` 설정 및 main 브랜치 최초 수동 실행은 완료되었지만,
> 신규 주차 전체 수집·published 전환과 최초 예약 실행은 아직 검증되지 않았습니다.

## 서비스 소개

APARTMENT-10은 브루클린의 10층 아파트를 탐색하는 게임형 선물 추천 서비스입니다.
친구의 취향을 직접 입력하거나 브랜드 목록을 검색하는 대신, 취향이 비슷한 주민의 방과
소품을 둘러보며 선물 아이디어를 발견하도록 설계했습니다.

### 해결하려는 문제

- 가까운 친구에게 줄 선물을 고를 때 취향을 추측하기 어렵습니다.
- 단순한 상품 목록만으로는 선물의 생활 맥락과 받는 사람의 성향을 연결하기 어렵습니다.
- AI 추천 결과만으로는 여러 선택지의 근거와 다른 사용자의 반응을 함께 판단하기 어렵습니다.

### 주요 사용자

친구나 지인에게 줄 선물을 고르고 싶거나, 자신의 관심사와 관련된 브랜드·제품·서비스를
새롭게 발견하고 싶은 일반 사용자입니다. 회원가입 없이 탐색과 익명 평가를 사용할 수 있습니다.

## 주요 기능

- 10명의 주민과 10개 층으로 구성된 아파트 탐색
- 5개 문항의 선물 취향 테스트와 가중치 기반 주민 매칭
- 층별 6개씩, 총 60개 아이템과 GenRank 질문 매핑
- 최근 4주 `cells_4w` 언급 합산 기반 추천 TOP 3
- 방의 추가 질문 HUD에서 제품·서비스·카테고리를 입력하는 자유검색
- GenRank 원본 질문, 추천 근거, AI 서비스별 응답과 인용 링크 확인
- 익명 사용자의 추천·비추천·취소 및 누적 평가
- 브라우저별 내 취향 보관함과 탐방 기록
- `/floor/{floor}/{itemId}` 형식의 아이템별 독립 URL
- PC, 모바일 세로·가로 화면 대응 및 오류 화면의 재시도·메인 복귀

세부 사용자 여정과 UX 결정 근거는 [UX_GUIDELINES.md](./UX_GUIDELINES.md)에 정리되어 있습니다.

## 기술 스택과 아키텍처 개요

- **Frontend / Full-stack framework**: Next.js 16.5.3 App Router, React 19.3.1,
  TypeScript, CSS Modules
- **Server**: Next.js Server Components, Route Handler, 서버 전용 `pg` 클라이언트
- **Database**: PostgreSQL / Supabase Free를 전제로 한 `apartment_data` 스키마
- **자동 갱신 데이터**: GenRank API v2를 서버 전용 갱신 작업에서 사용
- **자유검색 링크**: 방에서 입력한 검색어를 검증된 GenRank 검색 페이지로 연결
- **Scheduler**: [`.github/workflows/genrank-sync.yml`](../.github/workflows/genrank-sync.yml)의
  GitHub Actions workflow. 예약 실행은 기본 브랜치에서만 작동하며, Secrets 등록과
  `GENRANK_SYNC_ENABLED=true` 설정 및 main 브랜치 최초 수동 실행은 완료되었습니다.
  수동 실행은 `sync_skipped: no new completed week`로 종료되었으며, 신규 주차 전체 수집·published
  전환과 최초 예약 실행 결과는 아직 검증되지 않았습니다.
- **Client storage**: 추천 보관함과 탐방 상태는 브라우저 LocalStorage에 저장
- **Deployment**: Vercel Production에 [https://apartment-10.vercel.app/](https://apartment-10.vercel.app/)
  로 배포되어 있으며, 현재 기능 기준 커밋은 `d5199d0`입니다. Supabase 운영 DB와
  GitHub Actions 예약 실행은 활성화되어 있지만, 신규 주차 전체 수집·published 전환과 최초 예약
  실행 성공 여부는 별도로 검증해야 합니다.

```mermaid
flowchart LR
  U[브라우저 사용자] --> N[Next.js App Router]
  N --> C[Room / GiftQuiz 컴포넌트]
  N --> R[Route Handler<br/>/api/votes]
  R --> V[(PostgreSQL<br/>item_votes / item_entity_votes)]
  N --> Q[Published 추천 조회]
  Q --> D[(apartment_data)]
  A[GitHub Actions<br/>genrank-sync.yml] --> S[scripts/run-genrank-sync.mjs]
  S --> G[GenRank API v2]
  S --> D
  S --> P[staging 검증 후 published 전환]
```

프론트엔드는 추천 데이터를 직접 생성하거나 GenRank를 호출하지 않습니다. 서버가 공개된
추천 데이터를 읽어 화면에 전달하고, 투표만 별도 Route Handler를 통해 제한된 DB 연결로 처리합니다.

## 데이터 관리

### 아이템·질문 매핑

방 설정은 [data/rooms.ts](./data/rooms.ts)에 있으며 각 층은 활성 아이템 6개를 가집니다.
DB 모드에서는 `item_question_mappings`가 아이템과 질문을 연결하고, 활성 슬롯과 아이템의
중복을 unique index로 제한합니다. 갱신 스크립트는 활성 매핑 60개와 고유 질문 slug 60개를
검증합니다.

### 추천 저장과 표시

`questions`, `question_measurements`, `item_recommendations`, `sync_runs`에 원문 식별자,
측정 주차, 기간, 응답·모델·entity·4주 집계 JSONB, 화면 표시용 데이터를 저장합니다.
기본 TOP 3은 `cells_4w.cells`를 `entity_id`별로 합산하고 0회 entity를 제외합니다.
동률은 브랜드명과 entity ID 순서로 결정하며, 공식 종합 순위로 표시하지 않습니다.

사용자 요청은 최신 `published` 데이터를 읽습니다. 전체 수집과 검증이 성공하기 전에는
새 주차를 공개하지 않으며, 실패하면 이전 정상 published 데이터를 유지합니다.

### 누적 평가

기존 주차별 원본 기록은 `item_votes`에 보존합니다. [20261231_cumulative_votes_and_sync.sql](./supabase/migrations/20261231_cumulative_votes_and_sync.sql)
은 `(anonymous_id, floor, item_id, entity_id)`를 안정적인 누적 평가 키로 사용하는
`item_entity_votes`를 추가하고, 기존 기록에서 가장 최근 유효 상태를 이관합니다.
`APARTMENT_CUMULATIVE_VOTES=true`일 때 새 경로를 사용하며, 브랜드 순위·측정 주차가 바뀌어도
동일 entity ID의 평가를 유지합니다.

### 익명 사용자

`/api/votes`가 HMAC 서명된 `HttpOnly` 쿠키 `apartment_vote_id`를 발급합니다.
쿠키는 365일 유효하고 일정 기간 후 동일 ID로 갱신됩니다. 쿠키가 삭제되면 새 익명 ID가
발급되지만 기존 DB 평가 기록은 자동 삭제되지 않습니다.

## 실행 방법

### 요구 환경

- Node.js 26.x (`.node-version` 기준 26.13.1)
- npm 11.x
- 프로젝트 루트: 저장소를 clone한 뒤의 `apartment-10` 디렉터리

```powershell
cd apartment-10
npm install
npm run dev
```

npm 캐시와 임시 경로를 별도로 지정해야 하는 경우에는 각 운영체제의 사용자별 경로를
현재 셸 세션에서만 설정합니다. 저장소가 특정 드라이브나 절대 경로를 요구하지는 않습니다.

개발 서버 기본 주소는 `http://localhost:3000`입니다. `.env.local`이 있으면 Next.js와
동기화 스크립트가 로컬 환경변수를 읽을 수 있지만, 실제 값은 출력·커밋·문서화하지 않습니다.

`DATABASE_READ_URL`이 없으면 로컬에서는 6층 공개 snapshot fallback만 사용할 수 있습니다.
10개 층 전체의 추천 데이터는 DB 연결과 published 데이터가 필요합니다.

### 환경변수

변수 이름과 용도만 [`.env.example`](./.env.example)에 기록되어 있습니다.

| 변수 | 용도 | 적용 범위 |
| --- | --- | --- |
| `GENRANK_API_KEY` | GenRank 서버 인증 | 갱신 작업 전용 |
| `GENRANK_API_BASE_URL` | 서버 측 API 설정 보조값 | 현재 동기화 스크립트의 고정 API base와 별도 확인 |
| `APARTMENT_SITE_URL` | canonical·sitemap·robots의 운영 origin | 배포 환경 |
| `DATABASE_ADMIN_URL` | schema/migration 및 관리 작업 | 수동 관리자 절차 |
| `DATABASE_READ_URL` | 공개 published 추천 읽기 | 웹 서버 |
| `DATABASE_VOTE_URL` | 투표 조회·쓰기 | 웹 서버 |
| `DATABASE_SYNC_URL` | 자동 갱신 전용 최소 권한 연결 | GitHub Actions |
| `SUPABASE_CA_CERT_PATH` / `SUPABASE_CA_CERT_B64` | TLS CA 검증 | 서버 / Actions |
| `APARTMENT_CUMULATIVE_VOTES` | 누적 평가 경로 활성화 | 웹 서버 |
| `APARTMENT_ALLOWED_ORIGINS` | 투표 POST 허용 origin 목록 | 배포 환경 |
| `APARTMENT_COOKIE_SECRET` | 익명 쿠키 HMAC 서명 | 웹 서버 |
| `APARTMENT_HTTPS` | 운영 HSTS 적용 여부 | HTTPS 배포 |
| `APARTMENT_CSP_ENFORCE` | CSP 강제 적용 여부 | 브라우저 검증 후 운영 |
| `SYNC_SECRET` | 보호된 갱신 경로와의 호환 설정 | 현재 workflow는 스크립트를 직접 실행 |
| `DATABASE_URL` | 관리자 연결의 레거시 별칭 | setup 스크립트 호환용 |

비밀값은 `NEXT_PUBLIC_` 변수, 클라이언트 코드, 공개 저장소, migration, 로그에 넣지 않습니다.

### DB schema와 migration

DB migration은 [supabase/migrations](./supabase/migrations)에 순서대로 있습니다.
운영 DB 적용은 별도 백업·preflight·승인 절차가 필요한 수동 작업이며, 개발 서버 시작 시
자동 실행되지 않습니다. 주요 파일은 다음과 같습니다.

- [20261227_room_data.sql](./supabase/migrations/20261227_room_data.sql): 기본 추천 저장 구조와 RLS
- [20261228_room_votes.sql](./supabase/migrations/20261228_room_votes.sql): 주차별 익명 투표
- [20261228_vote_permissions.sql](./supabase/migrations/20261228_vote_permissions.sql): 투표 계정의 최소 조회 권한
- [20261228_vote_reference_integrity.sql](./supabase/migrations/20261228_vote_reference_integrity.sql): 투표 참조 무결성
- [20261231_cumulative_votes_and_sync.sql](./supabase/migrations/20261231_cumulative_votes_and_sync.sql): 누적 평가와 sync 계정

관리·이관 스크립트는 운영 DB에서 임의로 실행하지 말고 해당 migration의 적용 상태와 백업을
먼저 확인합니다.

## 검증 명령

```powershell
npm run lint
npm exec --no -- tsc --noEmit
npm run build
npm run test:sync
npm run test:integration
git diff --check
```

`test:integration`은 격리된 PostgreSQL 테스트 DB에서만 실행합니다. 운영 데이터에 테스트
투표·삭제·부하 요청을 보내지 않습니다.

## 자동 갱신

```powershell
npm run sync:genrank
```

동기화 스크립트는 다음 순서로 동작합니다.

1. `DATABASE_SYNC_URL`의 전용 계정과 `GENRANK_API_KEY`를 확인합니다.
2. advisory lock으로 중복 작업을 막고 오래된 staging 기록을 실패 처리합니다.
3. 최신 published 주차보다 새로운 completed `/runs`가 있는지 확인합니다.
4. 신규 주차가 있을 때만 60개 질문을 10개씩 조회합니다.
5. 15초 timeout, 제한된 1회 재시도, 429/503의 제한적 Retry-After 처리를 적용합니다.
6. 질문 상태·언어·주차·21일 4주 기간·응답·entity·중복·TOP 3을 검증합니다.
7. 모든 결과가 통과한 경우 하나의 트랜잭션에서 staging 데이터를 published로 전환합니다.
8. 실패 시 새 staging을 공개하지 않고 실패 요약을 남기며 직전 published 데이터를 유지합니다.

GitHub Actions workflow는 매일 00:00 UTC(한국 09:00)를 예약하고 수동 `workflow_dispatch`도
지원합니다. 예약 실행은 기본 브랜치에서만 동작하고, `GENRANK_API_KEY`, `DATABASE_SYNC_URL`,
`SUPABASE_CA_CERT_B64` Secrets가 필요합니다. 현재 브랜치에서 workflow 파일이 존재하는 것과
운영 예약 실행은 현재 활성화되어 있지만, 신규 주차 수집과 published 전환 성공 여부는 별도로
검증해야 합니다.

## API 및 URL

### 화면 URL

- `/`: 아파트 메인 화면
- `/floor/{floor}`: 1~10층 방
- `/floor/{floor}/{itemId}`: 특정 아이템 추천창이 열린 방
- `/robots.txt`: robots 응답
- `/sitemap.xml`: 메인·층·아이템 URL 목록

`itemId`는 [data/rooms.ts](./data/rooms.ts)의 실제 아이템 ID를 사용합니다. 잘못된 층·아이템은
route에서 `notFound()` 처리합니다. 아이템 route의 metadata에는 아이템, 주민, 질문, 기간과
추천 TOP 3가 포함될 수 있으며, `APARTMENT_SITE_URL`이 비어 있으면 canonical URL은 상대 경로입니다.

### `/api/votes`

추천 상태의 조회와 변경에 사용하는 애플리케이션 API Route Handler입니다.

- `GET`: query string `floor`, `itemId`, `questionSlug`, `weekStart`, `entityIds`를 검증하고
  `{ summaries }`를 반환합니다.
- `POST`: JSON body `floor`, `itemId`, `questionSlug`, `entityId`, `weekStart`, `voteType`를
  검증합니다. `voteType`은 `up`, `down`, `null`(취소)입니다. 성공 시 `{ summary }`를 반환합니다.
- JSON content type, 4KB 본문, 입력 길이·형식·현재 published 주차·추천 참조를 검증합니다.
- 허용 origin이 아니면 POST를 거부하고, 응답은 `Cache-Control: no-store`를 사용합니다.
- 익명 쿠키, 요청 제한, SQL parameter binding, 내부 오류 비노출을 적용합니다.

### 자유검색

방의 [AdditionalQuestionHud](./components/room/AdditionalQuestionHud.tsx)에서 검색어를
입력하면 클라이언트가 앞뒤 공백을 제거하고 `encodeURIComponent`로 URL 인코딩합니다.
그 결과는 `https://www.genrank.com/ko-kr/search?q=...` 형식의 허용된 GenRank URL인지
검증한 뒤 새 탭으로 엽니다. 검색어를 APARTMENT-10 서버나 별도 LLM에 보내지 않으며,
자체 검색 결과 목록을 생성하지 않습니다. 검색어가 비어 있으면 이동하지 않습니다.

## UX·안정성·보안

- 추천 데이터의 측정 주차·기간·원본 질문·근거 링크를 화면에 함께 제공합니다.
- 일반 사용자 요청에서 외부 GenRank API를 호출하지 않고 저장된 데이터를 읽습니다.
- 공개 추천 읽기, 투표, 갱신, 관리자 DB 역할을 분리합니다.
- CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`
  등을 [next.config.ts](./next.config.ts)에서 설정하며, HSTS는 HTTPS 운영 설정이 켜진 경우에만 적용합니다.
- 잘못된 아이템 URL은 404, 방 조회 실패는 [error.tsx](./app/floor/[floor]/error.tsx)의 재시도·메인 복귀
  경로로 처리합니다. 내부 DB 오류와 비밀값은 사용자에게 노출하지 않습니다.
- 반응형 UI와 주요 상호작용 원칙은 [UX_GUIDELINES.md](./UX_GUIDELINES.md)와 하위 [AGENTS.md](./AGENTS.md)에 따릅니다.

## 배포 및 운영 상태

현재 서비스는 [https://apartment-10.vercel.app/](https://apartment-10.vercel.app/)에서
Vercel Production으로 제공되며, `d5199d0` 기준의 기능과 문서 상태를 반영합니다.
Production 배포와 GitHub Actions 자동 갱신 설정은 완료되었습니다. 다만 신규 주차 수집·published
전환과 최초 예약 실행 성공은 아직 검증되지 않았습니다.

운영 전환 시 최소한 다음 순서를 지킵니다.

1. 운영 DB 백업과 복원 검증
2. migration 및 권한·RLS preflight
3. `APARTMENT_SITE_URL`, DB 역할별 URL, cookie secret, API key, CA 인증서 설정
4. HTTPS 응답·CSP·canonical·sitemap·robots 확인
5. GitHub Actions Secrets·Repository Variable 등록 및 기본 브랜치 workflow 수동 실행(완료)
6. 첫 자동 갱신에서 `sync_runs`의 성공·실패·published 상태 확인

자동 갱신 스크립트와 workflow는 운영 설정이 완료되었습니다. 최초 수동 실행은 신규 주차가 없어
정상 종료했지만, 신규 주차 수집·published 전환과 최초 예약 실행 성공은 아직 별도 확인 대상입니다.

배포 환경별 origin은 `APARTMENT_SITE_URL`에 입력합니다. 현재 확인된 Production 주소는
[https://apartment-10.vercel.app/](https://apartment-10.vercel.app/)이며, 다른 환경의 주소는
해당 환경 설정으로 관리합니다.

## 향후 개선 방향

- 서버리스 환경의 PostgreSQL 연결 재사용과 pooler 사용량 점검
- 다중 인스턴스 환경의 공유형 rate limiting 및 비용 제한
- 이미지 lazy loading·압축·초기 요청량과 핵심 쿼리 모니터링
- 실제 사용자 피드백을 기반으로 한 UX 개선과 브라우저·실기기 검증 확대

## 관련 문서

- [ARCHITECTURE.md](./ARCHITECTURE.md): 시스템 구조와 데이터 흐름
- [UX_GUIDELINES.md](./UX_GUIDELINES.md): 구현된 UX와 설계 근거
- [AGENTS.md](./AGENTS.md): 앱 개발·검증 지침
- [상위 AGENTS.md](../AGENTS.md): 저장소 전체 개발 지침
