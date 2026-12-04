// SEL 센터 (상단 메뉴) — /sel/ 소개 · /sel/programs/ 프로그램 · /sel/growx/ Grow X SEL (SEL 칼럼은 /column/)
// 내용: 1027 입간판 4쪽(FOX SEL센터 · SEL 연구소 · 프로그램 소개 · Grow X SEL)과 원장님 메모(SEL 센터 페이지 수정안).
// 연구소 페이지와 같은 틀(ip-*)과 색(ip-id)을 쓴다.
import { sec, hero, toc, cta } from "./institute-pages.mjs";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const img = (r, f) => `${r}img/sel/${f}`;

// SEL 센터 검사 · 상담 (입간판 1쪽 S · E · L 순서)
export const SEL_TESTS = [
  { no: 1, en: "SEL Insight", ko: "종합심리검사", tags: ["웩슬러 지능검사 + JTCI 기질검사", "정서·행동 평가 + 결과상담"],
    desc: "개인의 인지적 강점과 특성, 기질, 정서·행동 특성을 종합적으로 평가하여 다각도로 이해할 수 있도록 돕는 종합심리평가 프로그램입니다.",
    rows: [["대상", "만 4세 0개월 ~ 16세 11개월"], ["소요 시간", "약 90~120분"], ["진행", "검사 → 결과 분석 → 결과 상담 → 맞춤형 성장 · 양육 지원"]] },
  { no: 2, en: "SEL Profile", ko: "인지·학습 프로파일", tags: ["웩슬러 지능검사 + 결과상담"],
    desc: "웩슬러 지능검사를 통해 전반적인 인지능력과 영역별 강점 및 특성을 파악하고, 이를 바탕으로 적합한 학습 방향을 안내합니다.",
    rows: [["유아용 K-WPPSI-IV", "만 4세 0개월 ~ 7세 7개월 · 약 60~90분"], ["아동용 K-WISC-V", "만 6세 0개월 ~ 16세 11개월 · 약 90~120분"], ["살펴보는 영역", "언어이해 · 시공간 · 유동추론 · 작업기억 · 처리속도"], ["진행", "검사 → 결과 분석 → 부모 상담 → 맞춤 지원 연계"]] },
  { no: 3, en: "SEL Harmony", ko: "부모·자녀 기질검사", tags: ["TCI 성인용 + JTCI 유아·아동용"],
    desc: "부모와 자녀의 기질 및 성격 특성을 함께 살펴보고 서로의 차이를 이해하여, 보다 건강한 부모-자녀 관계를 형성할 수 있도록 돕는 프로그램입니다.",
    rows: [["JTCI (아동·청소년)", "만 3세 ~ 18세 · 약 20~30분 · 양육자 보고식"], ["TCI (성인)", "만 18세 이상 · 약 20~30분 · 자기 보고식"], ["진행", "검사 → 결과 분석 → 결과 상담 → 양육 지원 가이드"]] },
  { no: 4, en: "SEL Together", ko: "부모양육상담", tags: ["자녀이해 및 양육 컨설팅"],
    desc: "자녀의 발달과 행동, 정서 및 관계에서 경험하는 다양한 고민을 함께 살펴보고, 부모가 자녀를 보다 깊이 이해하며 적절한 양육 방향을 찾아갈 수 있도록 돕는 부모상담 프로그램입니다.",
    rows: [["시간", "회기당 50분"]] },
  { no: 5, en: "SEL Grow", ko: "마음성장 프로그램", tags: ["아동심리상담"],
    desc: "개인의 정서적 어려움과 마음을 세심하게 살펴보고, 자신의 감정을 이해하고 표현하며 건강하게 조절할 수 있도록 돕는 마음성장 프로그램입니다.",
    rows: [["회기", "5회기 또는 10회기"], ["시간", "회기당 50분"]] },
];

