import { ParserAgent } from './parser.ts';
import { CodeGeneratorAgent } from './code-generator.ts';
import { QAEngineerAgent } from './qa-engineer.ts';
import { DevOpsAgent } from './devops-agent.ts';
import { N8nWorkflow } from '../types/n8n.ts';
import { WorkflowIR } from '../types/ir.ts';
import { SupabaseEdgeFunction } from '../types/ir.ts';

export class OrchestratorAgent {
  private parser: ParserAgent;
  private codeGenerator: CodeGeneratorAgent;
  private qaEngineer: QAEngineerAgent;
  private devopsAgent: DevOpsAgent;
  
  private currentState: WorkflowState = 'IDLE';
  private progress: WorkflowProgress = {
    currentStep: 0,
    totalSteps: 4,
    status: '대기 중',
    details: []
  };

  constructor() {
    this.parser = new ParserAgent();
    this.codeGenerator = new CodeGeneratorAgent();
    this.qaEngineer = new QAEngineerAgent();
    this.devopsAgent = new DevOpsAgent();
  }

  /**
   * n8n 워크플로우를 Supabase 엣지 펑션으로 완전 변환
   */
  async convertWorkflow(workflow: N8nWorkflow): Promise<ConversionResult> {
    console.log('🎯 멀티 에이전트 시스템 시작');
    console.log(`📋 워크플로우: ${workflow.name}`);
    console.log(`📊 노드 수: ${workflow.nodes.length}`);
    
    const startTime = Date.now();
    const result: ConversionResult = {
      success: false,
      workflowName: workflow.name,
      startTime: new Date().toISOString(),
      endTime: '',
      duration: 0,
      steps: [],
      finalResult: null,
      errors: []
    };

    try {
      // 1단계: 파싱
      await this.executeStep('PARSING', async () => {
        this.updateProgress(1, 'n8n 워크플로우 분석 중...');
        const ir = await this.parser.parseWorkflow(workflow);
        result.steps.push({
          name: 'PARSING',
          status: 'completed',
          duration: 0,
          result: ir
        });
        return ir;
      });

      // 2단계: 코드 생성
      const ir = result.steps[0].result as WorkflowIR;
      const edgeFunction = await this.executeStep('CODING', async () => {
        this.updateProgress(2, 'Supabase 엣지 펑션 코드 생성 중...');
        const edgeFunction = await this.codeGenerator.generateEdgeFunction(ir);
        result.steps.push({
          name: 'CODING',
          status: 'completed',
          duration: 0,
          result: edgeFunction
        });
        return edgeFunction;
      });

      // 3단계: 테스트
      const testReport = await this.executeStep('TESTING', async () => {
        this.updateProgress(3, '테스트 코드 생성 및 실행 중...');
        const testReport = await this.qaEngineer.generateAndRunTests(edgeFunction);
        result.steps.push({
          name: 'TESTING',
          status: testReport.failed === 0 ? 'completed' : 'failed',
          duration: testReport.duration,
          result: testReport
        });
        return testReport;
      });

      // 4단계: 배포 (테스트 통과 시에만)
      if (testReport.failed === 0) {
        const deploymentResult = await this.executeStep('DEPLOYING', async () => {
          this.updateProgress(4, 'Git/GitHub 배포 중...');
          const deploymentResult = await this.devopsAgent.deployEdgeFunction(edgeFunction, testReport);
          result.steps.push({
            name: 'DEPLOYING',
            status: deploymentResult.success ? 'completed' : 'failed',
            duration: 0,
            result: deploymentResult
          });
          return deploymentResult;
        });

        result.finalResult = deploymentResult;
      } else {
        result.errors.push('테스트 실패로 인해 배포를 건너뜁니다.');
        result.finalResult = {
          success: false,
          error: '테스트 실패',
          functionName: edgeFunction.name,
          timestamp: new Date().toISOString()
        };
      }

      result.success = true;
      result.endTime = new Date().toISOString();
      result.duration = Date.now() - startTime;

      console.log('🎉 변환 완료!');
      this.printSummary(result);

      return result;

    } catch (error) {
      result.success = false;
      result.endTime = new Date().toISOString();
      result.duration = Date.now() - startTime;
      result.errors.push(error.message);

      console.error('❌ 변환 실패:', error);
      this.printErrorSummary(result);

      return result;
    } finally {
      this.currentState = 'IDLE';
    }
  }

