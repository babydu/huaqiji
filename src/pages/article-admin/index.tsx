import { useCallback, useEffect, useState } from 'react';
import { View, Text, Input, Textarea, Picker } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { useTheme } from '@/store/theme-store';
import { useAuthStore } from '@/store/auth-store';
import {
  listAllArticles,
  createArticle,
  updateArticle,
  deleteArticle,
  parseArticleSections,
  generateArticleDraft,
} from '@/api/articles';
import type { Article, ArticleSection } from '@/api/articles';
import { getProfile, isAdminProfile } from '@/api/profile';
import { redirectToLogin } from '@/lib/redirect-to-login';

const CATEGORY_OPTIONS = ['经期保健', '排卵知识', '情绪管理', '饮食健康'];

/** 图标候选（字面量数组，Tailwind 据此生成对应图标类） */
const ICON_OPTIONS = [
  'i-lucide-sparkles',
  'i-lucide-heart',
  'i-lucide-egg',
  'i-lucide-thermometer',
  'i-lucide-brain',
  'i-lucide-wind',
  'i-lucide-utensils',
  'i-lucide-apple',
  'i-lucide-droplet',
  'i-lucide-moon',
  'i-lucide-sun',
  'i-lucide-leaf',
  'i-lucide-flower-2',
  'i-lucide-activity',
  'i-lucide-book-open',
  'i-lucide-shield-check',
];

const EMPTY_FORM = {
  title: '',
  category: CATEGORY_OPTIONS[0],
  summary: '',
  icon: ICON_OPTIONS[0],
  sort: '0',
  publishDate: '',
  publishTime: '',
  sections: [{ heading: '', content: '' }] as ArticleSection[],
};

type ArticleFormState = typeof EMPTY_FORM;

/** 文章状态标签 */
function articleStatus(a: Article): { label: string; bg: string; color: string } {
  if (a.is_published) return { label: '已发布', bg: '#EAF5F0', color: '#3E9E75' };
  if (a.publish_at) return { label: '定时发布', bg: '#F8F0E7', color: '#D9925E' };
  return { label: '草稿', bg: '#EFE8FA', color: '#9B85D9' };
}

