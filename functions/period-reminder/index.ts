import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

/**
 * period-reminder：每日定时检查「预测经期临近且未开始」的用户并下发提醒。
 *
 * - 由定时任务调用（EDGE_FUNCTION），也可带 Authorization 手动触发；
 *   外部匿名调用被 verify-jwt 拦截。
 * - 服务端用简化版日历法预测（与前端 cycle-utils 同口径）：
 *   相邻经期开始日差值在 20-45 天窗口内取平均，从最近周期滚动预测未来开始日。
 * - 预测开始日在今天起 0-3 天内、且未在经期中、当日未提醒过的用户视为候选。
 * - 微信订阅消息凭据（WX_APPID / WX_APP_SECRET / REMINDER_TEMPLATE_ID）未配置时
 *   降级为只做预测统计（不推送），并在响应与日志中说明，便于上线前配置。
 */

const functionName = 'period-reminder';
const WX_TOKEN_URL = 'https://api.weixin.qq.com/cgi-bin/token';
const WX_SEND_URL = 'https://api.weixin.qq.com/cgi-bin/message/subscribe/send';
/** 经期临近窗口（天）：预测开始日距今 0-3 天视为「临近」 */
const REMIND_WINDOW_DAYS = 3;

interface CycleRow {
  start_date: string;
}
interface SettingsRow {
  user_id: string;
  default_period_days: number | null;
  last_reminded_at: string | null;
}
interface WxUserMeta {
  openid?: string;
  wx_openid?: string;
  raw_openid?: string;
}

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return toDateStr(d);
}

function daysBetween(a: string, b: string): number {
  const msA = new Date(a + 'T00:00:00Z').getTime();
  const msB = new Date(b + 'T00:00:00Z').getTime();
  return Math.round((msB - msA) / 86400000);
}

/** 与前端 predictNextPeriodStart 同口径：从最近周期按平均周期步进滚动到未来 */
function predictNextPeriodStart(latestStartDate: string, avgCycleLength: number, todayDate: string): string {
  const step = Math.max(1, Math.round(avgCycleLength));
  let predicted = addDays(latestStartDate, step);
  while (daysBetween(todayDate, predicted) < 0) {
    predicted = addDays(predicted, step);
  }
  return predicted;
}

function avgCycleLength(starts: string[]): number | null {
  const sorted = [...starts].sort((a, b) => a.localeCompare(b));
  const diffs: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const diff = daysBetween(sorted[i - 1], sorted[i]);
    if (diff >= 20 && diff <= 45) diffs.push(diff);
  }
  if (diffs.length === 0) return null;
  return Math.round(diffs.reduce((sum, d) => sum + d, 0) / diffs.length);
}

const jsonHeaders = { 'Content-Type': 'application/json' };

