-- articles: 知识科普文章表 + admin 判定函数 + RLS + 8 篇种子内容迁移

CREATE TABLE public.articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  summary TEXT,
  content JSONB NOT NULL DEFAULT '[]'::jsonb,
  icon TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT false,
  publish_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- admin 判定函数（SECURITY DEFINER 防止对 profiles 的 RLS 递归）
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
  );
$$;
REVOKE ALL ON FUNCTION public.is_admin_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin_user() TO anon, authenticated;

ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;

-- 已发布文章所有人可读；管理员可读草稿
CREATE POLICY anon_select_published_articles ON public.articles FOR SELECT
  USING (is_published = true OR public.is_admin_user());
-- 写操作仅限管理员
CREATE POLICY admins_insert_articles ON public.articles FOR INSERT
  WITH CHECK (public.is_admin_user());
CREATE POLICY admins_update_articles ON public.articles FOR UPDATE
  USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());
CREATE POLICY admins_delete_articles ON public.articles FOR DELETE
  USING (public.is_admin_user());

-- 种子：迁移原硬编码的 8 篇文章（全部已发布）
INSERT INTO public.articles (title, category, summary, content, icon, sort, is_published, published_at, created_by)
VALUES
('经期卫生小贴士', '经期保健', '了解经期卫生的重要性，选择合适的卫生用品，保持清洁舒适。',
 '[{"heading":"选择合适的卫生用品","content":"根据经量选择合适的卫生巾或卫生棉条。量多时选择加长加宽型，量少时可使用护垫。建议每 2-4 小时更换一次，避免细菌滋生。"},{"heading":"保持清洁","content":"经期每天用温水清洗外阴 1-2 次，避免使用刺激性洗液。淋浴优于盆浴，减少感染风险。"},{"heading":"穿着建议","content":"选择透气性好的棉质内裤，避免过紧的裤子。经期可以适当使用安心裤，防止侧漏。"},{"heading":"注意事项","content":"使用卫生巾前注意洗手，检查保质期。如果出现瘙痒、异味等异常症状，及时就医检查。"}]'::jsonb,
 'i-lucide-sparkles', 1, true, NOW(), 'd2300e1f-d4ae-4447-b9db-9a5a4138c724'),
('如何缓解痛经', '经期保健', '痛经是常见症状，通过热敷、适度运动和饮食调整可以有效缓解。',
 '[{"heading":"热敷法","content":"在下腹部放置热水袋或暖宝宝，每次 15-20 分钟。热敷可以促进血液循环，缓解子宫痉挛。"},{"heading":"适度运动","content":"轻度运动如散步、瑜伽可以释放内啡肽，天然止痛。避免剧烈运动和倒立动作。"},{"heading":"饮食调理","content":"多喝温水，避免冷饮和咖啡因。可以适当饮用红糖姜茶，有温经散寒的效果。"},{"heading":"何时就医","content":"如果痛经严重影响日常生活，或突然加重，建议及时就医排除子宫内膜异位症等疾病。"}]'::jsonb,
 'i-lucide-heart', 2, true, NOW(), 'd2300e1f-d4ae-4447-b9db-9a5a4138c724'),
('了解你的排卵周期', '排卵知识', '排卵是受孕的关键时刻，了解排卵信号有助于掌握生育窗口。',
 '[{"heading":"什么是排卵","content":"排卵是卵巢释放成熟卵子的过程，通常发生在下次月经前 14 天左右。卵子存活 12-24 小时，是受孕的最佳时机。"},{"heading":"排卵期的计算","content":"对于 28 天周期，排卵通常在第 14 天。排卵期一般为排卵日前 5 天到后 4 天，共约 10 天。"},{"heading":"排卵信号","content":"排卵期可能出现：基础体温升高 0.3-0.5°C、宫颈黏液变得透明拉丝、性欲增强、轻微腹痛等。"},{"heading":"记录排卵","content":"通过记录基础体温和宫颈黏液变化，结合排卵试纸，可以更准确地判断排卵时间。"}]'::jsonb,
 'i-lucide-egg', 3, true, NOW(), 'd2300e1f-d4ae-4447-b9db-9a5a4138c724'),
