# n8n to Supabase 멀티 에이전트 시스템

n8n 워크플로우를 Supabase Edge Functions로 자동 변환하는 AI 에이전트 시스템입니다.

## 🚀 주요 기능

- **자동 변환**: n8n 워크플로우를 Supabase Edge Functions로 자동 변환
- **멀티 에이전트**: 5개의 전문 에이전트가 협력하여 변환 프로세스 수행
- **테스트 자동화**: 생성된 코드에 대한 자동 테스트 생성 및 실행
- **Git/GitHub 통합**: 자동 배포 및 PR 생성

## 🏗️ 아키텍처

### 핵심 에이전트

1. **Orchestrator Agent** (`src/agents/orchestrator.ts`)
   - 전체 프로세스 관리 및 조율
   - 에이전트 간 통신 관리
   - 진행 상황 추적

2. **Parser Agent** (`src/agents/parser.ts`)
   - n8n 워크플로우 JSON 분석
   - 노드 지원 레벨 평가
   - 중간 표현(IR) 생성

3. **Code Generator Agent** (`src/agents/code-generator.ts`)
   - Supabase Edge Function 코드 생성
   - Deno 호환 코드 변환
   - 의존성 및 환경 변수 관리

4. **QA Engineer Agent** (`src/agents/qa-engineer.ts`)
   - 테스트 코드 자동 생성
   - 테스트 실행 및 검증
   - 품질 보고서 생성

5. **DevOps Agent** (`src/agents/devops-agent.ts`)
   - Git/GitHub 자동화
   - 배포 파이프라인 관리
   - PR 생성 및 관리

## 📁 프로젝트 구조

```
src/
├── agents/           # 5개 핵심 에이전트
├── types/           # 타입 정의
├── templates/       # 코드 템플릿
├── utils/          # 유틸리티 함수
└── main.ts         # 메인 진입점

generated/          # 생성된 코드
examples/           # 예제 워크플로우
```

## 🛠️ 설치 및 실행

### 필수 요구사항

- Deno 1.40+
- Supabase 계정
- GitHub 계정 (자동 배포용)

### 환경 변수 설정

```bash
export SUPABASE_URL="your-supabase-url"
export SUPABASE_ANON_KEY="your-supabase-anon-key"
export GITHUB_TOKEN="your-github-token"  # 선택사항
```

### 실행

```bash
# 전체 시스템 실행
deno task start

# 개별 에이전트 실행
deno task parse      # Parser Agent
deno task generate   # Code Generator Agent
deno task qa         # QA Engineer Agent
deno task devops     # DevOps Agent
deno task orchestrate # Orchestrator Agent
```

## 📋 사용법

1. **워크플로우 준비**: n8n에서 워크플로우를 JSON으로 내보내기
2. **파일 배치**: JSON 파일을 프로젝트 루트에 배치
3. **실행**: `deno task start` 명령으로 변환 시작
4. **결과 확인**: `generated/` 디렉토리에서 생성된 코드 확인

## 🔧 지원하는 n8n 노드

### 완전 지원
- Webhook
- HTTP Request
- Set
- If
- Switch
- Merge
- Supabase
- Respond to Webhook

### 부분 지원
- Code (JavaScript → Deno 변환 필요)
- Aggregate

### 수동 검토 필요
- LangChain Agent
- LangChain LM Chat OpenAI
- LangChain Output Parser

## 🧪 테스트

```bash
# 전체 테스트 실행
deno test --allow-all

# 특정 테스트 실행
deno test --allow-all generated/
```

## 📊 변환 프로세스

1. **분석 단계**: n8n 워크플로우 구조 분석
2. **코드 생성**: Supabase Edge Function 코드 생성
3. **테스트 생성**: 자동 테스트 코드 생성 및 실행
4. **배포**: Git/GitHub을 통한 자동 배포

## 🤝 기여하기

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 라이선스

MIT License

## 🆘 지원

문제가 발생하거나 질문이 있으시면 GitHub Issues를 통해 문의해주세요.

---

**Made with ❤️ by AI Agents**
