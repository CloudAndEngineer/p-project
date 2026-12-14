-- 로그인은 이메일 · 비밀번호만 둔다(PRD v5에 소셜 로그인 없음).
-- auth_provider · provider_subject 컬럼은 ERD(D-06)대로 남기고, 값은 EMAIL만 받는다.
ALTER TABLE app_user DROP CONSTRAINT IF EXISTS app_user_auth_provider_check;
ALTER TABLE app_user ADD CONSTRAINT app_user_auth_provider_check CHECK (auth_provider IN ('EMAIL'));
