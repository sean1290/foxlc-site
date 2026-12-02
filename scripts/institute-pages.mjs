// 연구소 전용 페이지 (/about/lab/<id>/) — 리플렛 내용을 웹에서 읽기 좋은 순서로 다시 배치
// 모든 연구소가 같은 순서: 01 왜 · 02 자라는 힘 · 03 수업 방식 · 04 프로그램 · 05 활동 모습 · 06 특별한 점 · 상담 안내
// 아직 SEL 연구소만 있다 (시안). 확정되면 AI · 수리 · 언어 · 미술 · 튼튼을 같은 틀로 추가한다.

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const sec = (no, id, title, inner, cls = "") => `
<section class="ip-sec ${cls}" id="${id}" aria-labelledby="${id}-t">
  <div class="wrap">
    <header class="ip-sh"><span class="ip-no">${no}</span><h2 id="${id}-t">${title}</h2></header>
    ${inner}
  </div>
</section>`;


// 배너 사진 초점 [넓은 화면, 휴대폰] — 머리가 잘리지 않도록 사진마다 지정
const HERO_POS = {
  "leaflet/sel/hero.jpg": ["50% 18%", "38% 50%"],
  "leaflet/ai/hero.jpg": ["50% 12%", "38% 50%"],
  "leaflet/math/hero.jpg": ["50% 12%", "55% 50%"],
  "leaflet/english/hero.jpg": ["50% 20%", "70% 50%"],
  "institutes/id.jpg": ["50% 40%", "30% 50%"],
  "institutes/art.jpg": ["50% 0%", "60% 50%"],
  "institutes/health.jpg": ["50% 25%", "45% 50%"],
};
const heroPos = (img) => { const k = Object.keys(HERO_POS).find((x) => img.endsWith(x)); return k ? ` style="--pos:${HERO_POS[k][0]};--pos-m:${HERO_POS[k][1]}"` : ""; };
const hero = (img, alt, kicker, title, lead, sub) => `
<section class="ip-hero">
  <img class="ip-hero-img" src="${img}" alt="${alt}" fetchpriority="high"${heroPos(img)}>
  <div class="ip-hero-in wrap">
    <span class="ip-kicker">${kicker}</span>
    <h1>${title}</h1>
    <p class="ip-lead">${lead}</p>
    <p class="ip-sub">${sub}</p>
  </div>
</section>`;
const toc = (items, id) => `<nav class="ip-toc" aria-label="이 페이지 목차"><div class="wrap">
  ${items.map(([h, t]) => `<a href="#${h}">${t}</a>`).join("")}<a href="#contact-inst" class="ip-toc-cta">상담 문의</a>
</div></nav>`;
const powers = (list) => `<ul class="ip-powers">${list.map(([img, b, t]) => `<li>${img ? `<img src="${img}" alt="">` : ""}<b>${b}</b><span>${t}</span></li>`).join("")}</ul>`;
const strip = (list) => `<div class="ip-strip" tabindex="0" aria-label="활동 사진 (옆으로 넘겨 보기)">${list.map(([src, cap]) => `<figure><img src="${src}" alt="${esc(cap || "활동 사진")}" loading="lazy">${cap ? `<figcaption>${esc(cap)}</figcaption>` : ""}</figure>`).join("")}</div>
    <p class="ip-hint">마우스를 올리면 잠시 멈춰요</p>`;
const cta = (r, name, title, items, target) => `
<section class="ip-cta" id="contact-inst"><div class="wrap">
  <div class="ip-cta-text">
    <h2>${title}</h2>
    <ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
  </div>
  <div class="ip-cta-box">
    <p><b>${name} 상담</b>${target}</p>
    <a class="btn mint" href="tel:14332700">전화 1433-2700</a>
    <a class="btn line-w" href="${r}#contact">문의 남기기</a>
    <small>카카오톡 FOX_LC · 대전 유성구 엑스포로97번길 40, 2층</small>
  </div>
</div></section>`;

