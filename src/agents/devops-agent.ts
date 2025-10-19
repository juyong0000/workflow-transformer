import { SupabaseEdgeFunction } from '../types/ir.ts';

export class DevOpsAgent {
  private githubToken: string;
  private supabaseToken: string;
  private supabaseProjectId: string;

  constructor() {
    this.githubToken = Deno.env.get('GITHUB_TOKEN') || '';
    this.supabaseToken = Deno.env.get('SUPABASE_ACCESS_TOKEN') || '';
    this.supabaseProjectId = Deno.env.get('SUPABASE_PROJECT_ID') || '';
  }

  /**
   * 테스트 통과 시 자동 배포 프로세스 실행
   */
  async deployEdgeFunction(edgeFunction: SupabaseEdgeFunction, testReport: any): Promise<DeploymentResult> {
    console.log(`🚀 배포 프로세스 시작: ${edgeFunction.name}`);
    
    try {
      // 1. Git 브랜치 생성
      const branchName = await this.createFeatureBranch(edgeFunction.name);
      console.log(`📝 브랜치 생성 완료: ${branchName}`);
      
      // 2. 코드 커밋 및 푸시
      await this.commitAndPush(branchName, edgeFunction);
      console.log(`💾 코드 커밋 및 푸시 완료`);
      
      // 3. Pull Request 생성
      const prUrl = await this.createPullRequest(edgeFunction, branchName);
      console.log(`🔀 Pull Request 생성 완료: ${prUrl}`);
      
      // 4. PR 자동 병합
      await this.mergePullRequest(prUrl);
      console.log(`✅ Pull Request 병합 완료`);
      
      // 5. Supabase 배포
      const deploymentUrl = await this.deployToSupabase(edgeFunction);
      console.log(`🌐 Supabase 배포 완료: ${deploymentUrl}`);
      
      const result: DeploymentResult = {
        success: true,
        branchName,
        prUrl,
        deploymentUrl,
        functionName: edgeFunction.name,
        timestamp: new Date().toISOString()
      };
      
      console.log(`🎉 배포 완료: ${edgeFunction.name}`);
      return result;
      
    } catch (error) {
      console.error(`❌ 배포 실패: ${error}`);
      return {
        success: false,
        error: error.message,
        functionName: edgeFunction.name,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * 기능 브랜치 생성
   */
  private async createFeatureBranch(functionName: string): Promise<string> {
    const branchName = `feat/n8n-workflow-${functionName}-${Date.now()}`;
    
    try {
      // Git 명령어로 브랜치 생성
      const command = new Deno.Command('git', {
        args: ['checkout', '-b', branchName],
        stdout: 'piped',
        stderr: 'piped'
      });
      
      const { code, stderr } = await command.output();
      if (code !== 0) {
        throw new Error(`브랜치 생성 실패: ${new TextDecoder().decode(stderr)}`);
      }
      
      return branchName;
    } catch (error) {
      throw new Error(`Git 브랜치 생성 실패: ${error.message}`);
    }
  }

  /**
   * 코드 커밋 및 푸시
   */
  private async commitAndPush(branchName: string, edgeFunction: SupabaseEdgeFunction): Promise<void> {
    try {
      // Git 설정 확인
      await this.ensureGitConfig();
      
      // 파일 추가
      await this.runGitCommand(['add', 'generated/']);
      
      // 커밋
      const commitMessage = `feat: convert n8n workflow ${edgeFunction.name}

- Generated Supabase Edge Function: ${edgeFunction.name}.ts
- Generated test file: ${edgeFunction.name}.test.ts
- Dependencies: ${edgeFunction.dependencies.join(', ')}
- Environment variables: ${edgeFunction.environmentVariables.join(', ')}`;
      
      await this.runGitCommand(['commit', '-m', commitMessage]);
      
      // 푸시
      await this.runGitCommand(['push', 'origin', branchName]);
      
    } catch (error) {
      throw new Error(`Git 커밋/푸시 실패: ${error.message}`);
    }
  }

  /**
   * Git 설정 확인
   */
  private async ensureGitConfig(): Promise<void> {
    try {
      // 사용자 정보 설정
      await this.runGitCommand(['config', 'user.name', 'n8n-to-supabase-bot']);
      await this.runGitCommand(['config', 'user.email', 'bot@n8n-to-supabase.com']);
    } catch (error) {
      console.warn(`Git 설정 경고: ${error.message}`);
    }
  }

  /**
   * Git 명령어 실행
   */
  private async runGitCommand(args: string[]): Promise<void> {
    const command = new Deno.Command('git', {
      args,
      stdout: 'piped',
      stderr: 'piped'
    });
    
    const { code, stdout, stderr } = await command.output();
    if (code !== 0) {
      const errorOutput = new TextDecoder().decode(stderr);
      throw new Error(`Git 명령어 실패: ${errorOutput}`);
    }
  }

  /**
   * Pull Request 생성
   */
  private async createPullRequest(edgeFunction: SupabaseEdgeFunction, branchName: string): Promise<string> {
    if (!this.githubToken) {
      throw new Error('GitHub 토큰이 설정되지 않았습니다.');
    }
    
    const prData = {
      title: `feat: Convert n8n workflow to Supabase Edge Function - ${edgeFunction.name}`,
      body: this.generatePRDescription(edgeFunction),
      head: branchName,
      base: 'main'
    };
    
    try {
      const response = await fetch('https://api.github.com/repos/owner/repo/pulls', {
        method: 'POST',
        headers: {
          'Authorization': `token ${this.githubToken}`,
          'Content-Type': 'application/json',
          'Accept': 'application/vnd.github.v3+json'
        },
        body: JSON.stringify(prData)
      });
      
      if (!response.ok) {
        throw new Error(`GitHub API 오류: ${response.status} ${response.statusText}`);
      }
      
      const pr = await response.json();
      return pr.html_url;
      
    } catch (error) {
      throw new Error(`Pull Request 생성 실패: ${error.message}`);
    }
  }

  /**
   * PR 설명 생성
   */
  private generatePRDescription(edgeFunction: SupabaseEdgeFunction): string {
    return `## n8n 워크플로우를 Supabase 엣지 펑션으로 변환

### 📋 변환 정보
- **원본 워크플로우**: ${edgeFunction.name}
- **생성된 함수**: ${edgeFunction.name}.ts
- **테스트 파일**: ${edgeFunction.name}.test.ts

### 📦 의존성
${edgeFunction.dependencies.map(dep => `- ${dep}`).join('\n')}

### 🔑 환경 변수
${edgeFunction.environmentVariables.map(env => `- ${env}`).join('\n')}

### 🧪 테스트
- 자동 생성된 테스트 케이스 포함
- Supabase 클라이언트 모킹
- HTTP 요청 모킹

### 🚀 배포
- Supabase Edge Function으로 자동 배포
- CI/CD 파이프라인을 통한 자동화

### 📝 주의사항
- 환경 변수 설정이 필요합니다
- Supabase 프로젝트 설정을 확인해주세요
- 테스트 실행 후 배포됩니다`;
  }

  /**
   * Pull Request 병합
   */
  private async mergePullRequest(prUrl: string): Promise<void> {
    if (!this.githubToken) {
      throw new Error('GitHub 토큰이 설정되지 않았습니다.');
    }
    
    // PR 번호 추출
    const prNumber = this.extractPRNumber(prUrl);
    if (!prNumber) {
      throw new Error('PR 번호를 추출할 수 없습니다.');
    }
    
    try {
      // PR 병합
      const mergeData = {
        commit_title: `Merge PR #${prNumber}: Convert n8n workflow to Supabase Edge Function`,
        commit_message: 'Automated merge by n8n-to-supabase bot',
        merge_method: 'squash'
      };
      
      const response = await fetch(`https://api.github.com/repos/owner/repo/pulls/${prNumber}/merge`, {
        method: 'PUT',
        headers: {
          'Authorization': `token ${this.githubToken}`,
          'Content-Type': 'application/json',
          'Accept': 'application/vnd.github.v3+json'
        },
        body: JSON.stringify(mergeData)
      });
      
      if (!response.ok) {
        throw new Error(`PR 병합 실패: ${response.status} ${response.statusText}`);
      }
      
    } catch (error) {
      throw new Error(`PR 병합 실패: ${error.message}`);
    }
  }

  /**
   * PR 번호 추출
   */
  private extractPRNumber(prUrl: string): string | null {
    const match = prUrl.match(/\/pull\/(\d+)/);
    return match ? match[1] : null;
  }

  /**
   * Supabase에 배포
   */
  private async deployToSupabase(edgeFunction: SupabaseEdgeFunction): Promise<string> {
    if (!this.supabaseToken || !this.supabaseProjectId) {
      throw new Error('Supabase 토큰 또는 프로젝트 ID가 설정되지 않았습니다.');
    }
    
    try {
      // Supabase CLI를 사용한 배포
      const command = new Deno.Command('supabase', {
        args: [
          'functions',
          'deploy',
          edgeFunction.name,
          '--project-ref',
          this.supabaseProjectId
        ],
        env: {
          'SUPABASE_ACCESS_TOKEN': this.supabaseToken
        },
        stdout: 'piped',
        stderr: 'piped'
      });
      
      const { code, stdout, stderr } = await command.output();
      if (code !== 0) {
        throw new Error(`Supabase 배포 실패: ${new TextDecoder().decode(stderr)}`);
      }
      
      const output = new TextDecoder().decode(stdout);
      const deploymentUrl = this.extractDeploymentUrl(output);
      
      return deploymentUrl || `https://${this.supabaseProjectId}.supabase.co/functions/v1/${edgeFunction.name}`;
      
    } catch (error) {
      throw new Error(`Supabase 배포 실패: ${error.message}`);
    }
  }

  /**
   * 배포 URL 추출
   */
  private extractDeploymentUrl(output: string): string | null {
    const match = output.match(/https:\/\/[^\s]+/);
    return match ? match[0] : null;
  }

  /**
   * GitHub Actions 워크플로우 생성
   */
  async generateGitHubWorkflow(edgeFunction: SupabaseEdgeFunction): Promise<string> {
    return `name: Deploy Supabase Edge Function

on:
  push:
    branches: [ main ]
    paths: [ 'generated/**' ]
  pull_request:
    branches: [ main ]
    paths: [ 'generated/**' ]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Deno
        uses: denoland/setup-deno@v1
        with:
          deno-version: v1.x
      
      - name: Run tests
        run: deno test --allow-all generated/${edgeFunction.name}.test.ts
      
      - name: Lint code
        run: deno lint generated/${edgeFunction.name}.ts

  deploy:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Supabase CLI
        uses: supabase/setup-cli@v1
        with:
          version: latest
      
      - name: Deploy Edge Function
        run: |
          supabase functions deploy ${edgeFunction.name} \\
            --project-ref \${{ secrets.SUPABASE_PROJECT_ID }}
        env:
          SUPABASE_ACCESS_TOKEN: \${{ secrets.SUPABASE_ACCESS_TOKEN }}`;
  }

  /**
   * 배포 상태 확인
   */
  async checkDeploymentStatus(functionName: string): Promise<DeploymentStatus> {
    try {
      const response = await fetch(`https://api.github.com/repos/owner/repo/actions/runs`, {
        headers: {
          'Authorization': `token ${this.githubToken}`,
          'Accept': 'application/vnd.github.v3+json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`GitHub API 오류: ${response.status}`);
      }
      
      const data = await response.json();
      const latestRun = data.workflow_runs[0];
      
      return {
        status: latestRun.conclusion || latestRun.status,
        url: latestRun.html_url,
        timestamp: latestRun.created_at
      };
      
    } catch (error) {
      return {
        status: 'error',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }
}

// 배포 결과 타입
interface DeploymentResult {
  success: boolean;
  branchName?: string;
  prUrl?: string;
  deploymentUrl?: string;
  functionName: string;
  timestamp: string;
  error?: string;
}

// 배포 상태 타입
interface DeploymentStatus {
  status: string;
  url?: string;
  timestamp: string;
  error?: string;
}
