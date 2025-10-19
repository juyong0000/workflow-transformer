// 중간 표현(IR) 타입 정의

export interface WorkflowIR {
  name: string;
  description?: string;
  steps: WorkflowStep[];
  connections: WorkflowConnection[];
  credentials: CredentialMapping[];
  metadata: WorkflowMetadata;
}

export interface WorkflowStep {
  id: string;
  name: string;
  type: string;
  originalNodeId: string;
  parameters: Record<string, any>;
  position: [number, number];
  supportLevel: NodeSupportLevel;
  conversionNotes?: string;
  dependencies: string[];
}

export interface WorkflowConnection {
  from: string;
  to: string;
  outputIndex: number;
  inputIndex: number;
  condition?: string;
}

export interface CredentialMapping {
  n8nCredentialId: string;
  n8nCredentialName: string;
  supabaseEnvVar: string;
  description: string;
  isRequired: boolean;
}

export interface WorkflowMetadata {
  totalNodes: number;
  supportedNodes: number;
  partiallySupportedNodes: number;
  unsupportedNodes: number;
  complexity: 'low' | 'medium' | 'high';
  estimatedConversionTime: number; // minutes
  risks: string[];
  recommendations: string[];
}

export enum NodeSupportLevel {
  FULLY_SUPPORTED = 'fully_supported',
  PARTIALLY_SUPPORTED = 'partially_supported',
  NOT_SUPPORTED = 'not_supported',
  MANUAL_REVIEW_REQUIRED = 'manual_review_required'
}

// 변환된 Supabase 엣지 펑션 정보
export interface SupabaseEdgeFunction {
  name: string;
  code: string;
  dependencies: string[];
  environmentVariables: string[];
  testCases: TestCase[];
  deploymentConfig: DeploymentConfig;
}

export interface TestCase {
  name: string;
  description: string;
  input: Record<string, any>;
  expectedOutput: Record<string, any>;
  mockData?: Record<string, any>;
}

export interface DeploymentConfig {
  functionName: string;
  region: string;
  timeout: number;
  memory: number;
  environmentVariables: Record<string, string>;
}
