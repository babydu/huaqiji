import type { CSSProperties, ReactNode } from 'react';
import { View } from '@tarojs/components';

interface ProgressRingProps {
  /** 外径（px） */
  size: number;
  /** 环厚（px） */
  thickness: number;
  /** 进度 0 - 1 */
  progress: number;
  /** 轨道色 */
  trackColor: string;
  /** 进度色 */
  progressColor: string;
  /** 中置内容 */
  children?: ReactNode;
}

/**
 * 双半环旋转进度环（纯 View/CSS 实现，小程序兼容，规避 Canvas/SVG/conic-gradient）。
 * 右半环负责 0-50%，左半环负责 50-100%，各自在半区裁切容器内旋转。
 */
export function ProgressRing({
  size,
  thickness,
  progress,
  trackColor,
  progressColor,
  children,
}: ProgressRingProps) {
  const half = size / 2;
  const p = Math.max(0, Math.min(1, progress));
  const angleRight = p <= 0.5 ? p * 360 - 135 : 45;
  const angleLeft = p * 360 - 315;

  const ringLayer = (rotate: number): CSSProperties => ({
    width: size,
    height: size,
    borderRadius: '50%',
    border: `${thickness}px solid transparent`,
    borderTopColor: progressColor,
    borderRightColor: progressColor,
    borderBottomColor: progressColor,
    borderLeftColor: progressColor,
    transform: `rotate(${rotate}deg)`,
    boxSizing: 'border-box',
  });

  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      {/* 底环 */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: size,
          height: size,
          borderRadius: '50%',
          border: `${thickness}px solid ${trackColor}`,
          boxSizing: 'border-box',
        }}
      />
      {/* 右半进度（0-50%） */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          width: half,
          height: size,
          overflow: 'hidden',
        }}
      >
        <View style={ringLayer(angleRight)} />
      </View>
      {/* 左半进度（50-100%） */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: half,
          height: size,
          overflow: 'hidden',
        }}
      >
        {p > 0.5 && <View style={ringLayer(angleLeft)} />}
      </View>
      {/* 中置内容 */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: size,
          height: size,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {children}
      </View>
    </View>
  );
}
