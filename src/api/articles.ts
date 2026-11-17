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
}

/**
 * 调用 article-draft-gen Edge Function 生成文章草稿（需登录）。
 * AI 产物仅作为草稿回填，发布前必须人工核对。
 */
export async function generateArticleDraft(topic: string, category: string): Promise<ArticleDraft> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error('请先登录后再使用 AI 生成');

  const res = await Taro.request({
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
  if (res.statusCode >= 400) {
    const msg = (res.data as { error?: string } | null)?.error;
    throw new Error(msg || 'AI 生成失败，请稍后重试');
  }
  const draft = (res.data as { draft?: ArticleDraft } | null)?.draft;
  if (!draft || !draft.title || !Array.isArray(draft.sections) || draft.sections.length === 0) {
    throw new Error('AI 返回内容不完整，请重试');
  }
  return draft;
}
