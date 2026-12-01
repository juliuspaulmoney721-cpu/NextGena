import { createServerFn } from "@tanstack/react-start";
import { getSql, type Sql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import {
  CURRENCIES,
  KIND_META,
  aiDailyCap,
  daysUntil,
  defaultDraft,
  defaultSteps,
  isKind,
  isPlan,
  isStatus,
  type Kind,
  type Plan,
  type Status,
  type Step,
  type Tone,
} from "@/lib/leeway/logic";

export type LeewayItem = {
  id: string;
  userId: string;
  circleId: string | null;
  title: string;
  merchant: string;
  kind: Kind;
  amountCents: number | null;
  currency: string;
  deadline: string;
  notes: string;
  steps: Step[];
  draft: string;
  worthNote: string;
  status: Status;
  recoveredCents: number | null;
  recoveredAt: string | null;
  createdAt: string;
  mine: boolean;
};

export type AlertItem = {
  id: string;
  leewayId: string | null;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
};

export type CircleInfo = {
  id: string;
  name: string;
  ownerId: string;
  inviteCode: string;
  role: string;
  members: { userId: string; name: string; email: string; role: string }[];
};

export type ProfileInfo = {
  displayName: string;
  email: string;
  homeCurrency: string;
  plan: Plan;
  tone: Tone;
  onboarded: boolean;
  browserNotify: boolean;
  streak: number;
};

export type Boot = {
  profile: ProfileInfo;
  leeways: LeewayItem[];
  circle: CircleInfo | null;
  alerts: AlertItem[];
  unread: number;
};

export type Fail = { ok: false; error: string; code?: "limit" | "plan" | "ai" | "validation" };

export type ParsedWindow = {
  title: string;
  merchant: string;
  kind: Kind;
  amount: string;
  currency: string;
  deadline: string;
  notes: string;
  steps: string[];
  draft: string;
};

type ProfileRow = {
  display_name: string;
  home_currency: string;
  plan: string;
  tone: string;
  onboarded: boolean;
  browser_notify: boolean;
  streak: number;
  last_checkin: string | null;
  email: string;
};

type LeewayRow = {
  id: string;
  user_id: string;
  circle_id: string | null;
  title: string;
  merchant: string;
  kind: string;
  amount_cents: number | null;
  currency: string;
  deadline: string;
  notes: string;
  steps: string;
  draft: string;
  worth_note: string;
  status: string;
  recovered_cents: number | null;
  recovered_at: string | null;
  created_at: string;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function num(v: unknown): number | null {
  if (v == null) return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function flag(v: unknown): boolean {
  return v === true || v === "t" || v === "true" || v === 1;
}

function dayOf(v: unknown): string {
  if (v == null) return "";
  const s = typeof v === "string" ? v : v instanceof Date ? v.toISOString() : String(v);
  return s.slice(0, 10);
}

function parseSteps(raw: unknown): Step[] {
  try {
    const v = typeof raw === "string" ? (JSON.parse(raw) as unknown) : raw;
    if (!Array.isArray(v)) return [];
    const steps: Step[] = [];
    v.forEach((s, i) => {
      if (!s || typeof s !== "object") return;
      const o = s as { id?: unknown; label?: unknown; done?: unknown };
      const label = typeof o.label === "string" ? o.label.trim() : "";
      if (!label) return;
      steps.push({
        id: typeof o.id === "string" && o.id ? o.id : `s${i + 1}`,
        label: label.slice(0, 160),
        done: flag(o.done),
      });
    });
    return steps.slice(0, 8);
  } catch {
    return [];
  }
}

function asTone(v: string): Tone {
  return v === "direct" ? "direct" : "calm";
}

function asPlan(v: string): Plan {
  return isPlan(v) ? v : "free";
}

function mapItem(row: LeewayRow, userId: string): LeewayItem | null {
  if (!isKind(row.kind) || !isStatus(row.status)) return null;
  return {
    id: row.id,
    userId: row.user_id,
    circleId: row.circle_id,
    title: row.title,
    merchant: row.merchant,
    kind: row.kind,
    amountCents: num(row.amount_cents),
    currency: row.currency,
    deadline: dayOf(row.deadline),
    notes: row.notes,
    steps: parseSteps(row.steps),
    draft: row.draft,
    worthNote: row.worth_note,
    status: row.status,
    recoveredCents: num(row.recovered_cents),
    recoveredAt: row.recovered_at ? String(row.recovered_at) : null,
    createdAt: String(row.created_at),
    mine: row.user_id === userId,
  };
}

const ITEM_COLS = `
  id, user_id, circle_id, title, merchant, kind, amount_cents, currency,
  deadline::text as deadline, notes, steps, draft, worth_note, status,
  recovered_cents, recovered_at::text as recovered_at, created_at::text as created_at
`;

async function ensureProfile(sql: Sql, userId: string, today: string): Promise<ProfileRow> {
  await sql`
    insert into profiles (user_id, display_name)
    select ${userId}, coalesce(nullif(u.name, ''), split_part(u.email, '@', 1))
    from "user" u
    where u.id = ${userId}
    on conflict (user_id) do nothing
  `;
  await sql`
    insert into profiles (user_id, display_name)
    values (${userId}, 'You')
    on conflict (user_id) do nothing
  `;
  const rows = await sql<ProfileRow>`
    select p.display_name, p.home_currency, p.plan, p.tone, p.onboarded, p.browser_notify,
           p.streak, p.last_checkin::text as last_checkin, coalesce(u.email, '') as email
    from profiles p
    left join "user" u on u.id = p.user_id
    where p.user_id = ${userId}
  `;
  const row = rows[0];
  if (!row) throw new Error("Profile missing");
  const last = row.last_checkin ? dayOf(row.last_checkin) : "";
  let streak = num(row.streak) ?? 0;
  if (last !== today) {
    const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    streak = last === yesterday ? streak + 1 : 1;
    await sql`
      update profiles set streak = ${streak}, last_checkin = ${today} where user_id = ${userId}
    `;
  }
  return { ...row, streak, last_checkin: today, plan: asPlan(row.plan), tone: asTone(row.tone) };
}

function toProfile(row: ProfileRow): ProfileInfo {
  return {
    displayName: row.display_name,
    email: row.email,
    homeCurrency: row.home_currency,
    plan: asPlan(row.plan),
    tone: asTone(row.tone),
    onboarded: flag(row.onboarded),
    browserNotify: flag(row.browser_notify),
    streak: num(row.streak) ?? 0,
  };
}

async function listItems(sql: Sql, userId: string): Promise<LeewayItem[]> {
  const real = await sql.query<LeewayRow>(
    `select ${ITEM_COLS}
     from leeways l
     where l.user_id = $1
        or l.circle_id in (select circle_id from circle_members where user_id = $1)
     order by case when l.status = 'open' then 0 else 1 end, l.deadline asc`,
    [userId],
  );
  return real.flatMap((row) => {
    const item = mapItem(row, userId);
    return item ? [item] : [];
  });
}

async function loadCircle(sql: Sql, userId: string): Promise<CircleInfo | null> {
  const found = await sql<{
    id: string;
    name: string;
    owner_id: string;
    invite_code: string;
    role: string;
  }>`
    select c.id, c.name, c.owner_id, c.invite_code, m.role
    from circle_members m
    join circles c on c.id = m.circle_id
    where m.user_id = ${userId}
    limit 1
  `;
  const circle = found[0];
  if (!circle) return null;
  const members = await sql<{ user_id: string; name: string; email: string; role: string }>`
    select u.id as user_id, u.name, u.email, m.role
    from circle_members m
    join "user" u on u.id = m.user_id
    where m.circle_id = ${circle.id}
    order by m.joined_at asc
  `;
  return {
    id: circle.id,
    name: circle.name,
    ownerId: circle.owner_id,
    inviteCode: circle.invite_code,
    role: circle.role,
    members: members.map((m) => ({
      userId: m.user_id,
      name: m.name,
      email: m.email,
      role: m.role,
    })),
  };
}

function alertCopy(title: string, days: number, kind: Kind): { milestone: string; title: string; body: string } | null {
  if (days < 0) {
    return {
      milestone: "closed",
      title: `${title} has closed`,
      body: "The date passed. Mark it recovered if you made it, or expired if you didn't.",
    };
  }
  if (days === 0) {
    return { milestone: "d0", title: `${title} closes today`, body: KIND_META[kind].blurb };
  }
  if (days === 1) {
    return {
      milestone: "d1",
      title: `${title} closes tomorrow`,
      body: "One day left. Open it and do the next step.",
    };
  }
  if (days <= 3) {
    return {
      milestone: "d3",
      title: `${title} closes in ${days} days`,
      body: KIND_META[kind].blurb,
    };
  }
  if (days <= 7) {
    return {
      milestone: "d7",
      title: `${title} is inside a week`,
      body: "Still comfortable, if you look at it now.",
    };
  }
  return null;
}

async function syncAlerts(sql: Sql, userId: string, today: string, items: LeewayItem[]) {
  for (const item of items) {
    if (item.status !== "open" || !isKind(item.kind)) continue;
    const copy = alertCopy(item.title, daysUntil(item.deadline, today), item.kind);
    if (!copy) continue;
    const dedupe = `${item.id}:${copy.milestone}`;
    await sql`
      insert into notifications (id, user_id, leeway_id, dedupe, title, body)
      values (${crypto.randomUUID()}, ${userId}, ${item.id}, ${dedupe}, ${copy.title}, ${copy.body})
      on conflict (user_id, dedupe) do nothing
    `;
  }
}

async function listAlerts(sql: Sql, userId: string): Promise<AlertItem[]> {
  const rows = await sql<{
    id: string;
    leeway_id: string | null;
    title: string;
    body: string;
    read: boolean;
    created_at: string;
  }>`
    select id, leeway_id, title, body, read, created_at::text as created_at
    from notifications
    where user_id = ${userId}
    order by created_at desc
    limit 40
  `;
  return rows.map((r) => ({
    id: r.id,
    leewayId: r.leeway_id,
    title: r.title,
    body: r.body,
    read: flag(r.read),
    createdAt: String(r.created_at),
  }));
}

async function homeUnlimited(sql: Sql, userId: string): Promise<boolean> {
  const rows = await sql<{ plan: string }>`
    select p.plan
    from circle_members m
    join circles c on c.id = m.circle_id
    join profiles p on p.user_id = c.owner_id
    where m.user_id = ${userId}
    limit 1
  `;
  return rows[0]?.plan === "home";
}

function cleanCurrency(v: string, fallback: string): string {
  const c = v.trim().toUpperCase();
  return (CURRENCIES as readonly string[]).includes(c) ? c : fallback;
}

function inviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

async function takeAiSlot(sql: Sql, userId: string, cap: number): Promise<boolean> {
  const rows = await sql<{ calls: number }>`
    insert into ai_usage (user_id, day, calls)
    values (${userId}, current_date, 1)
    on conflict (user_id, day)
    do update set calls = ai_usage.calls + 1
    where ai_usage.calls < ${cap}
    returning calls
  `;
  return rows.length > 0;
}

async function grokJSON(
  system: string,
  user: string,
): Promise<{ ok: true; json: unknown } | { ok: false; error: string }> {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) {
    return { ok: false, error: "AI isn't available right now. You can still enter this by hand." };
  }
  let res: Response;
  try {
    res = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "grok-4.5",
        temperature: 0.2,
        max_tokens: 500,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
  } catch {
    return { ok: false, error: "AI couldn't be reached. Enter this one yourself." };
  }
  if (!res.ok) return { ok: false, error: `AI couldn't read that (${res.status}). Try by hand.` };
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = body.choices?.[0]?.message?.content ?? "";
  try {
    return { ok: true, json: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, error: "AI returned something unusable. Try again, or enter it yourself." };
  }
}

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export const bootstrap = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { today: string }) => {
    if (!input || !DAY.test(input.today)) throw new Error("A calendar day is required");
    return input;
  })
  .handler(async ({ context, data }): Promise<Boot> => {
    const sql = await getSql();
    const profileRow = await ensureProfile(sql, context.userId, data.today);
    const leeways = await listItems(sql, context.userId);
    await syncAlerts(sql, context.userId, data.today, leeways);
    const alerts = await listAlerts(sql, context.userId);
    const circle = await loadCircle(sql, context.userId);
    return {
      profile: toProfile(profileRow),
      leeways,
      circle,
      alerts,
      unread: alerts.filter((a) => !a.read).length,
    };
  });

