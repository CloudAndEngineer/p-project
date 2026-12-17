-- 친구 투표 화면에 입혀 본 사진(옷 입은 아바타)을 보일지. 주인이 투표를 열 때 고른다. 기본은 보이지 않음(2026-12-17, PRD 5-2 #4 · result-sharing.md 8장)
ALTER TABLE poll ADD COLUMN show_tryon boolean NOT NULL DEFAULT false;
