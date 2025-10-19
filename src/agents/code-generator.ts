import { WorkflowIR, WorkflowStep, SupabaseEdgeFunction, TestCase, DeploymentConfig } from '../types/ir.ts';
import { EdgeFunctionRequest, EdgeFunctionResponse, SupabaseClient } from '../types/supabase.ts';

export class CodeGeneratorAgent {
  private templateCache: Map<string, string> = new Map();

  constructor() {
    this.initializeTemplates();
  }

  /**
   * IR을 기반으로 Supabase 엣지 펑션 코드 생성
   */
  async generateEdgeFunction(ir: WorkflowIR): Promise<SupabaseEdgeFunction> {
    console.log(`🔧 Supabase 엣지 펑션 코드 생성 시작: ${ir.name}`);
    
    const functionName = this.generateFunctionName(ir.name);
    const code = await this.generateCode(ir);
    const dependencies = this.extractDependencies(ir);
    const environmentVariables = this.extractEnvironmentVariables(ir);
    const testCases = this.generateTestCases(ir);
    const deploymentConfig = this.generateDeploymentConfig(ir, functionName);

    const edgeFunction: SupabaseEdgeFunction = {
      name: functionName,
      code,
      dependencies,
      environmentVariables,
      testCases,
      deploymentConfig
    };

    console.log(`✅ 엣지 펑션 코드 생성 완료: ${functionName}`);
    return edgeFunction;
  }

  /**
   * 메인 코드 생성
   */
  private async generateCode(ir: WorkflowIR): Promise<string> {
    const imports = this.generateImports(ir);
    const supabaseClient = this.generateSupabaseClient();
    const mainHandler = this.generateMainHandler(ir);
    const helperFunctions = this.generateHelperFunctions(ir);

    return `${imports}

${supabaseClient}

${helperFunctions}

${mainHandler}`;
  }

  /**
   * 필요한 import 문 생성
   */
  private generateImports(ir: WorkflowIR): string {
    const imports = [
      'import { serve } from "https://deno.land/std@0.168.0/http/server.ts";',
      'import { createClient } from "https://esm.sh/@supabase/supabase-js@2";'
    ];

    // HTTP 요청이 있는 경우 fetch import 추가
    const hasHttpRequest = ir.steps.some(step => step.type === 'n8n-nodes-base.httpRequest');
    if (hasHttpRequest) {
      imports.push('// fetch는 Deno에 내장되어 있음');
    }

    // OpenAI API 호출이 있는 경우
    const hasOpenAI = ir.steps.some(step => step.type.includes('langchain') || step.type.includes('openai'));
    if (hasOpenAI) {
      imports.push('// OpenAI API 호출을 위한 fetch 사용');
    }

    return imports.join('\n');
  }

  /**
   * Supabase 클라이언트 초기화 코드 생성
   */
  private generateSupabaseClient(): string {
    return `
// Supabase 클라이언트 초기화
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const supabase = createClient(supabaseUrl, supabaseKey);`;
  }

  /**
   * 메인 핸들러 생성
   */
  private generateMainHandler(ir: WorkflowIR): string {
    const webhookStep = ir.steps.find(step => step.type === 'n8n-nodes-base.webhook');
    const responseStep = ir.steps.find(step => step.type === 'n8n-nodes-base.respondToWebhook');

    if (!webhookStep) {
      throw new Error('Webhook 트리거가 없습니다.');
    }

    const webhookPath = webhookStep.parameters.path || '/';
    const webhookMethod = webhookStep.parameters.httpMethod || 'POST';

    return `
serve(async (req: Request) => {
  try {
    // CORS 헤더 설정
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE',
    };

    // OPTIONS 요청 처리
    if (req.method === 'OPTIONS') {
      return new Response('ok', { headers: corsHeaders });
    }

    // URL 경로 확인
    const url = new URL(req.url);
    if (url.pathname !== '${webhookPath}') {
      return new Response('Not Found', { status: 404, headers: corsHeaders });
    }

    // HTTP 메서드 확인
    if (req.method !== '${webhookMethod}') {
      return new Response('Method Not Allowed', { status: 405, headers: corsHeaders });
    }

    // 요청 데이터 파싱
    const requestData = await req.json();
    console.log('요청 데이터:', requestData);

    // 워크플로우 실행
    const result = await executeWorkflow(requestData);

    // 응답 반환
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    });

  } catch (error) {
    console.error('에러 발생:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Content-Type': 'application/json',
      },
    });
  }
});`;
  }

