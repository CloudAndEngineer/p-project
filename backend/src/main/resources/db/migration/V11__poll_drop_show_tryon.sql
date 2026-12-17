-- 입혀 본 사진 공개 설정 체크를 없앴다(2026-12-17). V10의 show_tryon 컬럼을 되돌린다. 입혀 본 사진은 투표가 열려 있는 동안 보인다.
ALTER TABLE poll DROP COLUMN show_tryon;
