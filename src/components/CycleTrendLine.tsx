import Taro from '@tarojs/taro';
import { View, Text } from '@tarojs/components';
import { useTheme } from '@/store/theme-store';

/**
 * 周期长度趋势折线图：纯 View/CSS 实现（绝对定位数据点 + atan2 旋转连线），
 * 规避 canvas/SVG 的小程序兼容问题；画布为固定尺寸，几何量在渲染期精确计算。
 *
 * 注意：内联几何量必须经 pxTransform 输出（H5 → px，weapp → rpx）；
 * 直接写 'Nrpx' 字面量在 H5 是非法 CSS 单位，会被整条丢弃导致图表塌陷。
 */
export interface CycleTrendLineProps {
  /** 周期长度序列（≥3，最多 12 点） */
  values: number[];
  /** X 轴标签（各周期开始日期 M/D，与 values 等长） */
  labels: string[];
  lineColor: string;
  /** 末点高亮色（缺省用 lineColor） */
  highlightColor?: string;
}

const CANVAS_W = 640;
const CANVAS_H = 240;
const PAD_X = 40;
const PAD_TOP = 40;
const PAD_BOTTOM = 10;
const PLOT_W = CANVAS_W - PAD_X * 2;
const PLOT_H = CANVAS_H - PAD_TOP - PAD_BOTTOM;

/** 内联几何统一走 pxTransform（rpx 字面量在 H5 端无效） */
const rpx = (n: number) => Taro.pxTransform(n);

export default function CycleTrendLine({ values, labels, lineColor, highlightColor }: CycleTrendLineProps) {
  const { COLOR } = useTheme();
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const n = values.length;
  const stepX = n > 1 ? PLOT_W / (n - 1) : 0;

  const points = values.map((v, i) => ({
    x: PAD_X + i * stepX,
    y: PAD_TOP + (1 - (v - min) / range) * PLOT_H,
    value: v,
  }));

  const segments = points.slice(0, -1).map((p, i) => {
    const q = points[i + 1];
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    return {
      key: i,
      len: Math.round(Math.sqrt(dx * dx + dy * dy) * 10) / 10,
      angle: Math.round(((Math.atan2(dy, dx) * 180) / Math.PI) * 10) / 10,
      left: Math.round(p.x),
      top: Math.round(p.y),
    };
  });

  const showAllLabels = n <= 8;

  return (
    <View>
      <View style={{ position: 'relative', width: rpx(CANVAS_W), height: rpx(CANVAS_H), margin: '0 auto' }}>
        {segments.map((s) => (
          <View
            key={`line-${s.key}`}
            style={{
              position: 'absolute',
              left: rpx(s.left),
              top: rpx(s.top),
              width: rpx(s.len),
              height: rpx(3),
              backgroundColor: lineColor,
              transform: `rotate(${s.angle}deg)`,
              transformOrigin: '0 50%',
            }}
          />
        ))}
        {points.map((p, i) => {
          const isLast = i === n - 1;
          const dotColor = isLast && highlightColor ? highlightColor : lineColor;
          return (
            <View key={`dot-${i}-${p.x}`}>
              <Text
                style={{
                  position: 'absolute',
                  left: rpx(Math.round(p.x)),
                  top: rpx(Math.round(p.y) - 34),
                  transform: 'translateX(-50%)',
                  fontSize: '11px',
                  fontWeight: '700',
                  color: dotColor,
                }}
              >
                {p.value}
              </Text>
              {/* 双层实心圆代替 border 描边（零 border 兼容风险） */}
              <View
                style={{
                  position: 'absolute',
                  left: rpx(Math.round(p.x) - 8),
                  top: rpx(Math.round(p.y) - 8),
                  width: rpx(16),
                  height: rpx(16),
                  borderRadius: '50%',
                  backgroundColor: COLOR.background,
                }}
              >
                <View
                  style={{
                    width: rpx(10),
                    height: rpx(10),
                    borderRadius: '50%',
                    backgroundColor: dotColor,
                    margin: rpx(3),
                  }}
                />
              </View>
            </View>
          );
        })}
      </View>
      <View
        className="flex justify-between"
        style={{ width: rpx(CANVAS_W), margin: `${rpx(8)} auto 0`, padding: `0 ${rpx(PAD_X - 14)}` }}
      >
        {labels.map((lb, i) => (
          <Text
            key={lb}
            style={{
              fontSize: '10px',
              color: COLOR.mutedForeground,
              visibility: showAllLabels || i % 2 === 0 ? 'visible' : 'hidden',
            }}
          >
            {lb}
          </Text>
        ))}
      </View>
    </View>
  );
}