  /**
   * 워크플로우 실행 로직 생성
   */
  private generateWorkflowExecution(ir: WorkflowIR): string {
    const steps = ir.steps.filter(step => 
      step.type !== 'n8n-nodes-base.webhook' && 
      step.type !== 'n8n-nodes-base.respondToWebhook'
    );

    let code = `
async function executeWorkflow(inputData: any) {
  let currentData = inputData;
  const results: any = {};

  try {`;

    steps.forEach((step, index) => {
      code += `\n    // Step ${index + 1}: ${step.name}\n`;
      code += this.generateStepCode(step, index);
    });

    code += `
    return {
      success: true,
      data: currentData,
      results
    };
  } catch (error) {
    console.error('워크플로우 실행 중 에러:', error);
    throw error;
  }
}`;

    return code;
  }

  /**
   * 개별 스텝 코드 생성
   */
  private generateStepCode(step: WorkflowStep, index: number): string {
    switch (step.type) {
      case 'n8n-nodes-base.set':
        return this.generateSetStepCode(step, index);
      case 'n8n-nodes-base.httpRequest':
        return this.generateHttpRequestStepCode(step, index);
      case 'n8n-nodes-base.supabase':
        return this.generateSupabaseStepCode(step, index);
      case 'n8n-nodes-base.if':
        return this.generateIfStepCode(step, index);
      case 'n8n-nodes-base.switch':
        return this.generateSwitchStepCode(step, index);
      case 'n8n-nodes-base.merge':
        return this.generateMergeStepCode(step, index);
      case 'n8n-nodes-base.code':
        return this.generateCodeStepCode(step, index);
      case 'n8n-nodes-base.aggregate':
        return this.generateAggregateStepCode(step, index);
      default:
        return this.generateGenericStepCode(step, index);
    }
  }

  /**
   * Set 노드 코드 생성
   */
  private generateSetStepCode(step: WorkflowStep, index: number): string {
    const assignments = step.parameters.assignments || [];
    let code = `    // Set 노드: ${step.name}\n`;
    
    assignments.forEach((assignment: any) => {
      if (assignment.type === 'string') {
        code += `    currentData.${assignment.name} = ${JSON.stringify(assignment.value)};\n`;
      } else if (assignment.type === 'number') {
        code += `    currentData.${assignment.name} = ${assignment.value};\n`;
      } else if (assignment.type === 'boolean') {
        code += `    currentData.${assignment.name} = ${assignment.value};\n`;
      } else if (assignment.type === 'array') {
        code += `    currentData.${assignment.name} = ${JSON.stringify(assignment.value)};\n`;
      }
    });

    code += `    results.step${index + 1} = currentData;\n`;
    return code;
  }

  /**
   * HTTP Request 노드 코드 생성
   */
  private generateHttpRequestStepCode(step: WorkflowStep, index: number): string {
    const url = step.parameters.url || '';
    const method = step.parameters.method || 'GET';
    const headers = step.parameters.headers || {};
    const body = step.parameters.body;

    let code = `    // HTTP Request 노드: ${step.name}\n`;
    code += `    const httpResponse = await fetch('${url}', {\n`;
    code += `      method: '${method}',\n`;
    
    if (Object.keys(headers).length > 0) {
      code += `      headers: ${JSON.stringify(headers)},\n`;
    }
    
    if (body && method !== 'GET') {
      code += `      body: ${typeof body === 'string' ? `'${body}'` : JSON.stringify(body)},\n`;
    }
    
    code += `    });\n`;
    code += `    const httpData = await httpResponse.json();\n`;
    code += `    currentData = { ...currentData, ...httpData };\n`;
    code += `    results.step${index + 1} = httpData;\n`;
    
    return code;
  }

