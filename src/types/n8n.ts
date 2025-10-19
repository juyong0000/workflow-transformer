// n8n 워크플로우 타입 정의

export interface N8nWorkflow {
  name: string;
  nodes: N8nNode[];
  connections: Record<string, N8nConnection>;
  active: boolean;
  settings?: Record<string, any>;
  staticData?: Record<string, any>;
  pinData?: Record<string, any>;
  versionId?: string;
  id?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface N8nNode {
  id: string;
  name: string;
  type: string;
  typeVersion: number;
  position: [number, number];
  parameters: Record<string, any>;
  credentials?: Record<string, N8nCredential>;
  disabled?: boolean;
  notes?: string;
  continueOnFail?: boolean;
  alwaysOutputData?: boolean;
  executeOnce?: boolean;
  retryOnFail?: boolean;
  maxTries?: number;
  waitBetweenTries?: number;
}

export interface N8nConnection {
  main?: N8nConnectionData[][];
  ai_languageModel?: N8nConnectionData[][];
  ai_outputParser?: N8nConnectionData[][];
}

export interface N8nConnectionData {
  node: string;
  type: string;
  index: number;
}

export interface N8nCredential {
  id: string;
  name: string;
}

// 지원하는 노드 타입들
export enum SupportedNodeType {
  WEBHOOK = 'n8n-nodes-base.webhook',
  HTTP_REQUEST = 'n8n-nodes-base.httpRequest',
  SET = 'n8n-nodes-base.set',
  IF = 'n8n-nodes-base.if',
  SWITCH = 'n8n-nodes-base.switch',
  MERGE = 'n8n-nodes-base.merge',
  CODE = 'n8n-nodes-base.code',
  AGGREGATE = 'n8n-nodes-base.aggregate',
  SUPABASE = 'n8n-nodes-base.supabase',
  RESPOND_TO_WEBHOOK = 'n8n-nodes-base.respondToWebhook',
  LANGCHAIN_AGENT = '@n8n/n8n-nodes-langchain.agent',
  LANGCHAIN_LM_CHAT_OPENAI = '@n8n/n8n-nodes-langchain.lmChatOpenAi',
  LANGCHAIN_OUTPUT_PARSER = '@n8n/n8n-nodes-langchain.outputParserStructured'
}

// 노드 지원 레벨
export enum NodeSupportLevel {
  FULLY_SUPPORTED = 'fully_supported',
  PARTIALLY_SUPPORTED = 'partially_supported',
  NOT_SUPPORTED = 'not_supported',
  MANUAL_REVIEW_REQUIRED = 'manual_review_required'
}

export interface NodeSupportInfo {
  nodeType: string;
  supportLevel: NodeSupportLevel;
  reason?: string;
  conversionNotes?: string;
}
