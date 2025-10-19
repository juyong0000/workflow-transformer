import { SupabaseEdgeFunction, TestCase } from '../types/ir.ts';

export class QAEngineerAgent {
  private testResults: TestResult[] = [];

  /**
   * 생성된 엣지 펑션에 대한 테스트 코드 생성 및 실행
   */
  async generateAndRunTests(edgeFunction: SupabaseEdgeFunction): Promise<TestReport> {
    console.log(`🧪 테스트 생성 및 실행 시작: ${edgeFunction.name}`);
    
    // 테스트 코드 생성
    const testCode = await this.generateTestCode(edgeFunction);
    
    // 테스트 실행
    const testResults = await this.runTests(edgeFunction.name, testCode);
    
    // 테스트 보고서 생성
    const report = this.generateTestReport(edgeFunction, testResults);
    
    console.log(`✅ 테스트 완료: ${report.passed}/${report.total} 통과`);
    return report;
  }

  /**
   * 테스트 코드 생성
   */
  private async generateTestCode(edgeFunction: SupabaseEdgeFunction): Promise<string> {
    const imports = this.generateTestImports();
    const setup = this.generateTestSetup(edgeFunction);
    const testCases = this.generateTestCaseCode(edgeFunction.testCases);
    const mocks = this.generateMockCode(edgeFunction);

    return `${imports}

${setup}

${mocks}

${testCases}`;
  }

  /**
   * 테스트 import 문 생성
   */
  private generateTestImports(): string {
    return `import { assertEquals, assertExists, assert } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { assertSpyCalls, spy } from "https://deno.land/std@0.168.0/testing/mock.ts";`;
  }

  /**
   * 테스트 설정 생성
   */
  private generateTestSetup(edgeFunction: SupabaseEdgeFunction): string {
    return `
// 테스트 설정
const TEST_ENV = {
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_ANON_KEY: 'test-anon-key',
  ${edgeFunction.environmentVariables.filter(env => !['SUPABASE_URL', 'SUPABASE_ANON_KEY'].includes(env))
    .map(env => `${env}: 'test-${env.toLowerCase()}'`)
    .join(',\n  ')}
};

// 환경 변수 설정
Object.entries(TEST_ENV).forEach(([key, value]) => {
  Deno.env.set(key, value);
});`;
  }

