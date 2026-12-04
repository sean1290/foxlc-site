-- 폭스뉴스 상세 API (news.foxconnect.kr /api/news/{newsId}) 로 받은 본문 HTML · 본문 사진 (승인된 회원만 볼 수 있다)
ALTER TABLE news_posts ADD COLUMN html TEXT NOT NULL DEFAULT '';
ALTER TABLE news_posts ADD COLUMN imgs INTEGER NOT NULL DEFAULT 0;
ALTER TABLE news_posts ADD COLUMN detail_lm TEXT NOT NULL DEFAULT '';      -- 원본 응답의 Last-Modified (수정된 글만 다시 받기)
ALTER TABLE news_posts ADD COLUMN detail_state INTEGER NOT NULL DEFAULT 0; -- 0 받는 중 · 1 완료 · 2 원본이 제공하지 않음(404)
CREATE TABLE IF NOT EXISTS news_imgs (
  num INTEGER NOT NULL,
  idx INTEGER NOT NULL,
  part INTEGER NOT NULL DEFAULT 0,   -- D1 한 칸 한도(2MB) 때문에 큰 사진은 나눠 저장
  mime TEXT NOT NULL,
  data BLOB NOT NULL,
  PRIMARY KEY (num, idx, part)
);