type SaveInput = {
  title: string;
  merchant: string;
  kind: string;
  amountCents: number | null;
  currency: string;
  deadline: string;
  notes: string;
  steps: Step[];
  draft: string;
  share: boolean;
  sourceText: string;
};

function readSave(input: SaveInput, fallbackCurrency: string): SaveInput | Fail {
  const title = input.title?.trim().slice(0, 140) ?? "";
  if (!title) return { ok: false, error: "Give the window a name.", code: "validation" };
  if (!isKind(input.kind)) return { ok: false, error: "Pick what kind of window this is.", code: "validation" };
  if (!DAY.test(input.deadline ?? "")) {
    return { ok: false, error: "The deadline needs a real date.", code: "validation" };
  }
  const amount = input.amountCents == null ? null : Math.max(0, Math.round(input.amountCents));
  const steps = (input.steps ?? [])
    .filter((s) => s && s.label.trim())
    .slice(0, 8)
    .map((s, i) => ({
      id: s.id || `s${i + 1}`,
      label: s.label.trim().slice(0, 160),
      done: Boolean(s.done),
    }));
  return {
    title,
    merchant: (input.merchant ?? "").trim().slice(0, 80),
    kind: input.kind,
    amountCents: amount,
    currency: cleanCurrency(input.currency ?? "", fallbackCurrency),
    deadline: input.deadline,
    notes: (input.notes ?? "").trim().slice(0, 600),
    steps: steps.length ? steps : defaultSteps(input.kind),
    draft: (input.draft ?? "").trim().slice(0, 1500),
    share: Boolean(input.share),
    sourceText: (input.sourceText ?? "").trim().slice(0, 2000),
  };
}

