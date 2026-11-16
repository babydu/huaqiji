import { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import Taro, { useRouter } from '@tarojs/taro';
import { useTheme } from '@/store/theme-store';
import { getArticle, parseArticleSections } from '@/api/articles';
import type { Article } from '@/api/articles';

export default function KnowledgeDetailPage() {
  const { GRADIENT_HERO, COLOR, themeKey } = useTheme();
  const router = useRouter();
  const id = router.params.id;
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) {
      setError('缺少文章参数');
      setLoading(false);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      setArticle(await getArticle(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败，请重试');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  // 分享给好友：标题带文章名，路径直达本篇
  Taro.useShareAppMessage(() => ({
    title: article?.title ? `${article.title} · 花期记` : '花期记 · 知识科普',
    path: id ? `/pages/knowledge-detail/index?id=${id}` : '/pages/knowledge/index',
  }));

  // 加载骨架
  if (loading) {
    return (
      <View className={`min-h-screen bg-background theme-${themeKey}`}>
        <View className="px-4 pt-4">
          <View className="rounded-3xl px-5 py-6 animate-pulse" style={{ backgroundColor: COLOR.muted }} />
        </View>
        <View className="px-4 mt-4 space-y-3">
          <View className="card-soft p-5 animate-pulse">
            <View className="w-2/3 h-4 rounded mb-3" style={{ backgroundColor: COLOR.muted }} />
            <View className="w-full h-3 rounded" style={{ backgroundColor: COLOR.muted }} />
          </View>
          <View className="card-soft p-5 animate-pulse">
            <View className="w-1/2 h-4 rounded mb-3" style={{ backgroundColor: COLOR.muted }} />
            <View className="w-full h-3 rounded" style={{ backgroundColor: COLOR.muted }} />
          </View>
        </View>
      </View>
    );
  }

  // 错误态：可重试
  if (error) {
    return (
      <View className={`min-h-screen bg-background flex items-center justify-center theme-${themeKey}`}>
        <View className="card-soft p-6 mx-6 flex flex-col items-center">
          <View
            className="i-lucide-cloud-off mb-2"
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
            style={{ background: GRADIENT_HERO }}
            onClick={() => void load()}
          >
            <Text className="text-sm" style={{ color: COLOR.white }}>
              重试
            </Text>
          </View>
        </View>
      </View>
    );
  }

  // 空态：文章不存在或未发布
  if (!article) {
    return (
      <View className={`min-h-screen bg-background flex items-center justify-center theme-${themeKey}`}>
        <View className="flex flex-col items-center">
          <View
            className="i-lucide-file-question"
            style={{ width: '32px', height: '32px', color: COLOR.mutedForeground }}
          />
          <Text className="text-sm mt-2" style={{ color: COLOR.mutedForeground }}>
            文章不存在或已下架
          </Text>
        </View>
      </View>
    );
  }

  const sections = parseArticleSections(article);

  return (
    <View className={`min-h-screen bg-background pb-6 theme-${themeKey}`}>
      <ScrollView>
        {/* 渐变标题头 */}
        <View className="px-4 pt-4">
          <View
            className="rounded-3xl px-5 py-6"
            style={{ background: GRADIENT_HERO }}
          >
            <View
              className="self-start inline-flex px-3 py-1 rounded-full mb-3"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0.22)' }}
            >
              <Text className="text-xs font-medium" style={{ color: COLOR.white }}>
                {article.category}
              </Text>
            </View>
            <Text className="text-xl font-bold block leading-7" style={{ color: COLOR.white }}>
              {article.title}
            </Text>
          </View>
        </View>

        {/* 章节卡片 */}
        <View className="px-4 mt-4">
          {sections.length === 0 && (
            <View className="card-soft p-5 mb-3">
              <Text className="text-sm" style={{ color: COLOR.mutedForeground }}>
                内容暂未更新，敬请期待
              </Text>
            </View>
          )}
          {sections.map((section, idx) => (
            <View key={idx} className="card-soft p-5 mb-3">
              <View className="flex items-center gap-2 mb-2">
                <View
                  className="w-6 h-6 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: COLOR.primarySoft }}
                >
                  <Text className="text-xs font-bold" style={{ color: COLOR.primary }}>
                    {idx + 1}
                  </Text>
                </View>
                <Text className="text-base font-bold" style={{ color: COLOR.foreground }}>
                  {section.heading}
                </Text>
              </View>
              <Text
                className="text-sm leading-6 pl-8 block"
                style={{ color: COLOR.mutedForeground }}
              >
                {section.content}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
