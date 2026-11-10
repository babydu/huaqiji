import { useEffect, useState } from 'react';
import { View, Text, Image, Input, Button } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { useAuthStore } from '@/store/auth-store';
import { getProfile, updateProfile } from '@/api/profile';
import {
  getMimeType,
  selectMediaFiles,
  uploadToSupabase,
  type MiniProgramFileInput,
} from '@/lib/upload';
import { supabase } from '@/supabase/client';
import { useTheme } from '@/store/theme-store';

const BUCKET_ID = 'avatars';

export default function ProfileEditPage() {
  const { COLOR, GRADIENT_BUTTON, SHADOW_SOFT, themeKey } = useTheme();
  const { user, loaded: authLoaded } = useAuthStore();

  /* 微信端才支持 chooseAvatar 按钮 / nickname 键盘 */
  const isWeapp = Taro.getEnv() === Taro.ENV_TYPE.WEAPP;

  const [loading, setLoading] = useState(true);
  const [nickname, setNickname] = useState('');
  /* 展示用（可能是本地临时路径）与可入库的远程地址分开管理 */
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarRemote, setAvatarRemote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    getProfile(user.id)
      .then((profile) => {
        if (profile?.nickname) setNickname(profile.nickname);
        if (profile?.avatar_url) {
          setAvatarPreview(profile.avatar_url);
          setAvatarRemote(profile.avatar_url);
        }
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [user]);

  /* 上传头像文件并回填远程地址（preview 与 remote 同步更新） */
  const uploadAvatar = async (file: MiniProgramFileInput | File) => {
    Taro.showLoading({ title: '上传中...', mask: true });
    try {
      const result = await uploadToSupabase(file, { bucketId: BUCKET_ID });
      if (!result.success || !result.data?.path) {
        throw new Error(result.error || '头像上传失败');
      }
      const { data } = supabase.storage.from(BUCKET_ID).getPublicUrl(result.data.path);
      setAvatarPreview(data.publicUrl);
      setAvatarRemote(data.publicUrl);
      console.info('[profile-edit] avatar uploaded:', data.publicUrl);
    } catch (e) {
      console.error('[profile-edit] avatar upload failed:', e);
      Taro.showToast({ title: (e as Error).message || '头像上传失败', icon: 'none' });
    } finally {
      Taro.hideLoading();
    }
  };

  /* 微信头像：open-type=chooseAvatar 返回临时路径，包装后上传 */
  const handleWxAvatar = (e: { detail?: { avatarUrl?: string } }) => {
    const tempFilePath = e.detail?.avatarUrl;
    if (!tempFilePath) return;
    setAvatarPreview(tempFilePath);
    const rawExt = tempFilePath.split('.').pop() || '';
    const ext = /^[a-z0-9]{2,5}$/i.test(rawExt) ? rawExt.toLowerCase() : 'png';
    uploadAvatar({
      name: `avatar-${Date.now()}.${ext}`,
      type: getMimeType(ext),
      size: 0,
      tempFilePath,
    });
  };

  /* 相册 / 相机选图（H5 走原生文件选择），统一走上传 */
  const handlePickAvatar = async () => {
    const files = await selectMediaFiles({ count: 1, mediaType: ['image'] });
    if (files.length === 0) return;
    const file = files[0];
    if (Taro.getEnv() === Taro.ENV_TYPE.WEB) {
      setAvatarPreview(URL.createObjectURL(file as File));
    } else {
      setAvatarPreview((file as MiniProgramFileInput).tempFilePath);
    }
    await uploadAvatar(file);
  };

  const handleSave = async () => {
    if (saving || !user) return;
    const trimmed = nickname.trim();
    if (!trimmed && !avatarRemote) {
      Taro.showToast({ title: '先填昵称或选张头像吧', icon: 'none' });
      return;
    }
    setSaving(true);
    try {
      await updateProfile(user.id, {
        nickname: trimmed || null,
        ...(avatarRemote ? { avatar_url: avatarRemote } : {}),
      });
      console.info('[profile-edit] profile saved:', { nickname: trimmed, avatarRemote });
      Taro.showToast({ title: '已保存', icon: 'success' });
      setTimeout(() => Taro.navigateBack(), 500);
    } catch (e) {
      console.error('[profile-edit] save failed:', e);
      Taro.showToast({ title: (e as Error).message, icon: 'none' });
    } finally {
      setSaving(false);
    }
  };

  if (!authLoaded || loading) {
    return (
      <View className={`min-h-screen bg-background flex items-center justify-center theme-${themeKey}`}>
        <Text className="text-muted-foreground">加载中...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View className={`min-h-screen bg-background flex items-center justify-center theme-${themeKey}`}>
        <Text className="text-muted-foreground">请先登录</Text>
      </View>
    );
  }

  return (
    <View className={`min-h-screen page-gradient-head pb-8 theme-${themeKey}`}>
      {/* 轻头部 */}
      <View className="px-5 pt-5 pb-3">
        <Text className="text-xl font-bold block" style={{ color: COLOR.foreground }}>
          编辑资料
        </Text>
        <Text className="text-xs mt-1 block" style={{ color: COLOR.mutedForeground }}>
          换一张头像、起一个喜欢的名字
        </Text>
      </View>

      <View className="px-4 space-y-4">
        {/* 头像 */}
        <View className="card-soft p-5 flex flex-col items-center">
          <View
            className="w-20 h-20 rounded-full overflow-hidden flex items-center justify-center"
            style={{ backgroundColor: COLOR.primarySoft, border: `2px solid ${COLOR.border}` }}
          >
            {avatarPreview ? (
              <Image className="w-full h-full" src={avatarPreview} mode="aspectFill" />
            ) : (
              <View
                className="i-lucide-user-round"
                style={{ width: '34px', height: '34px', color: COLOR.primary }}
              />
            )}
          </View>
          <View className="flex gap-3 mt-4 items-center">
            {isWeapp && (
              <Button
                className="btn-plain"
                openType="chooseAvatar"
                onChooseAvatar={handleWxAvatar}
                style={{ display: 'inline-flex' }}
              >
                <View
                  className="flex items-center gap-1 px-4 py-2 rounded-full btn-press"
                  style={{ backgroundColor: COLOR.primarySoft }}
                >
                  <View
                    className="i-lucide-smile"
                    style={{ width: '14px', height: '14px', color: COLOR.primary }}
                  />
                  <Text className="text-xs font-bold" style={{ color: COLOR.primary }}>
                    用微信头像
                  </Text>
                </View>
              </Button>
            )}
            <View
              className="flex items-center gap-1 px-4 py-2 rounded-full btn-press"
              style={{ backgroundColor: COLOR.primarySoft }}
              onClick={handlePickAvatar}
            >
              <View
                className="i-lucide-image-plus"
                style={{ width: '14px', height: '14px', color: COLOR.primary }}
              />
              <Text className="text-xs font-bold" style={{ color: COLOR.primary }}>
                从相册选择
              </Text>
            </View>
          </View>
        </View>

        {/* 昵称 */}
        <View className="card-soft p-4">
          <Text className="text-sm font-bold mb-3 block" style={{ color: COLOR.foreground }}>
            昵称
          </Text>
          <View
            className="rounded-xl px-4 py-3"
            style={{ backgroundColor: COLOR.background, border: `1px solid ${COLOR.border}` }}
          >
            <Input
              className="w-full text-sm"
              style={{ color: COLOR.foreground }}
              type={isWeapp ? 'nickname' : 'text'}
              value={nickname}
              placeholder="想让大家怎么称呼你"
              placeholderClass="placeholder-muted"
              maxlength={20}
              onInput={(e) => setNickname(e.detail.value)}
            />
          </View>
          <Text className="text-xs mt-2 block" style={{ color: COLOR.mutedForeground }}>
            {isWeapp ? '可点键盘上方的「使用微信昵称」快捷填入' : '最多 20 个字'}
          </Text>
        </View>

        {/* 保存 */}
        <View
          className={`w-full py-3 rounded-2xl flex items-center justify-center btn-press ${saving ? 'opacity-60' : ''}`}
          style={{ background: GRADIENT_BUTTON, boxShadow: SHADOW_SOFT }}
          onClick={handleSave}
        >
          <Text className="text-sm font-bold" style={{ color: COLOR.white }}>
            {saving ? '保存中...' : '保存资料'}
          </Text>
        </View>
      </View>
    </View>
  );
}