export const createLeeway = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: SaveInput) => input)
  .handler(async ({ context, data }): Promise<{ ok: true; id: string } | Fail> => {
    const sql = await getSql();
    const profiles = await sql<{ plan: string; home_currency: string; tone: string }>`
      select plan, home_currency, tone from profiles where user_id = ${context.userId}
    `;
    const profile = profiles[0];
    const plan = asPlan(profile?.plan ?? "free");
    const currency = profile?.home_currency ?? "USD";
    const tone = asTone(profile?.tone ?? "calm");
    const parsed = readSave(data, currency);
    if ("ok" in parsed) return parsed;
    const unlimited = plan !== "free" || (await homeUnlimited(sql, context.userId));
    if (!unlimited) {
      const counts = await sql<{ n: number }>`
        select count(*)::int as n from leeways where user_id = ${context.userId} and status = 'open'
      `;
      const n = num(counts[0]?.n) ?? 0;
      if (n >= 6) {
        return {
          ok: false,
          code: "limit",
          error: "Free includes 6 open windows. Close one, or move to Plus.",
        };
      }
    }
    let circleId: string | null = null;
    if (parsed.share) {
      const circle = await loadCircle(sql, context.userId);
      if (!circle) {
        return { ok: false, code: "plan", error: "Join or start a circle before sharing." };
      }
      circleId = circle.id;
    }
    const id = crypto.randomUUID();
    const draft =
      parsed.draft ||
      defaultDraft({
        tone,
        kind: parsed.kind as Kind,
        title: parsed.title,
        merchant: parsed.merchant,
        deadline: parsed.deadline,
      });
    await sql`
      insert into leeways (
        id, user_id, circle_id, title, merchant, kind, amount_cents, currency, deadline,
        notes, steps, draft, source_text
      ) values (
        ${id}, ${context.userId}, ${circleId}, ${parsed.title}, ${parsed.merchant}, ${parsed.kind},
        ${parsed.amountCents}, ${parsed.currency}, ${parsed.deadline}, ${parsed.notes},
        ${JSON.stringify(parsed.steps)}, ${draft}, ${parsed.sourceText}
      )
    `;
    return { ok: true, id };
  });

