// Supabase 관련 타입 정의

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  serviceRoleKey?: string;
}

export interface SupabaseClient {
  from: (table: string) => SupabaseQueryBuilder;
  auth: SupabaseAuth;
  storage: SupabaseStorage;
  realtime: SupabaseRealtime;
}

export interface SupabaseQueryBuilder {
  select: (columns?: string) => SupabaseQueryBuilder;
  insert: (data: any) => SupabaseQueryBuilder;
  update: (data: any) => SupabaseQueryBuilder;
  delete: () => SupabaseQueryBuilder;
  eq: (column: string, value: any) => SupabaseQueryBuilder;
  neq: (column: string, value: any) => SupabaseQueryBuilder;
  gt: (column: string, value: any) => SupabaseQueryBuilder;
  gte: (column: string, value: any) => SupabaseQueryBuilder;
  lt: (column: string, value: any) => SupabaseQueryBuilder;
  lte: (column: string, value: any) => SupabaseQueryBuilder;
  like: (column: string, pattern: string) => SupabaseQueryBuilder;
  ilike: (column: string, pattern: string) => SupabaseQueryBuilder;
  is: (column: string, value: any) => SupabaseQueryBuilder;
  in: (column: string, values: any[]) => SupabaseQueryBuilder;
  contains: (column: string, value: any) => SupabaseQueryBuilder;
  containedBy: (column: string, value: any) => SupabaseQueryBuilder;
  rangeGt: (column: string, value: any) => SupabaseQueryBuilder;
  rangeGte: (column: string, value: any) => SupabaseQueryBuilder;
  rangeLt: (column: string, value: any) => SupabaseQueryBuilder;
  rangeLte: (column: string, value: any) => SupabaseQueryBuilder;
  rangeAdjacent: (column: string, value: any) => SupabaseQueryBuilder;
  overlaps: (column: string, value: any) => SupabaseQueryBuilder;
  textSearch: (column: string, query: string) => SupabaseQueryBuilder;
  match: (query: Record<string, any>) => SupabaseQueryBuilder;
  not: (column: string, operator: string, value: any) => SupabaseQueryBuilder;
  or: (filters: string) => SupabaseQueryBuilder;
  filter: (column: string, operator: string, value: any) => SupabaseQueryBuilder;
  order: (column: string, options?: { ascending?: boolean }) => SupabaseQueryBuilder;
  limit: (count: number) => SupabaseQueryBuilder;
  range: (from: number, to: number) => SupabaseQueryBuilder;
  single: () => Promise<SupabaseResponse<any>>;
  maybeSingle: () => Promise<SupabaseResponse<any>>;
  csv: () => Promise<SupabaseResponse<string>>;
  geojson: () => Promise<SupabaseResponse<any>>;
  explain: (options?: any) => Promise<SupabaseResponse<any>>;
  rollback: () => SupabaseQueryBuilder;
  returns: (columns?: string) => SupabaseQueryBuilder;
  then: (onfulfilled?: any, onrejected?: any) => Promise<any>;
}

export interface SupabaseResponse<T> {
  data: T | null;
  error: SupabaseError | null;
  count?: number;
  status: number;
  statusText: string;
}

export interface SupabaseError {
  message: string;
  details?: string;
  hint?: string;
  code?: string;
}

export interface SupabaseAuth {
  signUp: (credentials: any) => Promise<SupabaseResponse<any>>;
  signIn: (credentials: any) => Promise<SupabaseResponse<any>>;
  signOut: () => Promise<SupabaseResponse<any>>;
  user: any;
  session: any;
}

export interface SupabaseStorage {
  from: (bucket: string) => SupabaseStorageBucket;
}

export interface SupabaseStorageBucket {
  upload: (path: string, file: any, options?: any) => Promise<SupabaseResponse<any>>;
  download: (path: string) => Promise<SupabaseResponse<Blob>>;
  remove: (paths: string[]) => Promise<SupabaseResponse<any>>;
  list: (path?: string, options?: any) => Promise<SupabaseResponse<any>>;
  getPublicUrl: (path: string) => { data: { publicUrl: string } };
}

export interface SupabaseRealtime {
  channel: (name: string) => SupabaseRealtimeChannel;
}

export interface SupabaseRealtimeChannel {
  on: (event: string, callback: (payload: any) => void) => SupabaseRealtimeChannel;
  subscribe: () => SupabaseRealtimeChannel;
  unsubscribe: () => Promise<SupabaseResponse<any>>;
}

// Supabase 엣지 펑션 관련 타입
export interface EdgeFunctionRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: any;
  query?: Record<string, string>;
}

export interface EdgeFunctionResponse {
  status: number;
  headers: Record<string, string>;
  body: any;
}

export interface EdgeFunctionContext {
  request: EdgeFunctionRequest;
  response: EdgeFunctionResponse;
  supabase: SupabaseClient;
  env: Record<string, string>;
}
