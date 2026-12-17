-- 2026-12-17: 바지 기장(발목 · 바닥) 선택을 없앤다. 추천에 쓰지 않고(키 기장 보정도 뺐다), 화면에서 고르는 값도 없앤다.
-- 기존 바지 행의 기장 값은 비운다(NULL = 기장 속성 없음). 다른 종류의 기장 값은 그대로 둔다.
UPDATE garment
   SET length = NULL
 WHERE type IN ('DENIM', 'SLACKS', 'COTTON', 'TRAINING')
   AND length IN ('ANKLE', 'FLOOR');
