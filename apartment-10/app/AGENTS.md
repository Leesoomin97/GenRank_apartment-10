# App Router 지침

상위 [`../AGENTS.md`](../AGENTS.md)와 프로젝트 루트 [`../../AGENTS.md`](../../AGENTS.md)의
지침이 우선한다. 이 디렉터리는 페이지 라우팅과 서버 경계를 관리한다.

## 역할

- `page.tsx`, `floor/[floor]/page.tsx`, `floor/[floor]/[itemId]/page.tsx`는 서버에서
  유효한 경로와 추천 데이터를 확인하고 기존 방 컴포넌트를 재사용한다.
- `generateMetadata`, `robots.ts`, `sitemap.ts`는 실제 공개 가능한 경로와 설정된
  운영 origin만 사용한다. 로컬 URL이나 비밀값을 canonical·sitemap·metadata에 넣지 않는다.
- `loading.tsx`는 짧고 안전한 상태 안내만 제공하며, `error.tsx`는 내부 오류 상세나
  연결 문자열을 노출하지 않고 재시도와 메인 복귀를 제공한다.
- `api/`의 Route Handler는 서버 전용 환경변수와 최소 권한 DB 연결을 사용한다.
  클라이언트에 GenRank API 키나 관리자 DB 권한을 전달하지 않는다.

## 변경 원칙

- 기존 URL, 뒤로 가기·앞으로 가기, 아이템 모달 상태 동기화와 SEO metadata를 보존한다.
- 정적·SSR 페이지의 캐시 정책을 개인별 투표 상태와 혼합하지 않는다.
- 새 route를 추가할 때 존재하지 않는 층·아이템·조합을 404로 처리하고, 기존 정상 경로의
  DB 조회 횟수와 UI를 불필요하게 변경하지 않는다.
- route 변경 후 `npm run lint`, `npm exec --no -- tsc --noEmit`, `npm run build`,
  `git diff --check`와 직접 URL·새로고침·history 검증을 수행한다.
