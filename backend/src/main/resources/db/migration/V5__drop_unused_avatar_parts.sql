-- 2026-12-16: 2D 부품 아바타를 빼고 실사 내 모델(FASHN)만 쓰면서, 설명문 · 추천에 쓰지 않는 칸을 지운다
-- (docs/design/avatar.md 1-2-2, PRD v5 5-1). 1-9 부위 보정(body_adjustments)은 Post-MVP로 옮겼다.
ALTER TABLE avatar
    DROP COLUMN face_shape,
    DROP COLUMN eyes,
    DROP COLUMN double_eyelid,
    DROP COLUMN eyebrows,
    DROP COLUMN mouth,
    DROP COLUMN glasses_color,
    DROP COLUMN hair_cut,
    DROP COLUMN hair_perm,
    DROP COLUMN hair_tie,
    DROP COLUMN body_adjustments;
