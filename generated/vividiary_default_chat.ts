import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
// fetch는 Deno에 내장되어 있음
// OpenAI API 호출을 위한 fetch 사용


// Supabase 클라이언트 초기화
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const supabase = createClient(supabaseUrl, supabaseKey);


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
}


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
    if (url.pathname !== '7668735d-a3be-4a2f-9f2c-bce7d0d82828') {
      return new Response('Not Found', { status: 404, headers: corsHeaders });
    }

    // HTTP 메서드 확인
    if (req.method !== 'POST') {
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
});