  /**
   * Supabase 노드 코드 생성
   */
  private generateSupabaseStepCode(step: WorkflowStep, index: number): string {
    const operation = step.parameters.operation || 'select';
    const table = step.parameters.table || '';
    const data = step.parameters.data || {};

    let code = `    // Supabase 노드: ${step.name}\n`;
    
    switch (operation) {
      case 'select':
        code += `    const { data: supabaseData, error: selectError } = await supabase\n`;
        code += `      .from('${table}')\n`;
        code += `      .select('*');\n`;
        code += `    if (selectError) throw selectError;\n`;
        code += `    currentData.supabaseResult = supabaseData;\n`;
        break;
        
      case 'insert':
        code += `    const { data: insertData, error: insertError } = await supabase\n`;
        code += `      .from('${table}')\n`;
        code += `      .insert(${JSON.stringify(data)});\n`;
        code += `    if (insertError) throw insertError;\n`;
        code += `    currentData.supabaseResult = insertData;\n`;
        break;
        
      case 'update':
        code += `    const { data: updateData, error: updateError } = await supabase\n`;
        code += `      .from('${table}')\n`;
        code += `      .update(${JSON.stringify(data)});\n`;
        code += `    if (updateError) throw updateError;\n`;
        code += `    currentData.supabaseResult = updateData;\n`;
        break;
        
      case 'delete':
        code += `    const { data: deleteData, error: deleteError } = await supabase\n`;
        code += `      .from('${table}')\n`;
        code += `      .delete();\n`;
        code += `    if (deleteError) throw deleteError;\n`;
        code += `    currentData.supabaseResult = deleteData;\n`;
        break;
    }
    
    code += `    results.step${index + 1} = currentData.supabaseResult;\n`;
    return code;
  }

  /**
   * If 노드 코드 생성
   */
  private generateIfStepCode(step: WorkflowStep, index: number): string {
    const conditions = step.parameters.conditions || {};
    const condition = conditions.conditions?.[0];
    
    if (!condition) {
      return `    // If 노드: ${step.name} (조건 없음)\n`;
    }

    let code = `    // If 노드: ${step.name}\n`;
    code += `    if (${this.generateConditionExpression(condition)}) {\n`;
    code += `      // True 경로\n`;
    code += `      results.step${index + 1}_true = currentData;\n`;
    code += `    } else {\n`;
    code += `      // False 경로\n`;
    code += `      results.step${index + 1}_false = currentData;\n`;
    code += `    }\n`;
    
    return code;
  }

  /**
   * Switch 노드 코드 생성
   */
  private generateSwitchStepCode(step: WorkflowStep, index: number): string {
    const dataType = step.parameters.dataType || 'string';
    const value1 = step.parameters.value1 || '';
    
    let code = `    // Switch 노드: ${step.name}\n`;
    code += `    switch (currentData.${step.parameters.value1}) {\n`;
    
    const rules = step.parameters.rules || [];
    rules.forEach((rule: any, ruleIndex: number) => {
      code += `      case '${rule.value1}':\n`;
      code += `        // Rule ${ruleIndex + 1}\n`;
      code += `        results.step${index + 1}_rule${ruleIndex + 1} = currentData;\n`;
      code += `        break;\n`;
    });
    
    code += `      default:\n`;
    code += `        results.step${index + 1}_default = currentData;\n`;
    code += `        break;\n`;
    code += `    }\n`;
    
    return code;
  }

