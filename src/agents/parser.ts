import { N8nWorkflow, N8nNode, SupportedNodeType, NodeSupportLevel, NodeSupportInfo } from '../types/n8n.ts';
import { WorkflowIR, WorkflowStep, WorkflowConnection, CredentialMapping, WorkflowMetadata, NodeSupportLevel as IRNodeSupportLevel } from '../types/ir.ts';

export class ParserAgent {
  private nodeSupportMap: Map<string, NodeSupportInfo>;

  constructor() {
    this.nodeSupportMap = this.initializeNodeSupportMap();
  }

  /**
   * n8n 워크플로우를 분석하여 IR로 변환
   */
  async parseWorkflow(workflow: N8nWorkflow): Promise<WorkflowIR> {
    console.log(`🔍 워크플로우 분석 시작: ${workflow.name}`);
    
    const steps = this.analyzeNodes(workflow.nodes);
    const connections = this.analyzeConnections(workflow.connections);
    const credentials = this.extractCredentials(workflow.nodes);
    const metadata = this.generateMetadata(workflow, steps);

    const ir: WorkflowIR = {
      name: workflow.name,
      description: `n8n 워크플로우에서 변환된 ${workflow.name}`,
      steps,
      connections,
      credentials,
      metadata
    };

    console.log(`✅ 워크플로우 분석 완료: ${steps.length}개 노드, ${connections.length}개 연결`);
    return ir;
  }

  /**
   * 노드들을 분석하여 WorkflowStep으로 변환
   */
  private analyzeNodes(nodes: N8nNode[]): WorkflowStep[] {
    return nodes.map(node => {
      const supportInfo = this.getNodeSupportInfo(node.type);
      const dependencies = this.findNodeDependencies(node.id, nodes);

      return {
        id: node.id,
        name: node.name,
        type: node.type,
        originalNodeId: node.id,
        parameters: node.parameters,
        position: node.position,
        supportLevel: this.mapSupportLevel(supportInfo.supportLevel),
        conversionNotes: supportInfo.conversionNotes,
        dependencies
      };
    });
  }

  /**
   * 연결 관계 분석
   */
  private analyzeConnections(connections: Record<string, any>): WorkflowConnection[] {
    const workflowConnections: WorkflowConnection[] = [];

    for (const [fromNodeId, connectionData] of Object.entries(connections)) {
      if (connectionData.main) {
        connectionData.main.forEach((outputConnections: any[], outputIndex: number) => {
          outputConnections.forEach((connection: any, inputIndex: number) => {
            workflowConnections.push({
              from: fromNodeId,
              to: connection.node,
              outputIndex,
              inputIndex,
              condition: connection.condition
            });
          });
        });
      }
    }

    return workflowConnections;
  }

  /**
   * 자격증명 정보 추출
   */
  private extractCredentials(nodes: N8nNode[]): CredentialMapping[] {
    const credentials: CredentialMapping[] = [];
    const credentialSet = new Set<string>();

    nodes.forEach(node => {
      if (node.credentials) {
        Object.entries(node.credentials).forEach(([credType, cred]) => {
          const key = `${cred.id}-${cred.name}`;
          if (!credentialSet.has(key)) {
            credentials.push({
              n8nCredentialId: cred.id,
              n8nCredentialName: cred.name,
              supabaseEnvVar: this.mapCredentialToEnvVar(credType, cred.name),
              description: `${credType} 자격증명: ${cred.name}`,
              isRequired: true
            });
            credentialSet.add(key);
          }
        });
      }
    });

    return credentials;
  }

  /**
   * 메타데이터 생성
   */
  private generateMetadata(workflow: N8nWorkflow, steps: WorkflowStep[]): WorkflowMetadata {
    const totalNodes = steps.length;
    const supportedNodes = steps.filter(s => s.supportLevel === IRNodeSupportLevel.FULLY_SUPPORTED).length;
    const partiallySupportedNodes = steps.filter(s => s.supportLevel === IRNodeSupportLevel.PARTIALLY_SUPPORTED).length;
    const unsupportedNodes = steps.filter(s => s.supportLevel === IRNodeSupportLevel.NOT_SUPPORTED).length;

    const complexity = this.calculateComplexity(steps);
    const estimatedConversionTime = this.estimateConversionTime(steps);
    const risks = this.identifyRisks(steps);
    const recommendations = this.generateRecommendations(steps);

    return {
      totalNodes,
      supportedNodes,
      partiallySupportedNodes,
      unsupportedNodes,
      complexity,
      estimatedConversionTime,
      risks,
      recommendations
    };
  }

