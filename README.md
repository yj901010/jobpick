# Jobpick

한국의 공공 부문 IT와 민간 개발 직무를 모아 보는 개인용 React 프론트입니다. 데스크톱과 모바일에 맞춰 배치가 바뀝니다.

## 실행

Node.js 24 환경에서 아래 순서로 실행하세요.

```sh
npm ci
npm run dev
```

Windows PowerShell에서 스크립트 실행이 차단되면 `npm.cmd ci`와 `npm.cmd run dev`를 사용하세요.

테스트는 `npm test`로 실행합니다. `npm run build`로 배포용 정적 파일을 생성합니다. 로컬에서 빌드 결과를 열려면 `npm run preview`를 사용하세요. `dist` 전체를 정적 호스팅할 수 있습니다.

## Supabase 공고 연결

개발 서버를 시작하기 전에 프로젝트 루트의 `.env.example`을 `.env.local`로 복사해 다음 두 값을 입력합니다. 새로 설정했다면 개발 서버를 다시 시작하세요.

| 환경 변수 | 값 |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase 프로젝트 URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | 브라우저용 `sb_publishable_` 키 |

정적 호스팅에서는 빌드 환경에 같은 두 변수를 설정합니다. Vite는 두 값을 브라우저에 전달합니다. `service_role`, 비밀 키, DB 비밀번호는 넣지 마세요. `.env.local`은 Git에서 제외합니다.

### 새 DB에서 시작하기

1. Supabase SQL Editor에서 `supabase/migrations/`의 SQL 파일을 파일명 순서대로 실행합니다. 이미 적용한 파일은 건너뜁니다.
2. 예시 공고가 필요하면 로컬에서 `node supabase/seed.mjs`를 실행하고 출력된 SQL을 SQL Editor에서 실행합니다. 이 스크립트는 새 원문만 추가하며 기존 원문은 수정하지 않습니다.
3. 앱을 열어 하단에 목록을 불러온 시각이 표시되는지 확인하세요. 환경 변수를 모두 비워 두면 DB 요청 없이 예시 공고를 보여줍니다.

### 공고 관리

- `jobpick.postings`는 출처와 원문 ID로 구분합니다. 공개할 원문에만 `published = true`를 설정합니다.
- `jobpick.positions`에는 직무마다 고정 ID를 부여합니다. 접수 시각은 한국 시간이며, 마감 시각이 확인되지 않으면 `closes_at`을 비워 둡니다.
- `jobpick.analyses`에 직무별 전형 일정, 시험, 제출 서류, 준비 항목과 근거를 저장합니다. 일정은 `[날짜, 설명]`, 출처는 `[이름, URL]` 쌍의 배열입니다. 원문을 정정할 때는 직무 ID를 유지하고 모든 관련 직무에 새 분석을 넣은 뒤 원문의 `revision`을 올립니다. 한 트랜잭션으로 처리하세요.
- 앱은 `public.jobpick_jobs` 뷰에서 공개한 원문의 현재 버전만 조회합니다. 로그인 없이 읽을 수 있으니 개인정보는 넣지 마세요. 익명 사용자는 공고를 수정할 수 없습니다. 기존 원문을 내릴 때는 `published = false`로 바꿉니다.

### 자동 수집 결과 등록

웹 앱은 읽기 전용입니다. 클라우드 예약 작업은 공식 채용 공고를 확인한 뒤 별도로 연결된 Supabase에서 `select jobpick.ingest(공고_jsonb)`를 실행합니다. DB 변경 파일을 적용하는 것만으로 클라우드 예약이 생성되지는 않습니다. 개인 검색 조건과 계정 정보는 저장소에 넣지 않습니다.

- 원문당 `source`, `source_id`, `company`, `sector`, `original`, `url`과 모집 단위 전체를 담은 `positions` 배열을 전달합니다. 개별 직무에는 고정 ID, 근무 조건, 접수 기간, 분석과 근거를 포함합니다. 입력 형태는 `supabase/check_ingest.sql`에서 확인할 수 있습니다.
- 같은 원문 키를 다시 보내면 `exists`를 반환합니다. 확인된 정정만 `expected_revision`에 현재 정수 버전을 지정해 등록합니다. 기존 직무가 빠지거나 버전이 맞지 않으면 전체 변경이 취소됩니다.
- 등록 결과는 `public.jobpick_jobs`에서 직무 ID로 다시 확인합니다. 브라우저 계정에는 함수 실행 권한을 부여하지 않습니다.
- 테스트할 때는 `supabase/check_ingest.sql`을 첫 줄부터 마지막 `rollback`까지 한 번에 실행합니다. 이 테스트는 임시 공고로 중복 방지, 잘못된 입력 차단, 두 직무의 버전 유지와 조회 권한을 검증합니다.

## Cloudflare Workers 배포

GitHub에서 이 앱이 있는 브랜치를 운영 브랜치로 선택합니다. Workers의 빌드 설정은 아래와 같습니다.

