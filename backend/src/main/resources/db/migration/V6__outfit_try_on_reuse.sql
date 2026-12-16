-- 코디별 입혀 보기 결과를 다시 쓴다(2026-12-16). 같은 내 모델 · 같은 옷 조합이면 어느 화면에서든 그 사진을 보이고,
-- 이미 입힌 조합은 다시 보내지 않는다(크레딧 · 하루 횟수 보호).
-- outfit_key: 옷 ID 오름차순 + 사진 출처(p 내 사진 · s 견본 옷 사진). 예) "12p-15s-31p"
-- model_key:  입힐 때 쓴 내 모델 이미지 키. 내 모델을 새로 만들면 예전 결과는 쓰지 않는다.
ALTER TABLE ai_job
    ADD COLUMN outfit_key text,
    ADD COLUMN model_key  text;
CREATE INDEX ai_job_outfit_idx ON ai_job (user_id, outfit_key, model_key, created_at DESC) WHERE outfit_key IS NOT NULL;