export const updateLeeway = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: SaveInput & { id: string }) => input)
  .handler(async ({ context, data }): Promise<{ ok: true } | Fail> => {
    const sql = await getSql();
    const profiles = await sql<{ home_currency: string }>`
      select home_currency from profiles where user_id = ${context.userId}
    `;
    const parsed = readSave(data, profiles[0]?.home_currency ?? "USD");
    if ("ok" in parsed) return parsed;
    let circleId: string | null = null;
    if (parsed.share) {
      const circle = await loadCircle(sql, context.userId);
      if (!circle) return { ok: false, code: "plan", error: "You are not in a circle." };
      circleId = circle.id;
    }
    const rows = await sql<{ id: string }>`
      update leeways set
        title = ${parsed.title},
        merchant = ${parsed.merchant},
        kind = ${parsed.kind},
        amount_cents = ${parsed.amountCents},
        currency = ${parsed.currency},
        deadline = ${parsed.deadline},
        notes = ${parsed.notes},
        steps = ${JSON.stringify(parsed.steps)},
        draft = ${parsed.draft},
        circle_id = ${circleId},
        updated_at = now()
      where id = ${data.id}
        and user_id = ${context.userId}
      returning id
    `;
    if (!rows.length) return { ok: false, error: "That window isn't yours to edit." };
    return { ok: true };
  });

