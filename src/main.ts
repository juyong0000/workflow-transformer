import { OrchestratorAgent } from './agents/orchestrator.ts';
import { N8nWorkflow } from './types/n8n.ts';

async function main() {
  console.log('🚀 n8n to Supabase 멀티 에이전트 시스템 시작');
  
  try {
    // 오케스트레이터 초기화
    const orchestrator = new OrchestratorAgent();
    
    // 설정 검증
    console.log('🔍 설정 검증 중...');
    const configStatus = await orchestrator.validateConfiguration();
    
    if (!configStatus.valid) {
      console.error('❌ 필수 설정이 누락되었습니다:');
      configStatus.missing.forEach(missing => console.error(`  - ${missing}`));
      Deno.exit(1);
    }
    
    if (configStatus.warnings.length > 0) {
      console.warn('⚠️  설정 경고:');
      configStatus.warnings.forEach(warning => console.warn(`  - ${warning}`));
    }
    
    // 에이전트 상태 확인
    console.log('🔍 에이전트 상태 확인 중...');
    const agentHealth = await orchestrator.checkAgentHealth();
    
    const unhealthyAgents = Object.entries(agentHealth)
      .filter(([_, status]) => status.status === 'unhealthy');
    
    if (unhealthyAgents.length > 0) {
      console.error('❌ 일부 에이전트가 비정상 상태입니다:');
      unhealthyAgents.forEach(([name, status]) => {
        console.error(`  - ${name}: ${status.error}`);
      });
    }
    
    // n8n 워크플로우 JSON 로드
    console.log('📋 n8n 워크플로우 로드 중...');
    const workflowData = await Deno.readTextFile('./vividiary_default_chat.json');
    const workflow: N8nWorkflow = JSON.parse(workflowData);
    
    console.log(`📋 워크플로우 로드 완료: ${workflow.name}`);
    console.log(`📊 총 노드 수: ${workflow.nodes.length}`);
    
    // 멀티 에이전트 시스템으로 완전 변환
    console.log('\n🎯 멀티 에이전트 시스템 시작');
    const result = await orchestrator.convertWorkflow(workflow);
    
    if (result.success) {
      console.log('\n🎉 변환 성공!');
      console.log(`⏱️  총 소요 시간: ${result.duration}ms`);
      
      if (result.finalResult && result.finalResult.success) {
        console.log(`🌐 배포 URL: ${result.finalResult.deploymentUrl}`);
        console.log(`🔀 PR: ${result.finalResult.prUrl}`);
      }
    } else {
      console.log('\n❌ 변환 실패');
      console.log('에러 목록:');
      result.errors.forEach(error => console.log(`  - ${error}`));
    }
    
  } catch (error) {
    console.error('❌ 시스템 에러:', error);
    Deno.exit(1);
  }
}

function generateTestCode(edgeFunction: any): string {
  return `import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";

Deno.test("${edgeFunction.name} 테스트", async () => {
  // 기본 테스트
  const testData = { test: "data" };
  
  // 모킹된 환경 변수 설정
  Deno.env.set('SUPABASE_URL', 'https://test.supabase.co');
  Deno.env.set('SUPABASE_ANON_KEY', 'test-key');
  
  // TODO: 실제 테스트 구현
  assertEquals(true, true);
});

${edgeFunction.testCases.map((testCase: any, index: number) => `
Deno.test("${testCase.name}", async () => {
  // ${testCase.description}
  const input = ${JSON.stringify(testCase.input)};
  const expected = ${JSON.stringify(testCase.expectedOutput)};
  
  // TODO: 실제 테스트 구현
  assertEquals(true, true);
});`).join('\n')}
`;
}

// 메인 함수 실행
if (import.meta.main) {
  // generated 디렉토리 생성
  try {
    await Deno.mkdir('./generated', { recursive: true });
  } catch (error) {
    // 디렉토리가 이미 존재하는 경우 무시
  }
  
  await main();
}