  /**
   * Merge 노드 코드 생성
   */
  private generateMergeStepCode(step: WorkflowStep, index: number): string {
    const mode = step.parameters.mode || 'multiplex';
    
    let code = `    // Merge 노드: ${step.name}\n`;
    
    switch (mode) {
      case 'multiplex':
        code += `    // Multiplex 모드: 모든 입력을 배열로 병합\n`;
        code += `    const mergedData = [currentData];\n`;
        break;
      case 'append':
        code += `    // Append 모드: 데이터 추가\n`;
        code += `    currentData = { ...currentData, ...step.parameters.data };\n`;
        break;
      default:
        code += `    // 기본 병합\n`;
        code += `    currentData = { ...currentData };\n`;
    }
    
    code += `    results.step${index + 1} = currentData;\n`;
    return code;
  }

  /**
   * Code 노드 코드 생성
   */
  private generateCodeStepCode(step: WorkflowStep, index: number): string {
    const jsCode = step.parameters.jsCode || '';
    
    let code = `    // Code 노드: ${step.name}\n`;
    code += `    // 원본 JavaScript 코드:\n`;
    code += `    // ${jsCode.split('\n').join('\n    // ')}\n\n`;
    
    // JavaScript 코드를 Deno 호환으로 변환
    const convertedCode = this.convertJavaScriptToDeno(jsCode);
    code += `    // 변환된 코드:\n`;
    code += `    ${convertedCode}\n`;
    code += `    results.step${index + 1} = currentData;\n`;
    
    return code;
  }

  /**
   * Aggregate 노드 코드 생성
   */
  private generateAggregateStepCode(step: WorkflowStep, index: number): string {
    const mode = step.parameters.mode || 'aggregateAll';
    
    let code = `    // Aggregate 노드: ${step.name}\n`;
    
    switch (mode) {
      case 'aggregateAll':
        code += `    // 모든 데이터를 배열로 집계\n`;
        code += `    const aggregatedData = [currentData];\n`;
        code += `    currentData = { aggregated: aggregatedData };\n`;
        break;
      case 'aggregateItems':
        code += `    // 아이템별 집계\n`;
        code += `    currentData = { ...currentData };\n`;
        break;
    }
    
    code += `    results.step${index + 1} = currentData;\n`;
    return code;
  }

  /**
   * 일반 노드 코드 생성
   */
  private generateGenericStepCode(step: WorkflowStep, index: number): string {
    let code = `    // ${step.type} 노드: ${step.name}\n`;
    code += `    // 수동 변환이 필요한 노드입니다.\n`;
    code += `    // 원본 파라미터: ${JSON.stringify(step.parameters)}\n`;
    code += `    results.step${index + 1} = currentData;\n`;
    return code;
  }

  /**
   * JavaScript 코드를 Deno 호환으로 변환
   */
  private convertJavaScriptToDeno(jsCode: string): string {
    // require() → import 변환
    let convertedCode = jsCode.replace(/require\(['"]([^'"]+)['"]\)/g, (match, moduleName) => {
      return `// TODO: import ${moduleName} from '${moduleName}';`;
    });

    // console.log는 그대로 유지
    // 다른 Node.js 특정 코드들도 변환
    convertedCode = convertedCode.replace(/process\.env\./g, 'Deno.env.get(');
    convertedCode = convertedCode.replace(/Deno\.env\.get\(([^)]+)\)/g, 'Deno.env.get($1)');