const GROWX_KITS = [
  ["growx-calming-jar.jpg", "Calming Jar", "감정인식 + 자기조절", "감정을 알아차리고, 스스로 마음을 진정시키는 방법을 연습합니다."],
  ["growx-feeling-flowers.jpg", "Feeling Flowers", "감정이해 + 감정표현", "다양한 감정을 이해하고, 나의 마음을 표현합니다."],
  ["growx-magic-breath.jpg", "My Magic Breath", "호흡조절 + 마음안정", "천천히 호흡하며 마음을 안정시키고 감정을 조절합니다."],
  ["growx-we-tree.jpg", "The We Tree", "관계형성 + 공동체 의식", "서로의 생각과 감정을 나누며 다양성과 연결을 경험합니다."],
  ["growx-light.jpg", "The Light in My Life", "긍정정서 + 감사표현", "소중한 사람과 순간을 떠올리며 감사와 긍정의 마음을 발견합니다."],
  ["growx-neural-web.jpg", "The Neural Web", "뇌의 성장 이해 + 성장 마인드셋", "경험과 연습을 통해 성장하는 뇌를 이해하고 도전하는 태도를 기릅니다."],
];

const FOX_SEL = [
  ["나다움", "나를 하나의 기준으로 바라보는 나", "나의 감정과 생각, 강점을 이해합니다. 감정을 조절하고 스스로 대처하는 방법을 익힙니다."],
  ["너다움", "너를 만난 나, 다른 마음을 마주하는 방법", "다양한 상황을 생각하고 해결 방법을 찾아봅니다."],
  ["우리다움", "함께 해보는 우리, 더 좋은 방법을 찾아가는 연습", "공감과 협력을 통해 건강한 관계를 만들어 갑니다."],
];

// FOX SEL 역량: 나 · 너 · 우리 + English (원장님이 보내 주신 그림을 그대로 다시 그린 것)
const competencyMap = () => `<figure class="sel-cmap">
  <svg viewBox="0 0 640 400" role="img" aria-labelledby="cmap-t cmap-d">
    <title id="cmap-t">FOX SEL 역량</title>
    <desc id="cmap-d">나: 자기인식 · 자기관리, 너: 대인관계 · 사회적 인식, 우리: 책임 있는 의사결정, 그리고 English(글로벌 커뮤니케이션)</desc>
    <g class="cm-lines">
      <path d="M250 74 L250 214 L320 288 L390 214 L390 74"/><path d="M250 74 L390 214"/><path d="M390 74 L250 214"/>
    </g>
    <g class="cm-dots"><circle cx="250" cy="74" r="9"/><circle cx="390" cy="74" r="9"/><circle cx="250" cy="214" r="9"/><circle cx="390" cy="214" r="9"/><circle cx="320" cy="288" r="9"/></g>
    <g class="cm-who"><text x="282" y="146">나</text><text x="358" y="146">너</text><text x="320" y="232">우리</text></g>
    <g class="cm-pill">
      <rect x="66" y="50" width="160" height="48" rx="24"/><text x="146" y="81">자기인식</text>
      <rect x="66" y="190" width="160" height="48" rx="24"/><text x="146" y="221">자기관리</text>
      <rect x="414" y="50" width="160" height="48" rx="24"/><text x="494" y="81">대인관계</text>
      <rect x="414" y="190" width="160" height="48" rx="24"/><text x="494" y="221">사회적 인식</text>
      <rect x="210" y="318" width="220" height="48" rx="24"/><text x="320" y="349">책임 있는 의사결정</text>
    </g>
    <g class="cm-plus"><circle cx="452" cy="296" r="15"/><path d="M445 296h14M452 289v14"/><text x="476" y="292" class="cm-en">English</text><text x="476" y="314" class="cm-sub">(글로벌 커뮤니케이션)</text></g>
  </svg>
  <figcaption>우리 아이들의 행복한 성장과 미래를 위해 필요한 소프트 기술인<br class="br-lg"> <b>SEL(Social &amp; Emotional Learning, 사회정서학습)</b>을 프로그램에 적용하고 있습니다.</figcaption>
</figure>`;

