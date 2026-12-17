-- 옷 종류 25종 체계 · 보온 등급 0~5(2026-12-17 결정).
-- 종류: 슬림 팬츠 → 데님(핏 SLIM), 원피스 → 겨울 · 여름 원피스, 스커트 → 짧은 · 긴 스커트.
-- 보온: 종류별 등급을 다시 채운다(Catalog.java 표와 같다). 논문 clo 값은 코드 표에만 둔다.

-- 보온 제약을 먼저 뗀다(새 등급 5가 옛 0~3 제약에 걸리지 않게)
ALTER TABLE garment DROP CONSTRAINT IF EXISTS garment_warmth_check;

-- 1) 슬림 팬츠 → 데님 + 핏 SLIM
UPDATE garment SET type = 'DENIM', fit = 'SLIM' WHERE type = 'SLIM';

-- 2) 원피스 → 겨울 원피스(계절 태그에 겨울이 있으면) · 여름 원피스(그 밖)
UPDATE garment
SET type = CASE WHEN 'WINTER' = ANY (seasons) THEN 'WINTER_DRESS' ELSE 'SUMMER_DRESS' END
WHERE type = 'DRESS';

-- 3) 스커트 → 짧은 스커트(길이 MINI · KNEE) · 긴 스커트(MIDI · LONG, 길이 없음 · 그 밖의 값)
UPDATE garment
SET type = CASE WHEN length IN ('MINI', 'KNEE') THEN 'SHORT_SKIRT' ELSE 'LONG_SKIRT' END
WHERE type = 'SKIRT';

-- 4) 보온 등급을 종류 기준으로 다시 채운다(종류 표에 없는 코드는 건드리지 않는다)
UPDATE garment g
SET warmth = v.w
FROM (VALUES
    ('TEE', 0), ('LONGTEE', 1), ('SHORT_SHIRT', 0), ('SHIRT', 1), ('KNIT', 2), ('HOODIE', 2),
    ('DENIM', 2), ('SLACKS', 2), ('COTTON', 2), ('TRAINING', 2), ('SHORTS', 0),
    ('LONG_SKIRT', 2), ('SHORT_SKIRT', 1),
    ('JACKET', 2), ('CARDIGAN', 1), ('COAT', 3), ('PADDING', 4), ('LONG_PADDING', 5),
    ('SUMMER_DRESS', 0), ('WINTER_DRESS', 2),
    ('SNEAKERS', 0), ('RUNNING', 0), ('LOAFERS', 0), ('BOOTS', 0), ('RAIN_BOOTS', 0)
) AS v(code, w)
WHERE g.type = v.code;

ALTER TABLE garment ADD CONSTRAINT garment_warmth_check CHECK (warmth BETWEEN 0 AND 5);
