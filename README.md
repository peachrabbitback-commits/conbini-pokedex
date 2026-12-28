# Conbini-Dex · 편의점 신상 도감

일본 편의점 3사(7-ELEVEN · LAWSON · FamilyMart)의 **2026년 12월 22일 ~ 29일 신상품 24종**을
포켓몬 도감처럼 모으는 **신상 캐치 도감**입니다.

- 단독 정적 사이트 (HTML/CSS/JS + 로컬 이미지, 외부 CDN 없음)
- Pickle 미니앱 `편의점 신상 도감`으로도 배포되어 있습니다.
- GitHub Pages 배포용: 이 폴더(`work/conbini-dex/`)를 `bamkkul/conbini-dex` 저장소 루트에 그대로 올리면 됩니다.

## 주요 기능

- **도감 달성률**: 잡은 신상 N / 24종(%), 진행 바, 편의점별 카운터(7-ELEVEN 7 · LAWSON 10 · FamilyMart 7)
- **필터·정렬 (가로 스크롤 없음)**
  - 편의점 4버튼: 전체 / 7-ELEVEN / LAWSON / FamilyMart
  - 상태: 전체 / 미발견 / 캐치 완료
  - 종류 칩: 디저트 · 빵/베이커리 · 간식/초코 · 음료/주류 · 식사/도시락 · 핫푸드
  - 레어도 칩: UR / SR / R
  - 정렬: 번호순 / 최신순 / 레어도순 / 가격순
  - **실루엣 모드**: 미발견 상품을 어두운 실루엣 + `???`로 가리는 도감 모드 (기본 OFF → 실제 구분이 쉬운 선명한 사진)
- **카드 그리드**: 모바일 2열 → 태블릿 3열 → 데스크톱 4열, 카드에서 바로 `잡았다!` 토글
- **상세 도감 모달**: 큰 사진, No., 일본어/한국어 이름, 발매일, 가격(엔 + 원 환산), 열량, 판매 지역, 종류, 규격, 일본어 원문 설명, 공식 페이지 링크
  - `잡았다! / 등록 해제`, 개인 별점(1~5) · 메모 자동 저장
  - `공식 사진 ↔ 내 인증샷` 전환
- **📷 신상 스캐너 (Scan-to-Catch)**
  - `<input type="file" accept="image/*" capture="environment">`로 촬영/선택 (Pickle WebView에서도 동작)
  - 촬영 → `신상 분석 중…` 연출 → 미발견 우선 목록에서 상품 선택 → `찾았다! GET!` 축하 화면
  - 내가 찍은 사진을 480px JPEG로 압축해 해당 도감 항목의 **내 인증샷**으로 저장
  - 상세 모달에서도 `📷 실물 인증샷으로 잡기` 가능
  - 자동 인식(AI)은 하지 않으며, 공식 사진을 보고 직접 고르는 방식임을 화면에 명시
- **Android 뒤로가기**: 모달 열기/닫기를 `history.pushState` / `popstate`와 동기화 → 뒤로가기로 모달을 닫음
- **저장**: `localStorage`에 항목별 키로 저장 (Pickle 미니앱에서는 미니앱 상태로 동기화)
  - `conbiniDex.caught.noXXX`, `conbiniDex.memo.noXXX`, `conbiniDex.photo.noXXX`, `conbiniDex.pref.rate`, `conbiniDex.pref.silhouette`
  - 설정에서 환율(기본 1엔 = 9.4원) 변경, 기록 초기화(2회 확인)
  - 사진 저장 용량 초과 시 `try/catch`로 도감 등록만 진행

## 파일 구성

```
index.html          메인 페이지
styles.css          스타일 (Modern White + Pokédex Crimson Red)
app.js              동작 (필터, 모달, 스캐너, history, localStorage)
data/dex-data.js    페이지가 읽는 데이터 (window.CONBINI_DEX_DATA)
data/dex.json       같은 데이터의 JSON 원본
images/no001.jpg … no024.jpg   공식 상품 이미지 (24장, 520~560px JPEG)
README.md
```

## 데이터 출처

2026-12-28 기준 각사 공식 홈페이지에서 확인한 신상품입니다.

- 7-ELEVEN 今週の新商品 — https://www.sej.co.jp/products/a/thisweek/ (스위트류 포함)
- LAWSON 新商品 — https://www.lawson.co.jp/recommend/new/
- FamilyMart 今週の新商品 — https://www.family.co.jp/goods/newgoods.html