// SEL 탐험지도: 입간판 4쪽을 넘겨 보는 슬라이드
const MAP = [["map-1.jpg", "FOX SEL센터 — 검사 · 상담 프로그램"], ["map-2.jpg", "SEL 연구소 — 마음을 배우고 관계를 연습하며 함께 성장하는 곳"], ["map-3.jpg", "FOX SEL 센터 프로그램 — SEL · 미술 프로그램"], ["map-4.jpg", "Grow X SEL — 대표 키트 프로그램과 인증 시스템"]];
const mapSlider = (r) => `<div class="sel-map" data-slider>
  <div class="sel-map-track" tabindex="0" aria-label="SEL 탐험지도 (옆으로 넘겨 보기)">
    ${MAP.map(([f, cap], i) => `<figure><a href="${img(r, f)}" target="_blank" rel="noopener" aria-label="${esc(cap)} 크게 보기"><img src="${img(r, f)}" alt="${esc(cap)}" loading="${i ? "lazy" : "eager"}" width="1100" height="1546"></a><figcaption><b>${i + 1} / ${MAP.length}</b> ${esc(cap)}</figcaption></figure>`).join("")}
  </div>
  <button type="button" class="sel-map-nav prev" aria-label="이전">‹</button><button type="button" class="sel-map-nav next" aria-label="다음">›</button>
  <div class="sel-map-dots">${MAP.map((_, i) => `<button type="button" aria-label="${i + 1}번째 보기"${i ? "" : ' aria-current="true"'}></button>`).join("")}</div>
</div>`;

const testCard = (r, t) => `<article class="sel-test" id="t-${t.en.toLowerCase().replace(/\s+/g, "-")}">
  <span class="sel-test-no">${t.no}</span>
  <h3><span lang="en">${t.en}</span><small>${t.ko}</small></h3>
  <div class="sel-test-tags">${t.tags.map((x) => `<span class="ip-tag">${esc(x)}</span>`).join("")}</div>
  <p>${esc(t.desc)}</p>
  <dl>${t.rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
  <a class="btn navy sm" href="#contact-inst">문의하기</a>
</article>`;

const kitCard = (r, [f, name, tag, desc]) => `<article class="sel-kit"><img src="${img(r, f)}" alt="${esc(name)} 키트" loading="lazy"><div><span class="ip-tag">${esc(tag)}</span><h3 lang="en">${esc(name)}</h3><p>${esc(desc)}</p></div></article>`;

const selCta = (r) => cta(r, "SEL 센터", "FOX SEL센터에서는", ["심리검사와 상담을 함께 제공합니다", "개인의 강점과 성장 가능성을 발견합니다", "부모와 함께하는 맞춤형 상담을 진행합니다", "정서 · 관계 · 학습을 함께 지원하는 통합 프로그램입니다"], "유아 ~ 청소년, 부모 · 검사와 상담은 예약제로 운영합니다");

