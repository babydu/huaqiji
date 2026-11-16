# 基础密码认证 SOP

只在 `auth-routing.md` 明确命中 `authImplementationSop=basic_auth`，或小程序场景直接路由到本文件时读取。本文件承接普通用户名 + 密码（包括用户明确要求将手机号仅作为用户名），以及小程序微信一键登录 + 账号密码登录。Web/H5/Expo 明确使用邮箱／手机号注册时优先走对应真实认证模式；不能仅因未提验证码而进入本文件。

不要用本文件实现邮箱验证码、短信验证码、注册验证码、登录二次校验、忘记密码、找回密码、重置密码或修改手机号。只要出现这些需求，回到 `auth-routing.md` 路由并读取 `meoo-cloud-auth` 对应子文档。

## 认证方法

### 普通账密登录（默认方式）

Web/H5/Expo 的 `basic_auth` 页面只生成“用户名 + 密码”，字段标签为“用户名”、占位符为“请输入用户名”，不生成邮箱／手机号或混合登录输入。共享动作兼容不同形状的用户名：合法邮箱直接作为 Supabase Auth 的 `email`，不加任何后缀；不含 `@` 的用户名、手机号使用 `{username}@meoo.local`。含 `@` 但格式不合法时直接报错，不能回退为虚拟邮箱。所有输入先去除首尾空白。

### 数字用户名兼容

纯数字或手机号形状的输入仍作为用户名处理，不发送短信验证码，同样生成 `{username}@meoo.local`。页面不得要求 11 位手机号，`1111` 也可通过用户名格式校验。

### 邮箱形状的用户名兼容

`basic_auth` 收到合法邮箱时直接使用该邮箱注册和密码登录，仍复用同一个基础认证动作对象。使用真实邮箱标识不等于已验证邮箱，也不自动开启验证码、邮箱确认或找回密码。需要这些能力时回到 `auth-routing.md` 命中 `auth_email_password`；注册是否需要确认须核对实际认证配置，不凭 `data.user.id` 假定已有 Session。


### 微信登录

同一份小程序代码按运行平台展示登录能力。微信分支保留「微信一键登录 + 账号密码登录」双入口；支付宝分支不得展示或调用微信登录，不为支付宝部署 `wx-mp-login`、索取 `WX_APP_ID/WX_APP_SECRET`。H5 保留模板预览行为。

支付宝分支使用模板 `signInWithAlipay` 和项目 `alipay-mp-login` 云函数，按下文「支付宝小程序登录」部署和配置；账号密码入口保留。禁止临时自建云客户端、下发私钥或把模拟／账密登录宣称为支付宝身份登录。


## 实现要点

### 1. 存储完整会话对象

```typescript
const [session, setSession] = useState<Session | null>(null);
```

### 2. 用户名认证示例

用户名输入框传原始账号。下例展示底层 SDK 调用，不依赖认证模板入口；项目已有共享认证动作时优先复用，模板未就绪时按下方“代码资产”处理。

```typescript
import { supabase } from '@/supabase/client';

// 提交前须通过下方输入校验；含 @ 不等于邮箱合法。
const account = username.trim();
const email = account.includes('@') ? account : `${account}@meoo.local`;

// 注册
await supabase.auth.signUp({
  email,
  password,
  options: { data: { username: account } },
});

// 登录：与注册复用相同的校验和标识解析规则。
await supabase.auth.signInWithPassword({ email, password });
```

内部虚拟邮箱只用于 Supabase Auth 登录，不展示给用户；不要把它写入 `profiles.email`。