export default function ArticleAdminPage() {
  const { COLOR, GRADIENT_BUTTON, GRADIENT_HERO, themeKey } = useTheme();
  const user = useAuthStore((s) => s.user);
  const [mode, setMode] = useState<'list' | 'edit'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ArticleFormState>(EMPTY_FORM);
  const [aiTopic, setAiTopic] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      setArticles(await listAllArticles());
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败，请重试');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  /* 页面守卫：未登录跳登录，非管理员一律「无权限」空态。
     管理入口只在「我的」页对 admin 注入，且本页加第二道校验，
     保证文章管理后台不暴露给普通用户（即使拼 URL 也看不到界面框架）。 */
  const [roleState, setRoleState] = useState<'loading' | 'admin' | 'forbidden' | 'signed-out'>(
    user ? 'loading' : 'signed-out',
  );
  useEffect(() => {
    if (!user) {
      setRoleState('signed-out');
      return;
    }
    let alive = true;
    getProfile(user.id)
      .then((profile) => {
        if (alive) setRoleState(isAdminProfile(profile) ? 'admin' : 'forbidden');
      })
      .catch(() => {
        if (alive) setRoleState('forbidden');
      });
    return () => {
      alive = false;
    };
  }, [user]);

  const openNew = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, sections: [{ heading: '', content: '' }] });
    setAiTopic('');
    setMode('edit');
  };

  const openEdit = (a: Article) => {
    setEditingId(a.id);
    const publishAt = a.publish_at ? new Date(a.publish_at) : null;
    const pad = (n: number) => String(n).padStart(2, '0');
    setForm({
      title: a.title,
      category: a.category || CATEGORY_OPTIONS[0],
      summary: a.summary || '',
      icon: a.icon || ICON_OPTIONS[0],
      sort: String(a.sort ?? 0),
      publishDate: publishAt && !a.is_published ? `${publishAt.getFullYear()}-${pad(publishAt.getMonth() + 1)}-${pad(publishAt.getDate())}` : '',
      publishTime: publishAt && !a.is_published ? `${pad(publishAt.getHours())}:${pad(publishAt.getMinutes())}` : '',
      sections: parseArticleSections(a).length > 0 ? parseArticleSections(a) : [{ heading: '', content: '' }],
    });
    setAiTopic('');
    setMode('edit');
  };

  const backToList = () => setMode('list');

  const handleSave = async (publishNow: boolean) => {
    const title = form.title.trim();
    const summary = form.summary.trim();
    const sections = form.sections
      .map((s) => ({ heading: s.heading.trim(), content: s.content.trim() }))
      .filter((s) => s.heading || s.content);
    if (!title) {
      Taro.showToast({ title: '请填写文章标题', icon: 'none' });
      return;
    }
    if (sections.length === 0 || sections.some((s) => !s.heading || !s.content)) {
      Taro.showToast({ title: '请补全每个章节的标题和内容', icon: 'none' });
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      const base = {
        title,
        category: form.category,
        summary,
        icon: form.icon,
        sort: Number(form.sort) || 0,
        content: sections,
        publish_at: form.publishDate && form.publishTime ? `${form.publishDate}T${form.publishTime}:00` : null,
      };
      if (editingId) {
        await updateArticle(editingId, {
          ...base,
          is_published: publishNow || undefined,
          published_at: publishNow ? new Date().toISOString() : undefined,
        });
      } else {
        await createArticle({
          ...base,
          is_published: publishNow,
          published_at: publishNow ? new Date().toISOString() : null,
          created_by: user?.id ?? null,
        });
      }
      Taro.showToast({ title: publishNow ? '已发布' : '已保存草稿', icon: 'success' });
      setMode('list');
      await load();
    } catch (e) {
      Taro.showModal({ title: '保存失败', content: (e as Error).message, showCancel: false });
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (a: Article) => {
    try {
      if (a.is_published) {
        await updateArticle(a.id, { is_published: false });
        Taro.showToast({ title: '已下架', icon: 'success' });
      } else {
        await updateArticle(a.id, { is_published: true, published_at: new Date().toISOString() });
        Taro.showToast({ title: '已发布', icon: 'success' });
      }
      await load();
    } catch (e) {
      Taro.showModal({ title: '操作失败', content: (e as Error).message, showCancel: false });
    }
  };

  const handleDelete = async (a: Article) => {
    const res = await Taro.showModal({
      title: '删除文章',
      content: `确定删除「${a.title}」吗？删除后不可恢复`,
      confirmText: '删除',
      cancelText: '再想想',
    });
    if (!res.confirm) return;
    try {
      await deleteArticle(a.id);
      Taro.showToast({ title: '已删除', icon: 'success' });
      await load();
    } catch (e) {
      Taro.showModal({ title: '删除失败', content: (e as Error).message, showCancel: false });
    }
  };

  const runAi = async () => {
    const topic = aiTopic.trim();
    if (!topic) {
      Taro.showToast({ title: '请先输入想生成的主题', icon: 'none' });
      return;
    }
    if (aiLoading) return;
    setAiLoading(true);
    try {
      const draft = await generateArticleDraft(topic, form.category);
      setForm((f) => ({
        ...f,
        title: draft.title || f.title,
        summary: draft.summary || f.summary,
        icon: draft.icon && ICON_OPTIONS.includes(draft.icon) ? draft.icon : f.icon,
        sections: draft.sections.length > 0 ? draft.sections : f.sections,
      }));
      const sourceLabel = draft.source === 'local' ? '已生成快速草稿模板，请核对润色' : '草稿已生成，请核对后保存';
      Taro.showToast({ title: sourceLabel, icon: 'none' });
    } catch (e) {
      Taro.showModal({ title: 'AI 生成失败', content: (e as Error).message, showCancel: false });
    } finally {
      setAiLoading(false);
    }
  };

  const setSection = (idx: number, patch: Partial<ArticleSection>) => {
    setForm((f) => ({
      ...f,
      sections: f.sections.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const addSection = () => {
    setForm((f) => ({ ...f, sections: [...f.sections, { heading: '', content: '' }] }));
  };

  const removeSection = (idx: number) => {
    setForm((f) => ({
      ...f,
      sections: f.sections.length > 1 ? f.sections.filter((_, i) => i !== idx) : f.sections,
    }));
  };

  /* ---------- 访问守卫 ---------- */
  if (roleState === 'loading') {
    return (
      <View className={`min-h-screen bg-background flex items-center justify-center theme-${themeKey}`}>
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }
  if (roleState !== 'admin') {
    return (
      <View className={`min-h-screen bg-background flex flex-col items-center justify-center gap-3 theme-${themeKey}`}>
        <View
          className="i-lucide-shield-off"
          style={{ width: '32px', height: '32px', color: COLOR.mutedForeground }}
        />
        {roleState === 'signed-out' ? (
          <>
            <Text className="text-sm" style={{ color: COLOR.foreground }}>请先登录</Text>
            <View
              className="px-6 py-2 rounded-full btn-press"
              style={{ background: GRADIENT_BUTTON }}
              onClick={() => redirectToLogin('/pages/article-admin/index')}
            >
              <Text className="text-sm font-bold" style={{ color: COLOR.white }}>去登录</Text>
            </View>
          </>
        ) : (
          <>
            <Text className="text-sm" style={{ color: COLOR.foreground }}>无权限访问</Text>
            <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>该页面仅限管理员使用</Text>
          </>
        )}
      </View>
    );
  }

  /* ---------- 编辑态 ---------- */
  if (mode === 'edit') {
    return (
      <View className={`min-h-screen bg-background pb-10 theme-${themeKey}`}>
        <View className="px-4 pt-4">
          {/* 顶部返回 + 标题 */}
          <View className="flex items-center justify-between mb-4">
            <View className="flex items-center gap-2 btn-press" onClick={backToList}>
              <View
                className="i-lucide-arrow-left"
                style={{ width: '18px', height: '18px', color: COLOR.foreground }}
              />
              <Text className="text-sm" style={{ color: COLOR.foreground }}>
                返回列表
              </Text>
            </View>
            <Text className="text-base font-bold" style={{ color: COLOR.foreground }}>
              {editingId ? '编辑文章' : '新建文章'}
            </Text>
          </View>

          {/* AI 生成草稿 */}
          <View className="card-soft p-4 mb-4">
            <View className="flex items-center gap-2 mb-3">
              <View
                className="i-lucide-bot"
                style={{ width: '16px', height: '16px', color: COLOR.primary }}
              />
              <Text className="text-sm font-bold" style={{ color: COLOR.foreground }}>
                AI 生成草稿
              </Text>
              <Text className="text-xs flex-1" style={{ color: COLOR.mutedForeground }}>
                智能/模板初稿，发布前需人工核对
              </Text>
            </View>
            <View className="flex gap-2">
              <View className="flex-1 bg-secondary rounded-xl px-3 py-2">
                <Input
                  className="w-full text-sm"
                  placeholder="例如：经期运动注意事项"
                  placeholderTextColor={COLOR.mutedForeground}
                  value={aiTopic}
                  onInput={(e) => setAiTopic(e.detail.value)}
                />
              </View>
              <View
                className={`px-4 py-2 rounded-xl flex items-center ${aiLoading ? 'opacity-60' : 'btn-press'}`}
                style={{ background: GRADIENT_HERO }}
                onClick={() => void runAi()}
              >
                <Text className="text-sm whitespace-nowrap" style={{ color: COLOR.white }}>
                  {aiLoading ? '生成中' : '生成'}
                </Text>
              </View>
            </View>
          </View>

          {/* 基础字段 */}
          <View className="card-soft p-4 mb-4 space-y-4">
            <View>
              <Text className="text-xs mb-2 block" style={{ color: COLOR.mutedForeground }}>
                标题（必填）
              </Text>
              <View className="bg-secondary rounded-xl px-3 py-2">
                <Input
                  className="w-full text-sm"
                  placeholder="文章标题"
                  placeholderTextColor={COLOR.mutedForeground}
                  value={form.title}
                  onInput={(e) => setForm((f) => ({ ...f, title: e.detail.value }))}
                />
              </View>
            </View>

            <View>
              <Text className="text-xs mb-2 block" style={{ color: COLOR.mutedForeground }}>
                摘要
              </Text>
              <View className="bg-secondary rounded-xl px-3 py-2">
                <Input
                  className="w-full text-sm"
                  placeholder="列表页展示的一句话摘要"
                  placeholderTextColor={COLOR.mutedForeground}
                  value={form.summary}
                  onInput={(e) => setForm((f) => ({ ...f, summary: e.detail.value }))}
                />
              </View>
            </View>

            <View className="flex gap-4">
              <View className="flex-1">
                <Text className="text-xs mb-2 block" style={{ color: COLOR.mutedForeground }}>
                  分类
                </Text>
                <Picker
                  mode="selector"
                  range={CATEGORY_OPTIONS}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, category: CATEGORY_OPTIONS[Number(e.detail.value)] }))
                  }
                >
                  <View className="bg-secondary rounded-xl px-3 py-2 flex items-center justify-between">
                    <Text className="text-sm" style={{ color: COLOR.foreground }}>
                      {form.category}
                    </Text>
                    <View
                      className="i-lucide-chevron-down"
                      style={{ width: '14px', height: '14px', color: COLOR.mutedForeground }}
                    />
                  </View>
                </Picker>
              </View>
              <View className="flex-1">
                <Text className="text-xs mb-2 block" style={{ color: COLOR.mutedForeground }}>
                  排序值（小在前）
                </Text>
                <View className="bg-secondary rounded-xl px-3 py-2">
                  <Input
                    className="w-full text-sm"
                    type="number"
                    placeholder="0"
                    placeholderTextColor={COLOR.mutedForeground}
                    value={form.sort}
                    onInput={(e) => setForm((f) => ({ ...f, sort: e.detail.value }))}
                  />
                </View>
              </View>
            </View>

            <View>
              <Text className="text-xs mb-2 block" style={{ color: COLOR.mutedForeground }}>
                图标
              </Text>
              <View className="flex flex-wrap gap-2">
                {ICON_OPTIONS.map((icon) => {
                  const active = form.icon === icon;
                  return (
                    <View
                      key={icon}
                      className="w-9 h-9 rounded-xl flex items-center justify-center btn-press"
                      style={{
                        backgroundColor: active ? COLOR.primarySoft : COLOR.cream,
                        border: active ? `2px solid ${COLOR.primary}` : '2px solid transparent',
                      }}
                      onClick={() => setForm((f) => ({ ...f, icon }))}
                    >
                      <View
                        className={icon}
                        style={{ width: '16px', height: '16px', color: active ? COLOR.primary : COLOR.mutedForeground }}
                      />
                    </View>
                  );
                })}
              </View>
            </View>

            <View>
              <Text className="text-xs mb-2 block" style={{ color: COLOR.mutedForeground }}>
                定时发布（可选，到点由系统自动上线）
              </Text>
              <View className="flex gap-2">
                <Picker
                  mode="date"
                  value={form.publishDate}
                  onChange={(e) => setForm((f) => ({ ...f, publishDate: e.detail.value }))}
                >
                  <View className="bg-secondary rounded-xl px-3 py-2 flex-1 flex items-center justify-between">
                    <Text className="text-sm" style={{ color: form.publishDate ? COLOR.foreground : COLOR.mutedForeground }}>
                      {form.publishDate || '选择日期'}
                    </Text>
                    <View
                      className="i-lucide-calendar"
                      style={{ width: '14px', height: '14px', color: COLOR.mutedForeground }}
                    />
                  </View>
                </Picker>
                <Picker
                  mode="time"
                  value={form.publishTime}
                  onChange={(e) => setForm((f) => ({ ...f, publishTime: e.detail.value }))}
                >
                  <View className="bg-secondary rounded-xl px-3 py-2 flex-1 flex items-center justify-between">
                    <Text className="text-sm" style={{ color: form.publishTime ? COLOR.foreground : COLOR.mutedForeground }}>
                      {form.publishTime || '时间'}
                    </Text>
                    <View
                      className="i-lucide-clock"
                      style={{ width: '14px', height: '14px', color: COLOR.mutedForeground }}
                    />
                  </View>
                </Picker>
              </View>
            </View>
          </View>

          {/* 章节编辑 */}
          <View className="card-soft p-4 mb-4">
            <View className="flex items-center justify-between mb-3">
              <Text className="text-sm font-bold" style={{ color: COLOR.foreground }}>
                正文（{form.sections.length} 节）
              </Text>
              <View className="flex items-center gap-1 btn-press" onClick={addSection}>
                <View
                  className="i-lucide-plus"
                  style={{ width: '14px', height: '14px', color: COLOR.primary }}
                />
                <Text className="text-xs" style={{ color: COLOR.primary }}>
                  添加一节
                </Text>
              </View>
            </View>
            <View className="space-y-4">
              {form.sections.map((section, idx) => (
                <View key={idx} className="bg-secondary rounded-xl p-3">
                  <View className="flex items-center justify-between mb-2">
                    <Text className="text-xs font-bold" style={{ color: COLOR.primary }}>
                      第 {idx + 1} 节
                    </Text>
                    <View className="btn-press" onClick={() => removeSection(idx)}>
                      <View
                        className="i-lucide-trash-2"
                        style={{ width: '14px', height: '14px', color: '#E05252' }}
                      />
                    </View>
                  </View>
                  <View className="bg-card rounded-lg px-3 py-2 mb-2">
                    <Input
                      className="w-full text-sm"
                      placeholder="小节标题"
                      placeholderTextColor={COLOR.mutedForeground}
                      value={section.heading}
                      onInput={(e) => setSection(idx, { heading: e.detail.value })}
                    />
                  </View>
                  <View className="bg-card rounded-lg px-3 py-2">
                    <Textarea
                      className="w-full text-sm"
                      style={{ minHeight: '96px' }}
                      maxlength={2000}
                      placeholder="小节正文"
                      value={section.content}
                      onInput={(e) => setSection(idx, { content: e.detail.value })}
                    />
                  </View>
                </View>
              ))}
            </View>
          </View>

          {/* 保存动作 */}
          <View className="flex gap-3 px-1">
            <View
              className={`flex-1 py-3 rounded-2xl text-center ${saving ? 'opacity-60' : 'btn-press'}`}
              style={{
                backgroundColor: COLOR.cream,
                border: `1px solid ${COLOR.border}`,
              }}
              onClick={() => void handleSave(false)}
            >
              <Text className="text-sm font-medium" style={{ color: COLOR.foreground }}>
                {saving ? '保存中...' : '存为草稿'}
              </Text>
            </View>
            <View
              className={`flex-1 py-3 rounded-2xl text-center ${saving ? 'opacity-60' : 'btn-press'}`}
              style={{ background: GRADIENT_BUTTON }}
              onClick={() => void handleSave(true)}
            >
              <Text className="text-sm font-bold" style={{ color: COLOR.white }}>
                保存并发布
              </Text>
            </View>
          </View>
        </View>
      </View>
    );
  }

  /* ---------- 列表态 ---------- */
  return (
    <View className={`min-h-screen bg-background pb-10 theme-${themeKey}`}>
      <View className="px-4 pt-4">
        <View className="flex items-center justify-between mb-1">
          <Text className="text-xl font-bold" style={{ color: COLOR.foreground }}>
            文章管理
          </Text>
          <View
            className="px-4 py-2 rounded-full btn-press flex items-center gap-1"
            style={{ background: GRADIENT_BUTTON }}
            onClick={openNew}
          >
            <View
              className="i-lucide-plus"
              style={{ width: '14px', height: '14px', color: COLOR.white }}
            />
            <Text className="text-sm" style={{ color: COLOR.white }}>
              新建
            </Text>
          </View>
        </View>
        <Text className="text-xs block mb-4" style={{ color: COLOR.mutedForeground }}>
          仅管理员可编辑与发布；普通用户只看到已发布文章
        </Text>

        {/* 加载骨架 */}
        {loading && (
          <View className="space-y-3">
            {[1, 2, 3].map((n) => (
              <View key={n} className="card-soft p-4 animate-pulse">
                <View className="w-1/2 h-4 rounded mb-2" style={{ backgroundColor: COLOR.cream }} />
                <View className="w-1/4 h-3 rounded" style={{ backgroundColor: COLOR.cream }} />
              </View>
            ))}
          </View>
        )}

        {/* 错误态 */}
        {!loading && error && (
          <View className="card-soft p-6 flex flex-col items-center">
            <View
              className="i-lucide-cloud-off mb-2"
              style={{ width: '32px', height: '32px', color: COLOR.mutedForeground }}
            />
            <Text className="text-sm mb-1" style={{ color: COLOR.foreground }}>
              加载失败
            </Text>
            <Text className="text-xs mb-4" style={{ color: COLOR.mutedForeground }}>
              {error}
            </Text>
            <View
              className="px-6 py-2 rounded-full btn-press"
              style={{ background: GRADIENT_BUTTON }}
              onClick={() => void load()}
            >
              <Text className="text-sm" style={{ color: COLOR.white }}>
                重试
              </Text>
            </View>
          </View>
        )}

        {/* 空态 */}
        {!loading && !error && articles.length === 0 && (
          <View className="card-soft p-6 flex flex-col items-center">
            <View
              className="i-lucide-newspaper mb-2"
              style={{ width: '32px', height: '32px', color: COLOR.mutedForeground }}
            />
            <Text className="text-sm" style={{ color: COLOR.mutedForeground }}>
              暂无文章，点右上角新建
            </Text>
          </View>
        )}

        {/* 列表 */}
        {!loading && !error && articles.length > 0 && (
          <View className="space-y-3">
            {articles.map((a) => {
              const status = articleStatus(a);
              return (
                <View key={a.id} className="card-soft p-4">
                  <View className="flex items-start gap-3">
                    <View
                      className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: COLOR.primarySoft }}
                    >
                      <View
                        className={a.icon || 'i-lucide-sparkles'}
                        style={{ width: '18px', height: '18px', color: COLOR.primary }}
                      />
                    </View>
                    <View className="flex-1 min-w-0">
                      <View className="flex items-center gap-2">
                        <Text
                          className="text-sm font-bold truncate"
                          style={{ color: COLOR.foreground }}
                        >
                          {a.title}
                        </Text>
                        <View
                          className="px-2 py-1 rounded-md flex-shrink-0"
                          style={{ backgroundColor: status.bg }}
                        >
                          <Text className="text-xs" style={{ color: status.color }}>
                            {status.label}
                          </Text>
                        </View>
                      </View>
                      <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
                        {a.category} · 排序 {a.sort}
                        {a.publish_at && !a.is_published
                          ? ` · 定时 ${new Date(a.publish_at).getMonth() + 1}月${new Date(a.publish_at).getDate()}日 ${new Date(a.publish_at).getHours()}:${String(new Date(a.publish_at).getMinutes()).padStart(2, '0')}`
                          : ''}
                      </Text>
                    </View>
                  </View>
                  <View className="flex gap-2 mt-3">
                    <View
                      className="flex-1 py-2 rounded-xl text-center btn-press"
                      style={{ backgroundColor: COLOR.cream }}
                      onClick={() => openEdit(a)}
                    >
                      <Text className="text-xs" style={{ color: COLOR.foreground }}>
                        编辑
                      </Text>
                    </View>
                    <View
                      className="flex-1 py-2 rounded-xl text-center btn-press"
                      style={{
                        backgroundColor: a.is_published ? '#F8F0E7' : '#EAF5F0',
                      }}
                      onClick={() => void togglePublish(a)}
                    >
                      <Text
                        className="text-xs"
                        style={{ color: a.is_published ? '#D9925E' : '#3E9E75' }}
                      >
                        {a.is_published ? '下架' : '发布'}
                      </Text>
                    </View>
                    <View
                      className="flex-1 py-2 rounded-xl text-center btn-press"
                      style={{ backgroundColor: '#FDEDED' }}
                      onClick={() => void handleDelete(a)}
                    >
                      <Text className="text-xs" style={{ color: '#E05252' }}>
                        删除
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}