export const SEL_PAGES = {
  // ── 소개 ──
  about: {
    file: "sel/index.html", key: "sel/about", title: "SEL 센터",
    description: "폭스러닝센터 SEL 센터는 아이들이 자신을 이해하고, 타인과 건강하게 관계 맺으며, 스스로 생각하고 행동하는 힘을 기르는 교육을 연구합니다. 심리검사 · 상담과 사회정서학습(SEL) 프로그램을 운영합니다.",
    image: "img/institutes/id.jpg",
    body: (r, { columns }) => `
${hero(`${r}img/institutes/id.jpg`, "SEL 센터 상담실", "FOX SEL CENTER", "SEL 센터", "자신을 이해하고, 건강하게 관계 맺고,<br>스스로 생각하고 행동하는 힘", "아이들이 자신을 이해하고, 타인과 건강하게 관계 맺으며, 스스로 생각하고 행동하는 힘을 기르는 교육을 연구합니다.")}
${toc([["what", "SEL 센터란"], ["competency", "FOX SEL 역량"], ["map", "SEL 탐험지도"], ["research", "연구 프로그램"], ...(columns ? [["column", "SEL 칼럼"]] : [])])}

${sec("01", "what", "SEL 센터란?", `
    <p class="ip-big sel-wide">FOX SEL 센터는 <b>심리평가와 상담</b>을 통해 아이의 건강한 마음 성장과 부모-자녀 관계를 지원하고, <b>사회정서학습(SEL) 프로그램</b>을 통해 아이들의 사회·정서적 역량을 키워갑니다.</p>
    <div class="sel-duo">
      <article><span class="ip-tag">연구 · 개발</span><h3>SEL 연구소</h3><p>아이들의 성장과 발달을 연구하고, 그 결과를 바탕으로 폭스러닝센터만의 교육 프로그램을 만듭니다.</p><a class="sel-link" href="${r}about/lab/sel/">SEL 연구소 보기 →</a></article>
      <span class="sel-duo-x" aria-hidden="true">+</span>
      <article><span class="ip-tag">검사 · 상담 · 현장</span><h3>SEL 센터</h3><p>검사와 상담, 마음성장 프로그램으로 아이 한 명 한 명을 깊이 이해하고, 교육 현장에서 변화를 확인합니다.</p><a class="sel-link" href="${r}sel/programs/">검사 · 상담 프로그램 보기 →</a></article>
    </div>
    <div class="ip-row sel-row">
      <div class="ip-text">
        <p>교육학 석·박사 과정에서 쌓은 전문 지식과 병원에서의 아동 발달평가, 학교 상담 경험을 바탕으로 <mark>SEL센터장이 검사부터 결과상담까지 직접</mark> 진행합니다.</p>
        <p>검사 결과는 SEL 연구소의 전문 연구원들과 함께 해석하고, 아이의 수업과 활동 계획으로 바로 이어집니다.</p>
      </div>
      <figure class="ip-photo"><img src="${r}img/facilities/12-l.jpg" alt="SEL 센터 검사 · 상담실" loading="lazy"></figure>
    </div>`)}

${sec("02", "competency", "FOX SEL 역량", `
    <p class="ip-intro">나를 이해하는 힘(나), 다른 사람을 이해하는 힘(너), 함께 좋은 선택을 하는 힘(우리)에 글로벌 커뮤니케이션 역량을 더했습니다.</p>
    ${competencyMap()}`, "ip-tint")}

${sec("03", "map", "SEL 탐험지도", `
    <p class="ip-intro">폭스러닝센터 입구의 <b>SEL 탐험지도</b>입니다. 옆으로 넘겨 SEL 센터, SEL 연구소, 프로그램, Grow X SEL을 차례로 둘러보세요. 그림을 누르면 크게 볼 수 있습니다.</p>
    ${mapSlider(r)}`)}

${sec("04", "research", "연구 프로그램", `
    <p class="ip-intro">아이들의 성장을 위한 SEL 프로그램 교육 키트를 <b>지속적으로 개발</b>하고 있습니다.</p>
    <div class="sel-two">
      <article class="sel-prog">
        <div class="sel-prog-pics sel-pics-6">${GROWX_KITS.map(([f, n]) => `<img src="${img(r, f)}" alt="${esc(n)} 키트" loading="lazy">`).join("")}</div>
        <span class="ip-tag">공동 개발 키트</span>
        <h3>Grow X SEL</h3>
        <p>San Francisco State University 심리학 연구진과 FOX Connect가 공동 개발한 연구 기반 사회정서학습(SEL) 플랫폼과 키트입니다. 만들기와 놀이, 감정 나누기 활동으로 구성됩니다.</p>
        <a class="sel-link" href="${r}sel/growx/">Grow X 키트 6가지 보기 →</a>
      </article>
      <article class="sel-prog">
        <div class="sel-prog-pics">${["kit-castle.jpg", "kit-frames.jpg"].map((f) => `<img src="${img(r, f)}" alt="FOX SEL 자체 개발 키트로 만든 작품" loading="lazy">`).join("")}</div>
        <span class="ip-tag">자체 개발 키트</span>
        <h3>FOX SEL</h3>
        <p>SEL 연구소가 직접 개발한 활동 키트로 <b>나다움 · 너다움 · 우리다움</b>을 차례로 경험합니다. 사회정서학습에 글로벌 커뮤니케이션 역량을 더해 프로그램을 체계화했습니다.</p>
        <a class="sel-link" href="${r}sel/programs/#lab">FOX SEL 프로그램 보기 →</a>
      </article>
    </div>`, "ip-tint")}

${columns ? sec("05", "column", "SEL 칼럼", `
    <p class="ip-intro">SEL센터장이 전하는 발달 · 검사 · 양육 이야기</p>
    <div class="col-grid">${columns}</div>
    <div class="more"><a class="btn ghost" href="${r}column/">칼럼 더 보기 →</a></div>`) : ""}

${selCta(r)}`,
  },

  // ── 프로그램 ──
  programs: {
    file: "sel/programs/index.html", key: "sel/programs", title: "SEL 센터 프로그램",
    description: "SEL Insight 종합심리검사, SEL Profile 인지·학습 프로파일, SEL Harmony 부모·자녀 기질검사, SEL Together 부모양육상담, SEL Grow 마음성장 프로그램과 SEL 연구소의 Grow X · FOX SEL · 미술 프로그램을 소개합니다.",
    image: "img/sel/map-3.jpg",
    body: (r) => `
${hero(`${r}img/facilities/12-l.jpg`, "SEL 센터 검사 · 상담실", "FOX SEL CENTER · PROGRAMS", "프로그램", "아이와 가정에 맞는<br>프로그램을 골라 보세요", "심리평가와 상담을 통해 아이의 건강한 마음 성장과 부모-자녀 관계를 지원하고, 사회정서학습(SEL) 프로그램을 통해 아이들의 사회·정서적 역량을 키워갑니다.")}
${toc([["center", "검사 · 상담"], ["flow", "진행 과정"], ["lab", "SEL 연구소 프로그램"], ["art", "미술 프로그램"]])}

${sec("01", "center", "SEL 센터 · 검사와 상담", `
    <ol class="sel-sel" aria-label="S · E · L 단계">
      <li><b lang="en">S</b><span><i lang="en">Social</i> 우리 아이를 이해하는 첫걸음</span></li>
      <li><b lang="en">E</b><span><i lang="en">Emotional</i> 서로를 이해하고 마음을 연결해요</span></li>
      <li><b lang="en">L</b><span><i lang="en">Learning</i> 마음이 자라나면 가능성이 커집니다</span></li>
    </ol>
    <div class="sel-tests">${SEL_TESTS.map((t) => testCard(r, t)).join("\n      ")}</div>`, "ip-tint")}

${sec("02", "flow", "검사는 이렇게 진행됩니다", `
    <ol class="ip-flow"><li><b>검사 실시</b><span>아이에게 맞는 검사를 정해 진행합니다</span></li><li><b>결과 분석</b><span>점수와 함께 검사 중 관찰된 모습도 살펴봅니다</span></li><li><b>결과 상담</b><span>부모님과 결과를 직접 나눕니다</span></li><li><b>맞춤 지원</b><span>양육 가이드와 SEL 프로그램 · 수업으로 연결합니다</span></li></ol>`)}

${sec("03", "lab", "SEL 연구소 프로그램", `
    <p class="ip-intro">아이들의 성장을 위한 SEL 프로그램 교육 키트를 <b>지속적으로 개발</b>하고 있습니다.</p>
    <div class="sel-two">
      <article class="sel-prog">
        <div class="sel-prog-pics sel-pics-6">${GROWX_KITS.map(([f, n]) => `<img src="${img(r, f)}" alt="${esc(n)} 키트" loading="lazy">`).join("")}</div>
        <span class="ip-tag">Grow X 프로그램</span>
        <h3>Grow X SEL</h3>
        <p>San Francisco State University 심리학 연구진과 FOX Connect가 공동 개발한 연구 기반 사회정서학습(SEL) 플랫폼입니다. 각 키트는 만들기와 놀이, 감정 나누기 활동으로 구성되며 <b>회기당 90분</b> 동안 진행됩니다.</p>
        <a class="sel-link" href="${r}sel/growx/">Grow X 키트 6가지 보기 →</a>
      </article>
      <article class="sel-prog">
        <div class="sel-prog-pics">${["kit-castle.jpg", "kit-frames.jpg"].map((f) => `<img src="${img(r, f)}" alt="실제 SEL 연구소 활동 자료" loading="lazy">`).join("")}</div>
        <span class="ip-tag">FOX SEL 프로그램 · 자체 개발 키트</span>
        <h3>나다움 · 너다움 · 우리다움</h3>
        <ol class="sel-dawm">${FOX_SEL.map(([a, b, c]) => `<li><b>${a}</b><i>${b}</i><span>${c}</span></li>`).join("")}</ol>
        <p class="sel-note">사회정서학습에 글로벌 커뮤니케이션 역량을 더해 프로그램을 더욱 체계화하였습니다.</p>
      </article>
    </div>
    <p class="sel-more-link"><a class="sel-link" href="${r}about/lab/sel/">SEL 연구소의 수업과 활동 더 보기 →</a></p>`, "ip-tint")}

${sec("04", "art", "미술 프로그램", `
    <div class="ip-row">
      <div class="ip-text">
        <ul class="sel-art">
          <li><b>창의적 표현</b><span>생각과 감정을 다양한 방법으로 표현합니다.</span></li>
          <li><b>상상과 창작</b><span>상상력을 발휘하여 자신만의 작품을 만들어 봅니다.</span></li>
          <li><b>감각적 경험</b><span>다양한 재료와 매체를 탐색하며 경험합니다.</span></li>
          <li><b>성취와 자신감</b><span>작품을 완성하여 성취감과 자신감을 키웁니다.</span></li>
        </ul>
        <p class="sel-quote"><b>단단한 나, 유연한 너, 약속하는 우리</b>각 연구소의 다양한 도구들을 활용해 아이들이 사회정서학습을 경험하고 있습니다.</p>
      </div>
      <div class="sel-art-pics"><img src="${img(r, "act-1.jpg")}" alt="SEL 미술 프로그램 활동" loading="lazy"><img src="${img(r, "act-2.jpg")}" alt="태블릿으로 그림을 그리는 활동" loading="lazy"></div>
    </div>
    <p class="sel-banner">매월 다른 주제와 활동으로 SEL을 새롭게 경험합니다.</p>`)}

${selCta(r)}`,
  },

  // ── Grow X SEL ──
  growx: {
    file: "sel/growx/index.html", key: "sel/growx", title: "Grow X SEL",
    description: "Grow X SEL은 San Francisco State University 심리학 연구진과 FOX Connect가 공동 개발한 연구 기반 사회정서학습(SEL) 플랫폼입니다. 대표 키트 6가지와 인증 시스템을 소개합니다.",
    image: "img/sel/map-4.jpg",
    body: (r) => `
${hero(`${r}img/leaflet/sel/hero.jpg`, "SEL 활동을 하는 아이들", "GROW X SEL", "Grow X SEL", "연구 기반<br>사회정서학습(SEL) 플랫폼", "San Francisco State University 심리학 연구진과 FOX Connect가 공동 개발했습니다.")}
${toc([["about", "Grow X 란?"], ["kits", "대표 키트"], ["cert", "인증 시스템"]])}

${sec("01", "about", "Grow X 란?", `
    <div class="ip-row">
      <div class="ip-text">
        <p class="ip-big">Grow X SEL은 <b>San Francisco State University 심리학 연구진</b>과 FOX Connect가 공동 개발한 연구 기반 사회정서학습(SEL) 플랫폼입니다.</p>
        <p>감정 체크, 자기 성찰, 맞춤형 SEL 활동을 통해 자신의 감정을 이해하고 건강하게 표현하며, 스스로 마음을 조절하고 다른 사람과 긍정적인 관계를 형성할 수 있도록 지원합니다.</p>
        <a class="sel-link" href="https://www.growxeducation.com/sel" target="_blank" rel="noopener">Grow X Education 사이트 ↗</a>
      </div>
      <figure class="ip-photo ip-screens"><img src="${r}img/leaflet/sel/growx-app.jpg" alt="Grow X 감정 체크 화면" loading="lazy"><img src="${r}img/leaflet/sel/report.jpg" alt="Grow X 성장 리포트 화면" loading="lazy"></figure>
    </div>`)}

${sec("02", "kits", "Grow X 대표 키트 프로그램", `
    <p class="ip-intro">다양한 사회정서 주제에 맞춘 새로운 SEL 키트를 지속적으로 개발하고 있습니다. 각 키트는 만들기와 놀이, 감정 나누기 활동으로 구성되며 <b>회기당 90분</b> 동안 진행됩니다.</p>
    <div class="sel-kits">${GROWX_KITS.map((k) => kitCard(r, k)).join("")}</div>
    <p class="sel-banner">Grow X의 배움은 계속 확장됩니다. 건강한 마음 성장을 위한 새로운 SEL 키트가 다양한 주제로 계속 추가됩니다.</p>`, "ip-tint")}

${sec("03", "cert", "Grow X SEL 인증 시스템", `
    <div class="sel-cert">
      <ul>${[["FERPA", "Family Educational Rights and Privacy Act"], ["CSPC", "California Student Privacy Certified"], ["COPPA", "Children's Online Privacy Protection Act"]].map(([a, b]) => `<li><b>${a}</b><span lang="en">${b}</span></li>`).join("")}</ul>
      <p>미국 <b>iKeepSafe</b>의 FERPA · CSPC · COPPA 인증 기반의 학생 교육 기록 및 개인정보 보호 기준을 충족한 안전한 SEL 플랫폼입니다.</p>
    </div>`)}

${selCta(r)}`,
  },
};
