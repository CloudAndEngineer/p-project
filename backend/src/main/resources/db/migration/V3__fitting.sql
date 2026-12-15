-- 가상 피팅 [제안] (docs/research/virtual-fitting.md 5-5)
-- 1) ai_job을 옷 태깅 말고도 쓴다: 사람 모델 만들기 · 입혀 보기. 이 둘은 옷이 없을 수 있다.
ALTER TABLE ai_job ALTER COLUMN garment_id DROP NOT NULL;
ALTER TABLE ai_job
    ADD COLUMN provider        text,           -- fake · fashn
    ADD COLUMN provider_job_id text,           -- 제공자 쪽 작업 ID
    ADD COLUMN result_key      text,           -- 결과 이미지(ImageStore 키). FASHN CDN은 3일 뒤 지워져 복사해 둔다
    ADD COLUMN last_polled_at  timestamptz;    -- 제공자에게 마지막으로 물은 때(폴링 간격 지키기)
ALTER TABLE ai_job ADD CONSTRAINT ai_job_kind_check CHECK (kind IN ('TAGGING', 'PERSON_MODEL', 'TRY_ON'));
ALTER TABLE ai_job ADD CONSTRAINT ai_job_tagging_garment_check CHECK (kind <> 'TAGGING' OR garment_id IS NOT NULL);
-- 하루 횟수 제한을 셀 때 쓴다
CREATE INDEX ai_job_user_created_idx ON ai_job (user_id, created_at);

-- 2) 내 모델: 입혀 보기의 기본 사람 이미지 한 장
--    source: GENERATED(값 · 얼굴 참고로 만든 모델) · PHOTO(내 전신 사진 그대로)
CREATE TABLE person_model (
    user_id    uuid PRIMARY KEY REFERENCES app_user (user_id) ON DELETE CASCADE,
    image_key  text NOT NULL,
    source     text NOT NULL CHECK (source IN ('GENERATED', 'PHOTO')),
    updated_at timestamptz NOT NULL DEFAULT now()
);
