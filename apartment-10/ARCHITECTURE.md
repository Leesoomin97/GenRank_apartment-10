# APARTMENT-10 시스템 아키텍처

문서 기준일: 2027-01-02

이 문서는 [README.md](./README.md)의 요약을 보완해 현재 코드·migration·동기화 workflow의
책임과 데이터 경계를 설명합니다. Production은 `d5199d0` 기준으로 배포되어 있습니다. GitHub Actions
Secrets와 `GENRANK_SYNC_ENABLED=true` 설정 및 main 브랜치 최초 수동 실행은 완료되었습니다.
최초 수동 실행은 `sync_skipped: no new completed week`로 종료되었으므로 신규 주차의 전체
수집·검증·published 전환과 최초 예약 실행 성공은 아직 검증되지 않았습니다.

## 1. 전체 구조

```mermaid
flowchart TB
  subgraph Client[브라우저]
    Home[BuildingHome]
    Quiz[GiftQuiz]
    Room[RoomPrototype]
    Store[LocalStorage<br/>collection / exploration]
  end

  subgraph Next[Next.js App Router]
    Pages[page.tsx / floor routes]
    Components[building / room components]
    VoteAPI[/api/votes GET, POST]
    Metadata[layout metadata<br/>robots / sitemap]
  end

  subgraph DB[PostgreSQL apartment_data]
    Questions[questions]
    Mapping[item_question_mappings]
    Runs[sync_runs]
    Measurements[question_measurements]
    Recs[item_recommendations]
    Votes[item_votes]
    EntityVotes[item_entity_votes]
  end

  subgraph Worker[갱신 작업]
    Actions[GitHub Actions]
    Sync[scripts/run-genrank-sync.mjs]
    Core[scripts/lib/genrank-sync-core.mjs]
  end

  Home --> Pages
  Quiz --> Components
  Room --> Components
  Components --> Store
  Pages --> Questions
  Pages --> Mapping
  Pages --> Runs
  Pages --> Measurements
  Pages --> Recs
  VoteAPI --> Votes
  VoteAPI --> EntityVotes
  VoteAPI --> Recs
  Actions --> Sync
  Sync --> Core
  Core --> GenRank[GenRank API v2]
  Sync --> Runs
  Sync --> Questions
  Sync --> Measurements
  Sync --> Recs
```

## 2. 디렉터리 책임

| 경로 | 책임 |
| --- | --- |
| [`app/`](./app/) | App Router, 층·아이템 페이지, metadata, loading/error, robots/sitemap, 투표 API |
| [`components/building/`](./components/building/) | 아파트 메인 화면과 선물 취향 테스트 |
| [`components/room/`](./components/room/) | 방, 캐릭터·핫스팟, 추천 HUD, 근거, 추가 질문, 보관함, 투표 |
| [`lib/shared/`](./lib/shared/) | 타입, 아이템 URL, 안전한 외부 URL, LocalStorage, 탐방·투표 순수 로직 |
| [`lib/server/`](./lib/server/) | PostgreSQL 연결·조회와 공개 추천 데이터 변환 |
| [`data/`](./data/) | 주민·방·아이템 설정과 로컬 공개 snapshot |
| [`scripts/`](./scripts/) | GenRank 수집, fixture 변환, DB setup·검증 스크립트 |
| [`supabase/migrations/`](./supabase/migrations/) | schema, 권한, RLS, 투표·누적 평가 migration |
| [`tests/`](./tests/) | sync 단위 테스트와 격리 운영 흐름 통합 테스트 |
| [`public/assets/`](./public/assets/) | 공개 픽셀 이미지와 폰트 |
| [`../.github/workflows/`](../.github/workflows/) | GenRank 갱신 GitHub Actions workflow |

## 3. 페이지 요청과 추천 데이터 조회

### 일반 층 접근

1. `app/floor/[floor]/page.tsx`가 층 파라미터를 검증하고 metadata를 생성합니다.
2. `FloorContent`가 [data/rooms.ts](./data/rooms.ts)에서 방 설정을 찾습니다.
3. `getFloorRecommendations`가 `getRoomRecommendationsForScreen`을 호출합니다.
4. `DATABASE_READ_URL`이 있으면 [lib/server/room06Database.ts](./lib/server/room06Database.ts)의
   DB 조회 경로를 사용합니다. 없으면 6층만 `data/room-06-public-snapshot.json` fallback을 사용합니다.
5. 유효한 방과 추천 fixture를 `RoomPrototype`에 전달합니다.