Deno.serve(async (req) => {
  const requestId = crypto.randomUUID().slice(0, 8);

  // 系统变量 fail-fast
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceKey) {
    console.error(`[${functionName}] missing SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY ${requestId}`);
    return new Response(JSON.stringify({ error: 'server config missing' }), { status: 500, headers: jsonHeaders });
  }

  // 微信订阅消息凭据（自定义变量，未配置时降级）
  const wxAppId = Deno.env.get('WX_APPID') || Deno.env.get('WX_APP_ID') || '';
  const wxAppSecret = Deno.env.get('WX_APP_SECRET') || '';
  const templateId = Deno.env.get('REMINDER_TEMPLATE_ID') || '';
  const canPush = Boolean(wxAppId && wxAppSecret && templateId);
  if (!canPush) {
    console.warn(`[${functionName}] degraded ${requestId}: weapp credentials/template not configured, skip sending`);
  }

  try {
    const today = toDateStr(new Date());
    const windowStart = addDays(today, -730);
    const supabaseAdmin = createClient(supabaseUrl, serviceKey);

    // 1. 开启提醒的设置行
    const { data: settingsRows, error: settingsError } = await supabaseAdmin
      .from('user_settings')
      .select('user_id, default_period_days, last_reminded_at')
      .eq('remind_enabled', true);
    if (settingsError) throw new Error(`query user_settings failed: ${settingsError.message}`);
    const settings = (settingsRows ?? []) as SettingsRow[];
    if (settings.length === 0) {
      console.info(`[${functionName}] done ${requestId}: no enabled users`);
      return new Response(JSON.stringify({ summary: { enabled: 0, candidates: 0, sent: 0, skipped: 0, failed: 0, degraded: !canPush } }), { headers: jsonHeaders });
    }

    // 2. 拉取候选用户的周期记录（24 个月窗口）
    const userIds = settings.map((s) => s.user_id);
    const { data: cycleRows, error: cycleError } = await supabaseAdmin
      .from('cycles')
      .select('user_id, start_date')
      .in('user_id', userIds)
      .gte('start_date', windowStart)
      .order('start_date', { ascending: false });
    if (cycleError) throw new Error(`query cycles failed: ${cycleError.message}`);
    const cyclesByUser = new Map<string, string[]>();
    ((cycleRows ?? []) as (CycleRow & { user_id: string })[]).forEach((row) => {
      const list = cyclesByUser.get(row.user_id) ?? [];
      list.push(row.start_date);
      cyclesByUser.set(row.user_id, list);
    });

    // 3. 计算候选：预测开始日 0-3 天内、未开始、当日未提醒过
    const candidates: { userId: string; predictedStart: string; daysUntil: number }[] = [];
    for (const setting of settings) {
      const starts = cyclesByUser.get(setting.user_id) ?? [];
      const avg = avgCycleLength(starts);
      if (starts.length < 2 || !avg) continue; // 至少两次记录才能预测
      const sorted = [...starts].sort((a, b) => b.localeCompare(a));
      const latestStart = sorted[0];
      const predictedStart = predictNextPeriodStart(latestStart, avg, today);
      const daysUntil = daysBetween(today, predictedStart);
      if (daysUntil < 0 || daysUntil > REMIND_WINDOW_DAYS) continue; // 已开始或不在临近窗口
      // 最近周期结束日仍未结束的进行中经期（无 end_date 时按默认经期天数估算）不提醒
      const periodDays = setting.default_period_days ?? 5;
      const latestEnd = cyclesByUser.get(setting.user_id)
        ? addDays(latestStart, periodDays - 1)
        : latestStart;
      if (today <= latestEnd && latestStart <= today) continue;
      // 当日已提醒过则跳过（last_reminded_at 日期部分等于今天）
      if (setting.last_reminded_at && toDateStr(new Date(setting.last_reminded_at)) === today) continue;
      candidates.push({ userId: setting.user_id, predictedStart, daysUntil });
    }
    if (candidates.length === 0) {
      console.info(`[${functionName}] done ${requestId}: enabled=${settings.length} candidates=0`);
      return new Response(JSON.stringify({ summary: { enabled: settings.length, candidates: 0, sent: 0, skipped: 0, failed: 0, degraded: !canPush } }), { headers: jsonHeaders });
    }

    if (!canPush) {
      console.info(`[${functionName]} done ${requestId}: candidates=${candidates.length} but push disabled (no credentials)`);
      return new Response(JSON.stringify({ summary: { enabled: settings.length, candidates: candidates.length, sent: 0, skipped: candidates.length, failed: 0, degraded: true } }), { headers: jsonHeaders });
    }

    // 4. 取微信 access_token
    const tokenResp = await fetch(`${WX_TOKEN_URL}?grant_type=client_credential&appid=${encodeURIComponent(wxAppId)}&secret=${encodeURIComponent(wxAppSecret)}`);
    const tokenData = (await tokenResp.json()) as { access_token?: string; errcode?: number; errmsg?: string };
    if (!tokenData.access_token) {
      console.error(`[${functionName}] wx token failed ${requestId}: errcode=${tokenData.errcode} errmsg=${tokenData.errmsg}`);
      return new Response(JSON.stringify({ error: 'wx token failed', detail: tokenData.errmsg ?? '' }), { status: 502, headers: jsonHeaders });
    }

    // 5. 查候选用户的 openid（auth admin 分页遍历）
    const openidMap = new Map<string, string>();
    let page = 1;
    const needIds = new Set(candidates.map((c) => c.userId));
    while (needIds.size > openidMap.size && page <= 50) {
      const { data: usersData, error: usersError } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
      if (usersError) throw new Error(`listUsers failed: ${usersError.message}`);
      if (!usersData || usersData.users.length === 0) break;
      usersData.users.forEach((u) => {
        if (!needIds.has(u.id) || openidMap.has(u.id)) return;
        const meta = (u.user_metadata ?? {}) as WxUserMeta;
        const openid = meta.openid || meta.wx_openid || meta.raw_openid || '';
        if (openid) openidMap.set(u.id, openid);
      });
      page += 1;
    }

    // 6. 逐个下发订阅消息并按用户更新 last_reminded_at
    let sent = 0;
    let skipped = 0;
    let failed = 0;
    for (const candidate of candidates) {
      const openid = openidMap.get(candidate.userId);
      if (!openid) {
        skipped += 1;
        console.warn(`[${functionName}] no openid ${requestId} user=${candidate.userId.slice(0, 8)}...`);
        continue;
      }
      try {
        const sendResp = await fetch(`${WX_SEND_URL}?access_token=${encodeURIComponent(tokenData.access_token)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            touser: openid,
            template_id: templateId,
            page: 'pages/index/index',
            // 模板字段以实际申请到的「经期提醒」模板为准，上线前按平台模板字段名调整
            data: {
              thing1: { value: '经期临近提醒' },
              thing2: { value: `预测 ${candidate.predictedStart} 开始，记得提前准备` },
            },
          }),
        });
        const sendData = (await sendResp.json()) as { errcode?: number; errmsg?: string };
        if (sendData.errcode === 0) {
          sent += 1;
          const { error: updateError } = await supabaseAdmin
            .from('user_settings')
            .update({ last_reminded_at: new Date().toISOString() })
            .eq('user_id', candidate.userId);
          if (updateError) {
            failed += 1;
            console.error(`[${functionName}] update last_reminded_at failed ${requestId}: ${updateError.message}`);
          }
        } else if (sendData.errcode === 43101) {
          // 用户拒绝订阅或订阅次数用尽，不打 error
          skipped += 1;
          console.warn(`[${functionName}] user not subscribed ${requestId} errcode=43101`);
        } else {
          failed += 1;
          console.error(`[${functionName}] send failed ${requestId}: errcode=${sendData.errcode} errmsg=${sendData.errmsg}`);
        }
      } catch (error) {
        failed += 1;
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[${functionName}] send error ${requestId}: ${message}`);
      }
    }

    console.info(`[${functionName}] done ${requestId}: enabled=${settings.length} candidates=${candidates.length} sent=${sent} skipped=${skipped} failed=${failed}`);
    return new Response(JSON.stringify({ summary: { enabled: settings.length, candidates: candidates.length, sent, skipped, failed, degraded: false } }), { headers: jsonHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[${functionName}] failed ${requestId}: ${message}`);
    return new Response(JSON.stringify({ error: message }), { status: 500, headers: jsonHeaders });
  }
});
