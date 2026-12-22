// 폭스러닝센터 사이트 API — Cloudflare Worker + D1
//
//  공개      GET  /api/recruit             채용공고 목록
//            GET  /api/recruit/:id         채용공고 한 건 (조회수 +1)
//  로그인    POST /api/auth/login          { username, password } → { token, user }
//            GET  /api/auth/me             현재 사용자
//            POST /api/auth/password       { current, next } 비밀번호 변경
//  관리자    POST   /api/recruit           새 공고
//            PUT    /api/recruit/:id       공고 수정
//            DELETE /api/recruit/:id       공고 삭제
//            GET    /api/admin/users       계정 목록
//            POST   /api/admin/users       계정 추가 { username, name, password, role }
//  SEL 칼럼  GET  /api/columns             공개 글 목록 (?all=1 + 관리자 → 임시 저장 글 포함)
//            GET  /api/columns/:id         글 한 건 (조회수 +1)
//            POST/PUT/DELETE /api/columns[/:id]   관리자
//            POST /api/images              사진 올리기 (관리자, 본문 = 이미지 바이트)
//            GET  /api/images/:id          사진 보기 (공개, 오래 캐시)
//  회원      POST /api/members/signup      가입 신청 { kind: parent|staff } (관리자 승인 후 이용)
//            DELETE /api/members/me        회원 탈퇴 { password }
//            GET  /api/admin/members       학부모 회원 목록 (관리자)
//            POST /api/admin/members/:id/(approve|reject|reset|promote)   승인 · 거절 · 임시 비밀번호 · 관리자 권한(직원)
//            DELETE /api/admin/members/:id 회원 삭제 (관리자)
//  폭스뉴스  GET  /api/news/:num           본문 (승인된 학부모 · 관리자)
//            GET  /api/news/:num/photo/:i  사진 (승인된 학부모 · 관리자)
//            GET  /api/news/:num/img/:i    상세 API 로 받은 본문 사진 (승인된 학부모 · 관리자)
//            POST /api/news/sync?page=N    news.foxconnect.kr 에서 본문·사진 가져오기 (매일 사이트 빌드 때 호출)
//            (FOXNEWS_API_KEY 비밀값이 있으면 상세 API 로 본문 HTML 과 본문 사진 전체를 가져온다)
//  좋아요·댓글 (kind = news | column | notice, id = 글 번호)
//            GET  /api/rx/:kind/:id        좋아요 수 · 내가 눌렀는지 · 댓글 목록 (폭스뉴스는 회원만)
//            POST /api/rx/:kind/:id/like   좋아요 누르기/취소 (승인된 회원 · 관리자)
//            POST /api/rx/:kind/:id/comments  댓글 쓰기 { body } (승인된 회원 · 관리자)
//            DELETE /api/rx/comments/:cid  댓글 지우기 (쓴 사람 · 관리자)
//            POST /api/rx/:kind/:id/view   조회수 +1 (누구나, 브라우저에서 12시간에 한 번)
//            GET  /api/rx/stats?kind=K     목록용 조회수 · 좋아요 수 (누구나, 숫자만)
//  자료실    GET  /api/staff/home            바로가기 링크 (승인된 직원 · 관리자)
//            GET/POST /api/staff/posts       직원 게시판 목록 · 글쓰기
//            GET/PUT/DELETE /api/staff/posts/:id   글 보기(댓글 포함) · 수정 · 삭제 (쓴 사람 · 관리자)
//            POST /api/staff/posts/:id/comments · DELETE /api/staff/comments/:id
//            GET  /api/staff/events?from=YYYY-MM-DD&to=YYYY-MM-DD   캘린더
//            POST /api/staff/events · PUT/DELETE /api/staff/events/:id
//  창작 스튜디오  /api/studio/*  (src/studio.js 참고: 승인된 회원이 보고, 직원이 올린다)
//  방문통계  POST /api/stat/hit             페이지 방문 기록 (쿠키 없음, IP 저장 안 함)
//            GET  /api/admin/stats?days=N  관리자 화면 '방문 통계' (관리자)
//
// 로그인 토큰은 HMAC 서명한 짧은 문자열(7일)이며 Authorization: Bearer 로 보낸다.
// 사이트(github.io)와 API(workers.dev)의 주소가 달라 쿠키 대신 이 방식을 쓴다.

import { studio, studioCleanup } from "./studio.js";

const TOKEN_DAYS = 7;
const PBKDF2_ITER = 100000;
const MAX_FAILS = 10;          // 15분 안에 이만큼 틀리면 잠시 잠근다
const enc = new TextEncoder();