export const INSTITUTE_PAGES = {
  sel: {
    name: "SEL 연구소", en: "FOX SEL", theme: "sel",
    description: "나다움, 너다움, 우리다움으로 성장하는 아이들. 사회정서학습(SEL) 기반 감정 표현·공감·관계 활동과 Grow X SEL 12가지 활동 키트로 수업하는 폭스러닝센터 SEL 연구소.",
    body: (r, gallery) => {
      const im = (f) => `${r}img/leaflet/sel/${f}`;
      const kits = [
        ["Feeling Flowers", "내가 느끼는 다양한 감정을 색깔과 꽃으로 나타내 나의 감정 상태를 표현합니다.", "감정 표현"],
        ["My Magic Breath", "나만의 바람개비를 만들고 호흡 훈련으로 스스로 감정을 안정적으로 조절하는 방법을 배웁니다.", "자기 관리"],
        ["마음 인화 카메라", "종이 카메라와 필름으로 감정 변화를 나타내고, 친구의 필름을 넘겨보며 친구의 생각과 입장에 공감합니다.", "공감"],
        ["마음 날씨 일기 예보", "마음을 날씨에 비유해 아크릴판에 표현하고, 기상캐스터가 되어 감정을 솔직하게 발표합니다.", "감정 표현"],
        ["Calming Jar", "칼밍자를 직접 만들고 관찰하며 복잡한 감정을 차분하게 가라앉히는 능력을 기릅니다.", "자기 관리"],
        ["The Light in My Life", "나에게 빛이 되어 주는 존재를 떠올리며 LED 회로 카드를 만들고 감사의 메시지를 전합니다.", "관계"],
        ["내 마음의 보물", "소중한 감정을 담은 키링을 서로 교환하며 각자의 감정이 지닌 가치를 존중합니다.", "공감"],
        ["마음의 거울 놀이", "친구의 얼굴 선을 그리고 겹쳐 보며 서로의 다름을 인정하고 그 아름다움을 인식합니다.", "사회적 인식"],
        ["The Neural Web", "실로 신경망 구조를 만들며 친구와 나의 공통점을 찾아 연결과 협력의 가치를 배웁니다.", "관계"],
        ["마음 꺼내기", "같은 상황에서도 서로 다른 감정을 느낄 수 있음을 이해하고 편견 없이 존중하는 법을 배웁니다.", "사회적 인식"],
        ["다를 수 있어", "친구들과 성벽을 연결해 성을 세우고, 다름이 만드는 공동체의 아름다움을 경험합니다.", "협력"],
        ["The We Tree", "나뭇잎에 자신의 강점과 메시지를 담아 공동의 나무를 완성하며 공감·소통·협력을 이해합니다.", "협력"],
      ];
      return `
<section class="ip-hero">
  <img class="ip-hero-img" src="${im("hero.jpg")}" alt="SEL 연구소에서 활동하는 아이들" fetchpriority="high"${heroPos(im("hero.jpg"))}>
  <div class="ip-hero-in wrap">
    <span class="ip-kicker">FOX SEL · 마음과 관계를 배우는</span>
    <h1>SEL 연구소</h1>
    <p class="ip-lead">나다움, 너다움, 우리다움으로<br>성장하는 아이들</p>
    <p class="ip-sub">친구와 마음껏 어울리며 '우리'를 배우고, 다양한 표현 활동 속에서 '나'를 사랑하게 되는 특별한 경험</p>
  </div>
</section>

<nav class="ip-toc" aria-label="이 페이지 목차"><div class="wrap">
  <a href="#why">왜 SEL</a><a href="#power">자라는 힘</a><a href="#how">수업 방식</a><a href="#program">프로그램</a><a href="#gallery">활동 모습</a><a href="#growx">Grow X SEL</a><a href="#contact-sel" class="ip-toc-cta">상담 문의</a>
</div></nav>

${sec("01", "why", "왜 SEL일까요?", `
    <div class="ip-split">
      <div class="ip-text">
        <p class="ip-big">SEL(Social Emotional Learning, <b>사회정서학습</b>)은 자신을 이해하고 조절하는 능력부터 타인과의 관계를 건강하게 형성하는 힘까지, <mark>사회정서적 역량을 키워 가는 과정</mark>입니다.</p>
        <p>SEL은 아이들의 성장과 원만한 학교생활은 물론, 사회 구성원으로서 필요한 역량을 기르는 중요한 기반이 됩니다. 이를 통해 아이들은 더 나은 미래를 준비할 수 있습니다.</p>
      </div>
      <ul class="ip-trio" aria-label="마음 연결 SEL 프로젝트">
        <li><img src="${im("me.png")}" alt="'나'다움"><span>나를 이해하고 조절하는 힘</span></li>
        <li><img src="${im("you.png")}" alt="'너'다움"><span>나와 다른 마음을 이해하는 힘</span></li>
        <li><img src="${im("us.png")}" alt="'우리'다움"><span>사람들과 함께 협력하는 힘</span></li>
      </ul>
    </div>
    <p class="ip-quote">단단한 나, 유연한 너, 약속하는 우리</p>`)}

${sec("02", "power", "이런 힘이 자라납니다", `
    <ul class="ip-powers">
      <li><img src="${im("pw-express.png")}" alt=""><b>감정 표현</b><span>내 감정을 말로 표현하는 힘</span></li>
      <li><img src="${im("pw-empathy.png")}" alt=""><b>공감 능력</b><span>타인의 마음을 이해하는 힘</span></li>
      <li><img src="${im("pw-social.png")}" alt=""><b>사회성</b><span>관계를 만들어 가는 힘</span></li>
      <li><img src="${im("pw-self.png")}" alt=""><b>자기 관리</b><span>감정을 조절하고 책임감 있게 행동하는 힘</span></li>
    </ul>`, "ip-tint")}

${sec("03", "how", "수업은 이렇게 진행됩니다", `
    <div class="ip-row">
      <figure class="ip-photo"><img src="${im("act-feelings.jpg")}" alt="감정 타일을 만드는 아이들" loading="lazy"></figure>
      <div class="ip-text">
        <h3>폭스러닝센터만의 SEL 방식</h3>
        <ol class="ip-steps">
          <li><b>다양한 도구와 매체</b><span>AI, 미술, 음악, 신체 활동 등 여러 매체로 마음을 표현합니다.</span></li>
          <li><b>놀이와 표현 중심</b><span>설명을 듣기보다 직접 경험하는 놀이로 감정을 배웁니다.</span></li>
          <li><b>연령별 단계 맞춤</b><span>유아부터 초·중·고까지 수준에 맞춰 운영합니다.</span></li>
        </ol>
      </div>
    </div>
    <div class="ip-row rev">
      <figure class="ip-photo ip-screens"><img src="${im("growx-app.jpg")}" alt="감정 체크 화면" loading="lazy"><img src="${im("report.jpg")}" alt="성장 리포트 화면" loading="lazy"></figure>
      <div class="ip-text">
        <h3>성장 기록 시스템</h3>
        <p>아이들은 매일 자신의 감정을 돌아보고, 연구원은 또래 관계와 활동 속 모습을 세심하게 관찰합니다.</p>
        <p>감정 체크 데이터와 관찰 기록을 바탕으로 아이의 정서와 사회성 변화를 부모님이 쉽게 이해할 수 있도록 <mark>성장 리포트</mark>를 전달합니다.</p>
      </div>
    </div>`)}

${sec("04", "program", "프로그램 · 12가지 활동 키트", `
    <p class="ip-intro">Grow X와 SEL 연구소가 함께 <b>12가지 활동 키트</b>를 개발·제작했습니다. 사회정서학습의 5가지 핵심 역량에 글로벌 커뮤니케이션 역량을 더해 FOX SEL 프로그램을 체계화했고, 실제 수업 자료로 쓰고 있습니다.</p>
    <ol class="ip-kits">
      ${kits.map(([n, d, tag], i) => `<li><img src="${im(`kit${String(i + 1).padStart(2, "0")}.jpg`)}" alt="${esc(n)} 활동 키트" loading="lazy"><div><span class="ip-kno">${String(i + 1).padStart(2, "0")}</span><b>${esc(n)}</b><em>${esc(tag)}</em><p>${esc(d)}</p></div></li>`).join("\n      ")}
    </ol>
    <dl class="ip-facts">
      <div><dt>대상</dt><dd>유아, 초·중·고 수준별 맞춤 운영 · 성인 및 기관 연수 가능</dd></div>
      <div><dt>활동 키트</dt><dd>교육 활동 자료로 별도 구매 가능합니다.</dd></div>
    </dl>`, "ip-tint")}

${sec("05", "gallery", "활동 모습", `
    <div class="ip-strip" tabindex="0" aria-label="활동 사진 (옆으로 넘겨 보기)">
      ${[["act-weather.jpg", "마음 날씨 일기 예보"], ["act-calming.jpg", "Calming Jar"], ["act-neural.jpg", "The Neural Web"]].map(([f, c]) => `<figure><img src="${im(f)}" alt="${c} 활동" loading="lazy"><figcaption>${c}</figcaption></figure>`).join("")}
      ${gallery.map((g) => `<figure><img src="${g.src}" alt="${esc(g.caption || "SEL 연구소 활동 사진")}" loading="lazy">${g.caption ? `<figcaption>${esc(g.caption)}</figcaption>` : ""}</figure>`).join("")}
    </div>
    <p class="ip-hint">마우스를 올리면 잠시 멈춰요</p>`)}

${sec("06", "growx", "Grow X SEL과 함께합니다", `
    <div class="ip-row">
      <div class="ip-text">
        <p class="ip-big"><b>San Francisco State University</b> 심리학 연구진과 FOX Connect가 공동 개발한 연구 기반 SEL 플랫폼입니다.</p>
        <p>감정 체크, 자기 성찰, 맞춤형 SEL 활동으로 아이들의 건강한 성장과 관계 형성을 돕습니다. 미국 iKeepSafe의 FERPA · CSPC · COPPA 인증 기준을 충족해 학생 교육기록과 개인정보를 안전하게 보호합니다.</p>
        <p>교육부 산하 CEMASTEA 및 Starlink와 협력한 Grow X Education은 <b>30개 학교, 학생 3만 2천여 명, 교사 1천여 명</b>이 참여한 디지털 교육 프로젝트의 공식 사례로 선정되었습니다.</p>
        <ul class="ip-chips"><li>자기인식</li><li>자기관리</li><li>대인관계</li><li>사회적 인식</li><li>책임 있는 의사결정</li><li class="plus">+ English 글로벌 커뮤니케이션</li></ul>
      </div>
      <figure class="ip-photo"><img src="${im("growx-kenya.jpg")}" alt="Grow X Education 디지털 교육 프로젝트" loading="lazy"></figure>
    </div>`, "ip-tint")}

<section class="ip-cta" id="contact-sel"><div class="wrap">
  <div class="ip-cta-text">
    <h2>이런 친구에게 추천해요</h2>
    <ul><li>자신감과 자기 표현이 필요한 아이</li><li>친구 관계가 서툰 아이</li><li>공감과 소통 경험이 필요한 아이</li><li>감정 표현이 어려운 아이</li></ul>
  </div>
  <div class="ip-cta-box">
    <p><b>SEL 연구소 상담</b>체험 프로그램 신청과 단체 교육도 문의해 주세요.</p>
    <a class="btn mint" href="tel:14332700">전화 1433-2700</a>
    <a class="btn line-w" href="${r}#contact">문의 남기기</a>
    <small>카카오톡 FOX_LC · 대전 유성구 엑스포로97번길 40, 2층</small>
  </div>
</div></section>`;
    },
  },

  ai: {
    name: "AI 연구소", theme: "ai",
    description: "호기심을 질문으로, 아이디어를 결과물로 만드는 아이. 생성형 AI 활용, 레고 로봇, 스크래치·파이썬 코딩, FLL·WISE·COS 도전반까지 운영하는 폭스러닝센터 AI 연구소.",
    body: (r) => {
      const im = (f) => `${r}img/leaflet/ai/${f}`;
      const prog = (rows, start) => `<ol class="ip-kits ip-progs">${rows.map(([t, tag, d], i) => `<li><img src="${im(`p${String(start + i).padStart(2, "0")}.jpg`)}" alt="${esc(t)} 활동 사진" loading="lazy"><div><b>${esc(t)}</b><em>${esc(tag)}</em><p>${esc(d)}</p></div></li>`).join("")}</ol>`;
      return `
${hero(im("hero.jpg"), "로봇과 태블릿으로 활동하는 아이들", "FOX AI · 미래를 경험하는", "AI 연구소", "호기심을 질문으로,<br>아이디어를 결과물로 만드는 아이", "기초 개념 이해에서 아웃풋 도출까지! AI · 코딩 프로젝트 교육")}
${toc([["why", "왜 AI"], ["power", "자라는 힘"], ["how", "수업 방식"], ["program", "프로그램"], ["challenge", "도전과 대외 활동"]], "ai")}

${sec("01", "why", "AI와 함께 무엇을 배울까요?", `
    <div class="ip-split">
      <div class="ip-text">
        <p class="ip-big">AI는 <b>데이터를 바탕으로 정보를 분류하고 예측하거나, 글과 그림 등을 만들어 내는 기술</b>입니다.</p>
        <p>궁금한 것을 알아보고 여러 설명과 표현을 비교하는 데 활용할 수 있습니다. 무엇을 알아볼지, 어떤 도움을 받아 어떻게 쓸지는 <b>아이가 선택</b>합니다.</p>
      </div>
      <figure class="ip-photo ip-plain"><img src="${im("story.jpg")}" alt="AI와 함께 그림책을 만드는 아이 일러스트" loading="lazy"></figure>
    </div>
    <p class="ip-quote">새롭게 배운 것을 자기 것으로 이해하고,<br>무엇을 어떻게 활용하고 전할지 <mark>스스로 판단하는 힘</mark></p>`)}

${sec("02", "power", "이런 힘이 자라납니다", powers([
        [im("st1.jpg"), "질문하는 힘", "궁금한 것을 스스로 질문으로 바꾸는 힘"],
        [im("st2.jpg"), "창의적 사고", "아이디어를 글·그림·작품으로 표현하는 힘"],
        [im("st3.jpg"), "문제 해결력", "조건과 규칙을 찾아 해결 순서를 세우는 힘"],
        [im("robot2.jpg"), "디지털 윤리의식", "AI·디지털을 올바르게 활용하는 힘"],
      ]), "ip-tint")}

${sec("03", "how", "수업은 이렇게 진행됩니다", `
    <p class="ip-intro">아이의 관심과 이해 역량에 맞춰 <b>기초 · 응용 · 프로젝트 활동</b>을 연결합니다.</p>
    <div class="ip-cols3">
      ${[["basic.jpg", "기초 활동", "기능과 원리 익히기", "짧은 예제를 따라 하며 필요한 기능과 원리를 익힙니다.", "원리를 설명하고 사용 방법을 보여 주며 함께 연습합니다."],
        ["apply.jpg", "응용 활동", "바꾸어 만들고 비교하기", "배운 기능을 바꾸어 써 보고 자신의 생각을 작품으로 표현합니다.", "결과가 달라진 이유를 짚어 주고 아이디어에 맞는 제작 방법을 알려 줍니다."],
        ["project.jpg", "프로젝트 활동", "주제를 정하고 완성하기", "주제에 맞는 방법을 골라 만들고 결과와 선택한 이유를 설명합니다.", "주제와 계획을 함께 정리하고 필요한 자료와 해결 방법을 제안합니다."]]
        .map(([img, k, t, a, b]) => `<article><img src="${im(img)}" alt=""><span class="ip-tag">${k}</span><h3>${t}</h3><dl><dt>아이는</dt><dd>${a}</dd><dt>연구원은</dt><dd>${b}</dd></dl></article>`).join("")}
    </div>
    <div class="ip-row" style="margin-top:72px">
      <div class="ip-text">
        <h3>아이의 특성과 성장수준에 맞춰 활동을 구성합니다</h3>
        <ol class="ip-steps">
          <li><b>이해 확인</b><span>아이의 설명과 풀이를 보고 어떤 개념을 이해했는지 확인합니다.</span></li>
          <li><b>목표와 난이도 설정</b><span>아이에게 필요한 개념과 기능을 정하고 활동의 난이도를 조절합니다.</span></li>
          <li><b>개념 설명</b><span>원리를 설명하고 예제를 함께 풀며 작품에 적용하는 방법을 알려 줍니다.</span></li>
          <li><b>다음 활동 계획</b><span>아이의 설명과 작품에서 더 연습할 부분을 찾아 다음 활동에 반영합니다.</span></li>
        </ol>
      </div>
      <figure class="ip-photo"><img src="${im("p08.jpg")}" alt="스크래치로 게임을 만드는 아이들" loading="lazy"></figure>
    </div>`)}

${sec("04", "program", "프로그램", `
    <h3 class="ip-h3">표현에서 과학 · 로봇 탐구까지</h3>
    <p>생각을 글과 그림으로 전하고 모형과 로봇을 만들며 원리를 배웁니다.</p>
    ${prog([
      ["글과 그림으로 뜻 전하기", "생성형 AI 활용", "전하고 싶은 내용을 글과 그림으로 구성하고, AI의 제안에서 어울리는 표현을 골라 자신의 뜻에 맞게 다듬습니다."],
      ["문화유산과 보존·복원 알아보기", "AI·디지털 문화유산 역사 여행", "문화유산을 탐구하고 보존·복원 과정을 체험하며, AI·디지털 기술이 어떻게 쓰이는지 배웁니다."],
      ["힘과 움직임 알아보기", "레고 에듀케이션 브릭큐 모션 에센셜", "모형을 움직이며 힘과 움직임의 관계를 배우고, 구조를 바꿔 달라진 움직임의 이유를 설명합니다."],
      ["코딩으로 모형 움직이기", "레고 스파이크 에센셜", "모형을 조립하고 명령의 순서를 정해 움직이며 코딩의 기초를 익힙니다."],
      ["문제에 맞는 로봇 설계하기", "레고 스파이크 프라임", "문제에 맞춰 로봇의 구조와 동작을 설계하고, 움직여 보며 구조와 코드를 조정합니다."],
      ["역할을 나누어 함께 구현하기", "마인크래프트 Education", "함께 정한 아이디어를 블록 코딩으로 구현하고, 각자 맡은 부분을 연결해 완성합니다."],
    ], 1)}
    <h3 class="ip-h3">코딩으로 순서와 규칙을 배웁니다</h3>
    <p>이야기와 게임의 규칙, 수학의 풀이를 코드로 나타내며 명령과 실행 결과의 관계를 이해합니다.</p>
    ${prog([
      ["이야기를 순서대로 표현하기", "어린이 스크래치", "동화 속 장면과 캐릭터의 움직임을 블록으로 표현하며 순서와 움직임의 관계를 배웁니다."],
      ["게임의 규칙을 코딩하기", "스크래치", "게임의 규칙을 정하고 조건과 반복을 코드로 표현해 게임을 완성합니다."],
      ["해결 순서를 코드로 작성하기", "파이썬 언어", "기본 문법을 익히고 해결 과정을 단계로 나눠 코드를 작성하며, 오류의 원인을 찾아 수정합니다."],
      ["수학 풀이를 코드로 표현하기", "알고리즘과 수학을 잇다", "수학 문제를 직접 풀고 풀이 과정을 알고리즘과 코드로 나타냅니다."],
    ], 7)}
    <h3 class="ip-h3">관심 있는 주제로 도전합니다</h3>
    <p>아이의 관심과 목표에 맞춰 프로젝트와 대회, 자격 취득에 도전합니다.</p>
    ${prog([
      ["조건과 규칙으로 문제 풀기", "비버챌린지", "문제의 조건과 규칙을 찾고 해결 순서를 정하며 컴퓨팅 사고력을 기릅니다."],
      ["코딩 자격 취득에 도전하기", "COS 도전반", "자격 취득에 필요한 스크래치 기능과 문제 해결 방법을 익힙니다."],
      ["팀의 아이디어 만들고 발표하기", "FLL 도전반", "팀으로 주제를 탐구하고 역할을 나눠 모형을 설계·제작하며 대회를 준비합니다."],
      ["탐구한 내용을 근거로 설명하기", "무한상상 과학 탐구대회 준비반", "궁금한 점을 탐구 문제로 정하고, 조사한 내용을 근거로 발표하고 토론합니다."],
    ], 11)}`, "ip-tint")}

${sec("05", "challenge", "작품을 소개하고 새로운 도전에 참여합니다", `
    <p class="ip-intro">아이들이 만든 작품과 탐구한 내용을 발표에서 소개하고, 관심 있는 주제는 팀 프로젝트와 대회로 이어 갑니다.</p>
    ${strip([[im("ev-fll.jpg"), "팀 프로젝트 발표 · FLL 도전반"], [im("ev-cos.jpg"), "코딩 자격 도전 · COS 도전반"], [im("ev-wise.jpg"), "아이디어 전시 · WISE 세계발명학교엑스포"], [im("ev-sci.jpg"), "탐구 내용 발표 · 무한상상 과학 탐구대회"]])}
    <h3 class="ip-h3">향후 활동 계획</h3>
    <dl class="ip-plan">
      <dt>비버챌린지</dt><dd>정보과학 기반의 다양한 과제를 해결하며 컴퓨팅 사고력과 논리적 문제 해결력 기르기</dd>
      <dt>COS 도전반</dt><dd>스크래치 프로그래밍 문제를 단계별로 해결하며 코딩 실력과 자격 취득 준비하기</dd>
      <dt>바른 AI·디지털 생활 창작 활동</dt><dd>AI·디지털의 올바른 활용 방법을 탐색하고 글·그림으로 생각 표현하기</dd>
      <dt>WISE 세계발명학교엑스포</dt><dd>생활 속 문제를 발견하고 창의적인 발명 아이디어를 직접 구현하기</dd>
      <dt>FLL 도전반</dt><dd>시즌 주제를 탐구하며 팀원과 의견·역할을 나누고 LEGO로 미션 수행하기</dd>
      <dt>무한상상 과학 탐구대회 준비반</dt><dd>과학적 호기심에서 출발해 탐구 주제를 정하고 실험·분석을 통해 결과 발표하기</dd>
    </dl>`)}

${cta(r, "AI 연구소", "AI 연구소에서 이렇게 배워요", ["AI를 올바르게 이해하고 활용하는 경험", "생성형 AI로 글과 그림을 만드는 창작 활동", "레고 로봇·코딩으로 원리를 배우는 제작 활동", "발표·전시·대회로 이어지는 프로젝트"], "유아, 초·중·고 수준별 맞춤 운영 · 성인 및 기관 연수 가능")}`;
    },
  },

  math: {
    name: "수리 연구소", theme: "math",
    description: "생각하는 힘을 키우는 수학 교육. 플레이팩토 놀이 수학, 교과수학, 알고리즘과 코딩을 잇는 AI수학까지 연결하는 폭스러닝센터 수리 연구소.",
    body: (r) => {
      const im = (f) => `${r}img/leaflet/math/${f}`;
      return `
${hero(im("hero.jpg"), "수학 교구로 활동하는 아이들", "FOX MATH · 생각의 힘을 키우는", "수리 연구소", "생각하는 힘을 키우는<br>수학 교육", "PlayFACTO부터 교과수학, AI수학까지 성장 과정으로 연결하여 수학적 사고력과 역량을 함께 키웁니다")}
${toc([["why", "Why FOX MATH"], ["power", "자라는 힘"], ["how", "수업 방식"], ["program", "프로그램"], ["course", "맞춤 과정"]], "math")}

${sec("01", "why", "Why FOX MATH?", `
    <div class="ip-split">
      <ol class="ip-steps">
        <li><b>놀이와 교과를 연결합니다</b><span>흥미에서 끝나지 않고 개념으로 이어집니다.</span></li>
        <li><b>교과와 AI를 연결합니다</b><span>수학을 논리적으로 표현하는 힘을 키웁니다.</span></li>
        <li><b>아이마다 다른 속도를 존중합니다</b><span>수준에 맞는 맞춤형 활동을 제공합니다.</span></li>
        <li><b>결과보다 과정을 봅니다</b><span>생각하는 과정을 관찰하고 성장합니다.</span></li>
        <li><b>수학을 즐겁게 배웁니다</b><span>수학에 대한 자신감과 성취감을 키웁니다.</span></li>
      </ol>
      <ul class="ip-vs">
        <li><small>반복보다</small><b>원리의 이해</b></li>
        <li><small>평가보다</small><b>성장의 기록</b></li>
        <li><small>결과보다</small><b>생각하는 과정</b></li>
        <li><small>정답보다</small><b>문제해결 과정</b></li>
      </ul>
    </div>`)}

${sec("02", "power", "이런 힘이 자라납니다", `
    <ul class="ip-grow3">
      <li><img src="${im("k-play.jpg")}" alt=""><span class="ip-tag">흥미를 발견합니다</span><b>PlayFACTO</b><em>창의력 · 공간지각력</em><p>교구 활동으로 수학을 즐기고 스스로 탐구하는 습관을 기릅니다.</p></li>
      <li><img src="${im("k-curr.jpg")}" alt=""><span class="ip-tag">개념을 이해합니다</span><b>교과수학</b><em>수학적 사고력 · 문제해결력</em><p>원리를 이해하고 다양한 방법으로 문제를 해결하는 힘을 키웁니다.</p></li>
      <li><img src="${im("k-ai.jpg")}" alt=""><span class="ip-tag">생각을 확장합니다</span><b>AI수학</b><em>논리력 · 컴퓨팅 사고력</em><p>알고리즘과 코딩으로 문제를 분석하고 논리적으로 해결합니다.</p></li>
    </ul>
    <ul class="ip-chips ip-center"><li>사고력</li><li>문제해결력</li><li>창의성</li><li>자기주도학습</li><li>자신감</li></ul>`, "ip-tint")}

${sec("03", "how", "수업은 이렇게 진행됩니다", `
    <div class="ip-row">
      <div class="ip-text">
        <h3>관찰 · 발견 · 반응</h3>
        <ol class="ip-steps">
          <li><b>관찰</b><span>아이의 행동과 사고 과정을 바라봅니다.</span></li>
          <li><b>발견</b><span>아이의 생각과 수학적 가능성을 발견합니다.</span></li>
          <li><b>반응</b><span>질문 · 힌트 · 확장으로 사고를 자극합니다.</span></li>
        </ol>
      </div>
      <figure class="ip-photo"><img src="${im("pf-photo.jpg")}" alt="플레이팩토 수업" loading="lazy"></figure>
    </div>
    <h3 class="ip-h3" style="margin-top:64px">교과수학 학습 단계</h3>
    <ul class="ip-icons4">
      <li><img src="${im("s1.jpg")}" alt=""><b>개념 이해</b><span>교과 개념을 쉽고 탄탄하게</span></li>
      <li><img src="${im("s2.jpg")}" alt=""><b>유형 적용</b><span>다양한 문제로 개념 학습</span></li>
      <li><img src="${im("s3.jpg")}" alt=""><b>사고력 확장</b><span>개념부터 응용 심화까지</span></li>
      <li><img src="${im("s4.jpg")}" alt=""><b>자기주도 학습</b><span>스스로 생각하고 해결</span></li>
    </ul>`)}

${sec("04", "program", "프로그램", `
    <div class="ip-row">
      <div class="ip-text">
        <h3>플레이팩토 PlayFACTO</h3>
        <p>다양한 교구로 아이가 직접 탐색하고 원리를 발견하며, 놀이 속에서 <b>수학적 사고력과 문제해결력</b>을 키우는 체험형 수학 프로그램입니다.</p>
        <p class="ip-small">학습 과정: 아이의 사고 과정 관찰 → 수학적 발견 확인 → 발견에 관한 반응 → 다시 생각하며 해결</p>
      </div>
      <figure class="ip-photo ip-plain"><img src="${im("fl-play.jpg")}" alt="플레이팩토 안내" loading="lazy" style="aspect-ratio:auto;max-height:420px;object-fit:contain"></figure>
    </div>
    <ul class="ip-areas">
      ${[["연산", "수를 이해하고 관계를 발견하는 힘", "t-calc", "바이초이스 · 메이크넘버스 · 텐트웬티"], ["도형", "보고, 만들고, 공간을 이해하는 힘", "t-shape", "큐브스 · 쉐이프 · 커버잇"], ["패턴", "규칙을 찾고 예측하는 힘", "t-pattern", "컬러도트 · 패션퍼피 · 픽셀"], ["전략", "생각하고 선택하는 힘", "t-strategy", "탱그램 · 미니 바둑 · Guess What"]]
        .map(([t, d, img, tools]) => `<li><img src="${im(img + ".jpg")}" alt="${t} 대표교구" loading="lazy"><b>${t}</b><span>${d}</span><small>대표교구 ${tools}</small></li>`).join("")}
    </ul>
    <div class="ip-row rev" style="margin-top:72px">
      <figure class="ip-photo"><img src="${im("curr-photo.jpg")}" alt="교과수학 수업" loading="lazy"></figure>
      <div class="ip-text">
        <h3>교과수학 · 생각의 깊이가 실력이 되는 수학</h3>
        <ul class="ip-dots"><li>학교 교과 과정 기반 <b>체계적인 학습</b></li><li>학생별 수준에 맞춘 <b>맞춤형 진도</b> 운영</li><li>자신감과 <b>학습 습관</b> 형성</li><li>개념 이해부터 유형별 문제 풀이까지 <b>단계별 지도</b></li></ul>
      </div>
    </div>
    <div class="ip-row" style="margin-top:72px">
      <div class="ip-text">
        <h3>AI수학 · 생각을 알고리즘으로, 수학을 코딩으로</h3>
        <p>수학 문제를 직접 풀어 보고 알고리즘으로 정리한 뒤 스크래치 블록 코딩으로 구현하여 논리적 사고력과 문제 해결력을 키웁니다.</p>
        <p class="ip-small">문제 이해 → 알고리즘 설계 → 코딩 구현 → AI 사고 확장</p>
        <p><b>「알고리즘과 수학을 잇다」</b>는 초등학교 현직 교사와 폭스러닝센터가 함께 자체 개발한 AI수학 교재입니다. 설계부터 스크래치 구현까지 체계적으로 학습합니다.</p>
      </div>
      <figure class="ip-photo ip-plain"><img src="${im("book.jpg")}" alt="알고리즘과 수학을 잇다 교재" loading="lazy" style="aspect-ratio:auto"></figure>
    </div>`, "ip-tint")}

${sec("05", "course", "개별 맞춤 과정", `
    <div class="ip-table-wrap"><table class="ip-table">
      <thead><tr><th></th><th>PlayFACTO</th><th>교과수학</th><th>AI수학</th></tr></thead>
      <tbody>
        <tr><th>추천 연령</th><td>6세 ~ 초3</td><td>6세 ~ 중학생</td><td>초3 ~ 중학생</td></tr>
        <tr><th>핵심</th><td>수감각 · 도형 · 패턴 · 전략</td><td>교과개념 · 유형학습 · 사고력</td><td>알고리즘 · 블록코딩 · 논리적 사고</td></tr>
      </tbody>
    </table></div>
    <div class="ip-table-wrap"><table class="ip-table">
      <thead><tr><th></th><th>통합형 스페셜</th><th>특성화 과정 A</th><th>특성화 과정 B</th></tr></thead>
      <tbody>
        <tr><th>대상</th><td>유아 ~ 초4</td><td>초2 ~ 초고학년</td><td>초고학년 ~ 중등</td></tr>
        <tr><th>구성</th><td>교과수학 90분 · 주 2회<br>플레이팩토 60분 · 주 1회</td><td>플레이팩토 90분 · 주 1회<br>AI수학 60분 · 주 1회</td><td>교과수학 120분 · 주 2회<br>AI수학 90분 · 주 1회</td></tr>
      </tbody>
    </table></div>
    ${strip([[im("pf-photo.jpg"), "플레이팩토 수업"], [im("curr-photo.jpg"), "교과수학 수업"], [im("ai-photo.jpg"), "AI수학 수업"], [im("hero.jpg"), "수리 연구소"]])}`)}

${cta(r, "수리 연구소", "이런 아이에게 추천해요", ["사고력 및 서술형 문제 해결력이 필요한 아이", "정확한 개념 이해가 필요한 아이", "자기주도 학습이 필요한 아이"], "유아, 초·중·고 수준별 맞춤 운영")}`;
    },
  },

  english: {
    name: "언어 연구소", theme: "english",
    description: "영어와 친해지는 공간. 노출·학습·피드백·심화 4단계 영어 교육과 원어민 스피킹, 영화 제작, 토론, 미국 글로벌캠프를 운영하는 폭스러닝센터 언어 연구소.",
    body: (r) => {
      const im = (f) => `${r}img/leaflet/english/${f}`;
      const prog = [
        ["노출", "Speaking & Physical Education", "신체 활동을 즐기며 긴장 없이 영어가 터져 나오는 상태를 만듭니다."],
        ["노출", "Pack Your Bags", "세계의 다채로운 문화를 경험하며 글로벌 시민의 감각을 깨웁니다."],
        ["학습", "Phonics & Vocab", "정확한 소리와 꾸준한 읽기 훈련으로 자유로운 표현을 위한 뼈대를 세웁니다. (Best Phonics & 주제별 어휘 커리큘럼)"],
        ["학습", "Science Corner", "실험과 체험을 통해 과학 원리를 영어로 자연스럽게 습득합니다. (STEAM Reading Elementary)"],
        ["학습", "Speaking +", "원어민 연구원과 실제 상황별 대화를 나누며 실전 스피킹 감각을 익힙니다. (Speak Up+)"],
        ["학습", "Deep Learning Special", "정교한 문법과 심화 독해를 통해 자신의 생각을 논리적인 문장으로 정립하는 전략적 언어 강화 과정입니다."],
        ["심화", "Movie Project", "연기, 촬영, 편집 등 영화 제작 전 과정에 참여해 단편영화를 만들며 라이팅·스피킹·리스닝·리딩을 종합적으로 발휘합니다."],
        ["심화", "Debate & Conquer", "주제를 조사하고 찬반 입장을 선택해 논거를 구성하여 발표하며 비판적 사고와 표현력을 기릅니다."],
      ];
      return `
${hero(im("hero.jpg"), "원어민 연구원과 함께하는 아이들", "FOX ENGLISH · 세상과 연결되는", "언어 연구소", "영어와 친해지는 공간", "영어를 배우는 것을 넘어 영어와 친해지는 공간. 자신감과 사고력을 함께 키우는 통합 영어 교육")}
${toc([["why", "왜 영어"], ["power", "이런 공간"], ["how", "수업 방식"], ["program", "프로그램"], ["camp", "글로벌캠프"]], "english")}

${sec("01", "why", "세상과 거침없이 소통하는 표현의 자유", `
    <div class="ip-row">
      <div class="ip-text">
        <p class="ip-big">영어는 세상을 생생하게 읽어 내고 나를 표현하는 <b>가장 매력적인 도구</b>입니다.</p>
        <p>언어 연구소는 아이들이 영어를 <b>'진짜 언어'</b>로 경험하게 합니다. 교실이라는 무대를 넘어 전 세계로 나아갈 아이들에게 가장 필요한 것은, 어떤 상황에서도 주도적으로 대화를 이끌어 가는 힘이기 때문입니다.</p>
        <p>매년 글로벌캠프를 통해 미국 현지 친구들과 웃으며 소통하고 자신의 생각으로 프로젝트를 완성하는 경험을 합니다. 이 과정에서 아이들은 <mark>흔들리지 않는 자존감과 의사소통 능력</mark>을 체득합니다.</p>
      </div>
      <figure class="ip-photo"><img src="${im("class.jpg")}" alt="언어 연구소 수업" loading="lazy"></figure>
    </div>`)}

${sec("02", "power", "영어와 친해지는 공간", `
    <ul class="ip-powers ip-powers-text">
      <li><b>문화 교류</b><span>미국 친구들과 직접 교류하며 자연스러운 언어 및 문화 교환</span></li>
      <li><b>따뜻한 코칭</b><span>아이의 정서적 상태를 살피며 지도합니다</span></li>
      <li><b>맞춤형 설계</b><span>개별 수준을 세밀하게 고려해 프로그램을 설계합니다</span></li>
      <li><b>성장 리포트</b><span>결과물에 대한 정기적인 피드백과 성장 리포트</span></li>
    </ul>
    <p class="ip-quote">언어의 기초는 탄탄하게, 활용의 경험은 폭넓게!</p>`, "ip-tint")}

${sec("03", "how", "수업은 이렇게 진행됩니다", `
    <div class="ip-row">
      <div class="ip-text">
        <ol class="ip-steps">
          <li><b>노출 · 영어의 즐거움을 발견</b><span>영어를 '공부'가 아닌 '즐거운 상호작용'으로 받아들이는 시간입니다. 실험, 체육, 문화 탐구 등 다양한 활동으로 영어를 쓰는 즐거움을 깨우칩니다.</span></li>
          <li><b>학습 · 정확한 Input과 뼈대</b><span>파닉스와 리딩으로 언어의 정확한 체계를 세웁니다. 모든 활동은 자유로운 영어 독서에서 시작되어 자연스럽게 영어 문해력을 키웁니다.</span></li>
          <li><b>피드백 &amp; 성장 리포트</b><span>정기적인 레벨 테스트와 성장 리포트로 맞춤형 프로그램 추천과 코칭을 받습니다. 1:1 맞춤형 프로그램으로 아이가 지치지 않고 잠재력을 끌어올립니다.</span></li>
          <li><b>심화 · 자유로운 표현의 완성</b><span>정답을 맞히는 연습을 넘어, 자신의 논리와 감정을 영어에 실어 전달하는 진정한 '의사표현의 자유'를 실현합니다.</span></li>
        </ol>
      </div>
      <figure class="ip-photo"><img src="${im("science.jpg")}" alt="영어로 하는 과학 실험" loading="lazy"></figure>
    </div>`)}

${sec("04", "program", "ENGLISH ISLAND PROGRAMS", `
    <div class="ip-table-wrap"><table class="ip-table ip-ptable">
      <thead><tr><th>단계</th><th>프로그램</th><th>한 줄 소개</th></tr></thead>
      <tbody>${prog.map(([st, n, d], i) => `<tr>${i === 0 || prog[i - 1][0] !== st ? `<th rowspan="${prog.filter((x) => x[0] === st).length}">${st}</th>` : ""}<td><b>${esc(n)}</b></td><td>${esc(d)}</td></tr>`).join("")}</tbody>
    </table></div>
    <p class="ip-small">시즌별로 다양한 프로그램이 운영되며, 세부 내용은 안내와 달라질 수 있습니다.</p>`, "ip-tint")}

${sec("05", "camp", "진짜 배움의 시작! FOX GLOBAL CAMP", `
    <p class="ip-intro">폭스 글로벌캠프는 미국과 싱가포르를 시작으로 현지 학교·대학과 연계해 운영하는 <b>프리미엄 영어 몰입 캠프</b>입니다. 아이들이 실제 현지 생활 속에서 영어를 자연스럽게 익히고 글로벌 감각과 자신감을 키웁니다.</p>
    <div class="ip-cols2">
      <article><h3>Global Camp in KOREA</h3><ul class="ip-dots"><li>샌디에이고 스톤랜치 초등학교 학생과 교사들이 폭스러닝센터 방문</li><li>ESL 활동: 미국 연구원과 함께하는 영어 스피킹</li><li>SEL 교류 활동: 미국 교사가 지도하는 사회정서학습</li></ul></article>
      <article><h3>Global Camp in the USA</h3><ul class="ip-dots"><li>현지 초등학교 교실 활동과 공동 프로젝트 참여</li><li>자기소개, 의견 나누기 등 실제 영어 대화 경험</li><li>미국 대학 탐방 (Stanford Univ., UC Irvine)</li><li>문화와 역사 체험</li></ul></article>
    </div>
    <h3 class="ip-h3">아이에게 남는 변화</h3>
    <ul class="ip-chips"><li>현지 친구들과 영어로 소통하는 경험</li><li>다른 문화를 이해하고 적응하는 능력</li><li>먼저 말을 거는 자신감</li><li>협력, 표현, 관계 맺기 경험</li></ul>
    ${strip([[im("room.jpg"), "언어 연구소 수업"], [im("science.jpg"), "Science Corner"], [im("class.jpg"), "교류 활동"]])}`)}

${cta(r, "언어 연구소", "언어 연구소에서 이렇게 자라요", ["영어를 공부가 아닌 즐거운 소통으로", "정확한 소리와 읽기로 탄탄한 기초", "영화 제작과 토론으로 표현의 완성", "글로벌캠프로 넓어지는 세상"], "유아, 초·중·고 수준별 맞춤 운영")}`;
    },
  },

  id: {
    name: "SEL 센터", theme: "id",
    description: "웩슬러 지능검사, TCI·JTCI 기질검사, SEL Insight 종합심리평가와 아동·부모 상담. SEL센터장이 검사부터 결과상담까지 직접 진행하는 폭스러닝센터 SEL 센터.",
    body: (r, gallery, x) => `
${hero(`${r}img/institutes/id.jpg`, "SEL 센터 상담실", "FOX ID · 검사, 상담 및 마음성장 프로그램", "SEL 센터", "아이를 이해하는 것에서,<br>성장은 시작됩니다", "다양한 심리검사와 상담으로 아이의 특성과 마음을 깊이 이해하고, 강점을 발견해 건강한 성장을 돕습니다")}
${toc([["why", "SEL 센터란"], ["power", "검사"], ["how", "진행 과정"], ["program", "상담 · 프로그램"]], "id")}

${sec("01", "why", "SEL 센터란?", `
    <div class="ip-row">
      <div class="ip-text">
        <p class="ip-big">아이의 특성과 발달을 더 깊이 이해할 수 있도록 <b>검사, 아동 상담, 부모 상담, 마음성장 프로그램</b>을 진행합니다.</p>
        <p>교육학 석·박사 과정에서 쌓은 전문 지식과 병원에서의 아동 발달평가, 학교 상담 경험을 바탕으로 <mark>SEL센터장이 검사부터 결과상담까지 직접</mark> 진행합니다.</p>
        <p>검사 결과는 SEL 연구소의 전문 연구원들과 함께 해석하고, 아이의 수업과 활동 계획으로 바로 이어집니다.</p>
      </div>
      <figure class="ip-photo"><img src="${r}img/facilities/12-l.jpg" alt="SEL 센터 상담실" loading="lazy"></figure>
    </div>`)}

${sec("02", "power", "심리검사", `
    <div class="ip-cols3">
      <article><span class="ip-tag">인지 · 학습</span><h3>웩슬러 지능검사</h3><p>다양한 인지 영역을 살펴보며 아이의 강점과 학습 특성을 이해하는 표준화 검사입니다.</p><dl><dt>유아용 K-WPPSI-IV</dt><dd>만 4세 0개월 ~ 7세 7개월 · 약 60~90분</dd><dt>아동용 K-WISC-V</dt><dd>만 6세 0개월 ~ 16세 11개월 · 약 90~120분</dd><dt>살펴보는 영역</dt><dd>언어이해 · 시공간 · 유동추론 · 작업기억 · 처리속도</dd></dl></article>
      <article><span class="ip-tag">기질 · 성격</span><h3>TCI · JTCI 기질검사</h3><p>아이의 기질과 성격 특성을 이해하고, 아이에게 맞는 소통과 양육 방향을 찾는 검사입니다.</p><dl><dt>JTCI (아동·청소년)</dt><dd>만 3세 ~ 18세 · 약 20~30분 · 양육자 보고식</dd><dt>TCI (성인)</dt><dd>만 18세 이상 · 약 20~30분 · 자기 보고식</dd><dt>구성</dt><dd>기질 4요인 + 성격 3요인</dd></dl></article>
      <article><span class="ip-tag">종합</span><h3>SEL Insight 종합심리평가</h3><p>인지 능력, 기질과 성격, 정서·행동 특성을 함께 살펴보고 여러 결과를 종합해 해석합니다. 한 가지 검사 결과만이 아니라 아이를 여러 측면에서 깊이 이해하는 평가입니다.</p><dl><dt>함께 보는 영역</dt><dd>인지 능력 · 기질과 성격 · 정서·행동 특성</dd></dl></article>
    </div>`, "ip-tint")}

${sec("03", "how", "검사는 이렇게 진행됩니다", `
    <ol class="ip-flow"><li><b>검사 실시</b><span>아이에게 맞는 검사를 정해 진행합니다</span></li><li><b>결과 분석</b><span>점수와 함께 검사 중 관찰된 모습도 살펴봅니다</span></li><li><b>결과 상담</b><span>부모님과 결과를 직접 나눕니다</span></li><li><b>맞춤 지원</b><span>양육 가이드와 SEL 프로그램·수업으로 연결합니다</span></li></ol>`)}

${sec("04", "program", "상담 · 마음성장 프로그램", `
    <ul class="ip-powers ip-powers-text">
      <li><b>아동 · 청소년 상담</b><span>아이의 마음과 고민을 전문가와 일대일로 살펴봅니다.</span></li>
      <li><b>부모 양육 상담</b><span>검사 결과와 일상의 모습을 함께 보며 가정에서 실천할 양육 방향을 찾습니다.</span></li>
      <li><b>SEL 마음성장 프로그램</b><span>그림책, 놀이, 미술 등을 활용해 사회정서 역량을 키웁니다.</span></li>
      <li><b>SEL 칼럼</b><span>SEL센터장이 전하는 발달·검사·양육 이야기 <a href="${r}column/">칼럼 보기 →</a></span></li>
    </ul>`, "ip-tint")}

${cta(r, "SEL 센터", "이런 경우 상담해 보세요", ["우리 아이의 강점과 학습 특성이 궁금할 때", "예민함, 감정 조절, 친구 관계로 고민될 때", "아이에게 맞는 양육 방법을 찾고 싶을 때", "한 가지 검사로는 부족해 종합적으로 알고 싶을 때"], "유아 ~ 청소년, 부모 · 검사 및 상담은 예약제로 운영합니다")}`,
  },
};

