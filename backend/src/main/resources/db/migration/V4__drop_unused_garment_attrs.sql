-- 옷 속성 정리(2026-12-16): 추천 엔진(recommend/Engine.java)이 점수에 쓰지 않는 속성 컬럼을 지운다.
-- 남는 속성: neckline · length(상의 · 원피스 · 하의) · fit · waist_rise(하의). 근거: recommendation.md 5-2 · 5-3, wardrobe.md 1-5.
-- color2_hex(보조색)는 색 데이터라 그대로 둔다.
ALTER TABLE garment
    DROP COLUMN IF EXISTS sleeve,
    DROP COLUMN IF EXISTS collar,
    DROP COLUMN IF EXISTS closure,
    DROP COLUMN IF EXISTS pattern,
    DROP COLUMN IF EXISTS print,
    DROP COLUMN IF EXISTS material_group;

-- 속성 출처(attr_sources)에 남은 없앤 키도 지운다
UPDATE garment
SET attr_sources = attr_sources - 'sleeve' - 'collar' - 'closure' - 'pattern' - 'print' - 'material';
