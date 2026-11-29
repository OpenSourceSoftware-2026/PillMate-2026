# PillMate CI/CD 보고서 – VM 환경 구성 및 Jenkins 설치


## 1. VM 환경

설치 대상은 1번이 구축한 Compute Engine VM `pillmate-oss`다. 사양은 대부분 권장값을 충족했지만, 부팅 디스크는 처음에 10GB로 권장값(50GB)보다 작아 이후 30GB로 확장했다.

| 항목 | 구축 값 | 권장 값 | 비고 |
| --- | --- | --- | --- |
| Project ID | pillmate-project | - |  |
| 인스턴스 / Zone | pillmate-oss / asia-northeast3-a | - | 서울 리전 |
| 머신 유형 | e2-medium (메모리 4GB) | 메모리 4GB 이상 | 충족 |
| 운영체제 | Ubuntu 22.04 LTS | Ubuntu 24.04 LTS | 스크립트를 22.04 호환으로 수정 |
| 부팅 디스크 | 10GB → 30GB | 50GB | 확장, 6-2 참고 |
| 고정 외부 IP | `<VM 외부 IP>` | - | 공개 저장소라 생략, 팀 공지 참고 |
| 방화벽 | TCP 80/443, TCP 22(default-allow-ssh) | 8080, 22 |TTPS 적용 후 8080 규칙 비활성화 |
| 접속 방식 | OS Login | - | 6-1 참고 |
| Jenkins 주소 | https://pillmate2026-jenkins.duckdns.org | - |HTTPS 적용 후 8080 규칙 비활성화 |

1번이 `apt update`, `apt upgrade`, `build-essential` 설치까지 마친 상태에서 작업을 넘겨받았다. 설치 직후에는 Jenkins 8080 포트가 모든 IP에 열려 있었다. 2026년 11월 26일 HTTPS가 적용되면서 Jenkins 주소가 `https://pillmate2026-jenkins.duckdns.org`로 바뀌었고, 8080 규칙은 비활성화하고 80/443 포트를 열었다.

## 2. 설치 도구와 사용 이유

VM에는 7개 도구를 설치한다. 각 도구는 파이프라인의 특정 단계를 가능하게 한다.

| 도구 | 용도 | 사용하는 단계 |
| --- | --- | --- |
| Java 21 (OpenJDK) | Jenkins 실행 환경. 현재 Jenkins LTS는 Java 21 이상 필요 | 전체 |
| Jenkins LTS | CI/CD 서버. 코드 변경 시 빌드·배포 자동 실행 | 전체 |
| Git | GitHub 저장소에서 소스코드 Checkout | 3번 Pipeline |
| Docker | PillMate 이미지 빌드 및 Registry Push | 4번 Docker |
| Google Cloud CLI (gcloud) | GCP 인증, GKE 접속 정보 받기 | 5번 GKE |
| kubectl | Kubernetes에 Deployment·Service 적용 | 5번, 6번 |
| gke-gcloud-auth-plugin | kubectl이 GKE 클러스터에 인증하는 플러그인 | 5번 GKE |

## 3. 설치 절차

모든 설치는 쉘 스크립트 `install_jenkins_vm.sh` 하나로 자동화했다. 수작업 실수를 줄이고, VM을 다시 만들어도 같은 환경을 재현하기 위해서다. 스크립트는 다음 순서로 진행한다.

1. **환경 점검**: OS 버전과 루트 디스크 여유 공간을 출력한다. 여유 공간이 15GB 미만이면 경고 후 진행 여부를 묻는다.
2. **Java 21**: `openjdk-21-jre`를 설치한다. Ubuntu 22.04 기본 저장소에 없으면 OpenJDK PPA를 추가해 재시도한다.
3. **Git**: apt로 설치한다.
4. **Jenkins LTS**: Jenkins 공식 LTS 저장소(`debian-stable`)와 서명 키를 등록한 뒤 설치한다.
5. **Docker**: Docker 공식 저장소에서 `docker-ce`, `containerd.io`, `docker-buildx-plugin`을 설치한다.
6. **gcloud, kubectl, gke-gcloud-auth-plugin**: Google Cloud 저장소를 등록해 세 패키지를 한 번에 설치한다.
7. **권한 설정**: `jenkins` 사용자를 `docker` 그룹에 추가해 Pipeline에서 sudo 없이 Docker를 쓸 수 있게 한다.
8. **서비스 시작**: Docker와 Jenkins를 부팅 시 자동 실행으로 등록하고, 권한 반영을 위해 Jenkins를 재시작한다.
9. **확인 및 출력**: 도구별 버전을 출력하고, Jenkins 접속 주소와 초기 관리자 비밀번호를 보여준다.