따라서 설정 파일에는 1~10층이 정의되어 있지만, DB 연결 없이 실행하는 로컬 fallback의 전체
10층 데이터 제공을 문서상 보장하지 않습니다.

### 아이템 독립 URL

`app/floor/[floor]/[itemId]/page.tsx`가 층과 실제 `itemId` 조합을 검증하고 실패 시 `notFound()`를
호출합니다. 성공하면 같은 `FloorContent`와 `RoomPrototype`을 재사용하고 `initialItemId`를
전달해 추천창을 초기화합니다. `RoomPrototype`은 history 상태를 감지해 열기·닫기·뒤로 가기·앞으로
가기를 추천창 상태와 동기화합니다.

아이템 metadata는 아이템 label, 주민, 질문, 측정 기간, 가능하면 TOP 3 이름을 이용해 생성합니다.
canonical과 OG/Twitter URL은 `APARTMENT_SITE_URL`이 설정된 경우에만 절대 origin을 사용합니다.

### 저장된 추천과 실시간 외부 API의 분리

브라우저가 GenRank API를 직접 호출하지 않습니다. 화면에는 DB의 `published` recommendation 또는
6층 공개 snapshot이 전달됩니다. `/api/votes`는 추천의 현재 공개 주차를 다시 검증한 뒤 사용자 평가만
읽고 씁니다.

### 자유검색 경로

`components/room/AdditionalQuestionHud.tsx`의 추가 질문 form은 검색어를 `RoomPrototype`에
전달합니다. `handleQuestionSearch`는 빈 입력을 제외하고 `encodeURIComponent`로 검색어를
인코딩한 `https://www.genrank.com/ko-kr/search?q=...` URL을 만들며, `safeUrl.ts`의 GenRank
host·경로 검증을 통과한 경우에만 `window.open`으로 새 탭을 엽니다. APARTMENT-10 서버가
검색 결과를 수집하거나 별도 LLM 검색을 수행하는 구조가 아니므로, 이 기능은 GenRank 자유검색
페이지로의 안전한 연결입니다.

## 4. 투표 API 흐름

```mermaid
sequenceDiagram
  participant B as Browser
  participant API as /api/votes
  participant DB as Vote DB role
  B->>API: GET validated query
  API->>API: signed anonymous cookie / rate limit
  API->>DB: current published week + recommendation validation
  DB-->>API: aggregate + viewerVote
  API-->>B: summaries, Cache-Control: no-store
  B->>API: POST up/down/null
  API->>API: Origin/Referer, JSON, size, field validation
  API->>DB: transaction + current recommendation check
  DB-->>API: updated summary
  API-->>B: summary and renewed cookie if needed
```

`POST`는 JSON content type, 4KB 본문, 필드 allow-list, floor/item/question/entity/week 형식,
현재 published 주차와 실제 recommendation 관계를 확인합니다. 허용 origin이 아니면 403,
본문 형식이 잘못되면 400/415/413, 내부 오류는 일반화된 503 메시지로 응답합니다.
모든 응답은 `Cache-Control: no-store`를 사용합니다.

서버는 `DATABASE_VOTE_URL`의 별도 역할을 사용합니다. 기존 모드에서는 `item_votes`의
`(anonymous_id, recommendation_id, week_start)` unique key로 동일 평가를 upsert 또는 삭제합니다.
누적 모드에서는 `APARTMENT_CUMULATIVE_VOTES=true`일 때 `item_entity_votes`의
`(anonymous_id, floor, item_id, entity_id)` 키로 순위·측정 주차와 독립된 평가를 유지합니다.

## 5. GenRank 주기적 수집·검증·게시

```mermaid
flowchart TD
  Start[workflow_dispatch 또는 daily cron] --> Lock[전용 sync 계정 + advisory lock]
  Lock --> Runs[completed /runs 확인]
  Runs -->|새 주차 없음| Stop[정상 종료, 기존 published 유지]
  Runs -->|새 주차| Stage[staging sync_run 생성]
  Stage --> Fetch[60개 slug를 10개씩 조회]
  Fetch --> Validate[질문·주차·기간·응답·entity·TOP3 검증]
  Validate -->|실패| Failed[staging failed 기록, 기존 published 유지]
  Validate -->|성공| Tx[publication lock + transaction]
  Tx --> Publish[measurements / recommendations 저장 후 published 전환]
  Publish --> Done[실행 요약 기록]
```

구현 세부사항:

- [run-genrank-sync.mjs](./scripts/run-genrank-sync.mjs)는 `ko / national` 범위와 활성 매핑
  60개를 확인합니다.
