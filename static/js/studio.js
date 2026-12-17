/* 창작 스튜디오: 학생 작품 게시판 (승인된 회원이 보고, 직원이 올린다)
   화면 이동은 주소의 # 으로 한다: (목록) · #tag/태그 · #post/12 · #new · #edit/12
   사진·영상·HTML 파일은 API 가 주는 서명된 주소(12시간 유효)로 연다. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var API = (document.querySelector('meta[name="foxlc-api"]') || {}).content || "";
  var ROOT = (document.querySelector('meta[name="foxlc-root"]') || {}).content || "./";
  var KEY = "foxlc_token";
  var root = $("#studio");
  if (!root || !API) return;
  var token = function () { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } };
  function api(method, path, data) {
    var h = { "Content-Type": "application/json" }, t = token(); if (t) h.Authorization = "Bearer " + t;
    return fetch(API + path, { method: method, headers: h, body: data ? JSON.stringify(data) : undefined }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.error || "요청을 처리하지 못했습니다."); e.status = r.status; throw e; }
        return d;
      });
    });
  }
  // 파일 올리기 (진행률 표시를 위해 XHR)
  function put(path, blob, type, onProgress) {
    return new Promise(function (ok, no) {
      var x = new XMLHttpRequest();
      x.open("PUT", API + path);
      x.setRequestHeader("Authorization", "Bearer " + token());
      x.setRequestHeader("Content-Type", type || "application/octet-stream");
      x.upload.onprogress = function (e) { if (e.lengthComputable && onProgress) onProgress(e.loaded); };
      x.onload = function () {
        var d = {}; try { d = JSON.parse(x.responseText); } catch (e) {}
        if (x.status >= 200 && x.status < 300) ok(d); else no(new Error(d.error || "파일을 올리지 못했습니다. (" + x.status + ")"));
      };
      x.onerror = function () { no(new Error("네트워크 오류로 파일을 올리지 못했습니다.")); };
      x.send(blob);
    });
  }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (attrs[k] == null || attrs[k] === false) return;
      if (k === "text") e.textContent = attrs[k];
      else if (k === "class") e.className = attrs[k];
      else if (k.indexOf("on") === 0) e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c != null && c !== false) e.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c); });
    return e;
  }
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  var day = function (s) { var d = new Date(String(s).replace(" ", "T") + "Z"); if (isNaN(d)) return ""; d = new Date(d.getTime() + 9 * 3600e3); return d.getUTCFullYear() + "." + pad(d.getUTCMonth() + 1) + "." + pad(d.getUTCDate()); };
  var mb = function (n) { return n >= 1048576 ? (n / 1048576).toFixed(n >= 104857600 ? 0 : 1) + "MB" : Math.max(1, Math.round(n / 1024)) + "KB"; };
  var view = $("#stView"), who = $("#stWho");
  var canWrite = false, allTags = [];
  var SUGGEST = ["SEL", "AI", "수리", "언어", "미술", "튼튼", "방학클래스", "프로젝트", "코딩", "발표"];

  function gate(title, msg, login) {
    view.innerHTML = "";
    view.appendChild(el("div", { class: "sr-gate" }, [
      el("span", { class: "mb-lock", "aria-hidden": "true" }),
      el("h2", { text: title }),
      el("p", { text: msg }),
      login ? el("div", { class: "sr-gate-act" }, [el("a", { class: "btn navy", href: ROOT + "member/?next=studio/", text: "로그인" }), el("a", { class: "btn line", href: ROOT + "member/join/", text: "회원가입 신청" })]) : null
    ]));
  }
  if (!token()) { gate("회원 전용 공간입니다", "아이들의 작품은 승인된 학부모·직원 회원만 볼 수 있습니다. 로그인해 주세요.", true); return; }
  api("GET", "/api/auth/me").then(function (d) {
    who.textContent = (d.user.name || d.user.username) + "님";
    addEventListener("hashchange", route); route();
  }, function (e) { gate("회원 전용 공간입니다", e.status === 401 ? "로그인이 만료되었습니다. 다시 로그인해 주세요." : e.message, true); });

  function route() {
    var h = decodeURIComponent(location.hash.replace(/^#/, "")), i = h.indexOf("/");
    var a = i < 0 ? h : h.slice(0, i), b = i < 0 ? "" : h.slice(i + 1);
    view.innerHTML = "";
    if (a === "post") show(b);
    else if (a === "new") form();
    else if (a === "edit") form(b);
    else list(a === "tag" ? b : "", a === "q" ? b : "");
    window.scrollTo(0, Math.min(scrollY, root.offsetTop - 80));
  }
  var err = function (box) { return function (e) {
    if (e.status === 401 || e.status === 403) { gate("회원 전용 공간입니다", e.status === 401 ? "로그인이 만료되었습니다. 다시 로그인해 주세요." : e.message, e.status === 401); return; }
    box.innerHTML = ""; box.appendChild(el("p", { class: "rc-empty", text: e.message }));
  }; };
  var tagLink = function (t, cur) { return el("a", { class: "st-tag", href: "#tag/" + encodeURIComponent(t), "aria-current": cur ? "true" : null, text: "#" + t }); };

  /* ── 목록 ── */
  function list(tag, q) {
    var bar = el("div", { class: "st-bar" });
    var search = el("form", { class: "st-search", role: "search" }, [
      el("input", { name: "q", type: "search", placeholder: "제목·설명·태그 검색", "aria-label": "검색", value: q || "" }),
      el("button", { class: "btn navy sm", type: "submit", text: "검색" })
    ]);
    search.onsubmit = function (e) { e.preventDefault(); var v = search.q.value.trim(); location.hash = v ? "q/" + encodeURIComponent(v) : ""; };
    bar.appendChild(search);
    var newBtn = el("a", { class: "btn mint sm", href: "#new", hidden: true, text: "+ 작품 올리기" });
    bar.appendChild(newBtn);
    var tags = el("nav", { class: "st-tags", "aria-label": "태그" });
    var grid = el("div", { class: "st-grid" }, [el("p", { class: "rc-empty", text: "불러오는 중입니다…" })]);
    view.appendChild(bar); view.appendChild(tags);
    if (tag || q) view.appendChild(el("p", { class: "st-filter" }, [tag ? "#" + tag : "‘" + q + "’ 검색 결과", " · ", el("a", { href: "#", text: "전체 보기" })]));
    view.appendChild(grid);
    api("GET", "/api/studio/posts?" + (tag ? "tag=" + encodeURIComponent(tag) : "") + (q ? "&q=" + encodeURIComponent(q) : "")).then(function (d) {
      canWrite = d.can_write; allTags = d.tags.map(function (t) { return t.name; });
      newBtn.hidden = !canWrite;
      if (canWrite && !d.storage) view.insertBefore(el("p", { class: "st-filter", text: "※ 파일 저장소를 연결하는 중이라 지금은 유튜브 링크와 글만 올릴 수 있습니다." }), grid);
      tags.appendChild(el("a", { class: "st-tag", href: "#", "aria-current": !tag && !q ? "true" : null, text: "전체" }));
      d.tags.forEach(function (t) { var a = tagLink(t.name, t.name === tag); a.appendChild(el("small", { text: " " + t.n })); tags.appendChild(a); });
      grid.innerHTML = "";
      if (!d.posts.length) { grid.appendChild(el("p", { class: "rc-empty", text: tag || q ? "해당하는 작품이 없습니다." : canWrite ? "아직 올라온 작품이 없습니다. 첫 작품을 올려 보세요!" : "아직 올라온 작품이 없습니다." })); return; }
      d.posts.forEach(function (p) {
        var kinds = [p.images ? "사진 " + p.images : "", p.videos ? "영상 " + p.videos : "", p.htmls ? "HTML " + p.htmls : ""].filter(Boolean);
        grid.appendChild(el("a", { class: "st-card", href: "#post/" + p.id }, [
          el("div", { class: "st-cover" + (p.cover ? "" : " empty") }, [
            p.cover ? el("img", { src: p.cover, alt: "", loading: "lazy" }) : el("span", { class: "st-ph", "aria-hidden": "true", text: p.htmls ? "</>" : "✎" }),
            kinds.length ? el("span", { class: "st-kinds", text: kinds.join(" · ") }) : null
          ]),
          el("div", { class: "st-cbody" }, [
            el("h3", { text: p.title }),
            p.tags.length ? el("div", { class: "st-ctags", text: p.tags.map(function (t) { return "#" + t; }).join(" ") }) : null,
            el("div", { class: "st-cmeta", text: day(p.created_at) + " · " + p.author + " · 조회 " + p.views })
          ])
        ]));
      });
    }, err(grid));
  }

  /* ── 게시물 보기 ── */
  function show(id) {
    var box = el("div", { class: "st-post" }, [el("p", { class: "rc-empty", text: "불러오는 중입니다…" })]);
    view.appendChild(box);
    api("GET", "/api/studio/posts/" + encodeURIComponent(id)).then(function (d) {
      var p = d.post; box.innerHTML = "";
      box.appendChild(el("a", { class: "sr-back", href: "#", text: "← 목록으로" }));
      box.appendChild(el("h2", { text: p.title }));
      box.appendChild(el("p", { class: "sr-meta", text: day(p.created_at) + " · " + p.author + " · 조회 " + p.views + (p.updated_at ? " · 수정됨" : "") }));
      if (p.tags.length) { var t = el("div", { class: "st-tags in" }); p.tags.forEach(function (x) { t.appendChild(tagLink(x)); }); box.appendChild(t); }
      if (p.description) box.appendChild(el("div", { class: "st-desc", text: p.description }));
      var media = el("div", { class: "st-media" });
      p.media.forEach(function (m) {
        if (m.kind === "image") media.appendChild(el("figure", { class: "st-img" }, [el("a", { href: m.url, target: "_blank", rel: "noopener", title: "원본 크게 보기" }, [el("img", { src: m.url, alt: m.name || "", loading: "lazy" })])]));
        else if (m.kind === "video") {
          var v = el("video", { controls: true, preload: "metadata", playsinline: true, src: m.url, poster: m.poster || null });
          v.onerror = function () { if (!v.nextSibling) v.parentNode.appendChild(el("p", { class: "st-note" }, ["이 브라우저에서 재생하지 못하는 영상 형식일 수 있습니다. ", el("a", { href: m.url, target: "_blank", rel: "noopener", text: "파일로 열기" })])); };
          media.appendChild(el("figure", { class: "st-video" }, [v]));
        } else if (m.kind === "youtube") media.appendChild(el("figure", { class: "st-video yt" }, [el("iframe", { src: "https://www.youtube-nocookie.com/embed/" + m.youtube + "?rel=0&playsinline=1", title: p.title + " 영상", allow: "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture", allowfullscreen: true, loading: "lazy" })]));
        else if (m.kind === "html") {
          media.appendChild(el("figure", { class: "st-html" }, [
            el("figcaption", {}, [el("b", { text: "HTML 작품" }), el("span", { text: m.name }), el("a", { class: "btn line sm", href: m.url, target: "_blank", rel: "noopener", text: "새 창에서 크게 보기 ↗" })]),
            el("iframe", { src: m.url, title: m.name || "HTML 작품", sandbox: "allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock", loading: "lazy", allow: "fullscreen" })
          ]));
        }
      });
      if (p.media.length) box.appendChild(media);
      if (p.can_edit) box.appendChild(el("div", { class: "sr-acts" }, [
        el("a", { class: "btn line sm", href: "#edit/" + p.id, text: "수정" }),
        el("button", { class: "btn line sm danger", type: "button", text: "삭제", onclick: function () {
          if (!confirm("이 게시물과 올린 파일을 모두 지울까요? 되돌릴 수 없습니다.")) return;
          api("DELETE", "/api/studio/posts/" + p.id).then(function () { location.hash = ""; }, function (e) { alert(e.message); });
        } })
      ]));
    }, err(box));
  }

  /* ── 올리기 · 수정 ── */
  var ACCEPT = "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm,.mov,.html,.htm,text/html";
  function typeOf(f) {
    var t = (f.type || "").toLowerCase(), n = f.name.toLowerCase();
    if (/\.html?$/.test(n)) return { type: "text/html", kind: "html" };
    if (/\.mov$/.test(n)) return { type: "video/quicktime", kind: "video" };
    if (/^image\/(jpeg|png|webp|gif)$/.test(t)) return { type: t, kind: "image" };
    if (/^video\/(mp4|quicktime|webm)$/.test(t)) return { type: t, kind: "video" };
    return null;
  }
  // 큰 사진은 가로·세로 2400px 안으로 줄여 JPG 로 (GIF 는 그대로)
  function shrink(file, type) {
    if (type === "image/gif" || (file.size < 1.5e6 && type !== "image/webp")) return Promise.resolve({ blob: file, type: type });
    return new Promise(function (ok) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
        if (s === 1 && file.size < 1.5e6) { URL.revokeObjectURL(u); ok({ blob: file, type: type }); return; }
        var c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
        var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u);
        c.toBlob(function (b) { ok(b && b.size < file.size ? { blob: b, type: "image/jpeg" } : { blob: file, type: type }); }, "image/jpeg", 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(u); ok({ blob: file, type: type }); };
      img.src = u;
    });
  }
  // 영상 첫 화면을 사진으로 (재생할 수 없는 형식이면 건너뛴다)
  function poster(file) {
    return new Promise(function (ok) {
      var v = document.createElement("video"), u = URL.createObjectURL(file), done = false;
      var end = function (b) { if (done) return; done = true; URL.revokeObjectURL(u); ok(b || null); };
      v.muted = true; v.playsInline = true; v.preload = "auto";
      v.onloadeddata = function () { try { v.currentTime = Math.min(1, (v.duration || 2) / 3); } catch (e) { end(); } };
      v.onseeked = function () {
        var w = v.videoWidth, h = v.videoHeight; if (!w || !h) { end(); return; }
        var s = Math.min(1, 1280 / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.round(w * s); c.height = Math.round(h * s);
        c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
        c.toBlob(function (b) { end(b); }, "image/jpeg", 0.82);
      };
      v.onerror = function () { end(); };
      setTimeout(function () { end(); }, 15000);
      v.src = u;
    });
  }
  function bigUpload(item, onProgress) {
    var f = item.file;
    return api("POST", "/api/studio/upload/big", { name: f.name, type: item.type, size: f.size }).then(function (d) {
      var size = d.part, n = Math.ceil(f.size / size), parts = [], i = 0;
      var next = function () {
        if (i >= n) return api("POST", "/api/studio/upload/big/" + d.id + "/done", { parts: parts });
        var k = i++, chunk = f.slice(k * size, Math.min(f.size, (k + 1) * size));
        var tries = 0;
        var go = function () {
          return put("/api/studio/upload/big/" + d.id + "?part=" + (k + 1), chunk, item.type, function (l) { onProgress(k * size + l); })
            .catch(function (e) { if (++tries < 3) return go(); throw e; });
        };
        return go().then(function (p) { parts.push(p); return next(); });
      };
      return next();
    });
  }

  function form(id) {
    var items = [];   // { id?, kind, name, size, file?, type?, url?, youtube?, poster?, state }
    var tags = [];
    var f = el("form", { class: "rc-form st-form" });
    var title = el("input", { name: "title", maxlength: "120", required: true, placeholder: "예) 3학년 AI 연구소 – 나만의 게임 만들기" });
    var desc = el("textarea", { name: "description", rows: "6", maxlength: "5000", placeholder: "작품 소개, 활동 내용, 아이들의 이야기를 적어 주세요." });
    var tagBox = el("div", { class: "st-tagin" });
    var tagIn = el("input", { type: "text", maxlength: "20", placeholder: "태그 입력 후 Enter (예: AI, 미술)", list: "stTagList", "aria-label": "태그 추가" });
    var dl = el("datalist", { id: "stTagList" });
    var sugg = el("div", { class: "st-sugg" });
    var fileIn = el("input", { type: "file", multiple: true, accept: ACCEPT, class: "sr-only", id: "stFiles" });
    var drop = el("label", { class: "st-drop", for: "stFiles" }, [el("b", { text: "사진 · 영상 · HTML 파일 선택" }), el("span", { text: "여기로 끌어다 놓아도 됩니다 · 사진 20MB, 영상 1GB, HTML 10MB 까지" })]);
    var ytIn = el("input", { type: "url", placeholder: "https://youtu.be/…", "aria-label": "유튜브 주소" });
    var ytBtn = el("button", { class: "btn line sm", type: "button", text: "유튜브 영상 추가" });
    var listEl = el("ol", { class: "st-items" });
    var msg = el("div", { class: "full rc-msg", role: "status" });
    var submit = el("button", { class: "btn navy", type: "submit", text: id ? "수정 저장" : "올리기" });

    function drawTags() {
      tagBox.innerHTML = "";
      tags.forEach(function (t, i) { tagBox.appendChild(el("span", { class: "st-chip" }, ["#" + t, el("button", { type: "button", "aria-label": t + " 태그 빼기", text: "×", onclick: function () { tags.splice(i, 1); drawTags(); } })])); });
      tagBox.appendChild(tagIn);
      sugg.innerHTML = "";
      var pool = allTags.concat(SUGGEST).filter(function (t, i, a) { return a.indexOf(t) === i && tags.indexOf(t) < 0; }).slice(0, 14);
      dl.innerHTML = ""; pool.forEach(function (t) { dl.appendChild(el("option", { value: t })); });
      if (pool.length) { sugg.appendChild(el("span", { text: "추천:" })); pool.forEach(function (t) { sugg.appendChild(el("button", { type: "button", class: "st-tag", text: "#" + t, onclick: function () { addTag(t); } })); }); }
    }
    function addTag(v) {
      String(v).split(",").forEach(function (t) { t = t.replace(/^#/, "").replace(/\s+/g, " ").trim().slice(0, 20); if (t && tags.indexOf(t) < 0 && tags.length < 10) tags.push(t); });
      tagIn.value = ""; drawTags(); tagIn.focus();
    }
    tagIn.addEventListener("keydown", function (e) {
      if ((e.key === "Enter" || e.key === ",") && !e.isComposing) { e.preventDefault(); addTag(tagIn.value); }
      else if (e.key === "Backspace" && !tagIn.value && tags.length) { tags.pop(); drawTags(); }
    });
    tagIn.addEventListener("change", function () { if (tagIn.value.trim()) addTag(tagIn.value); });

    function drawItems() {
      listEl.innerHTML = "";
      items.forEach(function (it, i) {
        var label = it.kind === "image" ? "사진" : it.kind === "video" ? "영상" : it.kind === "html" ? "HTML" : "유튜브";
        var thumb = it.kind === "image" && (it.preview || it.url) ? el("img", { src: it.preview || it.url, alt: "" }) : el("span", { class: "st-ic", text: it.kind === "html" ? "</>" : it.kind === "youtube" ? "▶" : "🎬" });
        var bar = it.state === "up" ? el("progress", { max: "100", value: String(it.pct || 0) }) : null;
        listEl.appendChild(el("li", { class: it.state === "err" ? "err" : "" }, [
          el("div", { class: "st-th" }, [thumb]),
          el("div", { class: "st-in" }, [
            el("b", { text: it.name }),
            el("small", { text: label + (it.size ? " · " + mb(it.size) : "") + (it.state === "wait" ? " · 올리기 대기" : it.state === "up" ? " · 올리는 중 " + (it.pct || 0) + "%" : it.state === "err" ? " · " + it.error : "") }),
            bar
          ]),
          el("div", { class: "st-ia" }, [
            el("button", { type: "button", class: "st-mv", "aria-label": "위로", text: "↑", disabled: i === 0 || busy ? true : null, onclick: function () { items.splice(i - 1, 0, items.splice(i, 1)[0]); drawItems(); } }),
            el("button", { type: "button", class: "st-mv", "aria-label": "아래로", text: "↓", disabled: i === items.length - 1 || busy ? true : null, onclick: function () { items.splice(i + 1, 0, items.splice(i, 1)[0]); drawItems(); } }),
            el("button", { type: "button", class: "st-rm", "aria-label": it.name + " 빼기", text: "×", disabled: busy ? true : null, onclick: function () { if (it.preview) URL.revokeObjectURL(it.preview); items.splice(i, 1); drawItems(); } })
          ])
        ]));
      });
    }
    function addFiles(files) {
      [].forEach.call(files, function (file) {
        var t = typeOf(file);
        if (!t) { msg.className = "full rc-msg err"; msg.textContent = file.name + ": 사진(JPG·PNG·WEBP·GIF), 영상(MP4·MOV·WEBM), HTML 파일만 올릴 수 있습니다."; return; }
        var max = t.kind === "image" ? 20 : t.kind === "html" ? 10 : 1024;
        if (file.size > max * 1048576) { msg.className = "full rc-msg err"; msg.textContent = file.name + ": 파일이 너무 큽니다. (" + (t.kind === "image" ? "사진 20MB" : t.kind === "html" ? "HTML 10MB" : "영상 1GB") + " 까지)"; return; }
        items.push({ kind: t.kind, type: t.type, name: file.name, size: file.size, file: file, state: "wait", preview: t.kind === "image" ? URL.createObjectURL(file) : "" });
      });
      drawItems();
    }
    fileIn.onchange = function () { addFiles(fileIn.files); fileIn.value = ""; };
    ["dragenter", "dragover"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("on"); }); });
    ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove("on"); }); });
    drop.addEventListener("drop", function (e) { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });
    ytBtn.onclick = function () {
      var u = ytIn.value.trim(), m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(u);
      if (!m) { msg.className = "full rc-msg err"; msg.textContent = "유튜브 영상 주소를 확인해 주세요."; return; }
      items.push({ kind: "youtube", name: "YouTube " + m[1], youtube: m[1], state: "done" }); ytIn.value = ""; msg.textContent = ""; drawItems();
    };

    f.appendChild(el("label", { class: "full" }, [el("span", {}, ["제목 ", el("i", { text: "*" })]), title]));
    f.appendChild(el("label", { class: "full" }, [el("span", { text: "설명" }), desc]));
    f.appendChild(el("div", { class: "full st-field" }, [el("span", { class: "st-lbl", text: "태그 (10개까지)" }), tagBox, dl, sugg]));
    f.appendChild(el("div", { class: "full st-field" }, [el("span", { class: "st-lbl", text: "사진 · 영상 · HTML 파일" }), fileIn, drop, el("div", { class: "st-yt" }, [ytIn, ytBtn]), listEl,
      el("p", { class: "st-hint", text: "↑↓ 로 보이는 순서를 바꿀 수 있습니다. 큰 사진은 자동으로 줄여서 올립니다. 아이폰 영상(MOV)은 일부 브라우저에서 재생되지 않을 수 있어 MP4 를 권장합니다." })]));
    f.appendChild(el("div", { class: "full rc-form-actions" }, [submit, el("a", { class: "btn line", href: id ? "#post/" + id : "#", text: "취소" })]));
    f.appendChild(msg);
    view.appendChild(el("div", { class: "st-formwrap" }, [
      el("a", { class: "sr-back", href: id ? "#post/" + id : "#", text: "← " + (id ? "게시물로" : "목록으로") }),
      el("h2", { class: "sr-h", text: id ? "작품 게시물 수정" : "작품 올리기" }),
      f
    ]));
    drawTags(); drawItems();
    if (!allTags.length) api("GET", "/api/studio/posts?q=%00").then(function (d) { allTags = d.tags.map(function (t) { return t.name; }); if (!d.can_write) gate("직원만 올릴 수 있습니다", "창작 스튜디오 게시물은 승인된 직원 계정으로 올릴 수 있습니다."); drawTags(); }, function () {});
    if (id) api("GET", "/api/studio/posts/" + encodeURIComponent(id) + "?edit=1").then(function (d) {
      var p = d.post;
      if (!p.can_edit) { gate("수정할 수 없습니다", "직접 올린 게시물만 고칠 수 있습니다."); return; }
      title.value = p.title; desc.value = p.description; tags = p.tags.slice(); drawTags();
      items = p.media.map(function (m) { return { id: m.id, kind: m.kind, name: m.kind === "youtube" ? "YouTube " + m.youtube : m.name, size: m.size, url: m.url, youtube: m.youtube, state: "done" }; });
      drawItems();
    }, err(view));

    var busy = false;
    window.addEventListener("beforeunload", function (e) { if (busy) { e.preventDefault(); e.returnValue = ""; } });
    f.onsubmit = function (e) {
      e.preventDefault();
      if (busy) return;
      if (tagIn.value.trim()) addTag(tagIn.value);
      if (!title.value.trim()) { title.focus(); return; }
      if (!items.length && !desc.value.trim()) { msg.className = "full rc-msg err"; msg.textContent = "사진·영상·HTML 파일이나 설명을 하나 이상 넣어 주세요."; return; }
      busy = true; submit.disabled = true; msg.className = "full rc-msg"; msg.textContent = "파일을 올리고 있습니다. 창을 닫지 말아 주세요…";
      drawItems();
      var todo = items.filter(function (it) { return it.file && !it.id; });
      var step = function (k) {
        if (k >= todo.length) return Promise.resolve();
        var it = todo[k]; it.state = "up"; it.pct = 0; drawItems();
        var prog = function (total) { return function (l) { var p = Math.min(99, Math.round(l / total * 100)); if (p !== it.pct) { it.pct = p; var pr = listEl.children[items.indexOf(it)]; if (pr) { var bar = $("progress", pr), sm = $("small", pr); if (bar) bar.value = p; if (sm) sm.textContent = sm.textContent.replace(/\d+%$/, p + "%"); } } }; };
        var job;
        if (it.kind === "image") job = shrink(it.file, it.type).then(function (s) { it.size = s.blob.size; return put("/api/studio/upload?name=" + encodeURIComponent(it.name) + "&type=" + encodeURIComponent(s.type), s.blob, s.type, prog(s.blob.size)); });
        else if (it.kind === "video" && it.file.size > 45 * 1048576) job = bigUpload(it, prog(it.file.size));
        else job = put("/api/studio/upload?name=" + encodeURIComponent(it.name) + "&type=" + encodeURIComponent(it.type), it.file, it.type, prog(it.file.size));
        return job.then(function (d) {
          it.id = d.id; it.state = "done"; it.pct = 100;
          if (it.kind !== "video") return;
          return poster(it.file).then(function (b) { if (b) return put("/api/studio/upload?poster=1&posterOf=" + d.id + "&name=" + encodeURIComponent(it.name + ".jpg") + "&type=image/jpeg", b, "image/jpeg").catch(function () {}); });
        }).then(function () { drawItems(); return step(k + 1); }, function (er) { it.state = "err"; it.error = er.message; drawItems(); throw er; });
      };
      step(0).then(function () {
        msg.textContent = "저장하고 있습니다…";
        var data = { title: title.value, description: desc.value, tags: tags, media: items.map(function (it) { return it.kind === "youtube" ? "yt:https://youtu.be/" + it.youtube : it.id; }) };
        return id ? api("PUT", "/api/studio/posts/" + id, data).then(function () { return { id: id }; }) : api("POST", "/api/studio/posts", data);
      }).then(function (d) {
        busy = false; items.forEach(function (it) { if (it.preview) URL.revokeObjectURL(it.preview); });
        location.hash = "post/" + d.id;
      }, function (er) {
        busy = false; submit.disabled = false; drawItems();
        msg.className = "full rc-msg err"; msg.textContent = er.message + " 다시 ‘" + submit.textContent + "’을 누르면 남은 파일부터 이어서 올립니다.";
      });
    };
  }
})();