- 页面直接复用 `createAuthActions('basic_auth')` 的输入解析及 [当前密码接线](../../meoo-cloud-auth/references/password-flow.md)；项目缺少共享动作时才查 `skills/meoo-cloud-auth/references/integration.md` 的“页面输入契约”。用户名校验须与共享动作一致，不能套用“仅手机号或邮箱有效”的表单校验；邮箱输入支持 ASCII 点分本地部分和域名标签，本地部分不超过 64 字符、域名标签不超过 63 字符、完整地址不超过 254 字符。多 `@`、内部空白、空域名等在发请求前拒绝。
- 校验和文案按原始输入类型区分：含 `@` 时提示“请输入正确的邮箱地址”，其他非法输入提示“请输入正确的用户名”，空输入提示“请输入用户名或邮箱”。用户名须能作为虚拟邮箱的本地部分（同上字符及长度约束）；不能把虚拟邮箱的格式问题提示成用户邮箱错误。catch 中保留本地错误 code 并调用 `resolveAuthFeedback`，不要用固定“注册失败”覆盖分类提示。
- 合法邮箱必须原样传入（去首尾空白），禁止追加 `@meoo.local` 或 `.meoo.local`，也不能删掉或替换 `@`。保留原始账号（去首尾空白）作为 `username`，注册和登录复用同一映射；不从虚拟地址反推展示账号。
- 存量项目先检查已有映射。普通用户名、手机号地址保持不变；已有自定义编码或虚拟域名邮箱账号先核对兼容方案，不能静默改变其登录地址；已有真实邮箱继续直传。此次映射修复不启用邮箱确认、短信或找回密码。
- 验收实际提交参数：普通用户名、手机号、合法邮箱、带 `+` 的邮箱，以及非法邮箱；合法邮箱不增加后缀，同一账号注册与登录地址一致，`a@b.com` 与 `a_b.com` 不碰撞。Web/Expo 均验证；模拟请求不等于线上注册成功。

### 3. 认证状态监听

```typescript
// 正确：同步状态更新 + 在 effect cleanup 里 unsubscribe
useEffect(() => {
  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    setSession(session);
    setUser(session?.user ?? null);

    // 延迟任何 Supabase 调用
    if (session?.user) {
      setTimeout(() => {
        fetchUserProfile(session.user.id);
      }, 0);
    }
  });
  return () => subscription.unsubscribe();
}, []);

// 错误：会导致死锁
supabase.auth.onAuthStateChange(async (event, session) => {
  const profile = await supabase.from('profiles').select(); // 死锁
});
```

## 用户数据表设计





### 用户配置文件表

小程序场景的 `profiles` 同时承接「账号密码登录」和「微信登录」两种来源：`username` 由账密注册写入，`openid`/`unionid` 由微信登录写入。

```sql
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  openid TEXT UNIQUE,
  unionid TEXT UNIQUE,
  nickname TEXT,
  avatar_url TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY users_select_own_profile ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY users_update_own_profile ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
```

### 自动创建配置文件触发器

