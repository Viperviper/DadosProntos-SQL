/* ================================================================
   T3i ARENA · Edge Function arena-score
   Pontuação autoritativa: valida e carimba respostas com o relógio
   DO SERVIDOR. Client forjado não consegue responder fora da janela,
   responder duas vezes, inventar ms de reflexo nem adiantar relógio.

   Deploy:
     supabase functions deploy arena-score --no-verify-jwt
     (rode antes o schema.sql no SQL Editor)
   Depois aponte SCORE_URL no config.js para:
     https://SEU-PROJETO.supabase.co/functions/v1/arena-score

   Contrato (POST JSON):
     {op:"create",  room}                          -> {token}
     {op:"round",   token, room, ri, att, type, nOpts, endsAt, goAt} -> {ok}
     {op:"answer",  room, ri, att, pid, a}         -> {ok} | {error}
     {op:"results", token, room, ri, att}          -> {answers:{pid:{...,at}}}
   O token nasce no create e só o telão o conhece: round e results são
   operações do host. O answer é público, mas validado por rodada.
   ================================================================ */
import { createClient } from "npm:@supabase/supabase-js@2";

const supa = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, x-client-info, apikey",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: CORS });

const ROOM_RE = /^[A-Z]{4}$/;
const GRACE_MS = 2000; // folga de latência no fim da janela

function validAnswer(round: { type: string; n_opts: number; go_at: number }, a: unknown, nowMs: number) {
  if (!a || typeof a !== "object") return null;
  const x = a as Record<string, unknown>;
  const at = nowMs; // relógio do servidor, ignora o que o client mandar
  if (round.type === "reflex") {
    if (x.early) return { early: true, at };
    if (typeof x.ms !== "number" || !isFinite(x.ms)) return null;
    /* chegada antes do verde, medida pelo relógio do servidor: forjado */
    if (round.go_at && nowMs < round.go_at - 300) return { early: true, at };
    /* o ms declarado não pode ser menor do que o fisicamente possível
       dado o momento de chegada (com folga generosa de latência) */
    const floorMs = round.go_at ? Math.max(0, nowMs - round.go_at - 1200) : 0;
    const ms = Math.min(Math.max(Math.round(x.ms), Math.max(80, floorMs)), 10000);
    return { ms, at };
  }
  if (round.type === "order") {
    const p = x.perm;
    if (!Array.isArray(p) || p.length !== 4) return null;
    const seen = new Set<number>();
    for (const v of p) {
      if (!Number.isInteger(v) || (v as number) < 0 || (v as number) > 3 || seen.has(v as number)) return null;
      seen.add(v as number);
    }
    return { perm: p, at };
  }
  const c = x.c;
  if (!Number.isInteger(c)) return null;
  if (round.type === "rate") return (c as number) >= 1 && (c as number) <= 5 ? { c, at } : null;
  const n = round.n_opts || 4;
  return (c as number) >= 0 && (c as number) < n ? { c, at } : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "json" }, 400); }
  const op = body.op;
  const now = Date.now();

  if (op === "create") {
    const room = String(body.room || "");
    if (!ROOM_RE.test(room)) return json({ error: "room" }, 400);
    const token = crypto.randomUUID();
    /* upsert: recriar a mesma sala troca o token (o telão antigo perde o comando) */
    const { error } = await supa.from("arena_score_rooms")
      .upsert({ room, token, created_at: new Date(now).toISOString() }, { onConflict: "room" });
    if (error) return json({ error: "db" }, 500);
    return json({ token });
  }

  if (op === "round") {
    const { data: r } = await supa.from("arena_score_rooms")
      .select("token").eq("room", body.room).single();
    if (!r || r.token !== body.token) return json({ error: "auth" }, 403);
    const ri = Number(body.ri), att = Number(body.att) || 0;
    if (!Number.isInteger(ri) || ri < 0 || ri > 200) return json({ error: "ri" }, 400);
    const { error } = await supa.from("arena_score_rounds").upsert({
      room: body.room, ri, att,
      type: String(body.type || "quiz").slice(0, 12),
      n_opts: Math.min(Math.max(Number(body.nOpts) || 4, 2), 8),
      ends_at: Number(body.endsAt) || 0,
      go_at: Number(body.goAt) || 0,
    }, { onConflict: "room,ri,att" });
    if (error) return json({ error: "db" }, 500);
    return json({ ok: true });
  }

  if (op === "answer") {
    const room = String(body.room || ""), pid = String(body.pid || "");
    if (!ROOM_RE.test(room) || !pid || pid.length > 24) return json({ error: "bad" }, 400);
    const ri = Number(body.ri), att = Number(body.att) || 0;
    const { data: round } = await supa.from("arena_score_rounds")
      .select("type, n_opts, ends_at, go_at").eq("room", room).eq("ri", ri).eq("att", att).single();
    if (!round) return json({ error: "round" }, 404);
    if (round.ends_at && now > round.ends_at + GRACE_MS) return json({ error: "late" }, 410);
    const a = validAnswer(round, body.a, now);
    if (!a) return json({ error: "payload" }, 400);
    /* primeira resposta vale: o índice único segura corrida e reenvio */
    const { error } = await supa.from("arena_score_answers")
      .insert({ room, ri, att, pid, a });
    if (error) return json({ ok: true, dup: true }); // já respondeu, ignora
    return json({ ok: true });
  }

  if (op === "results") {
    const { data: r } = await supa.from("arena_score_rooms")
      .select("token").eq("room", body.room).single();
    if (!r || r.token !== body.token) return json({ error: "auth" }, 403);
    const { data } = await supa.from("arena_score_answers")
      .select("pid, a").eq("room", body.room).eq("ri", Number(body.ri)).eq("att", Number(body.att) || 0);
    const answers: Record<string, unknown> = {};
    for (const row of data || []) answers[row.pid] = row.a;
    return json({ answers });
  }

  return json({ error: "op" }, 400);
});