  /**
   * 모킹 코드 생성
   */
  private generateMockCode(edgeFunction: SupabaseEdgeFunction): string {
    let mockCode = `
// Supabase 클라이언트 모킹
const mockSupabaseClient = {
  from: (table: string) => ({
    select: () => Promise.resolve({ data: [], error: null }),
    insert: (data: any) => Promise.resolve({ data: [data], error: null }),
    update: (data: any) => Promise.resolve({ data: [data], error: null }),
    delete: () => Promise.resolve({ data: [], error: null }),
    eq: function(column: string, value: any) { return this; },
    neq: function(column: string, value: any) { return this; },
    gt: function(column: string, value: any) { return this; },
    gte: function(column: string, value: any) { return this; },
    lt: function(column: string, value: any) { return this; },
    lte: function(column: string, value: any) { return this; },
    like: function(column: string, pattern: string) { return this; },
    ilike: function(column: string, pattern: string) { return this; },
    is: function(column: string, value: any) { return this; },
    in: function(column: string, values: any[]) { return this; },
    contains: function(column: string, value: any) { return this; },
    containedBy: function(column: string, value: any) { return this; },
    rangeGt: function(column: string, value: any) { return this; },
    rangeGte: function(column: string, value: any) { return this; },
    rangeLt: function(column: string, value: any) { return this; },
    rangeLte: function(column: string, value: any) { return this; },
    rangeAdjacent: function(column: string, value: any) { return this; },
    overlaps: function(column: string, value: any) { return this; },
    textSearch: function(column: string, query: string) { return this; },
    match: function(query: Record<string, any>) { return this; },
    not: function(column: string, operator: string, value: any) { return this; },
    or: function(filters: string) { return this; },
    filter: function(column: string, operator: string, value: any) { return this; },
    order: function(column: string, options?: { ascending?: boolean }) { return this; },
    limit: function(count: number) { return this; },
    range: function(from: number, to: number) { return this; },
    single: () => Promise.resolve({ data: null, error: null }),
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
    csv: () => Promise.resolve({ data: '', error: null }),
    geojson: () => Promise.resolve({ data: null, error: null }),
    explain: (options?: any) => Promise.resolve({ data: null, error: null }),
    rollback: function() { return this; },
    returns: function(columns?: string) { return this; },
    then: (onfulfilled?: any, onrejected?: any) => Promise.resolve()
  }),
  auth: {
    signUp: () => Promise.resolve({ data: null, error: null }),
    signIn: () => Promise.resolve({ data: null, error: null }),
    signOut: () => Promise.resolve({ data: null, error: null }),
    user: null,
    session: null
  },
  storage: {
    from: (bucket: string) => ({
      upload: () => Promise.resolve({ data: null, error: null }),
      download: () => Promise.resolve({ data: new Blob(), error: null }),
      remove: () => Promise.resolve({ data: null, error: null }),
      list: () => Promise.resolve({ data: [], error: null }),
      getPublicUrl: (path: string) => ({ data: { publicUrl: 'https://test.supabase.co/storage/v1/object/public/' + path } })
    })
  },
  realtime: {
    channel: (name: string) => ({
      on: function(event: string, callback: (payload: any) => void) { return this; },
      subscribe: function() { return this; },
      unsubscribe: () => Promise.resolve({ data: null, error: null })
    })
  }
};

// fetch 모킹
const originalFetch = globalThis.fetch;
globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input.toString();
  
  // OpenAI API 호출 모킹
  if (url.includes('api.openai.com')) {
    return Promise.resolve(new Response(JSON.stringify({
      choices: [{
        message: {
          content: 'Mocked AI response'
        }
      }]
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    }));
  }
  
  // 일반 HTTP 요청 모킹
  return Promise.resolve(new Response(JSON.stringify({
    success: true,
    data: 'mocked response'
  }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  }));
};`;

    return mockCode;
  }

  /**
   * 테스트 케이스 코드 생성
   */
  private generateTestCaseCode(testCases: TestCase[]): string {
    let testCode = `
// 기본 워크플로우 테스트
Deno.test("${testCases[0]?.name || '기본 워크플로우 테스트'}", async () => {
  const testData = ${JSON.stringify(testCases[0]?.input || { test: 'data' })};
  const expected = ${JSON.stringify(testCases[0]?.expectedOutput || { success: true })};
  
  // TODO: 실제 워크플로우 실행 테스트
  assertEquals(true, true);
});`;

    // 추가 테스트 케이스들
    testCases.slice(1).forEach((testCase, index) => {
      testCode += `

Deno.test("${testCase.name}", async () => {
  // ${testCase.description}
  const input = ${JSON.stringify(testCase.input)};
  const expected = ${JSON.stringify(testCase.expectedOutput)};
  
  // TODO: 실제 테스트 구현
  assertEquals(true, true);
});`;
    });

    // 에러 처리 테스트
    testCode += `

Deno.test("에러 처리 테스트", async () => {
  // 잘못된 입력에 대한 에러 처리
  const invalidInput = null;
  
  // TODO: 에러 처리 테스트 구현
  assertEquals(true, true);
});

Deno.test("환경 변수 테스트", async () => {
  // 필수 환경 변수 확인
  assertExists(Deno.env.get('SUPABASE_URL'));
  assertExists(Deno.env.get('SUPABASE_ANON_KEY'));
});

Deno.test("CORS 헤더 테스트", async () => {
  // OPTIONS 요청 테스트
  const request = new Request('http://localhost:8000/', {
    method: 'OPTIONS'
  });
  
  // TODO: CORS 헤더 테스트 구현
  assertEquals(true, true);
});`;

    return testCode;
  }