실행 방법은 다음과 같다.

```bash
chmod +x install_jenkins_vm.sh
./install_jenkins_vm.sh
```

Jenkins 저장소 서명 키는 3년마다 교체된다. LTS는 2026년 1월 21일(2.541.1)부터 새 키 `jenkins.io-2026.key`를 쓴다. 예전 자료의 `jenkins.io-2023.key`를 쓰면 `apt update`에서 서명 오류가 나므로 새 키를 적용했다([Jenkins 공지](https://www.jenkins.io/blog/2025/12/23/repository-signing-keys-changing/)).

## 4. 설치 확인 및 Jenkins 초기 설정

아래 명령이 모두 버전을 출력하고 Jenkins가 `active` 상태이면 설치가 완료된 것으로 본다. 2026년 11월 24일 스크립트 실행으로 모든 도구가 정상 설치됐다.

```bash
java -version
jenkins --version
git --version
docker --version
gcloud --version
kubectl version --client
gke-gcloud-auth-plugin --version
sudo -u jenkins docker ps      # jenkins 사용자의 Docker 권한 확인
systemctl is-active jenkins
```

| 확인 항목 | 결과 (2026-11-24) |
| --- | --- |
| Java 버전 | OpenJDK 21.0.13.1 |
| Jenkins 버전 | 2.580.2 (LTS) |
| Git 버전 | 2.34.1 |
| Docker 버전 | 29.10.0 |
| Google Cloud SDK | 594.0.1 |
| kubectl 클라이언트 | v1.36.6 |
| gke-gcloud-auth-plugin | 설치됨 (버전 출력 확인) |
| jenkins 사용자 docker 실행 | OK |
| Jenkins 서비스 상태 | active |

Jenkins 초기 설정은 다음 순서로 진행한다.

1. 브라우저에서 `http://<VM 외부 IP>:8080`에 접속한다. (설치 당시 기준. 현재 주소는 `https://pillmate2026-jenkins.duckdns.org`)
2. `/var/lib/jenkins/secrets/initialAdminPassword`의 초기 비밀번호를 입력한다.
3. **Install suggested plugins**로 기본 플러그인을 설치한다.
4. 관리자 계정을 만들고 Jenkins URL을 확인한다.

> 캡처(스크립트 실행 화면, 버전 확인 결과, Jenkins 잠금 해제 화면, Jenkins 대시보드 첫 화면)는 PR 본문에 첨부한다. 초기 관리자 비밀번호는 가린다.

## 5. 팀 결정 반영: 단일 Docker 이미지

PillMate는 Express + EJS 구조로 프론트엔드와 백엔드가 하나로 합쳐져 있어, 팀은 Docker 이미지를 **하나로** 만들기로 했다. 이 결정으로 VM과 Jenkins 설정이 단순해진다.

- Jenkins Pipeline의 Docker Build·Push 단계가 1회로 줄어 빌드 시간과 디스크 사용량이 줄어든다. 디스크 여유가 크지 않은 VM 환경(30GB)에서 특히 유리하다.
- 이미지 태그도 하나로 관리한다. 3번이 작성한 Jenkinsfile(#2)은 `triplemone/pillmate-team:<커밋 SHA>` 형식으로 Docker Hub에 Push한다.
- GKE에는 애플리케이션 Deployment 하나(#3)와 MySQL(#5)만 배포하면 된다.
- VM에 설치할 도구는 변함이 없다.

```text
GitHub (develop/main push)
   │ Webhook
   ▼
GCP VM pillmate-oss ── Jenkins (2번 설치)
   │  docker build / push        → Docker Hub (triplemone/pillmate-team)
   │  gcloud + kubectl apply     → GKE pillmate-cluster / namespace pillmate-team
   ▼
GKE: pillmate Deployment + Service(LoadBalancer), MySQL + PVC
```

GitHub 변경이 Webhook으로 VM의 Jenkins를 실행하고, Jenkins는 Docker로 만든 이미지를 Registry에 올린 뒤 kubectl로 GKE에 배포한다. 이 흐름에서 Jenkins가 쓰는 `docker`, `gcloud`, `kubectl`, `gke-gcloud-auth-plugin`이 모두 2번이 VM에 설치한 도구다.

## 6. 문제 해결

### 6-1. OS Login "외부 조직" 권한 오류

**현상**: 2026년 11월 24일, IAM 권한을 받은 뒤 콘솔에서 SSH 접속을 시도하자 다음 오류가 발생했다.

```text
Insufficient IAM permissions. The instance belongs to an external organization.
You must be granted the roles/compute.osLoginExternalUser IAM role on the
external organization to configure POSIX account information.
```

**원인**: VM은 OS Login 방식으로 접속을 관리한다. 프로젝트는 학교(sungshin.ac.kr) 조직에 속해 있는데 권한을 개인 Gmail 계정으로 받아, 조직 밖 사용자로 처리됐다. 외부 사용자가 접속하려면 조직 단위 권한(`roles/compute.osLoginExternalUser`)이 필요하고, 이 권한은 학교 조직 관리자만 부여할 수 있다.

**해결 방안**

1. 학교 계정(`<학번>@sungshin.ac.kr`)으로 IAM 권한을 다시 받고 학교 계정으로 로그인한다. (선택한 방안)
2. 대안: 해당 VM만 OS Login을 끄고 메타데이터 SSH 키 방식으로 전환한다. 팀 전체 접속 방식이 바뀌므로 동의 후 적용한다.

```bash
gcloud compute instances add-metadata pillmate-oss \
  --metadata enable-oslogin=FALSE \
  --zone=asia-northeast3-a --project=pillmate-project
```

**결과**: 학교 계정으로 권한을 다시 받은 뒤 2026년 11월 24일 콘솔 SSH 접속에 성공했다(사용자 `usr_<학번>_sungshin_ac_kr`). OS Login 설정은 바꾸지 않았다.

**배운 점**: GCP에서는 IAM 권한이 있어도 계정이 속한 조직이 다르면 접속이 막힐 수 있다. 협업 초기에 팀원 계정을 학교 계정 등 같은 조직으로 통일하는 것이 좋다.

### 6-2. 부팅 디스크 확장 후 파티션이 그대로인 문제

**현상**: VM 부팅 디스크가 10GB로, 권장값 50GB의 5분의 1이었다. OS, Jenkins, Docker 이미지가 쌓이면 빌드 중 디스크가 가득 차 Pipeline이 실패할 수 있어 1번과 협의해 30GB로 늘렸다.

```bash
gcloud compute disks resize pillmate-oss --size=30GB \
  --zone=asia-northeast3-a --project=pillmate-project
```

그런데 디스크를 30GB로 늘린 뒤에도 `df -h /`로 보면 루트 파티션이 **9.9GB 그대로**였다.

**원인**: GCP에서 늘린 것은 디스크(블록 장치) 크기뿐이다. 그 안의 파티션과 파일시스템은 예전 크기로 남아 있어서 OS는 늘어난 공간을 쓰지 못한다. 재부팅하면 자동으로 확장된다고 알려진 경우도 있지만, 이 VM에서는 반영되지 않았다.

**해결**: 파티션과 파일시스템을 차례로 직접 확장했다.

```bash
lsblk                       # 디스크(30G)와 루트 파티션(9.9G) 크기 차이 확인, 장치 이름 확인
sudo growpart /dev/sda 1    # 1) 파티션을 디스크 끝까지 확장
sudo resize2fs /dev/sda1    # 2) ext4 파일시스템을 파티션 크기에 맞게 확장
df -h /                     # 결과 확인
```

장치 이름(`/dev/sda`, `/dev/sda1`)은 VM마다 다를 수 있으므로 `lsblk` 결과를 보고 맞춰 입력한다.

**결과**: 루트 파티션이 약 30GB로 늘어나 Docker 빌드에 필요한 여유 공간을 확보했다.

**배운 점**: 클라우드에서 디스크를 늘리는 것은 "디스크 → 파티션 → 파일시스템" 세 단계다. 콘솔에서 용량을 바꾼 뒤 `lsblk`와 `df -h`로 실제 반영됐는지 꼭 확인해야 한다.

## 7. 완료한 작업

- [x] 학교 계정으로 IAM 권한 재부여 받고 VM SSH 접속 확인
- [x] `install_jenkins_vm.sh` 실행 및 버전 확인 결과 기록
- [x] Jenkins 초기 설정 및 관리자 계정 생성
- [x] 1번과 협의해 디스크 30GB 확장, 파티션·파일시스템 확장까지 완료
- [x] 팀에 Jenkins 주소·계정 공유
- [x] Jenkinsfile 작성 담당 확인: 3번 담당으로 작성 완료 (#2)
