// 연구소 전용 페이지 (/about/institutes/<id>/) — 리플렛 내용을 웹에서 읽기 좋은 순서로 다시 배치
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
  <img class="ip-hero-img" src="${im("hero.jpg")}" alt="SEL 연구소에서 활동하는 아이들" fetchpriority="high">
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
    <p class="ip-hint">옆으로 넘겨 더 보기 →</p>`)}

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
};