  /**
   * 노드 지원 정보 초기화
   */
  private initializeNodeSupportMap(): Map<string, NodeSupportInfo> {
    const supportMap = new Map<string, NodeSupportInfo>();

    // 완전 지원 노드들
    supportMap.set(SupportedNodeType.WEBHOOK, {
      nodeType: SupportedNodeType.WEBHOOK,
      supportLevel: NodeSupportLevel.FULLY_SUPPORTED,
      conversionNotes: 'Supabase 엣지 펑션의 serve 핸들러로 직접 변환 가능'
    });

    supportMap.set(SupportedNodeType.HTTP_REQUEST, {
      nodeType: SupportedNodeType.HTTP_REQUEST,
      supportLevel: NodeSupportLevel.FULLY_SUPPORTED,
      conversionNotes: 'fetch API로 변환 가능'
    });

    supportMap.set(SupportedNodeType.SET, {
      nodeType: SupportedNodeType.SET,
      supportLevel: NodeSupportLevel.FULLY_SUPPORTED,
      conversionNotes: 'JavaScript 객체 할당으로 변환 가능'
    });

    supportMap.set(SupportedNodeType.IF, {
      nodeType: SupportedNodeType.IF,
      supportLevel: NodeSupportLevel.FULLY_SUPPORTED,
      conversionNotes: 'if/else 문으로 변환 가능'
    });

    supportMap.set(SupportedNodeType.SWITCH, {
      nodeType: SupportedNodeType.SWITCH,
      supportLevel: NodeSupportLevel.FULLY_SUPPORTED,
      conversionNotes: 'switch 문으로 변환 가능'
    });

    supportMap.set(SupportedNodeType.MERGE, {
      nodeType: SupportedNodeType.MERGE,
      supportLevel: NodeSupportLevel.FULLY_SUPPORTED,
      conversionNotes: '객체 스프레드 연산자로 변환 가능'
    });

    supportMap.set(SupportedNodeType.SUPABASE, {
      nodeType: SupportedNodeType.SUPABASE,
      supportLevel: NodeSupportLevel.FULLY_SUPPORTED,
      conversionNotes: 'Supabase 클라이언트로 직접 변환 가능'
    });

    supportMap.set(SupportedNodeType.RESPOND_TO_WEBHOOK, {
      nodeType: SupportedNodeType.RESPOND_TO_WEBHOOK,
      supportLevel: NodeSupportLevel.FULLY_SUPPORTED,
      conversionNotes: 'Response 객체 반환으로 변환 가능'
    });

    // 부분 지원 노드들
    supportMap.set(SupportedNodeType.CODE, {
      nodeType: SupportedNodeType.CODE,
      supportLevel: NodeSupportLevel.PARTIALLY_SUPPORTED,
      conversionNotes: 'JavaScript 코드를 Deno 호환으로 변환 필요. require() → import 변환 필요'
    });

    supportMap.set(SupportedNodeType.AGGREGATE, {
      nodeType: SupportedNodeType.AGGREGATE,
      supportLevel: NodeSupportLevel.PARTIALLY_SUPPORTED,
      conversionNotes: '배열 처리 로직으로 변환 가능하지만 성능 최적화 필요'
    });

    // LangChain 노드들 (수동 검토 필요)
    supportMap.set('@n8n/n8n-nodes-langchain.agent', {
      nodeType: '@n8n/n8n-nodes-langchain.agent',
      supportLevel: NodeSupportLevel.MANUAL_REVIEW_REQUIRED,
      conversionNotes: 'LangChain 에이전트는 Supabase 엣지 펑션에서 직접 지원하지 않음. 외부 AI 서비스 호출로 변환 필요'
    });

    supportMap.set('@n8n/n8n-nodes-langchain.lmChatOpenAi', {
      nodeType: '@n8n/n8n-nodes-langchain.lmChatOpenAi',
      supportLevel: NodeSupportLevel.MANUAL_REVIEW_REQUIRED,
      conversionNotes: 'OpenAI API 직접 호출로 변환 필요'
    });

    supportMap.set('@n8n/n8n-nodes-langchain.outputParserStructured', {
      nodeType: '@n8n/n8n-nodes-langchain.outputParserStructured',
      supportLevel: NodeSupportLevel.MANUAL_REVIEW_REQUIRED,
      conversionNotes: 'JSON 파싱 로직으로 변환 필요'
    });

    return supportMap;
  }

  /**
   * 노드 지원 정보 조회
   */
  private getNodeSupportInfo(nodeType: string): NodeSupportInfo {
    return this.nodeSupportMap.get(nodeType) || {
      nodeType,
      supportLevel: NodeSupportLevel.NOT_SUPPORTED,
      reason: '지원하지 않는 노드 타입',
      conversionNotes: '수동 변환 필요'
    };
  }

  /**
   * 노드 의존성 찾기
   */
  private findNodeDependencies(nodeId: string, nodes: N8nNode[]): string[] {
    // 간단한 구현 - 실제로는 연결 관계를 분석해야 함
    return [];
  }

