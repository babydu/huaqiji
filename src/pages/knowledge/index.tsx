import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { useTheme } from '@/store/theme-store';
import { useCycleStore } from '@/store/cycle-store';
import { listArticles } from '@/api/articles';
import type { Article } from '@/api/articles';
import { getDayInfo, toDateStr } from '@/lib/cycle-utils';

const CATEGORIES = ['全部', '经期保健', '排卵知识', '情绪管理', '饮食健康'];

/** 周期阶段 → 个性化知识推荐（按当前阶段推送对应文章） */
const PHASE_RECOMMEND: Partial<Record<string, { category: string; note: string; icon: string }>> = {
  period: { category: '经期保健', note: '经期可看的护理知识', icon: 'i-lucide-heart' },
  follicular: { category: '排卵知识', note: '卵泡期，了解身体变化', icon: 'i-lucide-sprout' },
  ovulation: { category: '排卵知识', note: '排卵期，读懂身体信号', icon: 'i-lucide-sparkles' },
  luteal: { category: '情绪管理', note: '黄体期，照顾好情绪', icon: 'i-lucide-moon' },
};

export default function KnowledgePage() {
  const { COLOR, GRADIENT_BUTTON, SHADOW_SOFT, themeKey } = useTheme();
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState('全部');

  const cycles = useCycleStore((s) => s.items);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      setArticles(await listArticles());
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败，请重试');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  // 当前周期阶段（数据就绪才计算，未记录阶段时不出推荐）
  const phase = useMemo(() => {
    if (cycles.length === 0) return null;
    const cycleData = cycles.map((c) => ({ start_date: c.start_date, end_date: c.end_date }));
    const avg = useCycleStore.getState().getAverageCycleLength();
    return getDayInfo(toDateStr(new Date()), {
      cycles: cycleData,
      avgCycleLength: avg,
      avgPeriodLength: 5,
    }).phase;
  }, [cycles]);

  const recConf = phase ? PHASE_RECOMMEND[phase] : undefined;

  /* 推荐条：同分类按 sort+发布时间取最新；分类为空回退相邻阶段；按天轮换（当日固定） */
  const recArticle = useMemo(() => {
    if (!recConf) return undefined;
    const chain: string[] = [recConf.category];
    if (phase === 'follicular' || phase === 'ovulation') chain.push('经期保健');
    if (phase === 'luteal') chain.push('情绪管理', '饮食健康');
    if (phase === 'period') chain.push('饮食健康');
    const byNew = [...articles].sort(
      (a, b) =>
        a.sort - b.sort ||
        String(b.published_at ?? b.created_at ?? '').localeCompare(
          String(a.published_at ?? a.created_at ?? ''),
        ),
    );
    // 使用本地时区日期，避免东八区用户在早上 8 点看到文章轮换
    const dayIdx = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
    for (const cat of chain) {
      const pool = byNew.filter((a) => a.category === cat);
      if (pool.length === 0) continue;
      return pool[dayIdx % pool.length];
    }
    return undefined;
  }, [recConf, articles, phase]);

  const CATEGORY_STYLE: Record<string, { bg: string; color: string }> = {
    经期保健: { bg: COLOR.primarySoft, color: COLOR.primary },
    排卵知识: { bg: '#EDF3FC', color: '#6E9FD8' },
    情绪管理: { bg: '#EFE8FA', color: '#9B85D9' },
    饮食健康: { bg: '#EAF5F0', color: '#5FB899' },
  };

  const filtered =
    activeCategory === '全部'
      ? articles
      : articles.filter((a) => a.category === activeCategory);

  return (
    <View className={`min-h-screen page-gradient-head pb-6 theme-${themeKey}`}>
      {/* 轻头部 */}
      <View className="px-5 pt-5 pb-3">
        <Text className="text-xl font-bold block" style={{ color: COLOR.foreground }}>
          知识科普
        </Text>
        <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
          了解你的身体，好好爱自己
        </Text>
      </View>

      <View className="px-4 pt-1">
        {/* 阶段推荐条：按当前周期阶段推送对应文章 */}
        {recConf && recArticle && (
          <View
            className="card-soft px-4 py-3 mb-4 flex items-center gap-3 btn-press"
            onClick={() => Taro.navigateTo({ url: `/pages/knowledge-detail/index?id=${recArticle.id}` })}
            style={{ borderColor: COLOR.primarySoft }}
          >
            <View
              className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: COLOR.primarySoft }}
            >
              <View
                className={recConf.icon}
                style={{ width: '16px', height: '16px', color: COLOR.primary }}
              />
            </View>
            <View className="flex-1 min-w-0">
              <Text className="text-xs font-medium block" style={{ color: COLOR.primary }}>
                为你推荐 · {recConf.note}
              </Text>
              <Text
                className="text-sm font-bold block mt-1 truncate"
                style={{ color: COLOR.foreground }}
              >
                {recArticle.title}
              </Text>
            </View>
            <View
              className="i-lucide-chevron-right flex-shrink-0"
              style={{ width: '16px', height: '16px', color: COLOR.mutedForeground }}
            />
          </View>
        )}

        {/* 分类胶囊 */}
        <ScrollView scrollX className="mb-4 whitespace-nowrap">
          <View className="flex gap-2 pb-2">
            {CATEGORIES.map((cat) => {
              const active = activeCategory === cat;
              return (
                <View
                  key={cat}
                  className="px-4 py-2 rounded-full btn-press"
                  style={{
                    background: active ? GRADIENT_BUTTON : COLOR.white,
                    boxShadow: active ? SHADOW_SOFT : 'none',
                    border: active ? 'none' : `1px solid ${COLOR.border}`,
                  }}
                  onClick={() => setActiveCategory(cat)}
                >
                  <Text
                    className="text-sm"
                    style={{
                      color: active ? COLOR.white : COLOR.foreground,
                      fontWeight: active ? 'bold' : 'normal',
                    }}
                  >
                    {cat}
                  </Text>
                </View>
              );
            })}
          </View>
        </ScrollView>

        {/* 加载骨架 */}
        {loading && (
          <View className="space-y-3">
            {[1, 2, 3].map((n) => (
              <View key={n} className="card-soft p-4 flex gap-3 animate-pulse">
                <View
                  className="w-11 h-11 rounded-xl flex-shrink-0"
                  style={{ backgroundColor: COLOR.cream }}
                />
                <View className="flex-1">
                  <View className="w-2/3 h-4 rounded mb-2" style={{ backgroundColor: COLOR.cream }} />
                  <View className="w-full h-3 rounded" style={{ backgroundColor: COLOR.cream }} />
                </View>
              </View>
            ))}
          </View>
        )}

        {/* 错误态：加载失败可重试，不再静默 */}
        {!loading && error && (
          <View className="card-soft p-6 flex flex-col items-center">
            <View
              className="i-lucide-cloud-off w-8 h-8 mb-2"
              style={{ width: '32px', height: '32px', color: COLOR.mutedForeground }}
            />
            <Text className="text-sm mb-1" style={{ color: COLOR.foreground }}>
              文章加载失败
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
        {!loading && !error && filtered.length === 0 && (
          <View className="card-soft p-6 flex flex-col items-center">
            <View
              className="i-lucide-book-open"
              style={{ width: '32px', height: '32px', color: COLOR.mutedForeground }}
            />
            <Text className="text-sm mt-2" style={{ color: COLOR.mutedForeground }}>
              {activeCategory === '全部' ? '暂无文章，敬请期待' : '该分类下暂无文章'}
            </Text>
          </View>
        )}

        {/* 文章列表 */}
        {!loading && !error && filtered.length > 0 && (
          <View className="space-y-3">
            {filtered.map((article) => {
              const style = CATEGORY_STYLE[article.category] || CATEGORY_STYLE.经期保健;
              return (
                <View
                  key={article.id}
                  className="card-soft p-4 flex gap-3 btn-press"
                  onClick={() => Taro.navigateTo({ url: `/pages/knowledge-detail/index?id=${article.id}` })}
                >
                  <View
                    className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: style.bg }}
                  >
                    <View
                      className={article.icon || 'i-lucide-sparkles'}
                      style={{ width: '20px', height: '20px', color: style.color }}
                    />
                  </View>
                  <View className="flex-1 min-w-0">
                    <Text
                      className="text-sm font-bold block mb-1"
                      style={{ color: COLOR.foreground }}
                    >
                      {article.title}
                    </Text>
                    <Text
                      className="text-xs line-clamp-2"
                      style={{ color: COLOR.mutedForeground }}
                    >
                      {article.summary}
                    </Text>
                    <View className="mt-2">
                      <Text
                        className="text-xs font-medium"
                        style={{ color: style.color }}
                      >
                        {article.category}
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
