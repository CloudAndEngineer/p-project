-- 이슈 #56 A4: 가상 피팅 작업마다 쓴 FASHN 크레딧(예상값)을 남긴다.
-- FASHN 결과 응답에는 쓴 크레딧이 없어서, 제출할 때 요금표로 계산한 값을 적는다. 가짜 제공자는 0.
-- 아직 요금을 모르는 경우(전신 참조 사진을 붙인 내 모델 만들기)는 비워 둔다. 실제 사용량은 /api/admin/fitting/credits 잔액으로 맞춰 본다.
ALTER TABLE ai_job ADD COLUMN credits integer;

-- 이슈 #56 A3: 아바타를 만들 때 사진 해외 전송(FASHN)에 동의한 기록. 동의한 사진만 보내고, 보낸 작업마다 남긴다.
-- sent_photos: 보낸 사진 종류('FACE' · 'BODY' · 'FACE,BODY'), 보내지 않았으면 NULL. 동의 시각은 작업의 created_at.
-- consent_version: 그때 화면이 보인 동의 문구 판(예: send-2026-12-16).
ALTER TABLE ai_job ADD COLUMN sent_photos text;
ALTER TABLE ai_job ADD COLUMN consent_version text;