    return convertedCode;
  }

  /**
   * 조건 표현식 생성
   */
  private generateConditionExpression(condition: any): string {
    const leftValue = condition.leftValue || '';
    const rightValue = condition.rightValue || '';
    const operation = condition.operation || 'equals';

    const operations: Record<string, string> = {
      'equals': '===',
      'notEquals': '!==',
      'contains': '.includes',
      'notContains': '!.includes',
      'startsWith': '.startsWith',
      'endsWith': '.endsWith',
      'larger': '>',
      'smaller': '<',
      'largerEqual': '>=',
      'smallerEqual': '<='
    };

    const op = operations[operation] || '===';
    
    if (op.includes('.')) {
      return `currentData.${leftValue}${op}('${rightValue}')`;
    } else {
      return `currentData.${leftValue} ${op} '${rightValue}'`;
    }
  }

  /**
   * 헬퍼 함수들 생성
   */
  private generateHelperFunctions(ir: WorkflowIR): string {
    return `
// 헬퍼 함수들
function generateFunctionName(workflowName: string): string {
  return workflowName.toLowerCase().replace(/[^a-z0-9]/g, '_');
}

function validateInput(data: any): boolean {
  return data && typeof data === 'object';
}

function formatResponse(data: any): any {
  return {
    success: true,
    timestamp: new Date().toISOString(),
    data
  };
}`;
  }

  /**
   * 함수명 생성
   */
  private generateFunctionName(workflowName: string): string {
    return workflowName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  }

  /**
   * 의존성 추출
   */
  private extractDependencies(ir: WorkflowIR): string[] {
    const dependencies: string[] = [];
    
    // HTTP 요청이 있는 경우
    const hasHttpRequest = ir.steps.some(step => step.type === 'n8n-nodes-base.httpRequest');
    if (hasHttpRequest) {
      dependencies.push('fetch');
    }

    // Supabase 노드가 있는 경우
    const hasSupabase = ir.steps.some(step => step.type === 'n8n-nodes-base.supabase');
    if (hasSupabase) {
      dependencies.push('@supabase/supabase-js');
    }

    return dependencies;
  }

  /**
   * 환경 변수 추출
   */
  private extractEnvironmentVariables(ir: WorkflowIR): string[] {
    const envVars: string[] = ['SUPABASE_URL', 'SUPABASE_ANON_KEY'];
    
    ir.credentials.forEach(cred => {
      envVars.push(cred.supabaseEnvVar);
    });

    return [...new Set(envVars)];
  }

  /**
   * 테스트 케이스 생성
   */
  private generateTestCases(ir: WorkflowIR): TestCase[] {
    const testCases: TestCase[] = [];

    // 기본 테스트 케이스
    testCases.push({
      name: '기본 워크플로우 테스트',
      description: '워크플로우의 기본 실행을 테스트합니다.',
      input: { test: 'data' },
      expectedOutput: { success: true },
      mockData: {}
    });

    // 에러 케이스
    testCases.push({
      name: '에러 처리 테스트',
      description: '잘못된 입력에 대한 에러 처리를 테스트합니다.',
      input: null,
      expectedOutput: { error: 'Invalid input' },
      mockData: {}
    });

    return testCases;
  }

  /**
   * 배포 설정 생성
   */
  private generateDeploymentConfig(ir: WorkflowIR, functionName: string): DeploymentConfig {
    return {
      functionName,
      region: 'ap-northeast-1',
      timeout: 30,
      memory: 256,
      environmentVariables: ir.credentials.reduce((acc, cred) => {
        acc[cred.supabaseEnvVar] = '';
        return acc;
      }, {} as Record<string, string>)
    };
  }

  /**
   * 템플릿 초기화
   */
  private initializeTemplates(): void {
    // 템플릿들을 캐시에 저장
    this.templateCache.set('edge-function-base', this.getEdgeFunctionBaseTemplate());
    this.templateCache.set('test-base', this.getTestBaseTemplate());
  }

  /**
   * 엣지 펑션 기본 템플릿
   */
  private getEdgeFunctionBaseTemplate(): string {
    return `import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const supabase = createClient(supabaseUrl, supabaseKey);

serve(async (req: Request) => {
  // CORS 헤더 설정
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE',
  };

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // 워크플로우 로직 구현
    const result = await executeWorkflow();
    
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});`;
  }

  /**
   * 테스트 기본 템플릿
   */
  private getTestBaseTemplate(): string {
    return `import { assertEquals } from "https://deno.land/std@0.168.0/testing/asserts.ts";

Deno.test("워크플로우 테스트", async () => {
  // 테스트 구현
  const result = await executeWorkflow({ test: 'data' });
  assertEquals(result.success, true);
});`;
  }
}
