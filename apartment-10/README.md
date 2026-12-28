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

6층 방·소품 6개·추천 대화창·근거 팝업·보관함·캐릭터 드래그를 제공합니다. 서비스 화면의 DB 조회 전환, 다른 층, 자동 갱신 및 배포는 후속 단계입니다.

## 데이터베이스 준비 (feat/database-setup)

Supabase Free의 PostgreSQL을 위한 [5개 테이블 스키마](./supabase/migrations/20261227_room_data.sql)는 질문, 층별 아이템 매핑, 측정 데이터, 아이템별 추천, 수집 기록으로 구성됩니다. 측정별 AI 답변·모델 정보·최근 4주 언급·인용 출처는 JSONB에 보관합니다. 층 번호는 1~10, 각 층의 활성 아이템 슬롯은 1~6으로 제한합니다. 최신 `published` 수집 기록만 조회하고, 새 데이터 이관 실패 시 직전 공개 데이터를 유지합니다.

기존 6층 원본 JSON을 로컬에 보유한 경우에만 아래 명령으로 스키마 생성·6층 이관·읽기 권한 조회 결과 대조를 실행합니다. 관리자 연결은 `.env.local`의 `DATABASE_ADMIN_URL`에, 서비스 조회 연결은 별도 역할 `apartment_reader_login`의 `DATABASE_READ_URL`에 설정합니다. 기존 `DATABASE_URL`은 관리자 연결의 레거시 별칭으로만 인식합니다. `apartment_reader_login`의 비밀번호는 SQL 파일에 넣지 말고 운영자가 별도 보안 절차로 설정해야 합니다. 비밀값을 저장소나 채팅에 올리지 마세요. 이 스크립트는 GenRank API를 호출하지 않습니다. 현재 화면의 스냅샷 조회 방식은 아직 변경하지 않습니다.

```powershell
node scripts/setup-room-06-db.mjs --dry-run
# 읽기 전용 연결·RLS 권한만 검증:
node scripts/setup-room-06-db.mjs --verify-reader
# 실제 DB를 사용해야 하는 별도 단계에서만:
node scripts/setup-room-06-db.mjs --schema-only
node scripts/setup-room-06-db.mjs
```

`--dry-run`은 파일만 검증하고 DB에 접속하지 않습니다. 기본 이관은 저장된 원본으로 TOP 3·관련 링크를 재계산해 공개 스냅샷과 대조하고, 질문·아이템·측정 주차·필수 JSONB 필드·읽기 결과를 확인한 뒤 하나의 트랜잭션에서만 `published`로 전환하고 커밋합니다. 실패하면 이관 트랜잭션을 롤백하고 가능한 경우 `failed` 이력을 남기며, 직전 `published` 데이터는 변경하지 않습니다. 동일 범위·주차는 advisory lock과 고유 제약으로 중복 게시를 막습니다. 보존 목표는 최근 4주이며, 최신 정상 `published` 데이터는 기간 경과와 관계없이 유지합니다. 자동 삭제·정리는 아직 설치하거나 실행하지 않습니다.

Supabase Data API에 노출하지 않는 `apartment_data` 스키마를 사용하며, `anon`·`authenticated`·`service_role`의 접근 권한을 제거하고 RLS와 FORCE RLS를 활성화합니다. `apartment_reader`는 공개된 `published` 데이터만 읽고, `apartment_writer`는 서버 이관에 필요한 쓰기만 수행합니다. 공개 스냅샷은 [GenRank 데이터 이용약관](https://www.genrank.com/terms#data-license)의 출처·왜곡 금지·지수 재제공 제한을 지켜야 하며, 전체 원본 응답은 Git에 포함하지 않습니다.

## 익명 이용자 투표

투표는 기존 추천 읽기 계정과 분리된 `apartment_vote_login` 계정으로만 서버에서 처리합니다. 마이그레이션은 관리자 연결로 한 번 실행합니다.

```powershell
node scripts/setup-room-votes.mjs
```

SQL 실행 후 `apartment_vote_login`의 비밀번호를 Supabase SQL Editor 등 관리자 절차에서 직접 설정하고, Shared Session Pooler 형식의 별도 URL을 `.env.local`에 입력합니다. 사용자명은 `apartment_vote_login.<프로젝트ID>`여야 합니다.

```text
DATABASE_VOTE_URL=postgresql://apartment_vote_login.<프로젝트ID>:<비밀번호>@<pooler-host>:5432/postgres?sslmode=require
```

`DATABASE_VOTE_URL`은 배포 환경에서도 필수이며 `DATABASE_URL` 또는 `DATABASE_READ_URL`로 대체하지 않습니다. `SUPABASE_CA_CERT_PATH`를 설정하면 TLS 인증서를 검증하며, `sslmode=no-verify`는 거부됩니다. 브라우저 식별자는 서버가 HttpOnly 쿠키로 발급하고, 동일 질문·추천 대상·측정 주차의 중복 투표는 DB 고유 제약으로 방지합니다. 기존 `apartment_reader_login`에는 투표 테이블 권한을 부여하지 않습니다.

`apartment_vote_writer`는 투표 저장 권한과 게시 추천 검증에 필요한 제한된 SELECT 권한만 갖습니다. `item_recommendations`에는 SELECT만 허용되고 INSERT·UPDATE·DELETE 권한은 없습니다. 게시 데이터 조회 RLS 정책은 `apartment_reader`와 `apartment_vote_writer`에만 적용되며, 기존의 게시 상태 조건을 유지합니다. 권한 보완은 [20261228_vote_permissions.sql](./supabase/migrations/20261228_vote_permissions.sql)에 기록되어 있고, [setup-room-votes.mjs](./scripts/setup-room-votes.mjs)를 재실행해도 멱등적으로 유지됩니다.
