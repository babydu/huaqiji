import { View, Text } from '@tarojs/components';
import { useTheme } from '@/store/theme-store';
import { THEMES } from '@/lib/themes';
import type { ThemeKey } from '@/lib/themes';

export default function ThemePage() {
  const { themeKey, theme, setTheme, COLOR } = useTheme();

  const handleSelect = (key: ThemeKey) => {
    if (key === themeKey) return;
    setTheme(key);
  };

  return (
    <View className={`min-h-screen page-gradient-head pb-8 theme-${themeKey}`}>
      {/* 轻头部 */}
      <View className="px-5 pt-5 pb-4">
        <Text className="text-xl font-bold block" style={{ color: COLOR.foreground }}>
          主题外观
        </Text>
        <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
          点击即可全局切换，当前使用「{theme.name}」
        </Text>
      </View>

      <View className="px-4 space-y-3">
        {THEMES.map((item) => {
          const active = item.key === themeKey;
          return (
            <View
              key={item.key}
              className="card-soft p-4 flex items-center gap-4 btn-press"
              style={{
                border: active ? `2px solid ${COLOR.primary}` : '2px solid transparent',
              }}
              onClick={() => handleSelect(item.key)}
            >
              {/* 主题色卡球 */}
              <View
                className="rounded-full flex-shrink-0"
                style={{
                  width: '52px',
                  height: '52px',
                  background: item.swatch,
                  boxShadow: item.shadow.soft,
                }}
              />
              <View className="flex-1">
                <View className="flex items-center gap-2">
                  <Text className="text-base font-bold" style={{ color: COLOR.foreground }}>
                    {item.name}
                  </Text>
                  {item.isDark && (
                    <View
                      className="px-2 py-1 rounded-full"
                      style={{ backgroundColor: COLOR.cream }}
                    >
                      <Text className="text-xs" style={{ color: COLOR.mutedForeground }}>
                        深色
                      </Text>
                    </View>
                  )}
                </View>
                <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
                  {item.description}
                </Text>
              </View>
              {active ? (
                <View
                  className="rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ width: '24px', height: '24px', backgroundColor: COLOR.primary }}
                >
                  <View
                    className="i-lucide-check"
                    style={{ width: '14px', height: '14px', color: COLOR.white }}
                  />
                </View>
              ) : (
                <View
                  className="rounded-full flex-shrink-0"
                  style={{ width: '24px', height: '24px', border: `2px solid ${COLOR.border}` }}
                />
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}
