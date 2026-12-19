## I. AWS 인스턴스 생성
1. Ubuntu 이미지를 선택한 t3.small EC2 인스턴스를 생성한다. t3.micro는 OOM이 발생할 수 있다.
2. PostgreSQL 인스턴스를 생성한다.
3. 서로 같은 리전에 위치하여야 한다.
4. 서로 같은 보안 그룹을 사용하여야 한다.
5. 보안 그룹의 인바운드 포트 중 22, 80, 443, 5432를 열어놓아야 한다.

## 2. 자바 백엔드 소스코드 빌드 및 백엔드 서버로 전송
1. `/frontend/vercel.json` 을 아래와 같이 변경한다.
```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    {
    "source": "/api/:path*",
    "destination": "http://<EC2 IP Address>/api/:path*"
    },
    {
    "source": "/((?!api/|__fitme/|assets/).*)",
    "destination": "/index.html"
    }
  ]
}
```
2. `rewrites.destination`은 나중에 https로 바꾸고 도메인 네임을 추가할 것이다.
3. `/backend` 디렉토리로 이동한다.
4. `.\mvnw "-Dmaven.test.skip=true" package` 를 실행한다.(Windows 환경에서는 mvnw 대신 mvnw.cmd 입력)
5. `scp -i </path/to/key-file.pem> target/backend-0.0.1-SNAPSHOT.jar ubuntu@<EC2 IP Address>:~`를 입력해서 백엔드 인스턴스의 홈 디렉토리로 빌드 결과물을 전송한다.

## 3. 백엔드 서버 설정
1. ssh를 이용해 백엔드 서버에 접속한다.
2. `sudo apt update && sudo apt upgrade -y && sudo apt install openjdk-21-jre-headless`를 실행해 java 런타임을 설치한다. (반드시 java 21을 사용해야 한다.)
3. `sudo mkdir -p /opt/fitme/releases`로 디렉토리를 생성한다.
4. `vi deploy.sh` 로 에디터를 연 다음 아래 내용을 입력한다.
```bash
#!/bin/bash

today_compact=$(date "+%Y%m%d")

cd /opt/fitme/releases

declare -i i=1

while [ -f "${today_compact}-${i}.jar" ]; do
i=$i+1
done

title=${today_compact}-${i}

cd
if ! sudo mv backend-0.0.1-SNAPSHOT.jar /opt/fitme/releases/; then
echo "Cannot find the jar file"
exit 1
fi

cd /opt/fitme
pushd releases > /dev/null 2>&1
sudo mv backend-0.0.1-SNAPSHOT.jar "${title}.jar"

popd > /dev/null 2>&1
sudo ln -sfn releases/"${title}.jar" app.jar

sudo systemctl restart fitme && journalctl -u fitme -f
```

5. `sudo mkdir /etc/fitme && sudo vi /etc/fitme/fitme.env` 를 실행해 환경변수 디렉토리를 만들고 파일을 연다. 필요한 환경변수 목록은 아래와 같다.
```bash
SPRING_DATASOURCE_URL=”jdbc:postgresql://<DB Endpoint>:5432/postgres?sslmode=require”
SPRING_DATASOURCE_USERNAME=”postgres”
SPRING_DATASOURCE_PASSWORD=”postgres”
FITME_FRONTEND_URL=”<Frontend URL> # 회원가입 메일을 보낼 때 쓴다.
FITME_ADMIN_EMAIL=”admin@fitme.app” # 운영자용 계정
FITME_ADMIN_PASSWORD=”admin”
SPRING_MAIL_HOST=smtp.gmail.com
SPRING_MAIL_PORT=587
SPRING_MAIL_USERNAME=<Email Address to be Sent to Clients>
SPRING_MAIL_PASSWORD=<Google App Password>
FITME_MAIL_FROM=Fitme <<Email Address to be Sent to Clients>> # Fitme <example@gmail.com> 형식
FITME_STORAGE_DIR=/opt/fitme/data/images
FITME_SEED_DEMO=false # true이면 데모 계정과 샘플 데이터가 추가된다.
FASHN_API_KEY=<Your Fashn API Key>
FITME_COOKIE_SECURE=true # 이 값은 나중에 HTTPS 연결을 설정할 때 사용될 것이다.
```

6. `sudo vi /etc/systemd/system/fitme.service`로 에디터를 연 다음 아래 내용을 입력한다.
```service
[Unit]
Description=FitMe backend
After=network.target


[Service]
User=root
WorkingDirectory=/opt/fitme
EnvironmentFile=/etc/fitme/fitme.env
ExecStart=/usr/bin/java -XX:MaxRAMPercentage=75 -jar /opt/fitme/app.jar
Restart=on-failure
SuccessExitStatus=143


[Install]
WantedBy=multi-user.target
```

7. `chmod u+x deploy.sh` 를 실행해 배포 자동화 스크립트 실행 권한을 부여한다.
8. `./deploy.sh`를 실행해 `/opt/fitme/releases`에 jar 파일을 배포하고 서비스를 실행한다.