export const setStep = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; stepId: string; done: boolean }) => input)
  .handler(async ({ context, data }): Promise<{ ok: true } | Fail> => {
    const sql = await getSql();
    const rows = await sql.query<LeewayRow>(
      `select ${ITEM_COLS} from leeways l
       where l.id = $1
         and (l.user_id = $2 or l.circle_id in (select circle_id from circle_members where user_id = $2))`,
      [data.id, context.userId],
    );
    const item = rows[0] ? mapItem(rows[0], context.userId) : null;
    if (!item) return { ok: false, error: "Window not found." };
    const steps = item.steps.map((s) => (s.id === data.stepId ? { ...s, done: data.done } : s));
    await sql`
      update leeways set steps = ${JSON.stringify(steps)}, updated_at = now() where id = ${data.id}
    `;
    return { ok: true };
  });

export const setStatus = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; status: string; recoveredCents: number | null }) => input)
  .handler(async ({ context, data }): Promise<{ ok: true } | Fail> => {
    if (!isStatus(data.status) || data.status === "open") {
      // open is allowed — reopen
    }
    if (!isStatus(data.status)) return { ok: false, error: "Unknown status.", code: "validation" };
    const sql = await getSql();
    const recovered = data.status === "recovered";
    const cents = recovered ? (data.recoveredCents == null ? null : Math.max(0, Math.round(data.recoveredCents))) : null;
    const rows = await sql<{ id: string }>`
      update leeways set
        status = ${data.status},
        recovered_cents = ${cents},
        recovered_at = case when ${recovered} then coalesce(recovered_at, now()) else null end,
        updated_at = now()
      where id = ${data.id}
        and (
          user_id = ${context.userId}
          or circle_id in (select circle_id from circle_members where user_id = ${context.userId})
        )
      returning id
    `;
    if (!rows.length) return { ok: false, error: "Window not found." };
    return { ok: true };
  });