('排卵期身体信号', '排卵知识', '基础体温升高、宫颈黏液变化等都是排卵期的常见信号。',
 '[{"heading":"基础体温变化","content":"每天早晨醒来后、起床前测量口腔温度并记录。排卵后体温会升高 0.3-0.5°C 并持续到下次月经。"},{"heading":"宫颈黏液观察","content":"排卵期宫颈黏液变得清澈、透明、有弹性，类似蛋清状。这是最利于精子存活的黏液状态。"},{"heading":"其他信号","content":"部分女性在排卵期会感到一侧下腹轻微疼痛（排卵痛），或出现少量点滴出血。"}]'::jsonb,
 'i-lucide-thermometer', 4, true, NOW(), 'd2300e1f-d4ae-4447-b9db-9a5a4138c724'),
('经前情绪波动怎么办', '情绪管理', '经前综合征(PMS)可能导致情绪波动，学会识别和应对方法。',
 '[{"heading":"认识 PMS","content":"经前综合征(PMS)影响约 75% 的女性，常见症状包括情绪波动、易怒、焦虑、乳房胀痛等。通常在月经来潮后自然缓解。"},{"heading":"自我调节","content":"保持规律作息，适当运动，减少咖啡因和酒精摄入。学会识别自己的情绪周期，提前做好心理准备。"},{"heading":"放松技巧","content":"深呼吸、冥想、渐进式肌肉放松等方法可以有效缓解焦虑。每天 10 分钟的冥想练习就能带来明显改善。"},{"heading":"寻求支持","content":"与家人朋友沟通你的感受，让他们理解这是生理原因导致的情绪变化。严重时可以考虑心理咨询。"}]'::jsonb,
 'i-lucide-brain', 5, true, NOW(), 'd2300e1f-d4ae-4447-b9db-9a5a4138c724'),
('冥想缓解经期不适', '情绪管理', '简单的冥想练习可以帮助放松身心，减轻经期焦虑和不适。',
 '[{"heading":"冥想入门","content":"找一个安静的地方，舒适地坐下或躺下。闭上眼睛，专注于呼吸，让思绪自然流动而不去评判。"},{"heading":"身体扫描法","content":"从头顶开始，逐步将注意力移动到身体各部位。感受每个部位的感觉，有意识地放松紧张的肌肉。"},{"heading":"经期冥想练习","content":"将双手放在下腹部，感受温暖。想象一股暖流在腹部循环，配合缓慢的深呼吸，每次 5-10 分钟。"}]'::jsonb,
 'i-lucide-wind', 6, true, NOW(), 'd2300e1f-d4ae-4447-b9db-9a5a4138c724'),
('经期饮食指南', '饮食健康', '经期适合吃富含铁质和蛋白质的食物，避免生冷和刺激性食物。',
 '[{"heading":"推荐食物","content":"富含铁质的红肉、动物肝脏、菠菜；富含蛋白质的鸡蛋、鱼类；富含钙质的牛奶、豆腐。"},{"heading":"避免食物","content":"生冷食物如冰淇淋、冷饮；刺激性食物如辣椒、咖啡；高盐食物可能加重水肿。"},{"heading":"饮品建议","content":"多喝温水，可以饮用红糖姜茶、玫瑰花茶。避免含咖啡因的饮料，它们可能加重焦虑和乳房胀痛。"},{"heading":"少食多餐","content":"经期血糖波动较大，建议少食多餐，保持血糖稳定。选择全谷物、坚果等低 GI 食物。"}]'::jsonb,
 'i-lucide-utensils', 7, true, NOW(), 'd2300e1f-d4ae-4447-b9db-9a5a4138c724'),
('补铁食物推荐', '饮食健康', '经期失血需要补充铁质，红肉、菠菜、黑木耳都是好选择。',
 '[{"heading":"为什么需要补铁","content":"经期每次失血约 30-50ml，会带走约 15-25mg 的铁。长期铁摄入不足可能导致缺铁性贫血。"},{"heading":"动物性铁源","content":"猪肝(22.6mg/100g)、鸡肝(12mg/100g)、牛肉(3.3mg/100g)等动物性铁源吸收率高，是补铁首选。"},{"heading":"植物性铁源","content":"菠菜(2.9mg/100g)、黑木耳(185mg/100g)、红枣(2.3mg/100g)。植物铁吸收率较低，建议搭配维生素 C 促进吸收。"},{"heading":"补铁小贴士","content":"补铁时避免同时饮用茶和咖啡，其中的单宁酸会抑制铁吸收。饭后 1 小时再饮茶为宜。"}]'::jsonb,
 'i-lucide-apple', 8, true, NOW(), 'd2300e1f-d4ae-4447-b9db-9a5a4138c724');