상품 이미지는 각사 공식 상품 페이지의 이미지를 내려받아 리사이즈해 두었습니다.
가격·판매 지역·재고는 매장과 시점에 따라 달라질 수 있습니다.

| No. | 편의점 | 상품 | 발매 | 가격(세금 포함) | 종류 | 레어도 |
|---|---|---|---|---|---|---|
| 001 | LAWSON | 고디바 감수 초코바나나 찐빵 | 12-29 | ¥298 | 핫푸드 | UR |
| 002 | LAWSON | 쫀득 딸기크림 붕어빵 | 12-29 | ¥200 | 빵/베이커리 | SR |
| 003 | LAWSON | 바스크풍 치즈케이크 2개입 | 12-29 | ¥495 | 디저트 | SR |
| 004 | LAWSON | 컴퍼스박스 오차드하우스 하이볼 하베스트 브러시 | 12-29 | ¥660 | 음료/주류 | SR |
| 005 | LAWSON | 우치카페×고디바 쇼콜라 테린느 | 12-25 | ¥495 | 디저트 | UR |
| 006 | LAWSON | 우치카페×고디바 쇼콜라 오믈렛 | 12-25 | ¥410 | 디저트 | UR |
| 007 | LAWSON | 티롤초코 고디바 감수 나마초코 | 12-22 | ¥108 | 간식/초코 | UR |
| 008 | LAWSON | 블루본 고디바 감수 자가초코 프리미엄 | 12-22 | ¥498 | 간식/초코 | UR |
| 009 | LAWSON | 고디바 감수 쇼콜라 라떼 | 12-22 | ¥375 | 음료/주류 | UR |
| 010 | LAWSON | 나마초코 대복 | 12-22 | ¥288 | 디저트 | SR |
| 011 | 7-ELEVEN | 토마토 케첩 오므라이스 | 12-26 | ¥537 | 식사/도시락 | SR |
| 012 | 7-ELEVEN | 커다란 주먹밥 데리야끼 치킨 마요 | 12-22 | ¥289 | 식사/도시락 | R |
| 013 | 7-ELEVEN | 니가타산 코시히카리 주먹밥 혼즈와이게·연어알 | 12-22 | ¥321 | 식사/도시락 | SR |
| 014 | 7-ELEVEN | 버터 향 가득 새우 필라프 | 12-22 | ¥496 | 식사/도시락 | R |
| 015 | 7-ELEVEN | 듬뿍 휘핑크림 과일 샌드 | 12-26 | ¥518 | 디저트 | SR |
| 016 | 7-ELEVEN | 진한 커스터드 슈크림 | 12-27 | ¥192 | 디저트 | R |
| 017 | 7-ELEVEN | 녹아내리는 커스터드 에클레어 | 12-25 | ¥213 | 디저트 | R |
| 018 | FamilyMart | 대만 루러우 판 | 12-22 | ¥230 | 핫푸드 | SR |
| 019 | FamilyMart | 진한 쇼콜라 카눌레 | 12-22 | ¥285 | 디저트 | SR |
| 020 | FamilyMart | 롯데 와플콘 라이온커피 바닐라 마카다미아 | 12-22 | ¥388 | 디저트 | SR |
| 021 | FamilyMart | 크렘브륄레풍 퀴니아망 | 12-22 | ¥195 | 빵/베이커리 | R |
| 022 | FamilyMart | 두툼한 햄카츠 샌드 | 12-22 | ¥398 | 식사/도시락 | R |
| 023 | FamilyMart | 멜티키스 프로마주 프레즈 | 12-22 | ¥381 | 간식/초코 | SR |
| 024 | FamilyMart | 고기 가득 니쿠도후 | 12-22 | ¥498 | 식사/도시락 | R |

## GitHub Pages 배포 메모

```bash
gh repo create bamkkul/conbini-dex --public --description "일본 편의점 신상 캐치 도감 (Conbini-Dex)"
git clone https://github.com/bamkkul/conbini-dex
cp -r work/conbini-dex/. conbini-dex/
cd conbini-dex && git add -A && git commit -m "feat: Conbini-Dex v1" && git push
gh api -X POST repos/bamkkul/conbini-dex/pages -f 'source[branch]=main' -f 'source[path]=/'
```

배포 URL: `https://bamkkul.github.io/conbini-dex/`