export const deleteLeeway = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }): Promise<{ ok: true } | Fail> => {
    const sql = await getSql();
    const rows = await sql<{ id: string }>`
      delete from leeways where id = ${data.id} and user_id = ${context.userId} returning id
    `;
    if (!rows.length) return { ok: false, error: "Only the person who logged it can delete it." };
    await sql`delete from notifications where leeway_id = ${data.id}`;
    return { ok: true };
  });

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      displayName: string;
      homeCurrency: string;
      tone: string;
      onboarded: boolean;
      browserNotify: boolean;
    }) => input,
  )
  .handler(async ({ context, data }): Promise<{ ok: true } | Fail> => {
    const name = (data.displayName ?? "").trim().slice(0, 60);
    if (!name) return { ok: false, error: "Add your name.", code: "validation" };
    const tone: Tone = data.tone === "direct" ? "direct" : "calm";
    const currency = cleanCurrency(data.homeCurrency ?? "USD", "USD");
    const sql = await getSql();
    await sql`
      update profiles set
        display_name = ${name},
        home_currency = ${currency},
        tone = ${tone},
        onboarded = ${Boolean(data.onboarded)},
        browser_notify = ${Boolean(data.browserNotify)}
      where user_id = ${context.userId}
    `;
    return { ok: true };
  });

export const setPlan = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { plan: string }) => input)
  .handler(async ({ context, data }): Promise<{ ok: true } | Fail> => {
    if (!isPlan(data.plan)) return { ok: false, error: "Unknown plan.", code: "validation" };
    const sql = await getSql();
    await sql`update profiles set plan = ${data.plan} where user_id = ${context.userId}`;
    return { ok: true };
  });

export const markAlertsRead = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(() => ({}))
  .handler(async ({ context }) => {
    const sql = await getSql();
    await sql`update notifications set read = true where user_id = ${context.userId} and read = false`;
    return { ok: true as const };
  });

export const createCircle = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { name: string }) => input)
  .handler(async ({ context, data }): Promise<{ ok: true } | Fail> => {
    const sql = await getSql();
    const profiles = await sql<{ plan: string }>`
      select plan from profiles where user_id = ${context.userId}
    `;
    if (profiles[0]?.plan !== "home") {
      return { ok: false, code: "plan", error: "Circles are part of Leeway Home." };
    }
    const existing = await loadCircle(sql, context.userId);
    if (existing) return { ok: false, error: "You are already in a circle." };
    const name = (data.name ?? "").trim().slice(0, 40) || "Home";
    const id = crypto.randomUUID();
    let code = inviteCode();
    for (let i = 0; i < 4; i++) {
      const clash = await sql<{ id: string }>`select id from circles where invite_code = ${code}`;
      if (!clash.length) break;
      code = inviteCode();
    }
    await sql`
      insert into circles (id, name, owner_id, invite_code) values (${id}, ${name}, ${context.userId}, ${code})
    `;
    await sql`
      insert into circle_members (circle_id, user_id, role) values (${id}, ${context.userId}, 'owner')
    `;
    return { ok: true };
  });

export const joinCircle = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { code: string }) => input)
  .handler(async ({ context, data }): Promise<{ ok: true } | Fail> => {
    const code = (data.code ?? "").trim().toUpperCase();
    if (code.length < 4) return { ok: false, error: "Enter the invite code.", code: "validation" };
    const sql = await getSql();
    const existing = await loadCircle(sql, context.userId);
    if (existing) return { ok: false, error: "Leave your current circle first." };
    const found = await sql<{ id: string }>`select id from circles where invite_code = ${code}`;
    const circle = found[0];
    if (!circle) return { ok: false, error: "That code doesn't match a circle." };
    const counts = await sql<{ n: number }>`
      select count(*)::int as n from circle_members where circle_id = ${circle.id}
    `;
    if ((num(counts[0]?.n) ?? 0) >= 6) {
      return { ok: false, error: "That circle is full (6 people)." };
    }
    await sql`
      insert into circle_members (circle_id, user_id, role)
      values (${circle.id}, ${context.userId}, 'member')
      on conflict do nothing
    `;
    return { ok: true };
  });

