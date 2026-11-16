# 文件存储

> **强制：** 业务前端的普通上传、下载、删除和 URL 获取必须使用平台生成的 `supabase.storage`。禁止裸 `fetch` / `axios` / `Taro.request` 请求 `/storage/v1`；始终禁止重新 `createClient()`。

## 创建存储桶

通过 SQL 迁移创建存储桶：

```sql
INSERT INTO storage.buckets (id, name, public)
VALUES (gen_random_uuid(), 'avatars', true);
```

## Bucket ID 获取与使用

创建 bucket 后，或排查存量桶时，通过当前项目环境的只读查询取得实际 ID：

```bash
meoo-cli cloud query --sql "SELECT id, name, public FROM storage.buckets WHERE name = 'avatars'"
```

```typescript
const BUCKET_ID = '<上方查询返回的 storage.buckets.id>';
```

上传、下载、删除、签名和 `getPublicUrl()` 中的桶标识均使用 `storage.buckets.id`；平台实例通常使用 UUID，不能把显示名称 `name` 当作 ID。只有查询确认二者相同，名称字符串才恰好可用。上传和访问 URL 必须使用同一 ID；不同环境分别核对，不复制另一个实例的 ID。

前端运行时不能用 `supabase.from('storage.buckets')` 查系统表，也不能为了修复报错重建已有桶或改写生成 Client。Web 上传 service 的 `bucket` 参数同样传实际 ID。

默认 `upsert:false`；仅业务明确需要覆盖且具备对应 SELECT/UPDATE 策略时才开启。上传故障先读 [分层排查](troubleshooting.md#上传故障先确认请求阶段)，不要把所有 400 归因为上传体格式。

## 关键上传方法






**统一使用 taro-project 模板自带的 `@/lib/upload`**（`selectMediaFiles` / `selectMessageFile` / `uploadToSupabase`）在前端直接上传，业务代码禁止绕过 helper 自行请求 `/storage/v1`。

- **支付宝支持边界**：支持图片／单视频 helper 上传、`list()`、`createSignedUrl()` 及同桶 `remove(paths)` 批量删除。删除由受管适配与 Meoo 网关转换请求方法并保留正文；业务页仍直接使用官方 SDK。不要生成 `update()`（PUT）、`exists()`（HEAD）或 `download()`（Blob 响应），这些尚未接入；不得另建客户端、临时云函数或用假成功绕过。微信/H5 的已有文件能力保留。

- 选图：`selectMediaFiles({ mediaType: ['image'] })`；选视频：`selectMediaFiles({ mediaType: ['video'], maxDuration: 60 })`。支付宝使用集中原生适配，一次最多一个视频，图片／视频入口分开，不调用混选 API。按文件内容识别图片或 MP4/MOV 容器与真实字节数，不根据 `.image/.video` 后缀猜类型；不保证任意视频编码可播放。取消返回空数组，保留原选择；权限／读取／格式错误会抛出，页面捕获并反馈。
- 选文档：`selectMessageFile` 仅用于微信/H5；支付宝通用附件选择后置，不调用微信聊天选文件 API。
- 上传：`uploadToSupabase(file, { bucketId, userId })`，`bucketId` 必须是 `storage.buckets.id`；传完整选择结果，不能只传路径。支付宝沿用官方 SDK 二进制上传，与现有微信模板的上传方式对齐，本期不提供 multipart 选项或原生 `uploadFile` 链路。检查 `success/error`；私有桶按实际 RLS 传 `userId`，用签名 URL 及 Image/Video 展示，下例仅适用于公共桶。核对实际桶类型／大小约束，不能将既有图片桶当成支持视频。真机上传及回读须实际验收。
- 删除：`const { data, error } = await supabase.storage.from(bucketId).remove(paths)`，每项是完整对象路径。仅提交当前用户有权限的目标，检查错误和实际返回的删除对象，再刷新列表；空数组不等于全部删除成功。保留确认、防重与会话切换隔离，不只删除本地状态。该能力需要网关部署 Storage DELETE 转换；部署、真机上传／播放和批量删除均需实际验收。
- **删除回执字段不能猜测**：当前 SDK 的 `remove()` 成功返回 `FileObject[]`，用每项 `name` 与请求的桶内完整路径匹配；不要读上传接口的 `fullPath`，不要把 `bucket_id` 拼到 `name` 前，不支持自行猜出的字符串数组或 `name/path/fullPath` 回退链。`bucket_id` 是可缺失的废弃字段，不能参与成功判定。返回体不是数组、对象缺少字符串 `name` 时应报协议错误；合法空数组保留“未确认删除”的失败状态。依据（docs-verified）：[remove 文档](https://supabase.com/docs/reference/javascript/storage-from-remove)、[SDK 2.105.4 FileObject](https://github.com/supabase/supabase-js/blob/v2.105.4/packages/core/storage-js/src/lib/types.ts#L77-L105)。真实网关回执仍须实际验证。

```typescript
import { selectMediaFiles, uploadToSupabase } from '@/lib/upload';
import { supabase } from '@/supabase/client';
import Taro from '@tarojs/taro';

const files = await selectMediaFiles({ count: 1, mediaType: ['image'] });
if (files.length === 0) return;

const bucketId = '<查询 storage.buckets.id 得到的值>';
const result = await uploadToSupabase(files[0], { bucketId });
if (!result.success) {
  Taro.showToast({ title: result.error || '上传失败', icon: 'none' });
  return;
}
const { data: { publicUrl } } = supabase.storage.from(bucketId).getPublicUrl(result.data.path);
```


## 存储 RLS 策略

以下示例按名称查询当前环境的实际 ID；需先允许对应角色读取该桶的元数据。公开桶不会自动允许上传，按业务身份选择匿名或登录上传策略，不盲目重跑到已有环境。

```sql
CREATE POLICY clients_select_avatars_bucket ON storage.buckets
FOR SELECT TO anon, authenticated
USING (name = 'avatars');

CREATE POLICY anon_select_avatars ON storage.objects
FOR SELECT TO anon, authenticated
USING (bucket_id = (SELECT id FROM storage.buckets WHERE name = 'avatars'));

-- 无登录上传场景使用此策略
CREATE POLICY anon_insert_avatars ON storage.objects
FOR INSERT TO anon
WITH CHECK (bucket_id = (SELECT id FROM storage.buckets WHERE name = 'avatars'));

-- 需要登录上传时使用此策略；仅两种身份都需要上传才同时创建
CREATE POLICY users_insert_avatars ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = (SELECT id FROM storage.buckets WHERE name = 'avatars'));
```

## Edge Functions 存储限制



**对小程序同样适用**：所有上传必须在前端调用 `uploadToSupabase`（参见「关键上传方法」），在 Edge Function 中执行存储上传不被允许。


## 存储模式限制

不要在 `storage` 模式中执行以下操作：
- 创建自定义表或函数
- 删除现有表或函数
- 在现有存储表上创建索引
- 对 `storage.migrations` 执行破坏性操作

管理文件访问请在 `public` 模式中创建辅助函数。
