import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

/**
 * article-draft-gen：为管理员生成科普文章草稿（AI 辅助）。
 *
 * - 仅 profiles.role = 'admin' 的登录用户可调用（verify-jwt + 函数内角色校验）；
 * - 函数内调用平台 AI（MEOO_PROJECT_API_KEY_<projectUrlId>，网关按请求头注入），
 *   解析上游 SSE 流拼接出完整文本后抽取 JSON，向客户端返回同步 { draft } 结构；
 * - AI 产物仅作为草稿回填，发布前必须人工核对（前端编辑器承接）。
 */

const functionName = 'article-draft-gen';
const SERVICE_BASE_URL = 'https://api.meoo.host';
const DEFAULT_MODEL = 'qwen3.6-plus';

const jsonHeaders = { 'Content-Type': 'application/json' };

interface DraftSection {
  heading: string;
  content: string;
}
interface Draft {
  title: string;
  summary: string;
  icon: string;
  sections: DraftSection[];
}

const ALLOWED_ICONS = [
  'i-lucide-sparkles', 'i-lucide-heart', 'i-lucide-egg', 'i-lucide-thermometer',
  'i-lucide-brain', 'i-lucide-wind', 'i-lucide-utensils', 'i-lucide-apple',
  'i-lucide-droplet', 'i-lucide-moon', 'i-lucide-sun', 'i-lucide-leaf',
  'i-lucide-flower-2', 'i-lucide-activity', 'i-lucide-book-open', 'i-lucide-shield-check',
];

const SYSTEM_PROMPT = `你是女性健康科普小程序「花期记」的资深编辑，擅长写温暖、专业、可操作的经期健康科普。
请根据用户给定的主题与分类，撰写一篇文章草稿，严格输出纯 JSON（不要 markdown 围栏、不要任何多余文字），结构：
{"title":"不超过 20 字的标题","summary":"不超过 60 字的一句话摘要","icon":"从列表中选一个","sections":[{"heading":"不超过 15 字的小节标题","content":"80-140 字的小节正文，口语化、有可操作建议"}]}
小节 3-5 个。icon 只能从以下列表选择：${ALLOWED_ICONS.join(', ')}。
内容要求：科学温和，不夸大、不诊断疾病，涉及就医场景时建议咨询医生。`;

/** 从上游 SSE 文本中拼接出完整文本（缺少 [DONE] 视为不完整） */
function extractTextFromSse(sseText: string): string {
  const lines = sseText.split('\n');
  let full = '';
  let sawDone = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) continue;
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === '[DONE]') {
      if (payload === '[DONE]') sawDone = true;
      continue;
    }
    try {
      const event = JSON.parse(payload) as {
        choices?: { delta?: { content?: string }; message?: { content?: string } }[];
      };
      const delta = event.choices?.[0]?.delta?.content;
      const message = event.choices?.[0]?.message?.content;
      if (typeof delta === 'string') full += delta;
      else if (typeof message === 'string') full += message;
    } catch {
      // 忽略无法解析的行（心跳等）
    }
  }
  if (!sawDone) throw new Error('AI 响应流不完整');
  return full;
}

/** 从模型输出中抽取 JSON 对象（容忍代码围栏与前后杂文本） */
function extractJson(raw: string): unknown {
  let text = raw.trim();
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('AI 输出中未找到 JSON');
  return JSON.parse(text.slice(start, end + 1));
}

function validateDraft(input: unknown): Draft {
  const body = input as Partial<Draft> | null;
  if (!body || typeof body !== 'object') throw new Error('AI 返回内容格式不正确');
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
  const sections = Array.isArray(body.sections)
    ? body.sections
        .map((s) => ({
          heading: typeof s?.heading === 'string' ? s.heading.trim() : '',
          content: typeof s?.content === 'string' ? s.content.trim() : '',
        }))
        .filter((s) => s.heading && s.content)
    : [];
  if (!title || !summary || sections.length === 0) {
    throw new Error('AI 返回内容不完整，请重试');
  }
  const icon = typeof body.icon === 'string' && ALLOWED_ICONS.includes(body.icon) ? body.icon : 'i-lucide-book-open';
  return { title: title.slice(0, 40), summary: summary.slice(0, 120), icon, sections: sections.slice(0, 6) };
}