export const leaveCircle = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(() => ({}))
  .handler(async ({ context }): Promise<{ ok: true } | Fail> => {
    const sql = await getSql();
    const circle = await loadCircle(sql, context.userId);
    if (!circle) return { ok: false, error: "You are not in a circle." };
    if (circle.role === "owner") {
      if (circle.members.length > 1) {
        return { ok: false, error: "Ask the others to leave before you close the circle." };
      }
      await sql`delete from circles where id = ${circle.id} and owner_id = ${context.userId}`;
      return { ok: true };
    }
    await sql`
      delete from circle_members where circle_id = ${circle.id} and user_id = ${context.userId}
    `;
    return { ok: true };
  });

export const parseCapture = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { text: string; today: string }) => input)
  .handler(async ({ context, data }): Promise<{ ok: true; window: ParsedWindow } | Fail> => {
    const text = (data.text ?? "").trim().slice(0, 2000);
    if (text.length < 8) {
      return { ok: false, error: "Write a little more so Leeway can read it.", code: "validation" };
    }
    if (!DAY.test(data.today ?? "")) return { ok: false, error: "Missing today.", code: "validation" };
    const sql = await getSql();
    const profiles = await sql<{ plan: string; home_currency: string; tone: string }>`
      select plan, home_currency, tone from profiles where user_id = ${context.userId}
    `;
    const plan = asPlan(profiles[0]?.plan ?? "free");
    const currency = profiles[0]?.home_currency ?? "USD";
    const tone = asTone(profiles[0]?.tone ?? "calm");
    const allowed = await takeAiSlot(sql, context.userId, aiDailyCap(plan));
    if (!allowed) {
      return {
        ok: false,
        code: "ai",
        error:
          plan === "free"
            ? "You've used today's two free AI reads. Enter this one by hand, or move to Plus."
            : "That's enough AI for today. Enter this one by hand.",
      };
    }
    const system = `You turn a person's note into one reversible decision, called a window.
Today is ${data.today}. Default currency ${currency}. Tone for the draft: ${tone}.
Reply with JSON only:
{"title":"short specific name","merchant":"company or empty","kind":"return"|"trial"|"booking"|"claim"|"renewal","amount":number|null,"currency":"ISO","deadline":"YYYY-MM-DD","notes":"one sentence, include any assumption","steps":["action"],"draft":"message they can send"}
Rules:
- Use their deadline if they gave one.
- Otherwise assume from today or from a date they named: return 14 days after purchase, trial 7 days after start, booking 2 days, claim 30 days, renewal on the expiry they named else 30 days. Mention the assumption in notes.
- return = send goods back. trial = free trial before billing. booking = reservation you can still cancel. claim = warranty, refund, insurance. renewal = document, policy, prescription, licence before it lapses.
- 3 or 4 specific steps. Draft is the body only, no subject line, no threats, under 90 words.
- amount is major units (18.4 not 1840). null if they named no amount. Never invent a price.`;
    const ai = await grokJSON(system, text);
    if (!ai.ok) return ai;
    const j = ai.json as Record<string, unknown>;
    const kind = isKind(String(j.kind)) ? (String(j.kind) as Kind) : "return";
    let deadline = str(j.deadline, 10);
    if (!DAY.test(deadline)) deadline = new Date(Date.parse(`${data.today}T00:00:00Z`) + 14 * 86_400_000).toISOString().slice(0, 10);
    const amountN = typeof j.amount === "number" && Number.isFinite(j.amount) && j.amount >= 0 ? j.amount : null;
    const stepsRaw = Array.isArray(j.steps) ? j.steps.map((s) => str(s, 160)).filter(Boolean).slice(0, 6) : [];
    return {
      ok: true,
      window: {
        title: str(j.title, 140) || "Untitled window",
        merchant: str(j.merchant, 80),
        kind,
        amount: amountN == null ? "" : String(Math.round(amountN * 100) / 100),
        currency: cleanCurrency(str(j.currency, 8), currency),
        deadline,
        notes: str(j.notes, 600),
        steps: stepsRaw.length ? stepsRaw : defaultSteps(kind).map((s) => s.label),
        draft:
          str(j.draft, 1500) ||
          defaultDraft({
            tone,
            kind,
            title: str(j.title, 140) || "this",
            merchant: str(j.merchant, 80),
            deadline,
          }),
      },
    };
  });

