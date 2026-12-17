// 창작 스튜디오 — 직원이 학생 작품(사진 · 영상 · HTML 파일 · 유튜브 링크)을 올리고, 승인된 회원(학부모 · 직원)이 본다.
//
//  GET    /api/studio/posts?tag=&q=           목록 + 전체 태그 (승인된 회원 · 관리자)
//  GET    /api/studio/posts/:id               게시물 한 건 (조회수 +1)
//  POST   /api/studio/posts                   { title, description, tags[], media[ids], youtube[urls] }  (직원 · 관리자)
//  PUT    /api/studio/posts/:id               수정 (쓴 사람 · 관리자)
//  DELETE /api/studio/posts/:id               삭제 (쓴 사람 · 관리자) — 파일도 지운다
//  PUT    /api/studio/upload?name=&type=      파일 한 개 올리기 (본문 = 파일, 50MB 까지)
//  POST   /api/studio/upload/big              큰 영상 시작 { name, type, size } → { id }
//  PUT    /api/studio/upload/big/:id?part=N   조각 올리기 (본문 = 50MB 조각)
//  POST   /api/studio/upload/big/:id/done     { parts: [{ partNumber, etag }] }
//  GET    /api/studio/m/:id?e=&s=             파일 보기 (목록·본문 응답에 들어 있는 서명된 주소, 12시간 유효)
//
// <img>·<video>·<iframe> 은 Authorization 헤더를 보낼 수 없어서, 파일 주소는 서명(HMAC)과 만료 시각을 붙여 준다.
// HTML 작품은 CSP sandbox 로 내보내 출처가 없는 페이지로 열린다 (사이트 로그인 정보·API 에 손댈 수 없다).

export const PART = 50 * 1024 * 1024;          // 한 번에 받는 크기 (Workers 요청 본문 한도 100MB 안쪽)
const MAX = { image: 20 * 1024 * 1024, html: 10 * 1024 * 1024, video: 1024 * 1024 * 1024 };
const TYPES = {
  "image/jpeg": "image", "image/png": "image", "image/webp": "image", "image/gif": "image",
  "video/mp4": "video", "video/quicktime": "video", "video/webm": "video",
  "text/html": "html",
};
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "text/html": "html" };
const LINK_HOURS = 12;
const HTML_CSP = "sandbox allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads; default-src * data: blob: 'unsafe-inline' 'unsafe-eval'";