```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.raw_user_meta_data ->> 'provider' = 'wechat_miniprogram' THEN
    INSERT INTO public.profiles (id, openid, unionid)
    VALUES (NEW.id, NEW.raw_user_meta_data ->> 'openid', NEW.raw_user_meta_data ->> 'unionid')
    ON CONFLICT (id) DO NOTHING;
  ELSE
    INSERT INTO public.profiles (id, username)
    VALUES (NEW.id, NEW.raw_user_meta_data ->> 'username')
    ON CONFLICT (id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

不要忘记 `SECURITY DEFINER`。


## 创建和验证测试用户

- 仅在网页应用（Web/H5）或 App（Expo）已开启 Meoo Cloud 注册登录服务，且用户明确要求创建账号时，使用 `meoo-cli cloud create-test-user` 完成密码设置及指定的角色/profile 初始化，随后直接交付账号密码，默认不做登录验证。小程序、未开启注登服务或仅有静态/Mock 登录页的项目不得调用；云服务已开通不等于注登服务已开启。Web/H5/Expo 的完整创建说明见 `skills/meoo-cloud-auth/references/test-accounts.md`。
- 自动化测试、接口验证或回归测试不得调用 `meoo-cli cloud create-test-user` 创建账号。使用已有可用身份或对应测试工具的托管身份能力；缺少身份时说明阻塞。测试真实注册流程时按用户明确授权使用应用现有注册页或 `supabase.auth.signUp()`，后台没有注册入口时不为测试新增公开注册页。
- 禁止通过 SQL `INSERT`、`UPDATE` 或 `DELETE auth.users`，禁止自行生成、复制或修改 `encrypted_password`。直接操作 Auth 系统表会造成密码哈希、实例字段、Token 字段和 `profiles` 触发器状态不一致。
- 只有用户明确提供或授权创建隔离、可丢弃的非生产测试账号时才能执行真实注册或受控创建；不得猜测固定账号、密码或验证码。
- 用户明确要求登录验证或执行认证测试时，使用已有可用测试身份依次验证：`signInWithPassword` 成功、`getSession()` 与 `getUser()` 指向同一用户、`profiles.id` 与 Auth user id 对齐；涉及角色时继续验证 `user_roles`。
- 缺少可用测试身份或验证码时，外围验证可以继续，但最终认证结果必须标记为 `BLOCKED`，不得声称登录已完成。

## 代码资产

实现或修复 Web/Expo 基础认证时加载唯一入口 `meoo-cloud-auth`。已有公共入口及回执直接按合同与当前流程示例接线，不递归读取内部实现；入口或契约缺失、复杂迁移或实际接入故障时才补读 `skills/meoo-cloud-auth/references/integration.md`。项目公共入口已就绪时复用 `createAuthActions('basic_auth')`；入口缺失先检查已有等价实现及模板注入进度，不导入不存在的文件。确认无等价实现且模板复制未在进行后，才参考模板和上述 SDK 示例补齐必要共享动作。不要同时实例化邮箱或短信模式，不创建第二套 Auth store 或 Supabase Client。


---

## 支付宝小程序登录

项目凭据方案已确认：商家配置本项目凭据，项目云函数直接向支付宝换码，随后复用 Supabase 会话。普通公钥模式，不使用 Meoo 服务商私钥或平台统一代换码；不新增身份映射表。

模板预置：
- `functions/alipay-mp-login/index.ts`：使用 Deno 支持的标准 `node:crypto` 和 `fetch`，按支付宝官方 v3 协议签名和验签；支付宝 Node SDK 的 HTTP 依赖不能在当前 Deno 验证环境加载，不得直接替换。按服务端 `ALIPAY_ID_TYPE` 读取指定身份字段，再以渠道／AppID／模式／标识值派生内部账号。
- `src/supabase/alipay-mp-login.ts`：`alipayMpLogin()`；通过 Taro 4.2 的 `login` 适配取得 `auth_base` 授权码，调用项目登录函数，再用受管客户端 `verifyOtp` 建立会话。
- `src/api/auth.ts`、`src/store/auth-store.ts` 已有 `signInWithAlipay`，共享原会话订阅、持久化、自动刷新、退出和登录回跳。
- `src/pages/login/index.tsx` 按运行平台展示支付宝／微信入口，账号密码入口保留。

实施顺序：
1. 保留同一份源码的微信/H5 分支；存量工程缺少这些文件时先按当前模板补齐 helper、API、store 与登录页面，不只加按钮或能力标记。
2. 使用 `meoo-cli cloud deploy-function -n alipay-mp-login -j false` 部署项目函数（首次登录没有用户 token）。部署失败必须报告，不能把代码存在视为可登录。
3. 注册 `pages/login/index`，在用户明确点击登录后调用 `signInWithAlipay`；不得在首屏或 app 初始化自动取码。
4. 引导用户在「云服务 → 注册登录 → 支付宝登录」配置以下字段；保存后沿用现有 AI 部署流程使函数配置生效。签名材料只保存于项目服务端，不写入客户端、仓库、提示词或对话。
5. 验证首次／重复登录、不同用户、错误授权码、错误 AppID／密钥、标识模式不匹配、会话恢复／退出及页面回跳。真实平台换码与真机验证分别留证，不能用 mock 或账密登录代替。

| 环境变量 | 配置含义 |
| --- | --- |
| `ALIPAY_APP_ID` | 取码小程序自己的 AppID |
| `ALIPAY_PRIVATE_KEY` | 与平台上应用公钥匹配的应用私钥；无 PEM 头按 PKCS8，PKCS1 必须保留完整 PEM 头尾 |
| `ALIPAY_PUBLIC_KEY` | 支付宝公钥，用于验签；不是商家的应用公钥 |
| `ALIPAY_ID_TYPE` | 明确选择 `open_id` 或 `user_id`，必须匹配支付宝开放平台配置 |

云函数只信任换码并验签后的用户标识；不接受前端传入的身份、AppID 或签名材料。不做 `user_id || open_id` 猜测。内部邮箱不对用户展示；用户资料无昵称时可显示“支付宝用户”。不把支付宝标识写入微信 openid/unionid 字段，不强制增加 profiles 字段或表。不自动合并微信／支付宝账号；修改 AppID 或标识模式会改变账号归属，历史迁移另行设计。

外部合同（docs-verified）：[支付宝官方 SDK](https://github.com/alipay/alipay-sdk-nodejs-all)、[换码接口](https://github.com/alipay/alipay-sdk-java-all/blob/master/v3/docs/AlipaySystemOauthApi.md)、[Taro 4.2 取码适配](https://github.com/NervJS/taro/blob/v4.2.0/packages/taro-platform-alipay/src/apis.ts)。真实商家换码与真机状态由实际验收决定，不能仅凭本节或构建通过宣布完成。

## 微信小程序登录

本节只适用于微信运行分支；不能仅因 `createMode=miniprogram` 就把它用于支付宝。微信登录按钮和取码调用都必须有明确的微信平台判断，支付宝端不展示微信入口或微信密钥配置提示。不得将支付宝身份写入微信 `openid/unionid` 字段，也不得为跨端支持擅自新增身份映射表或改动既有表。

### 实现流程

模板预置：

- `functions/wx-mp-login/index.ts` + `src/supabase/wx-mp-login.ts`（封装好的 `wxMpLogin()` / `WxMpConfigMissingError`）
- `src/api/auth.ts`、`src/store/auth-store.ts`（含 `signInWithWeapp` / `signInWithUsername` / `signUpWithUsername` 等 action，用户名内部自动包 `{username}@meoo.local`）
- `src/pages/login/index.tsx`：微信一键登录 + 账号密码 + 注册切换的双入口登录页

按顺序：

1. 部署云函数（必须 `-j false`，登录前没 token）：
   ```bash
   meoo-cli cloud deploy-function -n wx-mp-login -j false
   ```
2. 建 `profiles` 表。
3. 启用模板登录链路：`src/app.config.ts` 加 `pages/login/index`。`auth-store` 模块加载即自动订阅 supabase，无需在 `app.tsx` 触发 init。登录页文案、布局可改，鉴权骨架不要重写。
4. 总结提醒：消息末尾单独成段提醒用户去「云服务 → 登录认证 → 微信登录」配密钥。

### 环境变量（用户手动到「云服务 → 登录认证 → 微信登录」配）

| 变量 | 来源 |
|---|---|
| `WX_APP_ID` | 微信小程序后台 |
| `WX_APP_SECRET` | 微信小程序后台 |

### 登录 UI

「我的」Tab + 模板 `pages/login/index` 两个页面。登录入口收口在「我的」，不要散落在首页。「我的」Tab 未登录展示登录入口（`redirectToLogin`），已登录展示头像、昵称、登出。

展示用户身份：昵称兜底 `nickname || username || '微信用户'`，头像为空给本地兜底图。禁止展示 `email`（`{username}@meoo.local/wx.local` 占位符）和 `openid` / `user.id`（内部标识）。

### 完善头像昵称（可选，默认不用实现）

如果要求获取头像昵称，必须遵守 `Taro.getUserProfile()` 的两条硬性平台规则：

1. 必须由用户主动触发：只能在 button/view 等用户事件的同步回调里直接调用。禁止在 `useLoad` / `useDidShow` / `useEffect` / 异步 callback / `setTimeout` 里自动调用。
2. 每次调用都需要用户明确授权：不要紧跟登录流程静默触发。正确做法是在「我的」页面挂一个独立的「完善头像昵称」按钮。

```typescript
import { useAuthStore } from '@/store/auth-store';
import * as profileApi from '@/api/profile';

async function handleSetProfile() {
  const { userInfo } = await Taro.getUserProfile({ desc: '用于完善个人资料' });
  const { user } = useAuthStore.getState();
  if (!user) return;
  try {
    await profileApi.updateProfile(user.id, {
      nickname: userInfo.nickName,
      avatar_url: userInfo.avatarUrl,
    });
    Taro.showToast({ title: '已更新', icon: 'success' });
  } catch (e) {
    Taro.showToast({ title: (e as Error).message, icon: 'none' });
  }
}
```

### 总结里必须出现的提醒文案

实现完微信登录后，回复用户的最终总结的末尾必须单独成段，原文：

> **下一步你要手动做一件事**：到「云服务 → 登录认证 → 微信登录」配置 `WX_APP_ID` 和 `WX_APP_SECRET`。