export const askWorth = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string; today: string }) => input)
  .handler(async ({ context, data }): Promise<{ ok: true; note: string } | Fail> => {
    if (!DAY.test(data.today ?? "")) return { ok: false, error: "Missing today.", code: "validation" };
    const sql = await getSql();
    const profiles = await sql<{ plan: string; tone: string }>`
      select plan, tone from profiles where user_id = ${context.userId}
    `;
    const plan = asPlan(profiles[0]?.plan ?? "free");
    const allowed = await takeAiSlot(sql, context.userId, aiDailyCap(plan));
    if (!allowed) {
      return {
        ok: false,
        code: "ai",
        error: plan === "free" ? "Free includes two AI reads a day." : "AI limit reached for today.",
      };
    }
    const rows = await sql.query<LeewayRow>(
      `select ${ITEM_COLS} from leeways l
       where l.id = $1 and (l.user_id = $2 or l.circle_id in (select circle_id from circle_members where user_id = $2))`,
      [data.id, context.userId],
    );
    const item = rows[0] ? mapItem(rows[0], context.userId) : null;
    if (!item) return { ok: false, error: "Window not found." };
    const days = daysUntil(item.deadline, data.today);
    const undone = item.steps.filter((s) => !s.done).length;
    const tone = asTone(profiles[0]?.tone ?? "calm");
    const ai = await grokJSON(
      `Decide if the person should undo, keep, or wait on one grace-period window. JSON only: {"note":"two sentences max. Practical. No emoji. No pep talk."} Tone: ${tone}.`,
      `Title: ${item.title}\nKind: ${item.kind}\nMerchant: ${item.merchant || "unknown"}\nAmount cents: ${item.amountCents ?? "none"} ${item.currency}\nDays left: ${days}\nSteps still open: ${undone} of ${item.steps.length}\nNotes: ${item.notes}`,
    );
    if (!ai.ok) return ai;
    const note = str((ai.json as { note?: unknown }).note, 500);
    if (!note) return { ok: false, error: "AI had nothing useful to add." };
    await sql`
      update leeways set worth_note = ${note}, updated_at = now()
      where id = ${item.id}
        and (
          user_id = ${context.userId}
          or circle_id in (select circle_id from circle_members where user_id = ${context.userId})
        )
    `;
    return { ok: true, note };
  });

export const rewriteDraft = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }): Promise<{ ok: true; draft: string } | Fail> => {
    const sql = await getSql();
    const profiles = await sql<{ plan: string; tone: string }>`
      select plan, tone from profiles where user_id = ${context.userId}
    `;
    const plan = asPlan(profiles[0]?.plan ?? "free");
    const allowed = await takeAiSlot(sql, context.userId, aiDailyCap(plan));
    if (!allowed) {
      return { ok: false, code: "ai", error: "AI limit reached for today." };
    }
    const rows = await sql.query<LeewayRow>(
      `select ${ITEM_COLS} from leeways l where l.id = $1 and l.user_id = $2`,
      [data.id, context.userId],
    );
    const item = rows[0] ? mapItem(rows[0], context.userId) : null;
    if (!item) return { ok: false, error: "Only the person who logged it can rewrite the message." };
    const tone = asTone(profiles[0]?.tone ?? "calm");
    const ai = await grokJSON(
      `Write a message the person can send to undo or renew a grace period. JSON only: {"draft":"body, no subject line, under 90 words"}. Tone: ${tone}. Calm is warm and brief. Direct is plain. No threats, no legal claims.`,
      `Kind: ${item.kind}\nTitle: ${item.title}\nMerchant: ${item.merchant}\nDeadline: ${item.deadline}\nNotes: ${item.notes}`,
    );
    if (!ai.ok) return ai;
    const draft = str((ai.json as { draft?: unknown }).draft, 1500);
    if (!draft) return { ok: false, error: "AI didn't return a message." };
    await sql`update leeways set draft = ${draft}, updated_at = now() where id = ${item.id} and user_id = ${context.userId}`;
    return { ok: true, draft };
  });

