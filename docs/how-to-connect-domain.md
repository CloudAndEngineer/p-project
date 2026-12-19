## Prerequisites
* 이 문서의 작업을 수행하기 전에 `백엔드 인스턴스 생성 및 서버 구동 작업`을 완료하여야 한다.

## I. 도메인 생성 및 IP주소 부착
1. Cafe24에서 `fitme-backend.shop` 도메인 구매
2. Cafe24에서 도메인관리 > DNS관리
3. 도메인 선택 후 DNS 관리 버튼 클릭
4. A 레코드 관리 선택 > AWS 백엔드 IP 입력

## II. CloudFlare 등록
1. Domain > Add Domain
2. DNS 자동 입력 선택
3. Review Your DNS Records 탭에서 AWS 서버 IP 주소 추가
4. Continue to Activation 클릭 후 설명대로 진행
5. Cafe24에서 도메인관리 > 네임서버 변경
6. 네임서버 변경 클릭 후 다른 네임서버 > 변경하기
7. CloudFlare에서 안내한 DNS 서버 주소 입력(네임 서버 전환은 오래 걸림)
8. SSL/TLS > Origin Server 선택
9. 인증서 발급 후 Certificate와 RSA Private Key 저장
10. SSL/TLS > Overview 선택
11. 암호화 모드: Full Strict 선택

## III. 백엔드 설정
1. `cert.pem`, `key.pem`을 백엔드에 전송
2. 이 파일들을 `/etc/ssl/fitme/` 로 이동
3. `/etc/nginx/conf.d/fitme.conf` 편집
4. 아래 파일 내용을 붙여넣는다.
5. `sudo chmod 600 /etc/ssl/fitme/key.pem`
6. `sudo nginx -t && sudo systemctl reload nginx`
7. `curl -k -i https://127.0.0.1/api/me -H "Host: fitme-backend.shop"` 명령어로 Nginx가 443 포트로 수신하는지 확인 -> 401 나오면 정상
8. 로컬에서 `curl -i https://fitme-backend.shop/api/me` 실행 -> 401 나오면 정상
9. `/etc/fitme/fitme.env`에 `FITME_COOKIE_SECURE=true` 추가
10. `sudo systemctl restart fitme`

## IV. 웹 페이지 테스트
1. 웹 페이지에 접속한 다음 개발자 도구를 연다.
2. Application > Storage > Clear Site Data 클릭
3. Storage > Cookies > 프론트엔드 주소 선택
4. XSRF-TOKEN, JESSIONID(로그인 이후 생김) 확인

## Certbot 사용 시(지금은 아님)
1. `sudo apt install certbot python3-certbot-nginx` 실행(`python3-certbot-nginx`: Certbot이 Nginx 설정 파일을 자동으로 인식하고 수정할 수 있게 해주는 연동 플러그인)
2. `sudo certbot --nginx -d fitme-backend.shop` 실행: 이 명령은 `/etc/nginx/conf.d/fitme.conf`에 listen 443 ssl과 인증서 경로를 넣고, 80 -> 443 리다이렉트도 추가한다.
3. `sudo nginx -t; sudo systemctl reload nginx`

## /etc/nginx/conf.d/fitme.conf 내용

```
# Cloudflare(프록시) → 이 서버(443, Origin Certificate) → Spring(127.0.0.1:8080)

# 80: HTTPS로 넘긴다. Cloudflare에서 Always Use HTTPS를 켰다면 이 블록을 지우고 보안 그룹에서 80을 닫아도 된다
server {
    listen 80;
    listen [::]:80;
    server_name fitme-backend.shop;
    return 301 https://hostrequest_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    http2 on;                      # nginx 1.25 미만이면 이 줄을 지우고 위를 "listen 443 ssl http2;"로
    server_name fitme-backend.shop;

    # Cloudflare Origin Certificate
    ssl_certificate     /etc/ssl/fitme/cert.pem;
    ssl_certificate_key /etc/ssl/fitme/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_cache shared:SSL:10m;

    add_header Strict-Transport-Security "max-age=31536000" always;

    location /api/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;   # Spring이 https로 인식 → Secure 쿠키 · 리다이렉트 주소
        proxy_set_header X-Forwarded-Host $host;

        client_max_body_size 40m;    # 사진 여러 장(application.yaml max-request-size 40MB)
        proxy_read_timeout 200s;     # 기존 값 유지. 줄이려면 60s 정도도 충분
    }

    # 헬스 체크(선택)
    location = /actuator/health {
        proxy_pass http://127.0.0.1:8080;
    }

    # 그 밖은 막는다
    location / {
        return 404;
    }
}
```