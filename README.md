# APARTMENT-10

### 브루클린 아파트로 당신을 초대합니다.

**친구의 취향을 찾아 떠나는 선물 여행**

[![Next.js](https://img.shields.io/badge/Next.js-16.5.3-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.1-61DAFB?logo=react&logoColor=111111)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?logo=postgresql&logoColor=white)](https://supabase.com/)
[![GenRank](https://img.shields.io/badge/Data-GenRank-805037)](https://www.genrank.com/)

GenRank 개발 트랙 출품 프로젝트입니다. 친구와 비슷한 취향의 주민을 탐색하고,
방 안의 아이템에서 선물 아이디어를 발견한 뒤 GenRank 기반 브랜드 추천과 다른
방문자들의 평가를 참고할 수 있습니다.

**실서비스**: [https://apartment-10.vercel.app/](https://apartment-10.vercel.app/)

## 문제 정의와 해결 방안

선물을 고르는 일은 받는 사람의 취향을 이해하는 것에서 시작합니다. APARTMENT-10은
친구의 취향에 맞는 선물 아이디어를 발굴하고, 추천 브랜드를 비교하며, AI 추천을 신뢰할
근거를 확인할 수 있도록 아파트 탐색 경험과 GenRank 데이터를 연결합니다.

| 문제 | 해결 방안 |
| --- | --- |
| 친구에게 어떤 선물을 줄지 모르겠다 | 5개 질문으로 취향이 비슷한 주민을 매칭하고 방·아이템을 탐색 |
| 어떤 브랜드를 선택해야 할지 모르겠다 | 최근 4주 AI 언급 기반 자체 집계 TOP 3 비교 |
| 원하는 제품이나 카테고리가 아이템 목록에 없다 | 방에서 자유검색을 이용해 GenRank 검색 결과로 이동 |
| AI 추천을 어떻게 판단할지 모르겠다 | 추천 근거·원본 질문·출처·측정 기간과 방문자 평가 제공 |

## 주요 기능

| 기능 | 설명 |
| --- | --- |
| 선물 취향 테스트 | 5개 질문으로 친구와 유사한 주민 유형을 가중치로 매칭 |
| 아파트 탐색 | 10명의 주민과 10개 층을 자유롭게 탐색 |
| 선물 아이디어 | 층별 6개, 총 60개 아이템과 GenRank 질문 연결 |
| AI 브랜드 추천 | 최근 4주 AI 언급을 `entity_id`별로 합산한 TOP 3 제공 |
| 자유검색 | 제품·서비스·카테고리를 입력해 허용된 GenRank 검색 페이지를 새 탭에서 확인 |
| 추천 근거 | AI 응답, 원본 질문, 인용 출처, 측정 기간과 관련 링크 확인 |
| 사용자 평가 | 회원가입 없이 추천·비추천·취소 및 누적 평가 참여 |
| 내 취향 | 관심 있는 추천 브랜드를 브라우저에 저장 |
| 공유 | 층·아이템별 독립 URL로 특정 추천 화면 접근 |
| 반응형 UI | PC와 모바일 세로·가로 화면 지원 |

## 서비스 이용 흐름

```mermaid
flowchart TD
  Start[APARTMENT-10 메인]
  Test[선물 취향 테스트]
  Match[주민 매칭 결과]
  Direct[아파트 직접 탐색]
  Room[주민의 방]
  Item[아이템 선택]
  Recommend[브랜드 추천 TOP 3]
  Search[자유검색 입력]
  GenSearch[GenRank 검색 결과]
  Evidence[추천 근거·원본 질문·출처]
  Vote[추천·비추천 평가]
  Save[내 취향 저장]
  Share[아이템 독립 URL 공유]

  Start --> Test --> Match --> Room
  Start --> Direct --> Room
  Room --> Item --> Recommend
  Room --> Search --> GenSearch
  Recommend --> Evidence
  Recommend --> Vote
  Recommend --> Save
  Recommend --> Share
```

## AI 활용 원칙

- **취향 중심의 선물 탐색**: 친구와 닮은 주민의 생활 맥락에서 선물 아이디어를 발견합니다.
- **근거 기반 AI 추천**: GenRank 원본 질문, 응답, 인용 출처와 측정 기간을 함께 제공합니다.
- **사용자 판단 존중**: AI 추천과 방문자의 추천·비추천 평가는 서로 다른 정보로 분리합니다.
- **지속적인 데이터 관리**: 신규 측정 주차를 검증해 갱신하고 순위가 바뀌어도 누적 평가를 보존합니다.
- **효율적인 AI 데이터 활용**: 사용자는 저장된 published 데이터를 조회하고, 자동 갱신 작업만 GenRank API를 호출합니다.

최근 4주 `cells_4w`의 언급 수를 `entity_id`별로 합산한 TOP 3은 APARTMENT-10의 자체 집계이며,
GenRank 공식 종합 순위와 구분하여 표시합니다.

## 기술 스택

| 영역 | 사용 기술 |
| --- | --- |
| 프론트엔드 | Next.js 16.5.3, React 19.3.1, TypeScript, CSS Modules |
| 서버 | Next.js App Router, Server Components, Route Handlers, `pg` |
| 데이터베이스 | PostgreSQL, Supabase `apartment_data` schema |
| AI 데이터 | GenRank API v2 |
| 자동 갱신 | GitHub Actions, Node.js sync script |
| 배포 구성 | Vercel, Supabase |
| 사용자 저장 | LocalStorage, HMAC 서명 익명 쿠키 |

## 시스템 아키텍처

```mermaid
flowchart LR
  G[GenRank API v2] --> S[자동 갱신 스크립트]
  S --> V[응답·주차·질문·TOP 3 검증]
  V --> P[(PostgreSQL<br/>published 추천 데이터)]
  P --> N[Next.js]
  N --> U[사용자 화면]
  U --> A[/api/votes]
  A --> E[(item_votes<br/>item_entity_votes)]
  U --> L[(LocalStorage<br/>보관함·탐방 기록)]
```

사용자 화면은 DB에 저장된 추천 데이터를 조회하고 GenRank API를 직접 호출하지 않습니다.
사용자 평가는 별도 Route Handler와 투표 연결을 통해 처리하며, 자동 갱신 연결과 분리합니다.

## 화면 갤러리

![APARTMENT-10 대표 이미지](./apartment-10/public/assets/og/apartment-10-og.png)

## 데모와 시연 영상

- **서비스 데모**: [APARTMENT-10](https://apartment-10.vercel.app/)
- **시연 영상**: 제작 후 링크를 추가할 예정입니다.

## 배포 상태

현재 Production 서비스는 `d5199d0` 기준으로 Vercel에 배포되어 있습니다.
익명 누적 평가, 추천·비추천 변경 및 취소, 아이템별 독립 URL, 자유검색과 PC·모바일
반응형 UI를 실제 서비스에서 사용할 수 있습니다. GenRank 자동 갱신 코드는 준비되어
있지만, GitHub Actions Secrets와 `GENRANK_SYNC_ENABLED=true` 설정 및 main 브랜치 최초 수동 실행은 완료되었습니다. 해당 실행은 `sync_skipped: no new completed week`로 종료되어 신규 주차 전체 수집과 published 전환은 아직 검증되지 않았습니다. 매일 오전 9시 KST 예약 실행은 활성화되어 있으나 최초 예약 실행의 성공 여부는 아직 확인 전입니다.

## 관련 문서

- [개발·실행 가이드](./apartment-10/README.md)
- [시스템 아키텍처](./apartment-10/ARCHITECTURE.md)
- [UX 설계 기준](./apartment-10/UX_GUIDELINES.md)
- [프로젝트 개발 지침](./AGENTS.md)

## 개발자

**이수민 · 개인 프로젝트**

서비스 기획, UX/UI 설계, GenRank AI 추천 데이터 활용, 프론트엔드·서버 개발,
데이터베이스 및 운영 구조 설계를 담당했습니다.