// 리플렛이 없는 연구소 (미술 · 튼튼): 사이트의 연구소 소개 내용으로 짧게
export const simplePage = (x) => ({
  name: x.name, theme: x.id,
  description: x.desc,
  body: (r, gallery) => `
${hero(`${r}img/institutes/${x.id}.jpg`, `${x.name} 활동 공간`, `${x.label} · ${x.tagline}`, x.name, esc(x.tagline), esc(x.desc))}

${sec("01", "why", `${esc(x.tagline)} ${esc(x.name)}`, `
    <div class="ip-row">
      <div class="ip-text">
        <p class="ip-big">${esc(x.desc)}</p>
        ${x.note ? `<p>${esc(x.note)}</p>` : ""}
      </div>
      <figure class="ip-photo"><img src="${r}img/institutes/${x.id}.jpg" alt="${esc(x.name)} 활동" loading="lazy"></figure>
    </div>`)}

${sec("02", "program", "프로그램", `
    <ol class="ip-flow">${x.items.map((it) => { const [a, b] = it.split(" - "); return `<li><b>${esc(a)}</b>${b ? `<span>${esc(b)}</span>` : ""}</li>`; }).join("")}</ol>
    ${gallery.length ? strip(gallery.map((g) => [g.src, g.caption])) : ""}`, "ip-tint")}

${cta(r, x.name, `${esc(x.name)} 상담`, x.items.map((i) => i.split(" - ")[0]), "유아, 초·중·고 수준별 맞춤 운영")}`,
});