// ── 응답 도우미 ─────────────────────────────────────────
function cors(req, env) {
  const origin = req.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const h = { "Vary": "Origin" };
  if (allowed.includes(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Headers"] = "Content-Type, Authorization";
    h["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}
const json = (req, env, data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors(req, env) },
  });
const fail = (req, env, status, message) => json(req, env, { error: message }, status);

// ── 암호 · 토큰 ─────────────────────────────────────────
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export async function hashPassword(password, saltHex) {
  const salt = saltHex ? Uint8Array.from(saltHex.match(/../g).map((h) => parseInt(h, 16))) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITER }, key, 256);
  return { salt: hex(salt), hash: hex(bits) };
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function hmacKey(env) {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) throw new Error("SESSION_SECRET is not set");
  return crypto.subtle.importKey("raw", enc.encode(env.SESSION_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function makeToken(env, user) {
  const payload = b64u(enc.encode(JSON.stringify({ uid: user.id, role: user.role, exp: Date.now() + TOKEN_DAYS * 864e5 })));
  const sig = b64u(await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(payload)));
  return `${payload}.${sig}`;
}
async function readToken(env, req) {
  const m = /^Bearer\s+([\w-]+)\.([\w-]+)$/.exec(req.headers.get("Authorization") || "");
  if (!m) return null;
  const ok = await crypto.subtle.verify("HMAC", await hmacKey(env), fromB64u(m[2]), enc.encode(m[1]));
  if (!ok) return null;
  const p = JSON.parse(new TextDecoder().decode(fromB64u(m[1])));
  if (!p.exp || p.exp < Date.now()) return null;
  // 역할은 매번 DB에서 다시 읽는다 (권한이 바뀌거나 계정이 지워지면 바로 반영)
  return env.DB.prepare("SELECT id, username, name, role, must_change, status, kind FROM users WHERE id = ?").bind(p.uid).first();
}

// ── 입력 검사 ───────────────────────────────────────────
async function body(req) {
  try { return await req.json(); } catch { return null; }
}
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
function postFields(b) {
  const title = str(b.title, 120);
  const text = str(b.body, 20000);
  if (!title || !text) return { error: "제목과 내용을 입력해 주세요." };
  const deadline = str(b.deadline, 10);
  if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return { error: "마감일 형식이 올바르지 않습니다." };
  return {
    title, body: text,
    category: str(b.category, 60),
    employment: str(b.employment, 30),
    deadline: deadline || null,
    status: b.status === "closed" ? "closed" : "open",
  };
}

function columnFields(b) {
  const title = str(b.title, 150);
  const text = typeof b.body === "string" ? b.body.replace(/\r\n/g, "\n").trim().slice(0, 60000) : "";
  if (!title || !text) return { error: "제목과 내용을 입력해 주세요." };
  const cover = (text.match(/!\[[^\]]*\]\((https:\/\/[^)\s]+)\)/) || [])[1] || null;
  return { title, body: text, category: str(b.category, 40), status: b.status === "draft" ? "draft" : "published", cover };
}
// 새 글을 공개하면 사이트를 다시 만들도록 GitHub Actions 를 깨운다 (GITHUB_TOKEN 비밀값이 있을 때만)
async function triggerRebuild(env, ctx) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) return;
  const job = fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/site.yml/dispatches`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "User-Agent": "foxlc-api", "Content-Type": "application/json" },
    body: JSON.stringify({ ref: "main" }),
  }).catch(() => {});
  if (ctx && ctx.waitUntil) ctx.waitUntil(job);
}

// ── 폭스뉴스 (학부모 전용) ───────────────────────────────
const NEWS_HOST = "https://news.foxconnect.kr";
const NEWS_LIST = (page) => `${NEWS_HOST}/embed/fox/news/foxNewsList.do?searchSiteId=SITE_00000&pageIndex=${page}&searchCondition=ALL&searchNewsTyCode=NEWS&searchKeyword=`;
const NEWS_MIN = 6860;          // 이 번호보다 오래된 글은 가져오지 않는다 (사이트와 같은 기준)
const NEWS_MAX_PHOTOS = 20;
const NEWS_PHOTO_BUDGET = 30;   // 한 번 호출에 내려받는 사진 수 (나머지는 다음 호출에서)
const UA = "Mozilla/5.0 (compatible; foxlc-api)";

function unescapeHtml(t) {
  return t
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/﻿/g, "");
}
const cleanHtml = (t) => unescapeHtml(t.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
function parseNewsList(html) {
  return html.split('news-item" data-news-id="').slice(1).map((chunk) => {
    const newsId = chunk.slice(0, chunk.indexOf('"'));
    const date = (chunk.match(/card-regist-date">\s*(\d{4}\.\d{2}\.\d{2})/) || [])[1] || "";
    const titleBlock = chunk.split("card-title")[1] || "";
    let title = cleanHtml((titleBlock.match(/<a[^>]*>([\s\S]*?)<\/a>/) || [])[1] || "");
    if (/^\[[^\]]+\]$/.test(title)) title += " 소식";
    const cn = chunk.split('card-news-cn"')[1] || "";
    const text = cleanHtml((cn.match(/<span>([\s\S]*?)<\/span>/) || [])[1] || "");
    const atch = (chunk.match(/card-img-top[\s\S]*?getThumbnail\.do\?atchFileId=([A-Za-z0-9_]+)/) || [])[1] || "";
    const parts = text.split(/(?:\s+\.){3,}\s*/).map((x) => x.trim()).filter(Boolean);
    return { newsId, num: parseInt(newsId.replace(/\D/g, ""), 10), date, title, atch, before: parts[0] || "", after: parts.slice(1) };
  }).filter((x) => x.newsId && x.title && x.num >= NEWS_MIN);
}
async function syncNewsPage(env, page) {
  const res = await fetch(NEWS_LIST(page), { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`news list HTTP ${res.status}`);
  const items = parseNewsList(await res.text());
  for (const it of items) {
    const prev = await env.DB.prepare("SELECT atch FROM news_posts WHERE num = ?").bind(it.num).first();
    if (prev && prev.atch !== it.atch) {   // 원본에서 사진 묶음이 바뀌면 다시 받는다
      await env.DB.prepare("DELETE FROM news_photos WHERE num = ?").bind(it.num).run();
      await env.DB.prepare("UPDATE news_posts SET photos = 0, photos_done = 0 WHERE num = ?").bind(it.num).run();
    }
    await env.DB.prepare(
      `INSERT INTO news_posts (num, news_id, title, date, before_text, after_json, atch) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(num) DO UPDATE SET title = excluded.title, date = excluded.date, before_text = excluded.before_text,
         after_json = excluded.after_json, atch = excluded.atch, synced_at = datetime('now')`
    ).bind(it.num, it.newsId, it.title, it.date, it.before, JSON.stringify(it.after), it.atch).run();
  }
  const nums = items.map((x) => x.num);
  if (env.FOXNEWS_API_KEY) return syncNewsDetails(env, page, items, nums);
  // 사진: 아직 받지 않은 글만, 한 번에 NEWS_PHOTO_BUDGET 장까지
  let budget = NEWS_PHOTO_BUDGET;
  const pending = nums.length ? (await env.DB.prepare(
    `SELECT num, atch FROM news_posts WHERE photos_done = 0 AND num IN (${nums.map(() => "?").join(",")}) ORDER BY num DESC`
  ).bind(...nums).all()).results : [];
  for (const post of pending) {
    if (budget <= 0) break;
    if (!post.atch) { await env.DB.prepare("UPDATE news_posts SET photos = 0, photos_done = 1 WHERE num = ?").bind(post.num).run(); continue; }
    const have = (await env.DB.prepare("SELECT COUNT(*) AS n FROM news_photos WHERE num = ?").bind(post.num).first()).n;
    let idx = have, finished = false;
    while (budget > 0 && idx < NEWS_MAX_PHOTOS) {
      budget--;
      const r = await fetch(`${NEWS_HOST}/fms/getImage.do?atchFileId=${post.atch}&fileSn=${idx}`, { headers: { "User-Agent": UA } });
      const type = (r.headers.get("content-type") || "").split(";")[0].trim();
      const buf = r.ok ? await r.arrayBuffer() : new ArrayBuffer(0);
      if (!buf.byteLength || !type.startsWith("image/")) { finished = true; break; }
      if (buf.byteLength > 1900000) { idx++; continue; }   // D1 한 칸 한도를 넘는 사진은 건너뛴다
      await env.DB.prepare("INSERT OR REPLACE INTO news_photos (num, idx, mime, data) VALUES (?, ?, ?, ?)").bind(post.num, idx, type, buf).run();
      idx++;
    }
    if (idx >= NEWS_MAX_PHOTOS) finished = true;
    if (finished) {
      const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM news_photos WHERE num = ?").bind(post.num).first()).n;
      await env.DB.prepare("UPDATE news_posts SET photos = ?, photos_done = 1 WHERE num = ?").bind(n, post.num).run();
    }
  }
  const left = nums.length ? (await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM news_posts WHERE photos_done = 0 AND num IN (${nums.map(() => "?").join(",")})`
  ).bind(...nums).first()).n : 0;
  return { page, items: items.length, more: left > 0, oldest: items.length ? Math.min(...nums) : null };
}
// ── 폭스뉴스 상세 API ──
// 문서: FOX CONNECT 제공 「뉴스 상세 조회 API」. 키는 서버 비밀값(FOXNEWS_API_KEY)에만 두고, 폭스뉴스 주소로만 보낸다.
const NEWS_API_HOST = "news.foxconnect.kr";
const NEWS_IMG_BUDGET = 24;          // 한 번 호출에 받는 사진 수 (나머지는 다음 호출에서 이어 받는다)
const NEWS_IMG_MAX = 15 * 1048576;   // 이보다 큰 원본은 건너뛴다
const NEWS_IMG_PART = 1500000;       // D1 한 칸 한도 아래로 나눠 저장
const NEWS_IMG_SHRINK = 400 * 1024;  // 이보다 크면 (가능할 때) 가로 1600px 로 줄여 저장
const IMG_PH = "foxlc-img:";         // 저장된 본문의 사진 자리 표시 (브라우저가 /img/:i 로 바꿔 보여 준다)

function newsApiHeaders(env, extra) {
  return { "X-Api-Key": env.FOXNEWS_API_KEY, Accept: "application/json", "User-Agent": UA, ...(extra || {}) };
}
// 원본 주소: 기본은 폭스뉴스. (로컬 시험 때만 FOXNEWS_API_ORIGIN 으로 바꾼다)
const newsOrigin = (env) => env.FOXNEWS_API_ORIGIN || "https://" + NEWS_API_HOST;
const isNewsApiUrl = (env, u) => { try { const x = new URL(u); return x.origin === newsOrigin(env) && x.pathname.startsWith("/api/news/"); } catch { return false; } };