const ytId = (u) => {
  const m = /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?:[?&#/].*)?$/.exec(String(u || "").trim());
  return m ? m[1] : "";
};
const cleanTags = (v) => {
  const arr = Array.isArray(v) ? v : String(v || "").split(",");
  const out = [];
  for (const t of arr) {
    const s = String(t).replace(/^#/, "").replace(/[,\s]+/g, " ").trim().slice(0, 20);
    if (s && !out.includes(s) && out.length < 10) out.push(s);
  }
  return out;
};
const tagStr = (a) => (a.length ? "," + a.join(",") + "," : "");
const tagArr = (s) => String(s || "").split(",").filter(Boolean);

export function studio({ json, fail, body, str, isStaff, canRead, hmacKey, b64u, fromB64u, enc }) {
  async function sign(env, id, exp) {
    return b64u(await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(`studio:${id}:${exp}`)));
  }
  async function link(env, origin, id) {
    const exp = Math.floor(Date.now() / 3600e3 + LINK_HOURS) * 3600;   // 한 시간 단위로 맞춰 브라우저 캐시가 잘 맞게
    return `${origin}/api/studio/m/${id}?e=${exp}&s=${await sign(env, id, exp)}`;
  }
  async function checkSig(env, id, e, s) {
    if (!/^\d{9,11}$/.test(e || "") || Number(e) * 1000 < Date.now() || !/^[\w-]{20,60}$/.test(s || "")) return false;
    return crypto.subtle.verify("HMAC", await hmacKey(env), fromB64u(s), enc.encode(`studio:${id}:${e}`));
  }
  async function dropMedia(env, rows) {
    const keys = rows.map((r) => r.r2key).filter(Boolean);
    if (keys.length && env.STUDIO) await env.STUDIO.delete(keys);
    for (const r of rows) await env.DB.prepare("DELETE FROM studio_media WHERE id = ?").bind(r.id).run();
  }
  async function mediaOut(env, origin, rows) {
    const byId = new Map(rows.map((r) => [r.id, r]));
    const out = [];
    for (const m of rows) {
      if (m.kind === "poster") continue;
      const x = { id: m.id, kind: m.kind, name: m.name, size: m.size, mime: m.mime };
      if (m.kind === "youtube") x.youtube = m.youtube;
      else x.url = await link(env, origin, m.id);
      if (m.poster_id && byId.has(m.poster_id)) x.poster = await link(env, origin, m.poster_id);
      out.push(x);
    }
    return out;
  }
  // 게시물에 붙일 파일 목록 확인 + 정리 (직접 올린 파일 · 아직 다른 글에 붙지 않은 파일만)
  async function attach(env, me, postId, ids, yts) {
    const want = [];
    for (const raw of Array.isArray(ids) ? ids.slice(0, 60) : []) {
      if (typeof raw === "string" && raw.startsWith("yt:")) { const y = ytId(raw.slice(3)); if (y) want.push({ yt: y }); continue; }
      const id = Number(raw);
      if (!Number.isInteger(id)) continue;
      const m = await env.DB.prepare("SELECT id, post_id, uploaded_by, ready, poster_id, kind FROM studio_media WHERE id = ?").bind(id).first();
      if (!m || !m.ready || m.kind === "poster") continue;
      if (m.post_id !== postId && !(m.post_id === null && m.uploaded_by === me.id)) continue;
      want.push({ id, poster: m.poster_id });
    }
    for (const u of Array.isArray(yts) ? yts.slice(0, 20) : []) { const y = ytId(u); if (y) want.push({ yt: y }); }
    return want;
  }
  async function saveMedia(env, me, postId, want) {
    const keep = new Set();
    let ord = 0;
    for (const w of want) {
      if (w.yt) {
        const r = await env.DB.prepare("INSERT INTO studio_media (post_id, ord, kind, youtube, name, ready, uploaded_by) VALUES (?, ?, 'youtube', ?, 'YouTube', 1, ?)").bind(postId, ord++, w.yt, me.id).run();
        keep.add(r.meta.last_row_id);
      } else {
        await env.DB.prepare("UPDATE studio_media SET post_id = ?, ord = ? WHERE id = ?").bind(postId, ord++, w.id).run();
        keep.add(w.id);
        if (w.poster) { await env.DB.prepare("UPDATE studio_media SET post_id = ?, ord = 9999 WHERE id = ?").bind(postId, w.poster).run(); keep.add(w.poster); }
      }
    }
    const { results } = await env.DB.prepare("SELECT id, r2key FROM studio_media WHERE post_id = ?").bind(postId).all();
    await dropMedia(env, results.filter((r) => !keep.has(r.id)));
  }
  function fields(b) {
    const title = str(b.title, 120), description = typeof b.description === "string" ? b.description.replace(/\r\n/g, "\n").trim().slice(0, 5000) : "";
    if (!title) return { error: "제목을 입력해 주세요." };
    return { title, description, tags: cleanTags(b.tags) };
  }
  const kindOf = (type, name) => {
    let t = String(type || "").split(";")[0].trim().toLowerCase();
    if (!TYPES[t] && /\.html?$/i.test(name)) t = "text/html";
    if (!TYPES[t] && /\.mov$/i.test(name)) t = "video/quicktime";
    return TYPES[t] ? { type: t, kind: TYPES[t] } : null;
  };
  const newKey = (kind, type) => `studio/${new Date().toISOString().slice(0, 7)}/${crypto.randomUUID()}.${EXT[type]}`;

  return async function handle(req, env, ctx, url, path, me) {
    // 파일 보기: 로그인 대신 서명된 주소로 확인
    const mm = /^\/api\/studio\/m\/(\d+)$/.exec(path);
    if (mm && (req.method === "GET" || req.method === "HEAD")) {
      if (!(await checkSig(env, mm[1], url.searchParams.get("e"), url.searchParams.get("s")))) return new Response("링크가 만료되었습니다. 페이지를 새로고침해 주세요.", { status: 403, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      const m = await env.DB.prepare("SELECT r2key, mime, kind, name FROM studio_media WHERE id = ? AND ready = 1").bind(Number(mm[1])).first();
      if (!m || !m.r2key || !env.STUDIO) return new Response("Not found", { status: 404 });
      const range = req.headers.get("Range");
      let obj;
      try { obj = await env.STUDIO.get(m.r2key, range ? { range: req.headers } : {}); }
      catch { return new Response("Range Not Satisfiable", { status: 416 }); }
      if (!obj) return new Response("Not found", { status: 404 });
      const h = new Headers({
        "Content-Type": m.kind === "html" ? "text/html; charset=utf-8" : m.mime,
        "Cache-Control": "private, max-age=3600",
        "Accept-Ranges": "bytes",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy": m.kind === "html" ? HTML_CSP : "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; sandbox",
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(m.name || "file")}`,
      });
      if (obj.httpEtag) h.set("ETag", obj.httpEtag);
      let status = 200;
      if (range && obj.range) {
        const start = obj.range.offset ?? (obj.range.suffix != null ? Math.max(0, obj.size - obj.range.suffix) : 0);
        const len = obj.range.length ?? obj.size - start;
        h.set("Content-Range", `bytes ${start}-${start + len - 1}/${obj.size}`);
        h.set("Content-Length", String(len));
        status = 206;
      } else h.set("Content-Length", String(obj.size));
      return new Response(req.method === "HEAD" ? null : obj.body, { status, headers: h });
    }

    if (!me) return fail(req, env, 401, "로그인이 필요합니다.");
    if (!canRead(me)) return fail(req, env, 403, me.status === "pending" ? "가입 승인 후 볼 수 있습니다." : "볼 수 있는 권한이 없습니다.");
    const staff = isStaff(me);
    const own = (row) => row && (row.author_id === me.id || me.role === "admin");

    if (path === "/api/studio/posts" && req.method === "GET") {
      const tag = str(url.searchParams.get("tag") || "", 20), q = str(url.searchParams.get("q") || "", 50);
      const where = [], args = [];
      if (tag) { where.push("p.tags LIKE ?"); args.push(`%,${tag.replace(/[%_]/g, "")},%`); }
      if (q) { where.push("(p.title LIKE ? OR p.description LIKE ? OR p.tags LIKE ?)"); const like = `%${q.replace(/[%_]/g, "")}%`; args.push(like, like, like); }
      const { results } = await env.DB.prepare(
        `SELECT p.id, p.title, p.description, p.tags, p.author_id, p.author_name, p.views, p.created_at,
           (SELECT COUNT(*) FROM studio_media m WHERE m.post_id = p.id AND m.kind = 'image') AS images,
           (SELECT COUNT(*) FROM studio_media m WHERE m.post_id = p.id AND m.kind IN ('video', 'youtube')) AS videos,
           (SELECT COUNT(*) FROM studio_media m WHERE m.post_id = p.id AND m.kind = 'html') AS htmls,
           (SELECT COALESCE(CASE WHEN m.kind = 'image' THEN m.id ELSE m.poster_id END, -1) FROM studio_media m WHERE m.post_id = p.id AND (m.kind = 'image' OR (m.kind = 'video' AND m.poster_id IS NOT NULL)) ORDER BY m.ord LIMIT 1) AS cover_id,
           (SELECT m.youtube FROM studio_media m WHERE m.post_id = p.id AND m.kind = 'youtube' ORDER BY m.ord LIMIT 1) AS yt
         FROM studio_posts p ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY p.id DESC LIMIT 300`
      ).bind(...args).all();
      const posts = [];
      for (const p of results) {
        posts.push({
          id: p.id, title: p.title, excerpt: p.description.slice(0, 120), tags: tagArr(p.tags), author: p.author_name, views: p.views, created_at: p.created_at,
          images: p.images, videos: p.videos, htmls: p.htmls,
          cover: p.cover_id > 0 ? await link(env, url.origin, p.cover_id) : p.yt ? `https://i.ytimg.com/vi/${p.yt}/hqdefault.jpg` : "",
          can_edit: staff && own(p),
        });
      }
      const all = await env.DB.prepare("SELECT tags FROM studio_posts").all();
      const count = {};
      for (const r of all.results) for (const t of tagArr(r.tags)) count[t] = (count[t] || 0) + 1;
      const tags = Object.entries(count).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko")).map(([name, n]) => ({ name, n }));
      return json(req, env, { posts, tags, can_write: staff, storage: !!env.STUDIO });
    }

    const one = /^\/api\/studio\/posts\/(\d+)$/.exec(path);
    if (one && req.method === "GET") {
      const id = Number(one[1]);
      const p = await env.DB.prepare("SELECT * FROM studio_posts WHERE id = ?").bind(id).first();
      if (!p) return fail(req, env, 404, "게시물을 찾을 수 없습니다.");
      if (url.searchParams.get("edit") !== "1") await env.DB.prepare("UPDATE studio_posts SET views = views + 1 WHERE id = ?").bind(id).run();
      const { results } = await env.DB.prepare("SELECT * FROM studio_media WHERE post_id = ? ORDER BY ord, id").bind(id).all();
      return json(req, env, { post: { id: p.id, title: p.title, description: p.description, tags: tagArr(p.tags), author: p.author_name, views: p.views + 1, created_at: p.created_at, updated_at: p.updated_at, can_edit: staff && own(p), media: await mediaOut(env, url.origin, results) } });
    }

    // ── 여기부터 직원 · 관리자 ──
    if (!staff) return fail(req, env, 403, "창작 스튜디오 게시물은 직원만 올릴 수 있습니다.");
    if (path.startsWith("/api/studio/upload") && !env.STUDIO) return fail(req, env, 503, "파일 저장소(R2)가 아직 연결되지 않았습니다. 관리자에게 문의해 주세요.");

    if (path === "/api/studio/posts" && req.method === "POST") {
      const b = await body(req) || {};
      const f = fields(b);
      if (f.error) return fail(req, env, 400, f.error);
      const want = await attach(env, me, null, b.media, b.youtube);
      if (!want.length && !f.description) return fail(req, env, 400, "사진·영상·HTML 파일이나 설명을 하나 이상 넣어 주세요.");
      const r = await env.DB.prepare("INSERT INTO studio_posts (title, description, tags, author_id, author_name) VALUES (?, ?, ?, ?, ?)")
        .bind(f.title, f.description, tagStr(f.tags), me.id, me.name || me.username).run();
      await saveMedia(env, me, r.meta.last_row_id, want);
      return json(req, env, { id: r.meta.last_row_id }, 201);
    }
    if (one && (req.method === "PUT" || req.method === "DELETE")) {
      const id = Number(one[1]);
      const p = await env.DB.prepare("SELECT id, author_id FROM studio_posts WHERE id = ?").bind(id).first();
      if (!p) return fail(req, env, 404, "게시물을 찾을 수 없습니다.");
      if (!own(p)) return fail(req, env, 403, "직접 올린 게시물만 고칠 수 있습니다.");
      if (req.method === "DELETE") {
        const { results } = await env.DB.prepare("SELECT id, r2key FROM studio_media WHERE post_id = ?").bind(id).all();
        await dropMedia(env, results);
        await env.DB.prepare("DELETE FROM studio_posts WHERE id = ?").bind(id).run();
        return json(req, env, { ok: true });
      }
      const b = await body(req) || {};
      const f = fields(b);
      if (f.error) return fail(req, env, 400, f.error);
      const want = await attach(env, me, id, b.media, b.youtube);
      await env.DB.prepare("UPDATE studio_posts SET title = ?, description = ?, tags = ?, updated_at = datetime('now') WHERE id = ?").bind(f.title, f.description, tagStr(f.tags), id).run();
      await saveMedia(env, me, id, want);
      return json(req, env, { ok: true });
    }

    // 파일 한 개 (50MB 까지)
    if (path === "/api/studio/upload" && req.method === "PUT") {
      const name = str(url.searchParams.get("name") || "", 120) || "file";
      const t = kindOf(url.searchParams.get("type") || req.headers.get("Content-Type"), name);
      if (!t) return fail(req, env, 400, "사진(JPG·PNG·WEBP·GIF), 영상(MP4·MOV·WEBM), HTML 파일만 올릴 수 있습니다.");
      const len = Number(req.headers.get("Content-Length") || 0);
      if (len > PART || len > MAX[t.kind]) return fail(req, env, 413, "파일이 너무 큽니다.");
      const asPoster = url.searchParams.get("poster") === "1" && t.kind === "image";
      const key = newKey(t.kind, t.type);
      const obj = await env.STUDIO.put(key, req.body, { httpMetadata: { contentType: t.type } });
      if (!obj || !obj.size) { if (obj) await env.STUDIO.delete(key); return fail(req, env, 400, "빈 파일입니다."); }
      if (obj.size > MAX[t.kind]) { await env.STUDIO.delete(key); return fail(req, env, 413, "파일이 너무 큽니다."); }
      const r = await env.DB.prepare("INSERT INTO studio_media (kind, r2key, mime, size, name, ready, uploaded_by) VALUES (?, ?, ?, ?, ?, 1, ?)")
        .bind(asPoster ? "poster" : t.kind, key, t.type, obj.size, name, me.id).run();
      const id = r.meta.last_row_id;
      const of = Number(url.searchParams.get("posterOf") || 0);
      if (asPoster && of) await env.DB.prepare("UPDATE studio_media SET poster_id = ? WHERE id = ? AND uploaded_by = ? AND kind = 'video'").bind(id, of, me.id).run();
      return json(req, env, { id, kind: t.kind, url: await link(env, url.origin, id) }, 201);
    }
    // 큰 영상: 나눠 올리기
    if (path === "/api/studio/upload/big" && req.method === "POST") {
      const b = await body(req) || {};
      const name = str(b.name, 120) || "video", t = kindOf(b.type, name), size = Number(b.size) || 0;
      if (!t || t.kind !== "video") return fail(req, env, 400, "나눠 올리기는 영상(MP4·MOV·WEBM)만 됩니다.");
      if (size > MAX.video) return fail(req, env, 413, "영상은 1GB 까지 올릴 수 있습니다.");
      const key = newKey(t.kind, t.type);
      const up = await env.STUDIO.createMultipartUpload(key, { httpMetadata: { contentType: t.type } });
      const r = await env.DB.prepare("INSERT INTO studio_media (kind, r2key, mime, size, name, upload_id, ready, uploaded_by) VALUES ('video', ?, ?, ?, ?, ?, 0, ?)")
        .bind(key, t.type, size, name, up.uploadId, me.id).run();
      return json(req, env, { id: r.meta.last_row_id, part: PART }, 201);
    }
    const big = /^\/api\/studio\/upload\/big\/(\d+)(\/done)?$/.exec(path);
    if (big) {
      const m = await env.DB.prepare("SELECT * FROM studio_media WHERE id = ? AND uploaded_by = ? AND ready = 0 AND upload_id != ''").bind(Number(big[1]), me.id).first();
      if (!m) return fail(req, env, 404, "올리던 파일을 찾을 수 없습니다. 처음부터 다시 올려 주세요.");
      const up = env.STUDIO.resumeMultipartUpload(m.r2key, m.upload_id);
      if (!big[2] && req.method === "PUT") {
        const n = Number(url.searchParams.get("part"));
        if (!Number.isInteger(n) || n < 1 || n > 30) return fail(req, env, 400, "조각 번호가 올바르지 않습니다.");
        const part = await up.uploadPart(n, req.body);
        return json(req, env, { partNumber: part.partNumber, etag: part.etag });
      }
      if (big[2] && req.method === "POST") {
        const b = await body(req) || {};
        const parts = (Array.isArray(b.parts) ? b.parts : []).map((p) => ({ partNumber: Number(p.partNumber), etag: String(p.etag || "") })).filter((p) => p.partNumber > 0 && p.etag);
        if (!parts.length) return fail(req, env, 400, "올린 조각이 없습니다.");
        const obj = await up.complete(parts);
        await env.DB.prepare("UPDATE studio_media SET ready = 1, upload_id = '', size = ? WHERE id = ?").bind(obj.size, m.id).run();
        return json(req, env, { id: m.id, kind: "video", url: await link(env, url.origin, m.id) });
      }
    }
    return fail(req, env, 404, "Not found");
  };
}

// 매일: 게시물에 붙지 않은 채 하루가 지난 파일 정리
export async function studioCleanup(env) {
  if (!env.STUDIO) return;
  const { results } = await env.DB.prepare("SELECT id, r2key, upload_id FROM studio_media WHERE post_id IS NULL AND created_at < datetime('now', '-1 day') LIMIT 200").all();
  for (const m of results) {
    try {
      if (m.upload_id) await env.STUDIO.resumeMultipartUpload(m.r2key, m.upload_id).abort();
      else if (m.r2key) await env.STUDIO.delete(m.r2key);
    } catch (e) { console.log("studio cleanup", m.id, String(e)); }
    await env.DB.prepare("DELETE FROM studio_media WHERE id = ?").bind(m.id).run();
  }
}