  /**
   * 자격증명을 환경 변수로 매핑
   */
  private mapCredentialToEnvVar(credType: string, credName: string): string {
    const mapping: Record<string, string> = {
      'openAiApi': 'OPENAI_API_KEY',
      'supabaseApi': 'SUPABASE_URL',
      'supabaseServiceRole': 'SUPABASE_SERVICE_ROLE_KEY',
      'httpBasicAuth': 'HTTP_BASIC_AUTH',
      'httpHeaderAuth': 'HTTP_HEADER_AUTH'
    };

    return mapping[credType] || `CREDENTIAL_${credName.toUpperCase()}`;
  }

  /**
   * 지원 레벨 매핑
   */
  private mapSupportLevel(level: NodeSupportLevel): IRNodeSupportLevel {
    switch (level) {
      case NodeSupportLevel.FULLY_SUPPORTED:
        return IRNodeSupportLevel.FULLY_SUPPORTED;
      case NodeSupportLevel.PARTIALLY_SUPPORTED:
        return IRNodeSupportLevel.PARTIALLY_SUPPORTED;
      case NodeSupportLevel.NOT_SUPPORTED:
        return IRNodeSupportLevel.NOT_SUPPORTED;
      case NodeSupportLevel.MANUAL_REVIEW_REQUIRED:
        return IRNodeSupportLevel.MANUAL_REVIEW_REQUIRED;
      default:
        return IRNodeSupportLevel.NOT_SUPPORTED;
    }
  }

  /**
   * 복잡도 계산
   */
  private calculateComplexity(steps: WorkflowStep[]): 'low' | 'medium' | 'high' {
    const totalNodes = steps.length;
    const unsupportedNodes = steps.filter(s => s.supportLevel === IRNodeSupportLevel.NOT_SUPPORTED).length;
    const langchainNodes = steps.filter(s => s.type.includes('langchain')).length;

    if (totalNodes < 10 && unsupportedNodes === 0 && langchainNodes === 0) {
      return 'low';
    } else if (totalNodes < 20 && unsupportedNodes < 3 && langchainNodes < 2) {
      return 'medium';
    } else {
      return 'high';
    }
  }

  /**
   * 변환 시간 추정
   */
  private estimateConversionTime(steps: WorkflowStep[]): number {
    let time = 0;
    
    steps.forEach(step => {
      switch (step.supportLevel) {
        case IRNodeSupportLevel.FULLY_SUPPORTED:
          time += 1; // 1분
          break;
        case IRNodeSupportLevel.PARTIALLY_SUPPORTED:
          time += 5; // 5분
          break;
        case IRNodeSupportLevel.MANUAL_REVIEW_REQUIRED:
          time += 15; // 15분
          break;
        case IRNodeSupportLevel.NOT_SUPPORTED:
          time += 30; // 30분
          break;
      }
    });

    return time;
  }

  /**
   * 위험 요소 식별
   */
  private identifyRisks(steps: WorkflowStep[]): string[] {
    const risks: string[] = [];

    const unsupportedNodes = steps.filter(s => s.supportLevel === IRNodeSupportLevel.NOT_SUPPORTED);
    if (unsupportedNodes.length > 0) {
      risks.push(`${unsupportedNodes.length}개의 지원하지 않는 노드가 있습니다.`);
    }

    const langchainNodes = steps.filter(s => s.type.includes('langchain'));
    if (langchainNodes.length > 0) {
      risks.push('LangChain 노드들은 수동 변환이 필요합니다.');
    }

    const complexNodes = steps.filter(s => s.parameters && Object.keys(s.parameters).length > 10);
    if (complexNodes.length > 0) {
      risks.push('복잡한 파라미터를 가진 노드들이 있습니다.');
    }

    return risks;
  }

  /**
   * 권장사항 생성
   */
  private generateRecommendations(steps: WorkflowStep[]): string[] {
    const recommendations: string[] = [];

    const partiallySupportedNodes = steps.filter(s => s.supportLevel === IRNodeSupportLevel.PARTIALLY_SUPPORTED);
    if (partiallySupportedNodes.length > 0) {
      recommendations.push('부분 지원 노드들의 수동 검토가 필요합니다.');
    }

    const codeNodes = steps.filter(s => s.type === SupportedNodeType.CODE);
    if (codeNodes.length > 0) {
      recommendations.push('Code 노드들의 JavaScript 코드를 Deno 호환으로 변환해야 합니다.');
    }

    const httpNodes = steps.filter(s => s.type === SupportedNodeType.HTTP_REQUEST);
    if (httpNodes.length > 0) {
      recommendations.push('HTTP Request 노드들의 외부 API 호출을 검토해야 합니다.');
    }

    return recommendations;
  }
}
