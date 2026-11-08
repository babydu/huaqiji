import { useState } from 'react';
import { View, Text, ScrollView } from '@tarojs/components';
import Taro from '@tarojs/taro';

const CATEGORIES = ['全部', '经期保健', '排卵知识', '情绪管理', '饮食健康'];

interface Article {
  id: string;
  title: string;
  summary: string;
  category: string;
  icon: string;
}

const ARTICLES: Article[] = [
  { id: '1', title: '经期卫生小贴士', summary: '了解经期卫生的重要性，选择合适的卫生用品，保持清洁舒适。', category: '经期保健', icon: 'i-lucide-sparkles' },
  { id: '2', title: '如何缓解痛经', summary: '痛经是常见症状，通过热敷、适度运动和饮食调整可以有效缓解。', category: '经期保健', icon: 'i-lucide-heart' },
  { id: '3', title: '了解你的排卵周期', summary: '排卵是受孕的关键时刻，了解排卵信号有助于掌握生育窗口。', category: '排卵知识', icon: 'i-lucide-egg' },
  { id: '4', title: '排卵期身体信号', summary: '基础体温升高、宫颈黏液变化等都是排卵期的常见信号。', category: '排卵知识', icon: 'i-lucide-thermometer' },
  { id: '5', title: '经前情绪波动怎么办', summary: '经前综合征(PMS)可能导致情绪波动，学会识别和应对方法。', category: '情绪管理', icon: 'i-lucide-brain' },
  { id: '6', title: '冥想缓解经期不适', summary: '简单的冥想练习可以帮助放松身心，减轻经期焦虑和不适。', category: '情绪管理', icon: 'i-lucide-wind' },
  { id: '7', title: '经期饮食指南', summary: '经期适合吃富含铁质和蛋白质的食物，避免生冷和刺激性食物。', category: '饮食健康', icon: 'i-lucide-utensils' },
  { id: '8', title: '补铁食物推荐', summary: '经期失血需要补充铁质，红肉、菠菜、黑木耳都是好选择。', category: '饮食健康', icon: 'i-lucide-apple' },
];

export default function KnowledgePage() {
  const [activeCategory, setActiveCategory] = useState('全部');

  const filtered = activeCategory === '全部'
    ? ARTICLES
    : ARTICLES.filter(a => a.category === activeCategory);

  return (
    <View className="min-h-screen bg-background pb-6">
      <View className="px-4 pt-4">
        {/* Category tabs */}
        <ScrollView scrollX className="mb-4 whitespace-nowrap">
          <View className="flex gap-2 pb-2">
            {CATEGORIES.map(cat => (
              <View
                key={cat}
                className={`px-4 py-2 rounded-full text-sm ${activeCategory === cat ? 'bg-primary text-white' : 'bg-card text-foreground border border-border'}`}
                onClick={() => setActiveCategory(cat)}
              >
                <Text className={activeCategory === cat ? 'text-white text-sm' : 'text-foreground text-sm'}>{cat}</Text>
              </View>
            ))}
          </View>
        </ScrollView>

        {/* Article list */}
        <View className="space-y-3">
          {filtered.map(article => (
            <View
              key={article.id}
              className="bg-card rounded-xl p-4 border border-border flex gap-3"
              onClick={() => Taro.navigateTo({ url: `/pages/knowledge-detail/index?id=${article.id}` })}
            >
              <View className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                <View className={article.icon} style={{ width: '20px', height: '20px', color: '#E8726E' }} />
              </View>
              <View className="flex-1 min-w-0">
                <Text className="text-sm font-bold text-foreground block mb-1">{article.title}</Text>
                <Text className="text-xs text-muted-foreground line-clamp-2">{article.summary}</Text>
                <View className="mt-2">
                  <Text className="text-xs text-primary">{article.category}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