- `/runs?language=ko&scope=national&weeks=4`에서 completed이며 유효한 날짜이고, 명시된
  scope가 없거나 national인 최신 주차만 기존 published 주차와 비교합니다.
- 질문 결과는 10개씩 요청하고 요청 간 대기, timeout 15초, 최대 1회 제한 재시도,
  429/503의 Retry-After 조건, quota 헤더 처리를 적용합니다.
- 모든 질문의 `week_start`, active 상태, 지역, `cells_4w.from_week/to_week`, 21일 기간,
  응답 status, entity/citation 형식과 4주 TOP 3을 확인합니다.
- 전체 결과가 성공한 경우 staging 데이터를 하나의 publication transaction으로 공개합니다.
  중복 실행은 advisory lock으로 차단합니다.
- 네트워크·JSON·quota·질문 불일치·기간 불일치·DB transaction 실패는 새 데이터를 공개하지
  않으며 `sync_runs.error_summary`에 비밀정보 없는 코드만 남깁니다.

GitHub Actions는 [`genrank-sync.yml`](../.github/workflows/genrank-sync.yml)에서 매일
`0 0 * * *`(UTC 00:00, KST 09:00) 실행되고 수동 실행도 지원합니다. GitHub 예약 실행은
기본 브랜치 workflow에만 적용됩니다. 자동 갱신 스크립트와 workflow는 운영 설정이 완료되었고,
최초 수동 실행은 신규 주차가 없어 건너뛰었습니다. 신규 주차의 전체 수집·검증·published 전환과
최초 예약 실행 성공은 아직 검증 대상입니다.

## 6. DB 주요 테이블과 관계

```mermaid
erDiagram
  QUESTIONS ||--o{ ITEM_QUESTION_MAPPINGS : maps
  QUESTIONS ||--o{ QUESTION_MEASUREMENTS : measures
  SYNC_RUNS ||--o{ QUESTION_MEASUREMENTS : contains
  ITEM_QUESTION_MAPPINGS ||--o{ ITEM_RECOMMENDATIONS : produces
  QUESTION_MEASUREMENTS ||--o{ ITEM_RECOMMENDATIONS : contains
  ITEM_RECOMMENDATIONS ||--o{ ITEM_VOTES : receives
  QUESTION_MEASUREMENTS ||--o{ ITEM_VOTES : scopes

  QUESTIONS { bigint id PK; text slug; text language; text region }
  ITEM_QUESTION_MAPPINGS { bigint id PK; smallint floor; smallint slot; text item_id; bigint question_id FK; boolean active }
  SYNC_RUNS { bigint id PK; text source; text language; text region; date week_start; text status }
  QUESTION_MEASUREMENTS { bigint id PK; bigint sync_run_id FK; bigint question_id FK; date week_start; jsonb cells_4w }
  ITEM_RECOMMENDATIONS { bigint id PK; bigint mapping_id FK; bigint measurement_id FK; text entity_id; smallint rank; jsonb display }
  ITEM_VOTES { bigint id PK; bigint recommendation_id FK; uuid anonymous_id; date week_start; text vote_type }
  ITEM_ENTITY_VOTES { bigint id PK; smallint floor; text item_id; text entity_id; uuid anonymous_id; text vote_type }
```

기본 schema와 권한은 [20261227_room_data.sql](./supabase/migrations/20261227_room_data.sql),
주차별 투표는 [20261228_room_votes.sql](./supabase/migrations/20261228_room_votes.sql),
참조 무결성은 [20261228_vote_reference_integrity.sql](./supabase/migrations/20261228_vote_reference_integrity.sql),
누적 평가는 [20261231_cumulative_votes_and_sync.sql](./supabase/migrations/20261231_cumulative_votes_and_sync.sql)에 있습니다.

모든 핵심 테이블은 RLS와 FORCE RLS를 사용합니다. 공개 읽기는 `apartment_reader`, 투표는
`apartment_vote_writer`, 갱신은 `apartment_writer` 기반의 `apartment_sync_login`, schema 적용은
관리자 연결로 분리됩니다. 공개 `anon`·`authenticated`·`service_role`의 해당 스키마 권한은
명시적으로 제거되어 있습니다.

## 7. 보안과 장애 복구