Deno.serve(async (req) => {
  const requestId = crypto.randomUUID().slice(0, 8);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !serviceKey || !anonKey) {
    console.error(`[${functionName}] missing SUPABASE env ${requestId}`);
    return new Response(JSON.stringify({ error: 'server config missing' }), { status: 500, headers: jsonHeaders });
  }

  try {
    if (req.method !== 'POST') {
      return new Response(JSON.stringify({ error: '仅支持 POST' }), { status: 405, headers: jsonHeaders });
    }

    // 登录校验（当前 Authorization 的用户身份）
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: '请先登录' }), { status: 401, headers: jsonHeaders });
    }
    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData?.user) {
      console.warn(`[${functionName}] unauthorized ${requestId}`);
      return new Response(JSON.stringify({ error: '请先登录' }), { status: 401, headers: jsonHeaders });
    }

    // 管理员校验（SERVICE_ROLE 直查，防普通用户消耗 AI 额度）
    const supabaseAdmin = createClient(supabaseUrl, serviceKey);
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .maybeSingle();
    if (profile?.role !== 'admin') {
      console.warn(`[${functionName}] forbidden ${requestId} user=${userData.user.id.slice(0, 8)}...`);
      return new Response(JSON.stringify({ error: '仅管理员可使用 AI 生成草稿' }), { status: 403, headers: jsonHeaders });
    }

    // 输入校验
    const body = (await req.json().catch(() => null)) as { topic?: unknown; category?: unknown } | null;
    const topic = typeof body?.topic === 'string' ? body.topic.trim() : '';
    const category = typeof body?.category === 'string' && body.category.trim() ? body.category.trim() : '经期保健';
    if (topic.length < 2 || topic.length > 40) {
      return new Response(JSON.stringify({ error: '主题长度需在 2-40 字之间' }), { status: 400, headers: jsonHeaders });
    }

    // 平台 AI AK（网关注入的项目标识决定变量名）
    const projectUrlId = req.headers.get('X-Meoo-Project-Url-Id')?.trim() || '';
    const ak =
      (projectUrlId ? Deno.env.get(`MEOO_PROJECT_API_KEY_${projectUrlId}`) : '') ||
      Deno.env.get('MEOO_PROJECT_API_KEY') ||
      '';
    if (!ak) {
      console.error(`[${functionName}] ai credential unavailable ${requestId}`);
      return new Response(JSON.stringify({ error: 'AI 服务凭证未就绪，请稍后重试' }), { status: 503, headers: jsonHeaders });
    }

    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `主题：${topic}\n分类：${category}\n请生成文章草稿。` },
    ];
    console.info(`[${functionName}] request ${requestId} topicLength=${topic.length} category=${category} model=${DEFAULT_MODEL}`);

    const startTime = Date.now();
    const aiResp = await fetch(`${SERVICE_BASE_URL}/meoo-ai/compatible-mode/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${ak}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ model: DEFAULT_MODEL, messages, stream: true }),
      redirect: 'error',
    });
    console.info(`[${functionName}] upstream ${requestId} status=${aiResp.status} durationMs=${Date.now() - startTime}`);

    if (!aiResp.ok) {
      const errText = await aiResp.text().catch(() => '');
      console.error(`[${functionName}] upstream failed ${requestId}: ${errText.slice(0, 300)}`);
      return new Response(JSON.stringify({ error: 'AI 服务请求失败，请稍后重试' }), { status: 502, headers: jsonHeaders });
    }

    const sseText = await aiResp.text();
    const fullText = extractTextFromSse(sseText);
    const draft = validateDraft(extractJson(fullText));

    console.info(`[${functionName}] done ${requestId} sections=${draft.sections.length} durationMs=${Date.now() - startTime}`);
    return new Response(JSON.stringify({ draft }), { headers: jsonHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[${functionName}] failed ${requestId}: ${message}`);
    return new Response(JSON.stringify({ error: message || '生成失败，请重试' }), { status: 500, headers: jsonHeaders });
  }
});