  /**
   * 개별 단계 실행
   */
  private async executeStep<T>(
    stepName: string, 
    stepFunction: () => Promise<T>
  ): Promise<T> {
    const stepStartTime = Date.now();
    
    try {
      console.log(`🔄 ${stepName} 단계 시작`);
      const result = await stepFunction();
      const duration = Date.now() - stepStartTime;
      console.log(`✅ ${stepName} 단계 완료 (${duration}ms)`);
      return result;
    } catch (error) {
      const duration = Date.now() - stepStartTime;
      console.error(`❌ ${stepName} 단계 실패 (${duration}ms):`, error);
      throw error;
    }
  }

  /**
   * 진행 상황 업데이트
   */
  private updateProgress(step: number, status: string, details?: string[]): void {
    this.progress.currentStep = step;
    this.progress.status = status;
    if (details) {
      this.progress.details = details;
    }
    
    const percentage = Math.round((step / this.progress.totalSteps) * 100);
    console.log(`📈 진행률: ${percentage}% - ${status}`);
  }

  /**
   * 결과 요약 출력
   */
  private printSummary(result: ConversionResult): void {
    console.log('\n📊 변환 결과 요약');
    console.log('═'.repeat(50));
    console.log(`워크플로우: ${result.workflowName}`);
    console.log(`성공 여부: ${result.success ? '✅ 성공' : '❌ 실패'}`);
    console.log(`소요 시간: ${result.duration}ms`);
    console.log(`시작 시간: ${result.startTime}`);
    console.log(`완료 시간: ${result.endTime}`);
    
    console.log('\n📋 단계별 결과:');
    result.steps.forEach((step, index) => {
      const status = step.status === 'completed' ? '✅' : '❌';
      console.log(`  ${index + 1}. ${step.name}: ${status} (${step.duration}ms)`);
    });

    if (result.finalResult) {
      console.log('\n🚀 최종 결과:');
      if (result.finalResult.success) {
        console.log(`  배포 URL: ${result.finalResult.deploymentUrl}`);
        console.log(`  브랜치: ${result.finalResult.branchName}`);
        console.log(`  PR: ${result.finalResult.prUrl}`);
      } else {
        console.log(`  에러: ${result.finalResult.error}`);
      }
    }

    if (result.errors.length > 0) {
      console.log('\n⚠️  에러 목록:');
      result.errors.forEach(error => console.log(`  - ${error}`));
    }
  }

  /**
   * 에러 요약 출력
   */
  private printErrorSummary(result: ConversionResult): void {
    console.log('\n❌ 변환 실패 요약');
    console.log('═'.repeat(50));
    console.log(`워크플로우: ${result.workflowName}`);
    console.log(`실패 시간: ${result.endTime}`);
    console.log(`소요 시간: ${result.duration}ms`);
    
    console.log('\n📋 단계별 상태:');
    result.steps.forEach((step, index) => {
      const status = step.status === 'completed' ? '✅' : '❌';
      console.log(`  ${index + 1}. ${step.name}: ${status}`);
    });

    console.log('\n❌ 에러 목록:');
    result.errors.forEach(error => console.log(`  - ${error}`));
  }

  /**
   * 현재 상태 조회
   */
  getCurrentState(): WorkflowState {
    return this.currentState;
  }

  /**
   * 진행 상황 조회
   */
  getProgress(): WorkflowProgress {
    return this.progress;
  }