- API key·DB URL·cookie secret은 서버 전용 환경변수이며 브라우저 bundle과 오류 화면에 들어가지 않습니다.
- `pg` 연결은 connection/query/statement/lock timeout과 TLS 인증서 검증을 적용합니다.
- 쿠키는 HMAC 서명, UUID·발급시각·365일 만료 검증, HttpOnly·SameSite 설정을 사용합니다.
- 투표 POST는 trusted origin, JSON 형식, 4KB 제한, allow-list, SQL parameter binding을 적용합니다.
- 익명 평가 요청은 프로세스 메모리 rate limit(분당 30회, 최대 10,000키)과 `Retry-After`를 사용합니다.
  다중 인스턴스 공유형 rate limit은 배포 플랫폼 설정으로 별도 보완해야 합니다.
- 추천·투표 응답은 개인 상태가 공용 캐시에 저장되지 않도록 `no-store`를 사용합니다.
- 외부 링크는 [safeUrl.ts](./lib/shared/safeUrl.ts)에서 프로토콜·host·용도별 경로를 검증합니다.
- 수집 실패 시 새 staging을 폐기·실패 기록하고 직전 published 데이터를 유지합니다.
- 방 조회 오류는 [error.tsx](./app/floor/[floor]/error.tsx)에서 재시도와 메인 복귀를 제공하며,
  내부 오류 상세를 사용자에게 전달하지 않습니다.

## 8. 배포 구성과 운영 환경변수

배포 대상은 Next.js 앱을 Vercel에 연결하고 PostgreSQL을 Supabase에 두는 구성입니다.
Production origin은 [https://apartment-10.vercel.app/](https://apartment-10.vercel.app/)이며,
환경별 canonical·sitemap·robots origin은 `APARTMENT_SITE_URL`로 주입합니다. 웹 런타임과
동기화 worker는 서로 다른 DB URL을 사용해야 합니다.

### 웹 런타임

- `DATABASE_READ_URL`: published 추천 읽기
- `DATABASE_VOTE_URL`: 투표 조회·쓰기
- `APARTMENT_COOKIE_SECRET`: 기존 익명 ID 검증과 서명
- `APARTMENT_ALLOWED_ORIGINS`: 운영/preview의 정확한 POST origin
- `APARTMENT_CUMULATIVE_VOTES`: migration 검증 후 누적 경로 활성화
- `APARTMENT_SITE_URL`, `APARTMENT_HTTPS`, `APARTMENT_CSP_ENFORCE`
- 필요 시 `SUPABASE_CA_CERT_PATH`

### 갱신 worker

- `GENRANK_API_KEY`
- `DATABASE_SYNC_URL` (`apartment_sync_login` 전용 계정)
- `SUPABASE_CA_CERT_B64` 또는 worker에서 사용할 CA 설정

관리 migration에는 `DATABASE_ADMIN_URL`을 사용하되 운영 웹 런타임에 넣지 않습니다.
`.env.example`에는 변수명과 빈 값만 둡니다. GitHub Actions Secrets·Repository Variable 등록과
예약 실행 설정은 완료되었으며, 신규 주차 수집·published 전환과 최초 예약 실행 성공은 아직 검증되지
않았습니다.

## 9. 캐시·성능·비용 경계

- 추천 데이터는 측정 주차 단위로 갱신되는 공개 데이터이고, 사용자 평가는 수시로 바뀌므로
  두 흐름을 분리합니다.
- 공개 페이지는 Next.js 서버 경계와 DB 조회를 사용하고, 개인별 투표 응답은 no-store입니다.
- 현재 코드에는 Redis나 별도 집계 서비스가 없습니다. 추천·투표 집계는 필요한 recommendation
  범위만 PostgreSQL에서 조회합니다.
- API 호출은 신규 completed 주차가 있을 때만 60개 질문을 10개씩 수집합니다. 일반 무료 quota와
  Retry-After를 고려하지만 실제 운영 한도는 응답 헤더와 GenRank 정책을 우선해야 합니다.
- 이미지 최적화, pooler 연결 수, 다중 인스턴스 rate limit, 실제 Vercel 비용·DB 용량은 배포 후
  관찰 항목입니다.

## 10. 검증 및 미검증 구분

코드 수준에서 확인 가능한 항목은 migration, 테스트, lint·TypeScript·build, URL 검증,
오류·보안 응답 구조입니다. 다음은 운영 환경에서 별도 확인해야 합니다.

- 실제 Supabase schema·권한·published 데이터와 migration 적용 이력
- 실제 GenRank API quota와 신규 주차 전체 수집·published 전환 성공
- GitHub Actions 최초 예약 실행 성공 및 `sync_runs` 기록
- 실제 Vercel HTTPS/HSTS, CSP 브라우저 호환성, canonical·sitemap 공개 응답
- iOS Safari·Android Chrome 실기기와 PC 확대율별 시각 검증
