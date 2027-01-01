# 서버·데이터 접근 지침

상위 [`../../AGENTS.md`](../../AGENTS.md)와 저장소 루트 [`../../../AGENTS.md`](../../../AGENTS.md)의
지침을 따른다. 이 디렉터리는 PostgreSQL·추천 데이터·서버 전용 변환을 담당한다.

## 권한과 비밀정보

- 읽기(`DATABASE_READ_URL`), 투표(`DATABASE_VOTE_URL`), 갱신(`DATABASE_SYNC_URL`),
  관리자(`DATABASE_ADMIN_URL`) 연결의 역할을 분리하고 필요한 권한만 사용한다.
- `GENRANK_API_KEY`, DB URL, Supabase service role, cookie secret, TLS 인증서는 서버와
  격리된 갱신 작업에서만 읽는다. 로그·오류 화면·클라이언트 번들에 원문을 남기지 않는다.
- SQL은 파라미터 바인딩을 사용하고, RLS·FORCE RLS·고유 제약·외래키·검증된 migration을
  우회하지 않는다.

## 추천·투표·갱신

- 사용자 화면은 저장된 `published` 추천 데이터를 읽고 일반 요청에서 GenRank를 직접 호출하지 않는다.
- AI 추천의 측정 주차와 익명 사용자 평가의 누적 기준을 혼합하지 않는다. 브랜드 고유 Entity ID,
  아이템 식별자, 사용자 식별 쿠키를 안정적으로 유지한다.
- 갱신은 advisory lock, 입력 검증, 전체 성공 후 원자적 공개를 사용한다. 일부 질문 실패,
  timeout, 429, stale 응답, 트랜잭션 실패 시 직전 정상 published 데이터를 보존한다.
- 투표 생성·변경·취소는 서버와 DB에서 중복·동시 요청을 방어하고, 현재 공개 추천과 아이템·주차
  관계를 검증한다. 개인별 상태와 집계는 공용 캐시에 섞지 않는다.

## 운영 검증

- 통합 테스트는 격리 DB와 가상 응답만 사용한다. 운영 DB에 테스트 투표·삭제·부하 요청을 보내지 않는다.
- migration은 새 파일로만 관리하고 이미 운영에 적용된 이력을 수정·재실행하지 않는다.
- 변경 후 `npm run test:sync`, 격리된 `npm run test:integration`, lint, TypeScript, build,
  diff check를 수행한다. 운영 배포·Secrets 등록·예약 실행은 별도 승인 없이는 하지 않는다.