  /**
   * 에이전트 상태 확인
   */
  async checkAgentHealth(): Promise<AgentHealth> {
    const health: AgentHealth = {
      parser: { status: 'healthy', lastCheck: new Date().toISOString() },
      codeGenerator: { status: 'healthy', lastCheck: new Date().toISOString() },
      qaEngineer: { status: 'healthy', lastCheck: new Date().toISOString() },
      devopsAgent: { status: 'healthy', lastCheck: new Date().toISOString() }
    };

    try {
      // 각 에이전트의 기본 기능 테스트
      console.log('🔍 에이전트 상태 확인 중...');
      
      // Parser 테스트
      try {
        const testWorkflow = { name: 'test', nodes: [], connections: {} };
        await this.parser.parseWorkflow(testWorkflow as any);
        health.parser.status = 'healthy';
      } catch (error) {
        health.parser.status = 'unhealthy';
        health.parser.error = error.message;
      }

      // Code Generator 테스트
      try {
        const testIR = { name: 'test', steps: [], connections: [], credentials: [], metadata: {} as any };
        await this.codeGenerator.generateEdgeFunction(testIR as any);
        health.codeGenerator.status = 'healthy';
      } catch (error) {
        health.codeGenerator.status = 'unhealthy';
        health.codeGenerator.error = error.message;
      }

      // QA Engineer 테스트
      try {
        const testEdgeFunction = { name: 'test', code: '', dependencies: [], environmentVariables: [], testCases: [], deploymentConfig: {} as any };
        await this.qaEngineer.generateAndRunTests(testEdgeFunction as any);
        health.qaEngineer.status = 'healthy';
      } catch (error) {
        health.qaEngineer.status = 'unhealthy';
        health.qaEngineer.error = error.message;
      }

      // DevOps Agent 테스트
      try {
        // GitHub 토큰 확인
        if (!Deno.env.get('GITHUB_TOKEN')) {
          health.devopsAgent.status = 'warning';
          health.devopsAgent.warning = 'GitHub 토큰이 설정되지 않았습니다.';
        } else {
          health.devopsAgent.status = 'healthy';
        }
      } catch (error) {
        health.devopsAgent.status = 'unhealthy';
        health.devopsAgent.error = error.message;
      }

      console.log('✅ 에이전트 상태 확인 완료');
      return health;

    } catch (error) {
      console.error('❌ 에이전트 상태 확인 실패:', error);
      return health;
    }
  }

  /**
   * 설정 검증
   */
  async validateConfiguration(): Promise<ConfigurationStatus> {
    const config: ConfigurationStatus = {
      valid: true,
      missing: [],
      warnings: []
    };

    // 필수 환경 변수 확인
    const requiredEnvVars = [
      'SUPABASE_URL',
      'SUPABASE_ANON_KEY'
    ];

    const optionalEnvVars = [
      'GITHUB_TOKEN',
      'SUPABASE_ACCESS_TOKEN',
      'SUPABASE_PROJECT_ID',
      'OPENAI_API_KEY'
    ];

    requiredEnvVars.forEach(envVar => {
      if (!Deno.env.get(envVar)) {
        config.valid = false;
        config.missing.push(envVar);
      }
    });

    optionalEnvVars.forEach(envVar => {
      if (!Deno.env.get(envVar)) {
        config.warnings.push(`${envVar}이 설정되지 않았습니다. 일부 기능이 제한될 수 있습니다.`);
      }
    });

    return config;
  }
}

// 타입 정의
type WorkflowState = 'IDLE' | 'PARSING' | 'CODING' | 'TESTING' | 'DEPLOYING' | 'COMPLETED' | 'ERROR';

interface WorkflowProgress {
  currentStep: number;
  totalSteps: number;
  status: string;
  details: string[];
}

interface ConversionResult {
  success: boolean;
  workflowName: string;
  startTime: string;
  endTime: string;
  duration: number;
  steps: ConversionStep[];
  finalResult: any;
  errors: string[];
}

interface ConversionStep {
  name: string;
  status: 'completed' | 'failed' | 'skipped';
  duration: number;
  result: any;
}

interface AgentHealth {
  parser: AgentStatus;
  codeGenerator: AgentStatus;
  qaEngineer: AgentStatus;
  devopsAgent: AgentStatus;
}

interface AgentStatus {
  status: 'healthy' | 'unhealthy' | 'warning';
  lastCheck: string;
  error?: string;
  warning?: string;
}

interface ConfigurationStatus {
  valid: boolean;
  missing: string[];
  warnings: string[];
}