async function fetchNewsImage(env, img) {
  if (img.data) {   // 본문에 직접 들어 있던 data: 이미지
    const m = /^data:(image\/(?:png|jpeg|gif|webp|bmp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(img.url);
    if (!m) return null;
    const bin = atob(m[2].replace(/\s+/g, ""));
    const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return { mime: m[1].toLowerCase(), buf: u8.buffer };
  }
  let x; try { x = new URL(img.url); } catch { return null; }
  if (x.protocol !== "https:" && x.protocol !== "http:") return null;
  // 키는 폭스뉴스 이미지 다운로드 API 주소에만 보낸다 (외부 사이트로 키가 새지 않도록)
  const withKey = img.requiresApiKey === true && isNewsApiUrl(env, img.url);
  const r = await fetch(img.url, { headers: withKey ? { "X-Api-Key": env.FOXNEWS_API_KEY, "User-Agent": UA } : { "User-Agent": UA }, redirect: withKey ? "manual" : "follow" });
  if (!r.ok) return null;
  const mime = (r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!/^image\/(jpeg|png|gif|webp|bmp)$/.test(mime)) return null;
  const len = Number(r.headers.get("content-length") || 0);
  if (len > NEWS_IMG_MAX) return null;
  const buf = await r.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > NEWS_IMG_MAX || (len && buf.byteLength !== len)) return null;
  return { mime, buf };
}
async function shrinkImage(env, got) {
  if (!env.IMAGES || got.buf.byteLength <= NEWS_IMG_SHRINK || got.mime === "image/gif") return got;
  try {
    const out = await env.IMAGES.input(new Response(got.buf).body).transform({ width: 1600, fit: "scale-down" }).output({ format: "image/jpeg", quality: 82 });
    const buf = await out.response().arrayBuffer();
    if (buf.byteLength && buf.byteLength < got.buf.byteLength) return { mime: "image/jpeg", buf };
  } catch (e) { console.log("image shrink skipped", String(e && e.message || e)); }
  return got;
}
async function storeNewsImage(env, num, idx, got) {
  const stmts = [env.DB.prepare("DELETE FROM news_imgs WHERE num = ? AND idx = ?").bind(num, idx)];
  for (let off = 0, part = 0; off < got.buf.byteLength; off += NEWS_IMG_PART, part++)
    stmts.push(env.DB.prepare("INSERT INTO news_imgs (num, idx, part, mime, data) VALUES (?, ?, ?, ?, ?)").bind(num, idx, part, got.mime, got.buf.slice(off, off + NEWS_IMG_PART)));
  await env.DB.batch(stmts);
}

// 본문 HTML 정리: 허용한 태그·속성만 남기고, 사진 주소는 저장한 사진 자리 표시로 바꾼다.
const H_DROP = new Set("script style noscript object embed applet form input button textarea select option svg math template link meta base frame frameset head title video audio source track canvas dialog".split(" "));
const H_KEEP = {
  p: [], br: [], span: [], div: [], strong: [], b: [], em: [], i: [], u: [], s: [], strike: [], del: [], ins: [], sub: [], sup: [], small: [], mark: [],
  h1: [], h2: [], h3: [], h4: [], h5: [], h6: [], ul: [], ol: ["start"], li: [], blockquote: [], pre: [], code: [], hr: [], figure: [], figcaption: [],
  table: [], thead: [], tbody: [], tfoot: [], tr: [], th: ["colspan", "rowspan"], td: ["colspan", "rowspan"], caption: [], colgroup: [], col: ["span"],
  a: ["href"], img: ["src", "alt"], iframe: ["src"],
};
const H_STYLE = new Set(["text-align", "color", "background-color", "font-weight", "font-style", "text-decoration"]);
function cleanStyle(v) {
  return String(v || "").split(";").map((d) => {
    const i = d.indexOf(":"); if (i < 0) return "";
    const k = d.slice(0, i).trim().toLowerCase(), val = d.slice(i + 1).trim();
    return H_STYLE.has(k) && /^[#a-z0-9(),.%\s-]{1,60}$/i.test(val) && !/url|expression|var\(/i.test(val) ? `${k}:${val}` : "";
  }).filter(Boolean).join(";");
}
const unAmp = (v) => String(v || "").replace(/&amp;/g, "&");
function youtubeEmbed(src) {
  let x; try { x = new URL(src, "https://" + NEWS_API_HOST); } catch { return ""; }
  const h = x.hostname.replace(/^www\./, "");
  if ((h === "youtube.com" || h === "youtube-nocookie.com") && /^\/embed\/[\w-]{6,20}$/.test(x.pathname)) return "https://www.youtube-nocookie.com" + x.pathname;
  if (h === "player.vimeo.com" && /^\/video\/\d+$/.test(x.pathname)) return "https://player.vimeo.com" + x.pathname;
  return "";
}
async function sanitizeNewsHtml(html, srcToIdx) {
  const keep = (el) => {
    const tag = el.tagName.toLowerCase();
    if (H_DROP.has(tag)) { el.remove(); return; }
    if (tag === "iframe") {
      const src = el.getAttribute("src") || "";
      const yt = youtubeEmbed(unAmp(src));
      if (yt) { el.replace(`<div class="mb-embed"><iframe src="${yt}" loading="lazy" allowfullscreen allow="encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" title="동영상"></iframe></div>`, { html: true }); return; }
      if (/\/embed\/fms\/embedVideo\.do/.test(src)) { el.replace(`<p class="mb-video-note">동영상은 폭스뉴스 원문에서 볼 수 있습니다.</p>`, { html: true }); return; }
      el.remove(); return;
    }
    const allowed = H_KEEP[tag];
    if (!allowed) { el.removeAndKeepContent(); return; }
    const attrs = [...el.attributes];
    let style = "";
    for (const [name, value] of attrs) {
      const n = name.toLowerCase();
      if (n === "style") style = cleanStyle(value);
      if (!allowed.includes(n)) el.removeAttribute(name);
    }
    if (style) el.setAttribute("style", style);
    if (tag === "img") {
      const src = el.getAttribute("src") || "";
      const idx = srcToIdx.has(src) ? srcToIdx.get(src) : srcToIdx.get(unAmp(src));
      if (idx === undefined) { el.remove(); return; }
      el.setAttribute("src", IMG_PH + idx);
      el.setAttribute("loading", "lazy");
    }
    if (tag === "a") {
      const href = unAmp(el.getAttribute("href") || "").trim();
      if (/^https?:\/\//i.test(href)) { el.setAttribute("target", "_blank"); el.setAttribute("rel", "noopener noreferrer"); }
      else if (!/^(#|mailto:)/i.test(href)) el.removeAttribute("href");
    }
  };
  const res = new HTMLRewriter()
    .on("*", { element: keep })
    .onDocument({ comments(c) { c.remove(); }, doctype() {} })
    .transform(new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
  return (await res.text()).trim();
}

// 글 하나: 상세 → 사진(남은 것만) → 본문 정리 · 저장. 반환: 쓴 외부 요청 수, 아직 남았는지
async function syncNewsDetail(env, post, budget) {
  const headers = newsApiHeaders(env, post.detail_state === 1 && post.detail_lm ? { "If-Modified-Since": post.detail_lm } : null);
  const r = await fetch(`${newsOrigin(env)}/api/news/${encodeURIComponent(post.news_id)}`, { headers, redirect: "manual" });
  let used = 1;
  if (r.status === 304) return { used, pending: false };
  if (r.status === 404) {
    await env.DB.prepare("UPDATE news_posts SET detail_state = 2 WHERE num = ?").bind(post.num).run();
    return { used, pending: false };
  }
  if (!r.ok) { console.log("news detail", post.num, r.status); return { used, pending: false, error: r.status }; }
  const d = await r.json();
  const news = d && d.success && d.data && d.data.news;
  if (!news || typeof news.contentHtml !== "string") return { used, pending: false, error: "format" };
  const lm = r.headers.get("last-modified") || "";
  // 원본이 고쳐졌으면 사진을 처음부터 다시 받는다
  if (post.detail_lm && lm && lm !== post.detail_lm) await env.DB.prepare("DELETE FROM news_imgs WHERE num = ?").bind(post.num).run();
  if (lm !== post.detail_lm) await env.DB.prepare("UPDATE news_posts SET detail_lm = ?, detail_state = 0 WHERE num = ?").bind(lm, post.num).run();

  const list = (Array.isArray(news.images) ? news.images : []).filter((x) => x && typeof x.url === "string")
    .map((x) => ({ url: x.url, requiresApiKey: x.requiresApiKey === true, source: x.source }));
  const seen = new Set(list.map((x) => x.url));
  for (const m of news.contentHtml.matchAll(/src\s*=\s*["'](data:image\/[a-z]+;base64,[^"']+)["']/gi))
    if (!seen.has(m[1])) { seen.add(m[1]); list.push({ url: m[1], data: true, source: "BODY" }); }

  const have = new Set((await env.DB.prepare("SELECT DISTINCT idx FROM news_imgs WHERE num = ?").bind(post.num).all()).results.map((x) => x.idx));
  const failed = new Set((await env.DB.prepare("SELECT value FROM meta WHERE key = ?").bind("news_img_fail_" + post.num).first() || { value: "" }).value.split(",").filter(Boolean).map(Number));
  let pending = false;
  for (let i = 0; i < list.length; i++) {
    if (have.has(i) || failed.has(i)) continue;
    if (used >= budget) { pending = true; break; }
    used++;
    let got = null;
    try { got = await fetchNewsImage(env, list[i]); } catch (e) { got = null; }
    if (!got) { failed.add(i); continue; }
    got = await shrinkImage(env, got);
    await storeNewsImage(env, post.num, i, got);
    have.add(i);
  }
  await env.DB.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)").bind("news_img_fail_" + post.num, [...failed].join(",")).run();
  if (pending) return { used, pending };

  const srcToIdx = new Map();
  list.forEach((x, i) => { if (have.has(i)) srcToIdx.set(x.url, i); });
  let html = await sanitizeNewsHtml(news.contentHtml, srcToIdx);
  // 본문에 없는 첨부 사진은 글 끝에 붙인다
  const extra = list.map((x, i) => i).filter((i) => have.has(i) && !html.includes(`"${IMG_PH}${i}"`));
  if (extra.length) html += `\n<div class="mb-gallery">${extra.map((i) => `<figure><img src="${IMG_PH}${i}" alt="" loading="lazy"></figure>`).join("")}</div>`;
  await env.DB.batch([
    env.DB.prepare("UPDATE news_posts SET html = ?, imgs = ?, detail_state = 1 WHERE num = ?").bind(html, have.size, post.num),
    env.DB.prepare("DELETE FROM news_photos WHERE num = ?").bind(post.num),   // 예전 방식 사진은 더 쓰지 않는다
    env.DB.prepare("DELETE FROM meta WHERE key = ?").bind("news_img_fail_" + post.num),
  ]);
  return { used, pending: false };
}
async function syncNewsDetails(env, page, items, nums) {
  if (!nums.length) return { page, items: 0, more: false, oldest: null };
  const ph = nums.map(() => "?").join(",");
  // 아직 안 받은 글 먼저, 그다음 받은 글의 수정 여부(If-Modified-Since: 원본이 304 로 가볍게 답한다)
  const { results } = await env.DB.prepare(
    `SELECT num, news_id, detail_lm, detail_state FROM news_posts WHERE detail_state != 2 AND num IN (${ph}) ORDER BY (detail_state = 1), num DESC`
  ).bind(...nums).all();
  let used = 0, more = false, errors = 0;
  for (const post of results) {
    if (used >= NEWS_IMG_BUDGET) { more = results.some((p) => p.detail_state !== 1); break; }
    let r;
    try { r = await syncNewsDetail(env, post, NEWS_IMG_BUDGET - used); }
    catch (e) { console.log("news detail failed", post.num, String(e && e.message || e)); r = { used: 1, pending: false, error: "network" }; }
    used += r.used;
    if (r.error) errors++;
    if (r.pending) { more = true; break; }
  }
  return { page, items: items.length, more, oldest: Math.min(...nums), detail: true, errors };
}

// 연구원 자료실: 승인된 직원 회원 또는 관리자
const isStaff = (me) => me && (me.role === "admin" || (me.role === "member" && me.status === "approved" && me.kind === "staff"));
const STAFF_LINKS = [
  { title: "학생 성장 관리 시스템", desc: "학생별 성장 기록과 리포트", url: "https://foxlc-staff.seanyang92.workers.dev/fox-growth#/dash", icon: "growth" },
  { title: "감정체크", desc: "학생 감정체크 화면", url: "https://foxlc.seanyang92.workers.dev/emotion_check_3", icon: "emotion" },
];
const ymdOk = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const COLORS = ["navy", "mint", "orange", "purple", "red", "gray"];
function eventFields(b) {
  const title = str(b.title, 80);
  if (!title) return { error: "일정 제목을 입력해 주세요." };
  if (!ymdOk(b.start_date)) return { error: "날짜를 선택해 주세요." };
  const end = ymdOk(b.end_date) && b.end_date >= b.start_date ? b.end_date : b.start_date;
  const time = typeof b.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time) ? b.time : "";
  return { title, start_date: b.start_date, end_date: end, time, color: COLORS.includes(b.color) ? b.color : "navy", note: str(b.note, 1000) };
}
const canReadNews = (me) => me && (me.role === "admin" || (me.role === "member" && me.status === "approved"));

// ── 좋아요 · 댓글 ───────────────────────────────────────
const RX_MAX_COMMENT = 500;
const RX_HOURLY = 20;           // 한 사람이 한 시간에 쓸 수 있는 댓글 수
// 공개 화면에 보이는 이름: 관리자(센터)는 이름 그대로, 회원은 가운데 글자를 가린다 (홍길동 → 홍*동)
function rxName(u) {
  const n = (u.name || "").trim() || u.username || "회원";
  if (u.role === "admin") return n;
  const c = [...n];
  if (c.length <= 1) return n;
  if (c.length === 2) return c[0] + "*";
  return c[0] + "*".repeat(c.length - 2) + c[c.length - 1];
}
// 글이 실제로 있는지 확인한다 (폭스 소식은 사이트 빌드 데이터에만 있어서 번호 모양만 본다)
async function rxTargetOk(env, kind, id, me) {
  if (kind === "news") return !!(await env.DB.prepare("SELECT 1 AS ok FROM news_posts WHERE num = ?").bind(Number(id)).first());
  if (kind === "column") {
    const c = await env.DB.prepare("SELECT status FROM columns WHERE id = ?").bind(Number(id)).first();
    return !!c && (c.status === "published" || (me && me.role === "admin"));
  }
  return true;
}
async function rxState(env, kind, id, me) {
  const likes = (await env.DB.prepare("SELECT COUNT(*) AS n FROM likes WHERE kind = ? AND target = ?").bind(kind, id).first()).n;
  const liked = me ? !!(await env.DB.prepare("SELECT 1 AS ok FROM likes WHERE kind = ? AND target = ? AND user_id = ?").bind(kind, id, me.id).first()) : false;
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.body, c.created_at, c.user_id, u.name, u.username, u.role FROM comments c JOIN users u ON u.id = c.user_id
     WHERE c.kind = ? AND c.target = ? ORDER BY c.id LIMIT 500`
  ).bind(kind, id).all();
  const comments = results.map((c) => ({
    id: c.id, body: c.body, created_at: c.created_at, name: rxName(c), staff: c.role === "admin",
    mine: !!me && me.id === c.user_id, can_delete: !!me && (me.id === c.user_id || me.role === "admin"),
  }));
  return { likes, liked, comments, can_write: !!canReadNews(me) };
}
// ── 방문 통계 ───────────────────────────────────────────
const kstDay = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|kakaotalk-scrap|daum[ -]?oa|yeti|bingpreview|python|curl|wget|httpclient|node-fetch|axios/i;
function uaInfo(ua) {
  const device = /iPad|Tablet|SM-T|Tab/i.test(ua) ? "태블릿" : /Mobi|iPhone|Android/i.test(ua) ? "휴대폰" : "PC";
  const os = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /Linux|CrOS/.test(ua) ? "Linux" : "기타";
  const browser = /KAKAOTALK/i.test(ua) ? "카카오톡 앱" : /NAVER\(inapp|NAVER/.test(ua) ? "네이버 앱" : /Instagram/.test(ua) ? "인스타그램 앱" : /FBAN|FBAV/.test(ua) ? "페이스북 앱"
    : /SamsungBrowser/.test(ua) ? "삼성 인터넷" : /Whale/.test(ua) ? "네이버 웨일" : /Edg\//.test(ua) ? "Edge" : /Firefox|FxiOS/.test(ua) ? "Firefox"
    : /CriOS|Chrome\//.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "기타";
  return { device, os, browser };
}
const REGIONS = [["Seoul", "서울"], ["Busan", "부산"], ["Daegu", "대구"], ["Incheon", "인천"], ["Gwangju", "광주"], ["Daejeon", "대전"], ["Ulsan", "울산"], ["Sejong", "세종"],
  ["Gyeonggi", "경기"], ["Gangwon", "강원"], ["Chungcheongbuk", "충북"], ["North Chungcheong", "충북"], ["Chungcheongnam", "충남"], ["South Chungcheong", "충남"],
  ["Jeollabuk", "전북"], ["North Jeolla", "전북"], ["Jeonbuk", "전북"], ["Jeollanam", "전남"], ["South Jeolla", "전남"], ["Gyeongsangbuk", "경북"], ["North Gyeongsang", "경북"],
  ["Gyeongsangnam", "경남"], ["South Gyeongsang", "경남"], ["Jeju", "제주"]];
function regionOf(cf) {
  if (!cf) return { region: "", country: "" };
  const country = cf.country || "";
  if (country !== "KR") return { region: country ? "해외" : "", country };
  const r = String(cf.region || "");
  const hit = REGIONS.find(([en]) => r.toLowerCase().includes(en.toLowerCase()));
  return { region: hit ? hit[1] : (r || "국내 기타"), country };
}
// 유입 경로: 이전 페이지 주소(ref) · 앱 정보(ua) · 광고 꼬리표(utm, gclid) 로 나눈다
function sourceOf(refUrl, ua, utm, siteHost) {
  let host = "", q = "";
  try {
    const u = new URL(refUrl);
    host = u.hostname.replace(/^www\./, "");
    q = (u.searchParams.get("query") || u.searchParams.get("q") || "").trim().slice(0, 60);
  } catch {}
  if (utm.gclid) return { src: "구글 광고", host, q };
  if (utm.source) return { src: "캠페인: " + utm.source.slice(0, 30), host, q };
  if (host && (host === siteHost || host.endsWith("github.io"))) return { src: "internal", host: "", q: "" };
  if (!host) {
    if (/KAKAOTALK/i.test(ua)) return { src: "카카오톡", host, q };
    if (/Instagram/.test(ua)) return { src: "인스타그램", host, q };
    if (/NAVER/.test(ua)) return { src: "네이버 앱", host, q };
    return { src: "직접 방문", host, q };
  }
  const rules = [
    [/(^|\.)search\.naver\.com$/, "네이버 검색"], [/(^|\.)blog\.naver\.com$/, "네이버 블로그"], [/(^|\.)cafe\.naver\.com$/, "네이버 카페"],
    [/(^|\.)(map|place|m\.place|pcmap)\.naver\.com$|naver\.me$/, "네이버 지도·플레이스"], [/naver\.com$/, "네이버 (기타)"],
    [/(^|\.)google\.[a-z.]+$/, "구글 검색"], [/(^|\.)(search\.)?daum\.net$/, "다음 검색"], [/bing\.com$/, "Bing"],
    [/instagram\.com$/, "인스타그램"], [/(facebook|fb)\.com$/, "페이스북"], [/(youtube\.com|youtu\.be)$/, "유튜브"],
    [/kakao\.com$|kakaocdn\.net$/, "카카오"], [/foxconnect\.kr$/, "FOX CONNECT"], [/growxeducation\.com$/, "Grow X Education"],
  ];
  const r = rules.find(([re]) => re.test(host));
  return { src: r ? r[1] : "기타 사이트", host, q: r && /검색/.test(r[1]) ? q : "" };
}
async function visitorId(env, req, day) {
  const ip = req.headers.get("CF-Connecting-IP") || "";
  const ua = req.headers.get("User-Agent") || "";
  const h = await crypto.subtle.digest("SHA-256", enc.encode(`${day}|${ip}|${ua}|${env.SESSION_SECRET || ""}`));
  return hex(h).slice(0, 16);
}

const PHONE = (v) => String(v || "").replace(/\D/g, "");
function tempPassword() {
  const abc = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => abc[b % abc.length]).join("");
}

let studioHandle;
const studioInit = () => studioHandle || (studioHandle = studio({ json, fail, body, str, isStaff, canRead: canReadNews, hmacKey, b64u, fromB64u, enc }));

// ── 라우터 ──────────────────────────────────────────────
export default {
  async fetch(req, env, ctx) {
    studioInit();
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, "");
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req, env) });

    try {
      // 공개: 목록
      if (path === "/api/recruit" && req.method === "GET") {
        const { results } = await env.DB.prepare(
          "SELECT id, title, category, employment, deadline, status, views, created_at FROM recruit_posts ORDER BY id DESC LIMIT 500"
        ).all();
        return json(req, env, { posts: results });
      }
      const one = /^\/api\/recruit\/(\d+)$/.exec(path);
      if (one && req.method === "GET") {
        const id = Number(one[1]);
        await env.DB.prepare("UPDATE recruit_posts SET views = views + 1 WHERE id = ?").bind(id).run();
        const post = await env.DB.prepare(
          "SELECT id, title, category, employment, deadline, status, body, views, created_at, updated_at FROM recruit_posts WHERE id = ?"
        ).bind(id).first();
        return post ? json(req, env, { post }) : fail(req, env, 404, "공고를 찾을 수 없습니다.");
      }

      const img = /^\/api\/images\/(\d+)$/.exec(path);
      if (img && req.method === "GET") {
        const row = await env.DB.prepare("SELECT mime, data FROM images WHERE id = ?").bind(Number(img[1])).first();
        if (!row) return new Response("Not found", { status: 404 });
        return new Response(new Uint8Array(row.data), { headers: { "Content-Type": row.mime, "Cache-Control": "public, max-age=31536000, immutable", "Access-Control-Allow-Origin": "*" } });
      }
      const col = /^\/api\/columns\/(\d+)$/.exec(path);

      // 방문 기록: 사이트의 모든 페이지가 한 번씩 보낸다 (본문은 text/plain JSON — 미리 확인 요청 없이 보내려고)
      if (path === "/api/stat/hit" && req.method === "POST") {
        const ua = req.headers.get("User-Agent") || "";
        if (!ua || BOT.test(ua)) return new Response(null, { status: 204, headers: cors(req, env) });
        let b = {};
        try { b = JSON.parse(await req.text()) || {}; } catch {}
        const p = typeof b.p === "string" ? b.p.slice(0, 200) : "";
        if (!p.startsWith("/") || p.startsWith("/admin")) return new Response(null, { status: 204, headers: cors(req, env) });
        const day = kstDay();
        let siteHost = "";
        try { siteHost = new URL(req.headers.get("Origin") || "").hostname; } catch {}
        const s = sourceOf(typeof b.r === "string" ? b.r.slice(0, 500) : "", ua, { gclid: !!b.g, source: typeof b.u === "string" ? b.u : "" }, siteHost);
        const d = uaInfo(ua), g = regionOf(req.cf);
        await env.DB.prepare(
          "INSERT INTO hits (day, path, title, src, ref, q, device, browser, os, region, country, vid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
        ).bind(day, p.replace(/index\.html$/, ""), typeof b.t === "string" ? b.t.slice(0, 120) : "", s.src, s.host.slice(0, 80), s.q, d.device, d.browser, d.os, g.region, g.country, await visitorId(env, req, day)).run();
        return new Response(null, { status: 204, headers: cors(req, env) });
      }

      // 학부모 가입 신청
      if (path === "/api/members/signup" && req.method === "POST") {
        const b = await body(req) || {};
        if (b.website) return json(req, env, { ok: true }, 201);   // 자동 가입 봇 (숨은 칸)
        const username = str(b.username, 30).toLowerCase();
        if (!/^[a-z0-9._-]{4,30}$/.test(username)) return fail(req, env, 400, "아이디는 영문 소문자·숫자·._- 4~30자로 정해 주세요.");
        const password = typeof b.password === "string" ? b.password : "";
        if (password.length < 8 || password.length > 100) return fail(req, env, 400, "비밀번호는 8자 이상이어야 합니다.");
        const kind = b.kind === "staff" ? "staff" : "parent";
        const name = str(b.name, 20), phone = PHONE(b.phone);
        const child = kind === "parent" ? str(b.child, 60) : "", dept = kind === "staff" ? str(b.dept, 60) : "";
        if (!name) return fail(req, env, 400, kind === "staff" ? "이름을 입력해 주세요." : "보호자 이름을 입력해 주세요.");
        if (!/^0\d{8,10}$/.test(phone)) return fail(req, env, 400, "연락처를 정확히 입력해 주세요.");
        if (kind === "parent" && !child) return fail(req, env, 400, "자녀 이름을 입력해 주세요.");
        if (kind === "staff" && !dept) return fail(req, env, 400, "소속(연구소·담당)을 입력해 주세요.");
        if (b.consent !== true) return fail(req, env, 400, "개인정보 수집·이용에 동의해 주세요.");
        const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'member' AND created_at > datetime('now', '-1 hour')").first();
        if (recent.n >= 30) return fail(req, env, 429, "가입 신청이 많습니다. 잠시 뒤에 다시 시도해 주세요.");
        const h = await hashPassword(password);
        try {
          await env.DB.prepare(
            "INSERT INTO users (username, name, pw_salt, pw_hash, role, must_change, status, phone, child, dept, kind, consent_at) VALUES (?, ?, ?, ?, 'member', 0, 'pending', ?, ?, ?, ?, datetime('now'))"
          ).bind(username, name, h.salt, h.hash, phone, child, dept, kind).run();
        } catch {
          return fail(req, env, 409, "이미 사용 중인 아이디입니다.");
        }
        return json(req, env, { ok: true }, 201);
      }

      // 폭스뉴스 본문 가져오기 (공개 호출이지만 원본에서 읽어 저장만 한다. 너무 잦은 호출은 건너뛴다)
      if (path === "/api/news/sync" && req.method === "POST") {
        const page = Math.min(Math.max(parseInt(url.searchParams.get("page") || "1", 10) || 1, 1), 15);
        const key = "news_sync_" + page;
        const last = await env.DB.prepare("SELECT value FROM meta WHERE key = ?").bind(key).first();
        if (last && Date.now() - Number(last.value) < 60000) return json(req, env, { page, skipped: true, more: false });
        const r = await syncNewsPage(env, page);
        if (!r.more) await env.DB.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)").bind(key, String(Date.now())).run();
        return json(req, env, r);
      }

      // 로그인
      if (path === "/api/auth/login" && req.method === "POST") {
        const b = await body(req);
        const username = str(b && b.username, 40).toLowerCase();
        const password = typeof (b && b.password) === "string" ? b.password : "";
        if (!username || !password) return fail(req, env, 400, "아이디와 비밀번호를 입력해 주세요.");
        const fails = await env.DB.prepare(
          "SELECT COUNT(*) AS n FROM login_failures WHERE username = ? AND at > datetime('now', '-15 minutes')"
        ).bind(username).first();
        if (fails.n >= MAX_FAILS) return fail(req, env, 429, "로그인 시도가 너무 많습니다. 15분 뒤에 다시 시도해 주세요.");
        const u = await env.DB.prepare("SELECT * FROM users WHERE username = ?").bind(username).first();
        const check = await hashPassword(password, u ? u.pw_salt : "00".repeat(16));
        if (!u || !safeEqual(check.hash, u.pw_hash)) {
          await env.DB.prepare("INSERT INTO login_failures (username) VALUES (?)").bind(username).run();
          return fail(req, env, 401, "아이디 또는 비밀번호가 올바르지 않습니다.");
        }
        await env.DB.prepare("DELETE FROM login_failures WHERE username = ?").bind(username).run();
        if (u.status === "rejected") return fail(req, env, 403, "가입이 승인되지 않은 계정입니다. 센터(1433-2700)로 문의해 주세요.");
        await env.DB.prepare("INSERT OR IGNORE INTO logins (day, user_id) VALUES (?, ?)").bind(kstDay(), u.id).run();
        const user = { id: u.id, username: u.username, name: u.name, role: u.role, must_change: u.must_change, status: u.status, kind: u.kind };
        return json(req, env, { token: await makeToken(env, user), user });
      }

      const me = await readToken(env, req);
      if (path.startsWith("/api/studio/")) return await studioHandle(req, env, ctx, url, path, me);

      // 좋아요 · 댓글
      const rxDel = /^\/api\/rx\/comments\/(\d+)$/.exec(path);
      if (rxDel && req.method === "DELETE") {
        if (!me) return fail(req, env, 401, "로그인이 필요합니다.");
        const c = await env.DB.prepare("SELECT user_id FROM comments WHERE id = ?").bind(Number(rxDel[1])).first();
        if (!c) return fail(req, env, 404, "댓글을 찾을 수 없습니다.");
        if (c.user_id !== me.id && me.role !== "admin") return fail(req, env, 403, "직접 쓴 댓글만 지울 수 있습니다.");
        await env.DB.prepare("DELETE FROM comments WHERE id = ?").bind(Number(rxDel[1])).run();
        return json(req, env, { ok: true });
      }
      // 목록 카드에 붙이는 숫자 (이름 같은 개인정보 없이 숫자만)
      if (path === "/api/rx/stats" && req.method === "GET") {
        const kind = url.searchParams.get("kind");
        if (!["news", "column", "notice"].includes(kind)) return fail(req, env, 400, "kind 가 올바르지 않습니다.");
        const v = (await env.DB.prepare("SELECT target, n FROM views WHERE kind = ?").bind(kind).all()).results;
        const l = (await env.DB.prepare("SELECT target, COUNT(*) AS n FROM likes WHERE kind = ? GROUP BY target").bind(kind).all()).results;
        const out = { views: {}, likes: {} };
        v.forEach((x) => { out.views[x.target] = x.n; });
        l.forEach((x) => { out.likes[x.target] = x.n; });
        const res = json(req, env, out);
        res.headers.set("Cache-Control", "public, max-age=60");
        return res;
      }
      const rxView = /^\/api\/rx\/(news|column|notice)\/(\d{1,20})\/view$/.exec(path);
      if (rxView && req.method === "POST") {
        const kind = rxView[1], id = rxView[2].replace(/^0+(?=\d)/, "");
        if (kind === "news" && !(await env.DB.prepare("SELECT 1 AS ok FROM news_posts WHERE num = ?").bind(Number(id)).first())) return fail(req, env, 404, "글을 찾을 수 없습니다.");
        if (kind === "column" && !(await env.DB.prepare("SELECT 1 AS ok FROM columns WHERE id = ? AND status = 'published'").bind(Number(id)).first())) return fail(req, env, 404, "글을 찾을 수 없습니다.");
        await env.DB.prepare("INSERT INTO views (kind, target, n) VALUES (?, ?, 1) ON CONFLICT(kind, target) DO UPDATE SET n = n + 1").bind(kind, id).run();
        return json(req, env, { ok: true });
      }
      const rx = /^\/api\/rx\/(news|column|notice)\/(\d{1,20})(?:\/(like|comments))?$/.exec(path);
      if (rx) {
        const [, kind, rawId, sub] = rx;
        const id = rawId.replace(/^0+(?=\d)/, "");   // 007 과 7 을 같은 글로 본다
        // 폭스뉴스는 본문과 같이 회원만 본다
        if (kind === "news" && !canReadNews(me)) {
          return fail(req, env, me ? 403 : 401, !me ? "회원 로그인이 필요합니다." : me.status === "pending" ? "가입 승인 후 이용할 수 있습니다." : "권한이 없습니다.");
        }
        if (!sub && req.method === "GET") {
          if (!(await rxTargetOk(env, kind, id, me))) return fail(req, env, 404, "글을 찾을 수 없습니다.");
          return json(req, env, await rxState(env, kind, id, me));
        }
        if (sub && req.method === "POST") {
          if (!me) return fail(req, env, 401, "로그인하면 좋아요와 댓글을 남길 수 있습니다.");
          if (!canReadNews(me)) return fail(req, env, 403, me.status === "pending" ? "가입 승인 후 좋아요와 댓글을 남길 수 있습니다." : "권한이 없습니다.");
          if (!(await rxTargetOk(env, kind, id, me))) return fail(req, env, 404, "글을 찾을 수 없습니다.");
          if (sub === "like") {
            const r = await env.DB.prepare("INSERT OR IGNORE INTO likes (kind, target, user_id) VALUES (?, ?, ?)").bind(kind, id, me.id).run();
            if (!r.meta.changes) await env.DB.prepare("DELETE FROM likes WHERE kind = ? AND target = ? AND user_id = ?").bind(kind, id, me.id).run();
            const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM likes WHERE kind = ? AND target = ?").bind(kind, id).first()).n;
            return json(req, env, { likes: n, liked: !!r.meta.changes });
          }
          const b = await body(req) || {};
          const text = typeof b.body === "string" ? b.body.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() : "";
          if (!text) return fail(req, env, 400, "댓글 내용을 입력해 주세요.");
          if ([...text].length > RX_MAX_COMMENT) return fail(req, env, 400, `댓글은 ${RX_MAX_COMMENT}자까지 쓸 수 있습니다.`);
          const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM comments WHERE user_id = ? AND created_at > datetime('now', '-1 hour')").bind(me.id).first();
          if (recent.n >= RX_HOURLY) return fail(req, env, 429, "댓글을 너무 많이 썼습니다. 잠시 뒤에 다시 시도해 주세요.");
          await env.DB.prepare("INSERT INTO comments (kind, target, user_id, body) VALUES (?, ?, ?, ?)").bind(kind, id, me.id, text).run();
          return json(req, env, await rxState(env, kind, id, me), 201);
        }
      }

      if (path === "/api/columns" && req.method === "GET") {
        const all = url.searchParams.get("all") === "1" && me && me.role === "admin";
        const { results } = await env.DB.prepare(
          `SELECT id, title, category, cover, status, author_name, views, created_at, updated_at, published_at${url.searchParams.get("full") === "1" ? ", body" : ""} FROM columns ${all ? "" : "WHERE status = 'published'"} ORDER BY COALESCE(published_at, created_at) DESC, id DESC LIMIT 1000`
        ).all();
        return json(req, env, { columns: results });
      }
      if (col && req.method === "GET") {
        const id = Number(col[1]);
        const c = await env.DB.prepare("SELECT * FROM columns WHERE id = ?").bind(id).first();
        if (!c || (c.status !== "published" && !(me && me.role === "admin"))) return fail(req, env, 404, "글을 찾을 수 없습니다.");
        if (c.status === "published") await env.DB.prepare("UPDATE columns SET views = views + 1 WHERE id = ?").bind(id).run();
        delete c.author_id;
        return json(req, env, { column: c });
      }

      const newsOne = /^\/api\/news\/(\d+)$/.exec(path);
      const newsPhoto = /^\/api\/news\/(\d+)\/photo\/(\d+)$/.exec(path);
      const newsImg = /^\/api\/news\/(\d+)\/img\/(\d+)$/.exec(path);
      if ((newsOne || newsPhoto || newsImg) && req.method === "GET") {
        if (!me) return fail(req, env, 401, "학부모 회원 로그인이 필요합니다.");
        if (!canReadNews(me)) return fail(req, env, 403, me.status === "pending" ? "가입 승인 후 볼 수 있습니다." : "볼 수 있는 권한이 없습니다.");
        if (newsImg) {
          const { results } = await env.DB.prepare("SELECT mime, data FROM news_imgs WHERE num = ? AND idx = ? ORDER BY part").bind(Number(newsImg[1]), Number(newsImg[2])).all();
          if (!results.length) return fail(req, env, 404, "사진을 찾을 수 없습니다.");
          const parts = results.map((x) => new Uint8Array(x.data));
          const out = new Uint8Array(parts.reduce((a, p) => a + p.byteLength, 0));
          let off = 0; for (const p of parts) { out.set(p, off); off += p.byteLength; }
          return new Response(out, { headers: { "Content-Type": results[0].mime, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff", ...cors(req, env) } });
        }
        if (newsPhoto) {
          const row = await env.DB.prepare("SELECT mime, data FROM news_photos WHERE num = ? AND idx = ?").bind(Number(newsPhoto[1]), Number(newsPhoto[2])).first();
          if (!row) return fail(req, env, 404, "사진을 찾을 수 없습니다.");
          return new Response(new Uint8Array(row.data), { headers: { "Content-Type": row.mime, "Cache-Control": "private, max-age=86400", ...cors(req, env) } });
        }
        const n = await env.DB.prepare("SELECT num, title, date, before_text, after_json, photos, html, imgs, detail_state FROM news_posts WHERE num = ?").bind(Number(newsOne[1])).first();
        if (!n) return fail(req, env, 404, "글을 아직 준비하고 있습니다. 잠시 뒤에 다시 열어 주세요.");
        return json(req, env, { news: { num: n.num, title: n.title, date: n.date, before: n.before_text, after: JSON.parse(n.after_json || "[]"), photos: n.photos, html: n.detail_state === 1 ? n.html : "", imgs: n.imgs } });
      }
      if (path === "/api/members/me" && req.method === "DELETE") {
        if (!me) return fail(req, env, 401, "로그인이 필요합니다.");
        if (me.role !== "member") return fail(req, env, 400, "관리자 계정은 여기서 탈퇴할 수 없습니다.");
        const b = await body(req) || {};
        const u = await env.DB.prepare("SELECT pw_salt, pw_hash FROM users WHERE id = ?").bind(me.id).first();
        const cur = await hashPassword(String(b.password || ""), u.pw_salt);
        if (!safeEqual(cur.hash, u.pw_hash)) return fail(req, env, 400, "비밀번호가 올바르지 않습니다.");
        await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(me.id).run();
        return json(req, env, { ok: true });
      }

      // ── 연구원 자료실 ──
      if (path.startsWith("/api/staff/")) {
        if (!me) return fail(req, env, 401, "로그인이 필요합니다.");
        if (!isStaff(me)) return fail(req, env, 403, me.status === "pending" ? "가입 승인 후 이용할 수 있습니다." : "연구원 자료실은 직원만 이용할 수 있습니다.");
        const who = me.name || me.username;
        const own = (row) => row && (row.author_id === me.id || me.role === "admin");
        if (path === "/api/staff/home" && req.method === "GET") return json(req, env, { links: STAFF_LINKS, me: { name: who, admin: me.role === "admin" } });

        if (path === "/api/staff/posts" && req.method === "GET") {
          const { results } = await env.DB.prepare(
            `SELECT p.id, p.title, p.pinned, p.author_id, p.author_name, p.created_at, p.updated_at, (SELECT COUNT(*) FROM staff_comments c WHERE c.post_id = p.id) AS comments
             FROM staff_posts p ORDER BY p.pinned DESC, p.id DESC LIMIT 500`).all();
          return json(req, env, { posts: results.map((x) => ({ ...x, mine: x.author_id === me.id })) });
        }
        if (path === "/api/staff/posts" && req.method === "POST") {
          const b = await body(req) || {};
          const title = str(b.title, 120), text = typeof b.body === "string" ? b.body.replace(/\r\n/g, "\n").trim().slice(0, 20000) : "";
          if (!title || !text) return fail(req, env, 400, "제목과 내용을 입력해 주세요.");
          const r = await env.DB.prepare("INSERT INTO staff_posts (title, body, pinned, author_id, author_name) VALUES (?, ?, ?, ?, ?)")
            .bind(title, text, me.role === "admin" && b.pinned ? 1 : 0, me.id, who).run();
          return json(req, env, { id: r.meta.last_row_id }, 201);
        }
        const sp = /^\/api\/staff\/posts\/(\d+)$/.exec(path);
        if (sp) {
          const id = Number(sp[1]);
          const post = await env.DB.prepare("SELECT * FROM staff_posts WHERE id = ?").bind(id).first();
          if (!post) return fail(req, env, 404, "글을 찾을 수 없습니다.");
          if (req.method === "GET") {
            const { results } = await env.DB.prepare("SELECT id, body, author_id, author_name, created_at FROM staff_comments WHERE post_id = ? ORDER BY id").bind(id).all();
            return json(req, env, { post: { ...post, mine: post.author_id === me.id, can_edit: own(post) }, comments: results.map((c) => ({ ...c, can_delete: own(c) })) });
          }
          if (!own(post)) return fail(req, env, 403, "직접 쓴 글만 고칠 수 있습니다.");
          if (req.method === "DELETE") { await env.DB.prepare("DELETE FROM staff_comments WHERE post_id = ?").bind(id).run(); await env.DB.prepare("DELETE FROM staff_posts WHERE id = ?").bind(id).run(); return json(req, env, { ok: true }); }
          if (req.method === "PUT") {
            const b = await body(req) || {};
            const title = str(b.title, 120), text = typeof b.body === "string" ? b.body.replace(/\r\n/g, "\n").trim().slice(0, 20000) : "";
            if (!title || !text) return fail(req, env, 400, "제목과 내용을 입력해 주세요.");
            await env.DB.prepare("UPDATE staff_posts SET title = ?, body = ?, pinned = ?, updated_at = datetime('now') WHERE id = ?")
              .bind(title, text, me.role === "admin" ? (b.pinned ? 1 : 0) : post.pinned, id).run();
            return json(req, env, { ok: true });
          }
        }
        const spc = /^\/api\/staff\/posts\/(\d+)\/comments$/.exec(path);
        if (spc && req.method === "POST") {
          const b = await body(req) || {};
          const text = typeof b.body === "string" ? b.body.trim().slice(0, 2000) : "";
          if (!text) return fail(req, env, 400, "댓글 내용을 입력해 주세요.");
          if (!(await env.DB.prepare("SELECT 1 AS ok FROM staff_posts WHERE id = ?").bind(Number(spc[1])).first())) return fail(req, env, 404, "글을 찾을 수 없습니다.");
          await env.DB.prepare("INSERT INTO staff_comments (post_id, body, author_id, author_name) VALUES (?, ?, ?, ?)").bind(Number(spc[1]), text, me.id, who).run();
          return json(req, env, { ok: true }, 201);
        }
        const scd = /^\/api\/staff\/comments\/(\d+)$/.exec(path);
        if (scd && req.method === "DELETE") {
          const c = await env.DB.prepare("SELECT author_id FROM staff_comments WHERE id = ?").bind(Number(scd[1])).first();
          if (!c) return fail(req, env, 404, "댓글을 찾을 수 없습니다.");
          if (!own(c)) return fail(req, env, 403, "직접 쓴 댓글만 지울 수 있습니다.");
          await env.DB.prepare("DELETE FROM staff_comments WHERE id = ?").bind(Number(scd[1])).run();
          return json(req, env, { ok: true });
        }

        if (path === "/api/staff/events" && req.method === "GET") {
          const from = url.searchParams.get("from"), to = url.searchParams.get("to");
          if (!ymdOk(from) || !ymdOk(to)) return fail(req, env, 400, "기간이 올바르지 않습니다.");
          const { results } = await env.DB.prepare("SELECT * FROM staff_events WHERE start_date <= ? AND end_date >= ? ORDER BY start_date, time, id LIMIT 1000").bind(to, from).all();
          return json(req, env, { events: results.map((e) => ({ ...e, can_edit: own(e) })) });
        }
        if (path === "/api/staff/events" && req.method === "POST") {
          const f = eventFields(await body(req) || {});
          if (f.error) return fail(req, env, 400, f.error);
          const r = await env.DB.prepare("INSERT INTO staff_events (title, start_date, end_date, time, color, note, author_id, author_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
            .bind(f.title, f.start_date, f.end_date, f.time, f.color, f.note, me.id, who).run();
          return json(req, env, { id: r.meta.last_row_id }, 201);
        }
        const se = /^\/api\/staff\/events\/(\d+)$/.exec(path);
        if (se && (req.method === "PUT" || req.method === "DELETE")) {
          const ev = await env.DB.prepare("SELECT author_id FROM staff_events WHERE id = ?").bind(Number(se[1])).first();
          if (!ev) return fail(req, env, 404, "일정을 찾을 수 없습니다.");
          if (!own(ev)) return fail(req, env, 403, "직접 등록한 일정만 고칠 수 있습니다.");
          if (req.method === "DELETE") { await env.DB.prepare("DELETE FROM staff_events WHERE id = ?").bind(Number(se[1])).run(); return json(req, env, { ok: true }); }
          const f = eventFields(await body(req) || {});
          if (f.error) return fail(req, env, 400, f.error);
          await env.DB.prepare("UPDATE staff_events SET title = ?, start_date = ?, end_date = ?, time = ?, color = ?, note = ? WHERE id = ?")
            .bind(f.title, f.start_date, f.end_date, f.time, f.color, f.note, Number(se[1])).run();
          return json(req, env, { ok: true });
        }
        return fail(req, env, 404, "Not found");
      }

      if (path === "/api/auth/me" && req.method === "GET") {
        return me ? json(req, env, { user: me }) : fail(req, env, 401, "로그인이 필요합니다.");
      }
      if (path === "/api/auth/password" && req.method === "POST") {
        if (!me) return fail(req, env, 401, "로그인이 필요합니다.");
        const b = await body(req) || {};
        const u = await env.DB.prepare("SELECT pw_salt, pw_hash FROM users WHERE id = ?").bind(me.id).first();
        const cur = await hashPassword(String(b.current || ""), u.pw_salt);
        if (!safeEqual(cur.hash, u.pw_hash)) return fail(req, env, 400, "현재 비밀번호가 올바르지 않습니다.");
        const next = String(b.next || "");
        if (next.length < 8) return fail(req, env, 400, "새 비밀번호는 8자 이상이어야 합니다.");
        const h = await hashPassword(next);
        await env.DB.prepare("UPDATE users SET pw_salt = ?, pw_hash = ?, must_change = 0 WHERE id = ?").bind(h.salt, h.hash, me.id).run();
        return json(req, env, { ok: true });
      }

      // 여기부터는 관리자만
      const adminOnly = () => (!me ? fail(req, env, 401, "로그인이 필요합니다.") : me.role !== "admin" ? fail(req, env, 403, "관리자만 할 수 있습니다.") : null);

      if (path === "/api/recruit" && req.method === "POST") {
        const no = adminOnly(); if (no) return no;
        const f = postFields(await body(req) || {});
        if (f.error) return fail(req, env, 400, f.error);
        const r = await env.DB.prepare(
          "INSERT INTO recruit_posts (title, category, employment, deadline, status, body, author_id) VALUES (?, ?, ?, ?, ?, ?, ?)"
        ).bind(f.title, f.category, f.employment, f.deadline, f.status, f.body, me.id).run();
        return json(req, env, { id: r.meta.last_row_id }, 201);
      }
      if (one && req.method === "PUT") {
        const no = adminOnly(); if (no) return no;
        const f = postFields(await body(req) || {});
        if (f.error) return fail(req, env, 400, f.error);
        const r = await env.DB.prepare(
          "UPDATE recruit_posts SET title = ?, category = ?, employment = ?, deadline = ?, status = ?, body = ?, updated_at = datetime('now') WHERE id = ?"
        ).bind(f.title, f.category, f.employment, f.deadline, f.status, f.body, Number(one[1])).run();
        return r.meta.changes ? json(req, env, { ok: true }) : fail(req, env, 404, "공고를 찾을 수 없습니다.");
      }
      if (one && req.method === "DELETE") {
        const no = adminOnly(); if (no) return no;
        await env.DB.prepare("DELETE FROM recruit_posts WHERE id = ?").bind(Number(one[1])).run();
        return json(req, env, { ok: true });
      }
      if (path === "/api/admin/users" && req.method === "GET") {
        const no = adminOnly(); if (no) return no;
        const { results } = await env.DB.prepare("SELECT id, username, name, role, created_at FROM users WHERE role = 'admin' ORDER BY id").all();
        return json(req, env, { users: results });
      }
      if (path === "/api/admin/users" && req.method === "POST") {
        const no = adminOnly(); if (no) return no;
        const b = await body(req) || {};
        const username = str(b.username, 40).toLowerCase();
        if (!/^[a-z0-9._-]{3,40}$/.test(username)) return fail(req, env, 400, "아이디는 영문 소문자·숫자·._- 3자 이상으로 정해 주세요.");
        const password = String(b.password || "");
        if (password.length < 8) return fail(req, env, 400, "비밀번호는 8자 이상이어야 합니다.");
        const role = b.role === "member" ? "member" : "admin";
        const h = await hashPassword(password);
        try {
          await env.DB.prepare("INSERT INTO users (username, name, pw_salt, pw_hash, role, must_change) VALUES (?, ?, ?, ?, ?, 1)")
            .bind(username, str(b.name, 40), h.salt, h.hash, role).run();
        } catch {
          return fail(req, env, 409, "이미 있는 아이디입니다.");
        }
        return json(req, env, { ok: true }, 201);
      }

      if (path === "/api/admin/stats" && req.method === "GET") {
        const no = adminOnly(); if (no) return no;
        const days = Math.min(Math.max(parseInt(url.searchParams.get("days") || "30", 10) || 30, 1), 400);
        const today = kstDay(), from = kstDay(Date.now() - (days - 1) * 864e5), prevFrom = kstDay(Date.now() - (2 * days - 1) * 864e5);
        const all = async (sql, ...args) => (await env.DB.prepare(sql).bind(...args).all()).results;
        const one = async (sql, ...args) => await env.DB.prepare(sql).bind(...args).first();
        const visits = "COUNT(DISTINCT day || vid)";
        const [series, prev, pages, sources, queries, devices, browsers, oses, regions, todayRow, signups, logins] = await Promise.all([
          all(`SELECT day, COUNT(*) AS pv, COUNT(DISTINCT vid) AS uv FROM hits WHERE day >= ? GROUP BY day ORDER BY day`, from),
          one(`SELECT COUNT(*) AS pv, ${visits} AS uv FROM hits WHERE day >= ? AND day < ?`, prevFrom, from),
          all(`SELECT path, MAX(title) AS title, COUNT(*) AS pv, ${visits} AS uv FROM hits WHERE day >= ? GROUP BY path ORDER BY pv DESC LIMIT 15`, from),
          all(`SELECT src AS k, ${visits} AS n FROM hits WHERE day >= ? AND src != 'internal' GROUP BY src ORDER BY n DESC LIMIT 15`, from),
          all(`SELECT q AS k, COUNT(*) AS n FROM hits WHERE day >= ? AND q != '' GROUP BY q ORDER BY n DESC LIMIT 15`, from),
          all(`SELECT device AS k, ${visits} AS n FROM hits WHERE day >= ? GROUP BY device ORDER BY n DESC`, from),
          all(`SELECT browser AS k, ${visits} AS n FROM hits WHERE day >= ? GROUP BY browser ORDER BY n DESC LIMIT 10`, from),
          all(`SELECT os AS k, ${visits} AS n FROM hits WHERE day >= ? GROUP BY os ORDER BY n DESC`, from),
          all(`SELECT region AS k, ${visits} AS n FROM hits WHERE day >= ? AND region != '' GROUP BY region ORDER BY n DESC LIMIT 12`, from),
          one(`SELECT COUNT(*) AS pv, COUNT(DISTINCT vid) AS uv FROM hits WHERE day = ?`, today),
          all(`SELECT kind AS k, COUNT(*) AS n FROM users WHERE role = 'member' AND date(created_at, '+9 hours') >= ? GROUP BY kind`, from),
          one(`SELECT COUNT(*) AS n, COUNT(DISTINCT user_id) AS u FROM logins WHERE day >= ?`, from),
        ]);
        return json(req, env, { days, from, today, series, prev, pages, sources, queries, devices, browsers, oses, regions, todayRow, signups, logins });
      }

      if (path === "/api/admin/members" && req.method === "GET") {
        const no = adminOnly(); if (no) return no;
        const { results } = await env.DB.prepare(
          "SELECT id, username, name, phone, child, dept, kind, status, created_at, decided_at FROM users WHERE role = 'member' ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, id DESC"
        ).all();
        return json(req, env, { members: results });
      }
      const mAct = /^\/api\/admin\/members\/(\d+)(?:\/(approve|reject|reset|promote))?$/.exec(path);
      if (mAct && (req.method === "POST" || req.method === "DELETE")) {
        const no = adminOnly(); if (no) return no;
        const id = Number(mAct[1]);
        const m = await env.DB.prepare("SELECT id, kind, status FROM users WHERE id = ? AND role = 'member'").bind(id).first();
        if (!m) return fail(req, env, 404, "회원을 찾을 수 없습니다.");
        if (req.method === "DELETE") { await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(id).run(); return json(req, env, { ok: true }); }
        if (mAct[2] === "approve" || mAct[2] === "reject") {
          await env.DB.prepare("UPDATE users SET status = ?, decided_at = datetime('now') WHERE id = ?").bind(mAct[2] === "approve" ? "approved" : "rejected", id).run();
          return json(req, env, { ok: true });
        }
        if (mAct[2] === "promote") {
          if (m.kind !== "staff" || m.status !== "approved") return fail(req, env, 400, "승인된 직원만 관리자로 지정할 수 있습니다.");
          await env.DB.prepare("UPDATE users SET role = 'admin', decided_at = datetime('now') WHERE id = ?").bind(id).run();
          return json(req, env, { ok: true });
        }
        if (mAct[2] === "reset") {
          const pw = tempPassword(), h = await hashPassword(pw);
          await env.DB.prepare("UPDATE users SET pw_salt = ?, pw_hash = ?, must_change = 1 WHERE id = ?").bind(h.salt, h.hash, id).run();
          return json(req, env, { password: pw });
        }
      }

      if (path === "/api/images" && req.method === "POST") {
        const no = adminOnly(); if (no) return no;
        const mime = (req.headers.get("Content-Type") || "").split(";")[0].trim();
        if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) return fail(req, env, 400, "JPG·PNG·WEBP 사진만 올릴 수 있습니다.");
        const buf = await req.arrayBuffer();
        if (!buf.byteLength || buf.byteLength > 1800000) return fail(req, env, 400, "사진이 너무 큽니다. (최대 1.8MB)");
        const r = await env.DB.prepare("INSERT INTO images (mime, data, size, uploaded_by) VALUES (?, ?, ?, ?)").bind(mime, buf, buf.byteLength, me.id).run();
        return json(req, env, { url: `${url.origin}/api/images/${r.meta.last_row_id}` }, 201);
      }
      if (path === "/api/columns" && req.method === "POST") {
        const no = adminOnly(); if (no) return no;
        const f = columnFields(await body(req) || {});
        if (f.error) return fail(req, env, 400, f.error);
        const r = await env.DB.prepare(
          "INSERT INTO columns (title, category, body, cover, status, author_id, author_name, published_at) VALUES (?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 'published' THEN datetime('now') END)"
        ).bind(f.title, f.category, f.body, f.cover, f.status, me.id, me.name || me.username, f.status).run();
        if (f.status === "published") await triggerRebuild(env, ctx);
        return json(req, env, { id: r.meta.last_row_id }, 201);
      }
      if (col && req.method === "PUT") {
        const no = adminOnly(); if (no) return no;
        const f = columnFields(await body(req) || {});
        if (f.error) return fail(req, env, 400, f.error);
        const r = await env.DB.prepare(
          "UPDATE columns SET title = ?, category = ?, body = ?, cover = ?, status = ?, updated_at = datetime('now'), published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, datetime('now')) ELSE published_at END WHERE id = ?"
        ).bind(f.title, f.category, f.body, f.cover, f.status, f.status, Number(col[1])).run();
        if (!r.meta.changes) return fail(req, env, 404, "글을 찾을 수 없습니다.");
        await triggerRebuild(env, ctx);
        return json(req, env, { ok: true });
      }
      if (col && req.method === "DELETE") {
        const no = adminOnly(); if (no) return no;
        await env.DB.prepare("DELETE FROM columns WHERE id = ?").bind(Number(col[1])).run();
        await env.DB.prepare("DELETE FROM likes WHERE kind = 'column' AND target = ?").bind(col[1]).run();
        await env.DB.prepare("DELETE FROM comments WHERE kind = 'column' AND target = ?").bind(col[1]).run();
        await env.DB.prepare("DELETE FROM views WHERE kind = 'column' AND target = ?").bind(col[1]).run();
        await triggerRebuild(env, ctx);
        return json(req, env, { ok: true });
      }

      return fail(req, env, 404, "Not found");
    } catch (e) {
      console.error(e);
      return fail(req, env, 500, "서버 오류가 발생했습니다.");
    }
  },

  // 매일 한 번: 폭스뉴스 첫 페이지의 새 글 본문·사진을 저장한다
  async scheduled(event, env, ctx) {
    if (event.cron === "47 * * * *") { await triggerRebuild(env, ctx); return; }
    ctx.waitUntil((async () => {
      for (let i = 0; i < 3; i++) { const r = await syncNewsPage(env, 1); if (!r.more) break; }
      await env.DB.prepare("DELETE FROM hits WHERE day < ?").bind(kstDay(Date.now() - 400 * 864e5)).run();
      await studioCleanup(env);
      await env.DB.prepare("DELETE FROM logins WHERE day < ?").bind(kstDay(Date.now() - 400 * 864e5)).run();
    })().catch((e) => console.error("news sync", e)));
  },
};