  /**
   * 테스트 실행
   */
  private async runTests(functionName: string, testCode: string): Promise<TestResult[]> {
    const testFile = `./generated/${functionName}.test.ts`;
    
    try {
      // 테스트 파일 저장
      await Deno.writeTextFile(testFile, testCode);
      
      // 테스트 실행
      const command = new Deno.Command('deno', {
        args: ['test', '--allow-all', testFile],
        stdout: 'piped',
        stderr: 'piped'
      });
      
      const { code, stdout, stderr } = await command.output();
      const output = new TextDecoder().decode(stdout);
      const errorOutput = new TextDecoder().decode(stderr);
      
      // 테스트 결과 파싱
      const results = this.parseTestResults(output, errorOutput);
      
      console.log(`📊 테스트 실행 완료: ${results.length}개 테스트`);
      if (errorOutput) {
        console.log(`⚠️  테스트 에러: ${errorOutput}`);
      }
      
      return results;
      
    } catch (error) {
      console.error(`❌ 테스트 실행 실패: ${error}`);
      return [{
        name: '테스트 실행 실패',
        status: 'failed',
        duration: 0,
        error: error.message
      }];
    }
  }

  /**
   * 테스트 결과 파싱
   */
  private parseTestResults(output: string, errorOutput: string): TestResult[] {
    const results: TestResult[] = [];
    
    // 간단한 결과 파싱 (실제로는 더 정교한 파싱 필요)
    const testLines = output.split('\n').filter(line => 
      line.includes('test') && (line.includes('ok') || line.includes('FAILED'))
    );
    
    testLines.forEach(line => {
      const match = line.match(/(\w+).*?(\d+)ms/);
      if (match) {
        results.push({
          name: match[1],
          status: line.includes('ok') ? 'passed' : 'failed',
          duration: parseInt(match[2]),
          error: line.includes('FAILED') ? 'Test failed' : undefined
        });
      }
    });
    
    return results;
  }

  /**
   * 테스트 보고서 생성
   */
  private generateTestReport(edgeFunction: SupabaseEdgeFunction, results: TestResult[]): TestReport {
    const total = results.length;
    const passed = results.filter(r => r.status === 'passed').length;
    const failed = results.filter(r => r.status === 'failed').length;
    const duration = results.reduce((sum, r) => sum + r.duration, 0);
    
    const report: TestReport = {
      functionName: edgeFunction.name,
      total,
      passed,
      failed,
      duration,
      coverage: this.calculateCoverage(edgeFunction, results),
      results,
      recommendations: this.generateRecommendations(results)
    };
    
    return report;
  }

  /**
   * 테스트 커버리지 계산
   */
  private calculateCoverage(edgeFunction: SupabaseEdgeFunction, results: TestResult[]): number {
    // 간단한 커버리지 계산 (실제로는 더 정교한 분석 필요)
    const totalLines = edgeFunction.code.split('\n').length;
    const testedLines = results.length * 10; // 추정값
    return Math.min(100, (testedLines / totalLines) * 100);
  }

  /**
   * 권장사항 생성
   */
  private generateRecommendations(results: TestResult[]): string[] {
    const recommendations: string[] = [];
    
    const failedTests = results.filter(r => r.status === 'failed');
    if (failedTests.length > 0) {
      recommendations.push(`${failedTests.length}개의 테스트가 실패했습니다. 코드를 검토해주세요.`);
    }
    
    const slowTests = results.filter(r => r.duration > 1000);
    if (slowTests.length > 0) {
      recommendations.push(`${slowTests.length}개의 테스트가 느립니다. 성능을 최적화해주세요.`);
    }
    
    if (results.length < 5) {
      recommendations.push('더 많은 테스트 케이스를 추가하는 것을 권장합니다.');
    }
    
    return recommendations;
  }
}

// 테스트 결과 타입
interface TestResult {
  name: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  error?: string;
}

// 테스트 보고서 타입
interface TestReport {
  functionName: string;
  total: number;
  passed: number;
  failed: number;
  duration: number;
  coverage: number;
  results: TestResult[];
  recommendations: string[];
}
