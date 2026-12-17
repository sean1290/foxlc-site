-- 창작 스튜디오: 직원이 올리는 학생 작품 게시물 (사진 · 영상 · HTML 파일 · 유튜브 링크)
-- 파일은 R2 버킷(STUDIO)에 두고, 여기에는 목록 정보만 둔다. 승인된 회원만 볼 수 있다.
CREATE TABLE IF NOT EXISTS studio_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '',            -- ",태그1,태그2," (앞뒤 쉼표: LIKE 로 정확히 찾기 위해)
  author_id INTEGER,
  author_name TEXT NOT NULL DEFAULT '',
  views INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT
);
CREATE TABLE IF NOT EXISTS studio_media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER,                          -- 게시물에 붙기 전(올리는 중)에는 NULL
  ord INTEGER NOT NULL DEFAULT 0,
  kind TEXT NOT NULL,                       -- image | video | html | youtube
  r2key TEXT NOT NULL DEFAULT '',
  mime TEXT NOT NULL DEFAULT '',
  size INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL DEFAULT '',
  youtube TEXT NOT NULL DEFAULT '',
  poster_id INTEGER,                        -- 영상 첫 화면 사진 (studio_media.id)
  upload_id TEXT NOT NULL DEFAULT '',       -- 큰 영상: R2 멀티파트 업로드 번호 (끝나면 빈 값)
  ready INTEGER NOT NULL DEFAULT 0,
  uploaded_by INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_studio_media_post ON studio_media (post_id, ord);