| 항목 | 값 |
| --- | --- |
| 프로젝트 이름 | `jobpick` |
| 루트 디렉터리 | 저장소 루트 |
| 빌드 명령 | `npm run build` |
| 배포 명령 | `npx wrangler deploy` |
| 미리보기 명령 | `npx wrangler preview` |

고급 설정의 **빌드 변수**에 위의 Supabase 환경 변수 두 개를 등록하세요. 런타임 변수만 설정하면 Vite 빌드에 반영되지 않습니다. 환경 변수를 변경했다면 다시 빌드하세요. 앱 하단에 목록을 불러온 시각이 표시되면 실제 DB를 조회한 상태입니다.

`wrangler.jsonc`에서 배포 대상을 `dist`로 지정합니다. 로컬에서 `npm run build` 후 `npx wrangler deploy --dry-run`으로 게시 없이 구성을 검사할 수 있습니다. 운영 주소와 미리보기 주소의 개인 기록은 각각 해당 사이트의 브라우저 저장소에 남습니다.

## 화면과 데이터

- `src/publicJobs.ts`와 `src/privateJobs.ts`는 2026년 12월 21일에 확인한 공공 부문 6건, 민간 4건의 공고입니다. 전남대학교 국가공무원과 국립공주대 산학협력단도 공공 부문에 포함했습니다.
- 공고를 누르면 조건과 원문, 일정과 시험, 제출 서류와 준비 목록을 볼 수 있습니다. 공식 자료와 참고 자료 링크는 각 공고의 요약 아래에 있습니다. 자격과 전형은 지원 전 최신 원문을 우선하세요.
- 마감 임박은 한국 시간 기준 D-Day부터 D-3까지입니다. 모집 예정 공고도 표시합니다. 상시채용은 날짜가 있는 직무 뒤에 표시합니다.
- 관심, 지원, 준비 항목, 메모, 직접 추가한 공고는 현재 사이트의 localStorage에 `jobpick.v1` 키로 저장됩니다. 브라우저 또는 사이트 주소가 달라지면 공유되지 않습니다. 사이트 데이터 삭제 시 기록이 없어집니다. 지원 완료는 기록 기능이며 서류를 제출하지 않습니다.
- 공고는 앱을 열거나 하단에서 새로고침할 때 가져옵니다. 마지막 조회 후 5분이 지나 창에 다시 포커스하면 목록을 갱신합니다. 네트워크 오류 시에는 마지막 조회 결과 또는 예시 공고를 안내와 함께 표시합니다. 정상 응답이 빈 목록이면 그대로 표시합니다.
- 새 공고와 정정 내용은 DB에서 다시 읽어 표시합니다. 공고가 바뀔 때마다 앱을 다시 배포할 필요가 없습니다.

## 코드

- `src/model.ts`에서 직무 타입, 정렬, 필터, 날짜를 관리합니다.
- `src/feed.ts`에서 공개 목록을 조회하고 `src/catalog.ts`에서 응답을 검증합니다. `src/useCatalog.ts`는 갱신과 로컬 캐시를 담당합니다.
- `src/main.tsx`에서 보드와 브라우저 저장을, `src/ui.tsx`에서 카드와 공통 UI를 다룹니다.
- `src/detail.tsx`는 상세 탭과 할 일, `src/forms.tsx`는 수동 등록과 필터를 담당합니다.
- 출처별 원문 ID와 직무 식별자를 유지하면 공고가 수정되어도 지원 기록을 보존할 수 있습니다. 준비 항목은 현재 문구로 구분하므로 문구를 바꾸면 체크 상태가 초기화될 수 있습니다.

## 시각 자료

Pretendard Variable의 사용 조건은 `public/Pretendard-LICENSE.txt`에 있습니다. 카드에는 기관을 구별하는 Lucide 아이콘이나 이니셜을 사용했습니다. 표지 일러스트는 내장 ImageGen으로 제작했고 파일은 `public/calendar.png`에 있습니다.

<details><summary>달력 일러스트 생성 프롬프트</summary>

Use case: stylized-concept. An original high-end 3D cutout illustration for a Korean job application dashboard. Very wide landscape 2.4:1 composition on a completely transparent background, no lettering. A charming isometric, slightly tilted desktop flip calendar made of softly rounded white ceramic-plastic pages with a vivid deep turquoise/teal top and a thick teal kickstand, three chunky shiny silver binder rings, a neat grid of small soft pale blue-gray squares instead of numbers, one mint square. In front of its lower right corner, overlapping, a raised circular vibrant jade-green medallion with a chunky white checkmark. To the far left, a smaller flying folded white paper airplane with light blue shaded edges and an arcing looped, thin, teal dashed flight path that curves towards the calendar. To the right, floating golden yellow four-point star and two small teal sparkles, tiny mint translucent bead. Fun but restrained, bold silhouettes, tactile matte clay and softly gleaming clear acrylic, subtle ambient occlusion, professional Korean fintech 3D illustration, crisp edges, soft studio light from upper left. The calendar occupies almost full height in the center of the image. All objects fully visible with a little padding and no cropping. All items are a single coherent scene. Very subtle contact shadow. Transparent, absolutely no background or backdrop panel. No words, no letters, no numbers, no typography, no logos, no people, no UI.

</details>
