import Taro from '@tarojs/taro';
import { supabase, projectUrlId, supabaseAnonKey, supabaseUrl } from '@/supabase/client';
import type { Database } from '@/supabase/types';

export type Article = Database['public']['Tables']['articles']['Row'];
export type ArticleInsert = Database['public']['Tables']['articles']['Insert'];
export type ArticleUpdate = Database['public']['Tables']['articles']['Update'];

/** 文章正文章节（content JSONB 数组元素） */
export interface ArticleSection {
  heading: string;
  content: string;
}

/** 解析 content JSONB 为章节列表，容错异常结构 */
export function parseArticleSections(article: Article): ArticleSection[] {
  const raw = article.content;
  if (!Array.isArray(raw)) return [];
  const sections: ArticleSection[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    if (typeof record.heading === 'string' && typeof record.content === 'string') {
      sections.push({ heading: record.heading, content: record.content });
    }
  }
  return sections;
}

/** 已发布文章列表（公开知识页，按 sort 升序） */
export async function listArticles(): Promise<Article[]> {
  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .eq('is_published', true)
    .order('sort', { ascending: true });
  if (error) throw new Error(`查询文章失败: ${error.message}`);
  return data ?? [];
}

/** 管理列表：含草稿与定时文章（RLS 限定仅管理员可见全部） */
export async function listAllArticles(): Promise<Article[]> {
  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .order('sort', { ascending: true });
  if (error) throw new Error(`查询文章失败: ${error.message}`);
  return data ?? [];
}

export async function getArticle(id: string): Promise<Article | null> {
  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`查询文章失败: ${error.message}`);
  return data;
}

export async function createArticle(input: ArticleInsert): Promise<Article> {
  const { data, error } = await supabase
    .from('articles')
    .insert(input)
    .select('*')
    .single();
  if (error) throw new Error(`创建文章失败: ${error.message}`);
  if (!data) throw new Error('创建文章失败：未返回数据');
  return data;
}

export async function updateArticle(id: string, input: ArticleUpdate): Promise<Article> {
  const { data, error } = await supabase
    .from('articles')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw new Error(`更新文章失败: ${error.message}`);
  if (!data) throw new Error('更新文章失败：未找到记录（可能被权限策略拦截）');
  return data;
}

export async function deleteArticle(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('articles')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) throw new Error(`删除文章失败: ${error.message}`);
  if (!data || data.length === 0) throw new Error('删除文章失败：可能被权限策略拦截');
}

/** AI 生成的文章草稿结构 */
export interface ArticleDraft {
  title: string;
  summary: string;
  icon: string;
  sections: ArticleSection[];
  /** 草稿来源：ai = 云函数真 AI；local = 本地模板（云函数不可用时的降级） */
  source?: 'ai' | 'local';
}

/** 云函数返回的业务/权限错误（带状态码，供调用方决定是否降级） */
class DraftFunctionError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'DraftFunctionError';
  }
}

async function callDraftFunction(topic: string, category: string): Promise<ArticleDraft> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new DraftFunctionError(401, '请先登录后再使用 AI 生成');

  let res: Taro.request.SuccessCallbackResult<Record<string, unknown>>;
  try {
    res = await Taro.request({
      url: `${supabaseUrl}/functions/v1/article-draft-gen`,
      method: 'POST',
      data: { topic, category },
      header: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        apikey: supabaseAnonKey,
        'OneDay-App-Id': projectUrlId,
      },
      timeout: 60000,
    });
  } catch {
    // 网络层失败（函数未部署/域名不可达/超时）→ 抛网络类错误触发降级
    throw new DraftFunctionError(0, 'AI 服务暂不可用');
  }
  if (res.statusCode >= 400) {
    const body = res.data as { error?: string } | null;
    throw new DraftFunctionError(res.statusCode, body?.error || 'AI 生成失败，请稍后重试');
  }
  const draft = (res.data as { draft?: ArticleDraft } | null)?.draft;
  if (!draft || !draft.title || !Array.isArray(draft.sections) || draft.sections.length === 0) {
    throw new DraftFunctionError(502, 'AI 返回内容不完整，请重试');
  }
  return { ...draft, source: 'ai' };
}

/** 按分类定制的小节骨架（本地快速草稿，管理员仍需人工核对润色） */
const LOCAL_SECTIONS: { heading: string; content: (topic: string, category: string) => string }[] = [
  {
    heading: '为什么要了解',
    content: (topic) =>
      `${topic}是经期健康里很值得留意的一环。了解它背后的规律，能帮你更从容地安排生活节奏，也能在身体发出信号时及时察觉，而不是慌张猜测。`,
  },
  {
    heading: '日常可以怎么做',
    content: (topic, category) =>
      `围绕「${topic}」，建议从规律作息、均衡饮食和适度运动入手；在${category}相关的时间段，注意保暖和休息，避免熬夜与生冷刺激，观察身体的反馈再逐步调整。`,
  },
  {
    heading: '需要留意的信号',
    content: () =>
      '如果出现持续腹痛、经量突然明显增多或减少、周期紊乱超过两三个月，或者情绪波动影响到日常生活，这些都值得认真对待，建议及时记录下来，便于就医时说明情况。',
  },
  {
    heading: '温馨提示',
    content: () =>
      '本文内容为一般性健康科普，不能替代医生的诊断与治疗。若有明显不适或疑虑，请及时咨询专业医生，结合自身情况判断。',
  },
];

/** 本地模板草稿：云函数不可用时的降级路径，产出可编辑的结构化初稿 */
function buildLocalDraft(topic: string, category: string): ArticleDraft {
  return {
    title: `${topic}：你需要知道的几件事`,
    summary: `关于${topic}的贴心科普，聚焦${category}场景下的实用建议，可编辑后发布。`,
    icon: 'i-lucide-book-open',
    sections: LOCAL_SECTIONS.map(({ heading, content }) => ({ heading, content: content(topic, category) })),
    source: 'local',
  };
}

/**
 * 生成文章草稿：优先调用 article-draft-gen 云函数（真 AI）；
 * 函数未部署或暂不可用（404/405/网络失败）时降级为本地模板草稿。
 * 权限类错误（401 未登录 / 403 非管理员 / 400 参数不合法）直接抛出不降级。
 * AI/模板产物仅作为草稿回填，发布前必须人工核对。
 */
export async function generateArticleDraft(topic: string, category: string): Promise<ArticleDraft> {
  try {
    return await callDraftFunction(topic, category);
  } catch (error) {
    if (error instanceof DraftFunctionError && [400, 401, 403].includes(error.status)) {
      throw error;
    }
    return buildLocalDraft(topic, category);
  }
}
