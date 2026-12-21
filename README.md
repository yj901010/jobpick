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

## 화면과 데이터

- `src/publicJobs.ts`와 `src/privateJobs.ts`는 2026년 12월 21일에 확인한 공공 부문 6건, 민간 4건의 공고입니다. 전남대학교 국가공무원과 국립공주대 산학협력단도 공공 부문에 포함했습니다.
- 공고를 누르면 조건과 원문, 일정과 시험, 제출 서류와 준비 목록을 볼 수 있습니다. 공식 자료와 참고 자료 링크는 각 공고의 요약 아래에 있습니다. 자격과 전형은 지원 전 최신 원문을 우선하세요.
- 마감 임박은 한국 시간 기준 D-Day부터 D-3까지입니다. 모집 예정 공고도 표시합니다. 상시채용은 날짜가 있는 직무 뒤에 표시합니다.
- 관심, 지원, 준비 항목, 메모, 직접 추가한 공고는 현재 사이트의 localStorage에 `jobpick.v1` 키로 저장됩니다. 브라우저 또는 사이트 주소가 달라지면 공유되지 않습니다. 사이트 데이터 삭제 시 기록이 없어집니다. 지원 완료는 기록 기능이며 서류를 제출하지 않습니다.
- 이 버전은 정적 예시 공고를 사용합니다. 로그인, Supabase 연결, 공고 자동 수집과 AI 분석은 구현되지 않았습니다.

## 코드

- `src/model.ts`에서 직무 타입, 정렬, 필터, 날짜를 관리합니다.
- `src/main.tsx`에서 보드와 브라우저 저장을, `src/ui.tsx`에서 카드와 공통 UI를 다룹니다.
- `src/detail.tsx`는 상세 탭과 할 일, `src/forms.tsx`는 수동 등록과 필터를 담당합니다.
- 출처별 원문 ID와 직무 식별자를 유지하면 공고가 수정되어도 지원 기록을 보존할 수 있습니다. 준비 항목은 현재 문구로 구분하므로 문구를 바꾸면 체크 상태가 초기화될 수 있습니다.

## 시각 자료

Pretendard Variable의 사용 조건은 `public/Pretendard-LICENSE.txt`에 있습니다. 카드에는 기관을 구별하는 Lucide 아이콘이나 이니셜을 사용했습니다. 표지 일러스트는 내장 ImageGen으로 제작했고 파일은 `public/calendar.png`에 있습니다.

<details><summary>달력 일러스트 생성 프롬프트</summary>

Use case: stylized-concept. An original high-end 3D cutout illustration for a Korean job application dashboard. Very wide landscape 2.4:1 composition on a completely transparent background, no lettering. A charming isometric, slightly tilted desktop flip calendar made of softly rounded white ceramic-plastic pages with a vivid deep turquoise/teal top and a thick teal kickstand, three chunky shiny silver binder rings, a neat grid of small soft pale blue-gray squares instead of numbers, one mint square. In front of its lower right corner, overlapping, a raised circular vibrant jade-green medallion with a chunky white checkmark. To the far left, a smaller flying folded white paper airplane with light blue shaded edges and an arcing looped, thin, teal dashed flight path that curves towards the calendar. To the right, floating golden yellow four-point star and two small teal sparkles, tiny mint translucent bead. Fun but restrained, bold silhouettes, tactile matte clay and softly gleaming clear acrylic, subtle ambient occlusion, professional Korean fintech 3D illustration, crisp edges, soft studio light from upper left. The calendar occupies almost full height in the center of the image. All objects fully visible with a little padding and no cropping. All items are a single coherent scene. Very subtle contact shadow. Transparent, absolutely no background or backdrop panel. No words, no letters, no numbers, no typography, no logos, no people, no UI.

</details>
