import React, { useState, useEffect, useRef, useMemo } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  Eye, EyeOff, LogOut, Search, Calendar, Plus, Minus, Check, X, MoreHorizontal, MoreVertical, Ban, Clock,
  GraduationCap, Headphones, Utensils, Flame, Heart, Gamepad2, Droplet, Dumbbell, BookOpen,
  Link2, CheckCircle2, BarChart3, ChevronsDownUp, ChevronsUpDown, ChevronLeft, ChevronRight,
  Undo2, CalendarCheck, Repeat, Target, Activity, Wallet, Archive, Trash2, ArrowUpRight, ArrowDownRight,
  Home, Car, ShoppingCart, Briefcase, Settings, Pencil, User, Camera, Star, Download, Upload, Copy, FileText, RotateCcw, Footprints, Apple, Pill, Moon, Smile, Brain, Laptop, ListChecks, Music, Sun, Trophy,
} from "lucide-react";

const ICON_SET = [
  ["gym", Dumbbell, "Treino"], ["run", Footprints, "Corrida"], ["heart", Heart, "Coração"], ["water", Droplet, "Água"], ["food", Apple, "Comida"],
  ["pill", Pill, "Remédio"], ["sleep", Moon, "Sono"], ["tooth", Smile, "Dentes"], ["mind", Brain, "Meditação"], ["book", BookOpen, "Livro"],
  ["study", GraduationCap, "Estudo"], ["work", Briefcase, "Trabalho"], ["laptop", Laptop, "Computador"], ["clock", Clock, "Relógio"], ["target", Target, "Meta"],
  ["checklist", ListChecks, "Checklist"], ["write", Pencil, "Escrita"], ["fire", Flame, "Fogo"], ["music", Music, "Música"], ["game", Gamepad2, "Lazer"],
  ["home", Home, "Casa"], ["sun", Sun, "Sol"], ["money", Wallet, "Dinheiro"], ["ban", Ban, "Evitar"], ["star", Star, "Estrela"], ["trophy", Trophy, "Troféu"],
];
const ICON_OF = Object.fromEntries(ICON_SET.map(([k, C]) => [k, C]));
const EMOJI = { ban: "🚫", clock: "⏰", study: "🎓", music: "🎧", food: "🍽️", fire: "🔥", heart: "❤️", game: "🎮", water: "💧", gym: "💪", book: "📖", work: "📋", tooth: "🦷" };
const r1 = (v) => Math.round(v * 10) / 10;
const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/* ---------- datas e números ---------- */
const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const date = (k) => new Date(k + "T12:00:00");
const add = (k, n) => { const d = date(k); d.setDate(d.getDate() + n); return key(d); };
const diff = (a, b) => Math.round((date(a) - date(b)) / 864e5);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmt = (v) => v.toLocaleString("pt-BR");
const pct = (a, b) => (b > 0 ? Math.min(100, Math.max(0, Math.round((a / b) * 100))) : 0);
const num = (s) => {
  let t = String(s).replace(/[R$\s]/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  return t && Number.isFinite(Number(t)) ? Number(t) : NaN;
};

/* ---------- regras de hábitos ---------- */
const scheduled = (h, k) => {
  if (h.type === "quit") return false; // "Abandonar vício" não tem dias programados: usa cronômetro
  if (k < h.start) return false;
  if (h.freq.type === "days") return h.freq.days.includes(date(k).getDay());
  return diff(k, h.start) % h.freq.every === 0;
};
const freqText = (f) => f.type === "days" ? f.days.map((d) => WD[d]).join(" - ") : f.every === 1 ? "Todos os dias" : `A cada ${f.every} dias`;
// ficha escolhida no dia ou, na falta dela, a programada para o dia da semana
const programmed = (data, k) => data.plans.find((p) => p.id === (data.workout[k] || {}).plan) || data.plans.find((p) => p.days.includes(date(k).getDay())) || null;
const progress = (plan, done) => ({
  total: plan ? plan.exercises.reduce((s, e) => s + e.sets, 0) : 0,
  count: plan ? plan.exercises.reduce((s, e) => s + (done[e.id] || []).filter((i) => i < e.sets).length, 0) : 0,
});
const setsInfo = (data, k) => {
  const plan = programmed(data, k) || data.plans[0] || null;
  const done = (data.workout[k] || {}).done || {};
  return { plan, done, ...progress(plan, done) };
};
const trainingHabit = (h) => !h.archived && h.type !== "quit" && (h.link === "gym" || /^trein/i.test(h.name.trim()));
// aplica (ou desfaz) os efeitos de um treino concluído no dia: hábito "Treinar" e metas ligadas
const syncWorkout = (data, k) => {
  const w = data.workout[k];
  if (!w) return data;
  const finished = data.plans.find((p) => { const x = progress(p, w.done || {}); return x.total > 0 && x.count === x.total; });
  if (!!finished === !!w.applied) return data;
  if (finished) {
    const applied = { plan: finished.name, habits: [], goals: [] };
    const habits = data.habits.map((h) => {
      if (!trainingHabit(h) || k < h.start) return h;
      const hp = habitPlan(data, h);
      if (hp && hp.id !== finished.id) return h;
      applied.habits.push({ id: h.id, prev: h.log[k] || null });
      return { ...h, log: { ...h.log, [k]: { ...h.log[k], s: "done", auto: true } } };
    });
    const goals = data.goals.map((g) => {
      if (g.link !== "gym" || g.current >= g.total) return g;
      const added = Math.min(1, g.total - g.current);
      applied.goals.push({ id: g.id, added });
      return { ...g, current: Math.round((g.current + added) * 100) / 100 };
    });
    return { ...data, habits, goals, workout: { ...data.workout, [k]: { ...w, applied } } };
  }
  const { applied, ...rest } = w;
  return {
    ...data,
    habits: data.habits.map((h) => {
      const a = applied.habits.find((x) => x.id === h.id);
      if (!a || !(h.log[k] || {}).auto) return h;
      const log = { ...h.log };
      if (a.prev) log[k] = a.prev; else delete log[k];
      return { ...h, log };
    }),
    goals: data.goals.map((g) => { const a = applied.goals.find((x) => x.id === g.id); return a ? { ...g, current: Math.max(0, Math.round((g.current - a.added) * 100) / 100) } : g; }),
    workout: { ...data.workout, [k]: rest },
  };
};
const valueOf = (data, h, k) => {
  if (h.link === "water") return data.water[k] || 0;
  if (h.link === "gym") { const pl = habitPlan(data, h); return pl ? progress(pl, (data.workout[k] || {}).done || {}).count : setsInfo(data, k).count; }
  return (h.log[k] || {}).v || 0;
};
const targetOf = (data, h, k) => h.link === "water" ? data.waterGoal : h.link === "gym" ? (habitPlan(data, h) ? progress(habitPlan(data, h), {}).total : setsInfo(data, k).total) : h.target;
// automação Saúde -> Hábitos: tipo de hábito ligado a Treino, Água, Dieta ou Sono
const autoKind = (h) => {
  if (h.type === "quit") return "";
  if (["gym", "water", "diet", "sleep"].includes(h.link)) return h.link;
  if (h.link) return "";
  const n = h.name.trim();
  return /^trein/i.test(n) ? "gym" : /^(água|agua|hidrata)/i.test(n) ? "water" : /^(dieta|alimenta)/i.test(n) ? "diet" : /^(sono|dormir)/i.test(n) ? "sleep" : "";
};
const autoTag = (data, h, k) => { if ((h.log[k] || {}).s && !((h.log[k] || {}).auto && h.log[k].s === "done")) return null; const a = autoInfo(data, h, k); return a && a.s === "done" ? a : null; };
// dia de descanso = dia da semana sem nenhuma ficha de treino programada (só vale se existir alguma ficha)
const isRestDay = (data, k) => data.plans.length > 0 && !data.plans.some((p) => p.days.includes(date(k).getDay()));
const kcalOn = (data, k) => data.meals.filter((m) => m.date === k).reduce((s, m) => s + m.kcal, 0);
const hm = (min) => `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
// estado derivado (nada é gravado): por isso apagar o registro ou baixar o consumo reverte sozinho para pendente
const autoInfo = (data, h, k) => {
  const kind = autoKind(h);
  if (!kind || h.archived) return null;
  if (kind === "gym") {
    const m = h.log[k] || {};
    if (m.auto && m.s === "done") return { s: "done", tag: "Via Treino", tone: "fire" };
    if (!m.s && restFor(data, h, k) && k <= key(new Date())) return { s: "done", tag: "Dia de Descanso", tone: "rest" };
    return null;
  }
  if (kind === "water") {
    const v = data.water[k] || 0, t = data.waterGoal;
    return { s: t > 0 && v >= t ? "done" : v > 0 ? "partial" : "pending", tag: "Meta atingida", tone: "fire", extra: `Atual: ${fmt(v)}/${fmt(t)} ml` };
  }
  if (kind === "diet") {
    const v = kcalOn(data, k), t = data.kcalGoal;
    return { s: t > 0 && v >= t * 0.9 ? "done" : v > 0 ? "partial" : "pending", tag: "90% da meta", tone: "fire", extra: `Atual: ${fmt(Math.round(v))}/${fmt(t)} kcal` };
  }
  const v = (data.sleep[k] || {}).min || 0, t = data.sleepGoal;
  return { s: v >= t ? "done" : v > 0 ? "partial" : "pending", tag: "Meta atingida", tone: "fire", extra: `Atual: ${hm(v)}/${hm(t)}` };
};
// ficha de treino ligada a um hábito de treino: a escolhida no hábito (h.plan) ou, sem escolha, a ficha de mesmo nome; nenhuma = comportamento geral
const normName = (t) => String(t || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const habitPlan = (data, h) => autoKind(h) !== "gym" ? null : data.plans.find((p) => p.id === h.plan) || data.plans.find((p) => normName(p.name) === normName(h.name)) || null;
// descanso individual: com ficha ligada, olha só os dias dela; sem ficha, vale a regra geral (nenhuma ficha no dia)
const restFor = (data, h, k) => { const pl = habitPlan(data, h); return pl ? !pl.days.includes(date(k).getDay()) : isRestDay(data, k); };
// subtítulo do hábito: dias reais da ficha ligada (Seg, Qua, Sex) ou a frequência do hábito
const daysText = (data, h) => { const pl = habitPlan(data, h); return pl ? (pl.days.length ? [...pl.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => WD[d]).join(", ") : "Sem dias programados") : freqText(h.freq); };
const statusOf = (data, h, k) => {
  const mark = (h.log[k] || {}).s;
  if (mark) return mark;
  const a = autoInfo(data, h, k);
  if (a && (kind => kind !== "gym" || a.s === "done")(autoKind(h))) return a.s;
  const v = valueOf(data, h, k), t = targetOf(data, h, k);
  return t > 0 && v >= t ? "done" : v > 0 ? "partial" : "pending";
};
// pendente/parcial -> concluído -> falhado -> pendente
const nextMark = (status) => status === "done" ? "fail" : status === "fail" ? null : "done";
const cycleHabit = (data, id, k) => ({
  ...data,
  habits: data.habits.map((h) => h.id !== id ? h : { ...h, log: { ...h.log, [k]: { ...h.log[k], auto: false, s: nextMark(statusOf(data, h, k)) } } }),
});
const stats = (data, h, today) => {
  let streak = 0, done = 0, total = 0, open = true;
  for (let k = today; k >= h.start && diff(today, k) < 730; k = add(k, -1)) {
    if (!scheduled(h, k)) continue;
    const s = statusOf(data, h, k);
    const waiting = k === today && (s === "pending" || s === "partial");
    if (waiting) continue;
    if (open) { if (s === "done") streak++; else open = false; }
    if (diff(today, k) < 30) { total++; if (s === "done") done++; }
  }
  return { streak, pct: pct(done, total), done, total };
};

/* ---------- nível, XP e sequência (calculados dos dados reais) ---------- */
// cada nível L vale 200 × L XP; o nível L começa em 100 × L × (L − 1) XP
const levelOf = (xp) => { let L = 1; while (100 * (L + 1) * L <= xp) L++; return L; };
/* ---------- Abandonar vício: cronômetro, recorde, recaídas e marcos de XP ---------- */
// [segundos, rótulo, XP]; cada marco rende XP uma única vez por tentativa
const MILESTONES = [[86400, "24 horas", 20], [3 * 86400, "3 dias", 40], [7 * 86400, "7 dias", 80], [15 * 86400, "15 dias", 150], [30 * 86400, "30 dias", 300], [60 * 86400, "60 dias", 500], [90 * 86400, "90 dias", 800]];
const xpOfClaims = (ids) => ids.reduce((t, id) => { const m = MILESTONES.find((x) => x[0] === id); return t + (m ? m[2] : 0); }, 0);
const quitSeconds = (h, nowMs) => Math.max(0, Math.floor((nowMs - Date.parse(h.startDate)) / 1000));
// duração legível (mês = 30 dias): omite as unidades maiores que estão zeradas e sempre mostra os segundos
const abstText = (total) => {
  let s = Math.max(0, Math.floor(total));
  const parts = [["mês", "meses", 30 * 86400], ["dia", "dias", 86400], ["hora", "horas", 3600], ["minuto", "minutos", 60]].map(([one, many, size]) => { const n = Math.floor(s / size); s -= n * size; return [n, one, many]; });
  parts.push([s, "segundo", "segundos"]);
  const first = parts.findIndex(([n], i) => n > 0 || i === parts.length - 1);
  return parts.slice(first).map(([n, one, many]) => `${n} ${n === 1 ? one : many}`).join(" ");
};
// marcos já atingidos (mantém os que já foram resgatados)
const claimedNow = (h, nowMs) => { const secs = quitSeconds(h, nowMs), have = h.claimed || []; return MILESTONES.map((m) => m[0]).filter((id) => have.includes(id) || secs >= id); };
const claimMilestones = (d, nowMs) => {
  let changed = false;
  const habits = d.habits.map((h) => {
    if (h.type !== "quit" || h.archived) return h;
    const next = claimedNow(h, nowMs);
    if (next.length === (h.claimed || []).length) return h;
    changed = true;
    return { ...h, claimed: next };
  });
  return changed ? { ...d, habits } : d;
};
// recaída: guarda a tentativa no histórico, atualiza o recorde e reinicia o contador agora
const applyRelapse = (d, id, nowMs) => ({
  ...d,
  habits: d.habits.map((h) => {
    if (h.id !== id || h.type !== "quit" || Date.parse(h.startDate) > nowMs) return h;
    const secs = quitSeconds(h, nowMs), iso = new Date(nowMs).toISOString();
    return { ...h, startDate: iso, start: key(new Date(nowMs)), bestStreakSeconds: Math.max(h.bestStreakSeconds || 0, secs), relapses: [...(h.relapses || []), { at: iso, seconds: secs, start: h.startDate, claimed: claimedNow(h, nowMs) }], claimed: [] };
  }),
});
// contagem regressiva até o início agendado (sem meses): "3 dias, 4 horas, 5 minutos, 6 segundos"
const countText = (total) => {
  let s = Math.max(0, Math.ceil(total));
  const parts = [["dia", "dias", 86400], ["hora", "horas", 3600], ["minuto", "minutos", 60]].map(([one, many, size]) => { const n = Math.floor(s / size); s -= n * size; return [n, one, many]; });
  parts.push([s, "segundo", "segundos"]);
  const first = parts.findIndex(([n], i) => n > 0 || i === parts.length - 1);
  return parts.slice(first).map(([n, one, many]) => `${n} ${n === 1 ? one : many}`).join(", ");
};
// tolerância de 1,5 s: o relógio do componente pode estar até 1 s atrasado quando o início é "agora"
const startsInFuture = (h, nowMs) => Date.parse(h.startDate) - nowMs > 1500;
const localInput = (ms) => { const d = new Date(ms), p2 = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const useNow = (ms = 1000) => { const [now, setNow] = useState(Date.now); useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]); return now; };
// componentes isolados: só eles re-renderizam a cada segundo, nunca a lista inteira
function QuitTimer({ h, compact }) {
  const now = useNow(1000), secs = quitSeconds(h, now);
  const next = MILESTONES.find((m) => secs < m[0]);
  if (startsInFuture(h, now)) return (
    <div className="space-y-0.5">
      <p role="timer" aria-label="Contagem regressiva para o início" className={`fire break-words font-extrabold ${compact ? "text-sm" : "text-xl"}`} style={{ fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>Começa em: {countText((Date.parse(h.startDate) - now) / 1000)}</p>
      {!compact && <p className="text-xs text-zinc-400">Quando chegar a hora, o cronômetro de abstinência começa sozinho.</p>}
    </div>
  );
  return (
    <div className="space-y-0.5">
      <p role="timer" aria-label="Tempo sem recaída" className={`fire break-words font-extrabold ${compact ? "text-sm" : "text-xl"}`} style={{ fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>{abstText(secs)}</p>
      {!compact && <p className="text-xs text-zinc-400">{next ? `Próximo marco: ${next[1]} (+${next[2]} XP)` : "Todos os marcos conquistados!"}</p>}
    </div>
  );
}
function QuitSince({ h }) {
  const now = useNow(1000);
  return `Abandonar vício • ${startsInFuture(h, now) ? "começa em" : "desde"} ${new Date(h.startDate).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}`;
}
function QuitRecord({ h }) {
  const now = useNow(1000), best = Math.max(h.bestStreakSeconds || 0, quitSeconds(h, now));
  return <span className="text-xs text-zinc-400">Recorde pessoal: <b className="text-white" style={{ fontVariantNumeric: "tabular-nums" }}>{abstText(best)}</b></span>;
}
// marcações da semana atual (seg a dom) dos hábitos de construção: concluídas / programadas
const weekMarks = (data, today) => {
  const mon = add(today, -((date(today).getDay() + 6) % 7));
  let total = 0, done = 0;
  data.habits.forEach((h) => { if (h.archived) return; for (let i = 0; i < 7; i++) { const k = add(mon, i); if (scheduled(h, k)) { total++; if (statusOf(data, h, k) === "done") done++; } } });
  return { done, total };
};
const progressOf = (data, today) => {
  const days = new Set();
  let habits = 0, tasks = 0, workouts = 0;
  const from = add(today, -1500);
  data.habits.forEach((h) => {
    for (let k = h.start > from ? h.start : from; k <= today; k = add(k, 1)) {
      if (scheduled(h, k) && statusOf(data, h, k) === "done") { habits++; days.add(k); }
    }
  });
  data.tasks.forEach((t) => { if (t.s === "done") { tasks++; days.add(t.date); } });
  Object.keys(data.workout).forEach((k) => { if (data.workout[k].applied) { workouts++; days.add(k); } });
  let quitXp = 0, quitMarks = 0;
  data.habits.forEach((h) => { if (h.type === "quit") { const all = [...(h.claimed || []), ...(h.relapses || []).flatMap((r) => r.claimed || [])]; quitMarks += all.length; quitXp += xpOfClaims(all); } });
  const goals = data.goals.filter((g) => g.current >= g.total).length;
  const scans = data.meals.filter((m) => m.scan).length;
  let sleeps = 0, sleepBonus = 0;
  Object.keys(data.sleep || {}).forEach((k) => { if (k <= today) { sleeps++; days.add(k); if (data.sleep[k].min >= data.sleepGoal) sleepBonus++; } });
  const xp = habits * 10 + tasks * 15 + workouts * 30 + goals * 50 + scans * 30 + sleeps * 15 + sleepBonus * 10 + quitXp;
  const level = levelOf(xp), band = 200 * level, into = xp - 100 * level * (level - 1);
  let streak = 0, k = days.has(today) ? today : add(today, -1);
  while (days.has(k)) { streak++; k = add(k, -1); }
  return { xp, level, band, into, pct: pct(into, band), streak, habits, tasks, workouts, goals, scans, sleeps, quitMarks };
};

/* ---------- dados iniciais (vazios), validação e backup ---------- */
const emptyData = () => ({
  habits: [], tasks: [], goals: [], meals: [], txs: [], favorites: [], plans: [], profile: { name: "", weight: null, height: null, birth: "", avatar: "", onboarded: false },
  water: {}, waterGoal: 2000, kcalGoal: 2000, workout: {}, waterShortcuts: [200, 300, 500, 1000], macroGoals: null, sleep: {}, sleepGoal: 480, restDays: [],
});
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const isStr = (x) => typeof x === "string";
const isNum = (x) => typeof x === "number" && Number.isFinite(x);
const isDay = (x) => isStr(x) && /^\d{4}-\d{2}-\d{2}$/.test(x);
// confere o formato e completa campos criados em versões novas; lança erro se algo estiver inválido
const normalize = (raw) => {
  const fail = (what) => { throw new Error(`Dados inválidos em: ${what}.`); };
  if (!isObj(raw)) fail("arquivo");
  const list = (value, name, valid, fill) => {
    if (!Array.isArray(value)) fail(name);
    return value.map((x) => (isObj(x) && isStr(x.id) && valid(x) ? fill(x) : fail(name)));
  };
  const same = (x) => x;
  const objects = (value, name) => {
    if (value === undefined) return {};
    if (!isObj(value) || !Object.values(value).every(isObj)) fail(name);
    return value;
  };
  const workout = objects(raw.workout, "treinos realizados");
  Object.values(workout).forEach((w) => {
    if (w.done !== undefined && !(isObj(w.done) && Object.values(w.done).every(Array.isArray))) fail("séries");
    if (w.applied !== undefined && !(isObj(w.applied) && Array.isArray(w.applied.habits) && Array.isArray(w.applied.goals))) fail("treinos concluídos");
  });
  const water = raw.water === undefined ? {} : raw.water;
  if (!isObj(water) || !Object.values(water).every(isNum)) fail("água");
  return {
    habits: list(raw.habits, "hábitos", (h) => isStr(h.name) && isDay(h.start) && isObj(h.freq) && (h.freq.type === "days" ? Array.isArray(h.freq.days) : h.freq.every >= 1),
      (h) => {
        const base = { ...h, log: objects(h.log, "registros de hábitos"), target: h.target >= 1 ? h.target : 1, unit: h.unit || "", time: h.time || "", archived: !!h.archived, type: h.type === "quit" ? "quit" : "build" };
        if (base.type !== "quit") return base;
        if (!isStr(h.startDate) || Number.isNaN(Date.parse(h.startDate))) fail("vícios");
        return { ...base, bestStreakSeconds: isNum(h.bestStreakSeconds) && h.bestStreakSeconds >= 0 ? Math.floor(h.bestStreakSeconds) : 0,
          claimed: Array.isArray(h.claimed) ? h.claimed.filter(isNum) : [],
          relapses: Array.isArray(h.relapses) ? h.relapses.filter((r) => isObj(r) && isStr(r.at) && isNum(r.seconds) && r.seconds >= 0).map((r) => ({ at: r.at, seconds: Math.floor(r.seconds), start: isStr(r.start) ? r.start : "", claimed: Array.isArray(r.claimed) ? r.claimed.filter(isNum) : [] })) : [] };
      }),
    tasks: list(raw.tasks, "tarefas", (t) => isStr(t.title) && isDay(t.date), (t) => ({ ...t, time: t.time || "" })),
    goals: list(raw.goals, "metas", (g) => isStr(g.name) && g.total > 0 && isNum(g.current) && g.step > 0, (g) => ({ ...g, link: g.link || "", photo: isStr(g.photo) && /^data:image\/(jpeg|png|webp);base64,/.test(g.photo) ? g.photo : "", crop: isObj(g.crop) && [g.crop.x, g.crop.y].every((n) => isNum(n) && n >= 0 && n <= 100) && isNum(g.crop.z) && g.crop.z >= 1 && g.crop.z <= 2.5 ? { x: g.crop.x, y: g.crop.y, z: g.crop.z } : null })),
    meals: list(raw.meals, "refeições", (m) => isStr(m.name) && isDay(m.date) && isNum(m.kcal), (m) => ({ ...m, protein: isNum(m.protein) ? m.protein : 0, carbs: isNum(m.carbs) ? m.carbs : 0, fat: isNum(m.fat) ? m.fat : 0, fiber: isNum(m.fiber) ? m.fiber : 0, scan: !!m.scan })),
    txs: list(raw.txs, "finanças", (t) => isStr(t.desc) && isStr(t.cat) && isDay(t.date) && isNum(t.value) && (t.type === "in" || t.type === "out"), same),
    favorites: list(raw.favorites || [], "favoritas", (m) => isStr(m.name) && isNum(m.kcal), (m) => ({ ...m, protein: isNum(m.protein) ? m.protein : 0, carbs: isNum(m.carbs) ? m.carbs : 0, fat: isNum(m.fat) ? m.fat : 0, fiber: isNum(m.fiber) ? m.fiber : 0 })),
    plans: list(raw.plans, "fichas de treino", (p) => isStr(p.name) && Array.isArray(p.exercises), (p) => ({
      ...p, days: Array.isArray(p.days) ? p.days : [],
      exercises: list(p.exercises, "exercícios", (e) => isStr(e.name) && e.sets >= 1 && e.sets <= 20 && isNum(e.load), same),
    })),
    water, workout,
    profile: (() => {
      const r = isObj(raw.profile) ? raw.profile : {}, pick = (v, list) => list.includes(v) ? v : "";
      return { name: isStr(r.name) ? r.name.slice(0, 40) : "", weight: isNum(r.weight) && r.weight >= 30 && r.weight <= 300 ? r.weight : null, height: isNum(r.height) && r.height >= 100 && r.height <= 250 ? r.height : null, birth: isStr(r.birth) && ageOf(r.birth) !== null ? r.birth : "",
        sex: pick(r.sex, ["M", "F"]), age: isNum(r.age) && r.age >= 12 && r.age <= 100 ? Math.round(r.age) : null, focus: pick(r.focus, FOCUS.map((x) => x[0])), goal: pick(r.goal, GOALS.map((x) => x[0])), activity: pick(r.activity, ACTIVITY.map((x) => x[0])), sport: isStr(r.sport) ? r.sport.slice(0, 40) : "", avatar: isStr(r.avatar) && r.avatar.length < 400000 && /^data:image\/(jpeg|png|webp);base64,/.test(r.avatar) ? r.avatar : "", onboarded: r.onboarded === true };
    })(),
    waterGoal: raw.waterGoal >= 250 ? raw.waterGoal : 2000,
    waterShortcuts: Array.isArray(raw.waterShortcuts) && raw.waterShortcuts.length <= 12 && raw.waterShortcuts.every((n) => isNum(n) && n >= 1 && n <= 5000) ? raw.waterShortcuts : [200, 300, 500, 1000],
    kcalGoal: raw.kcalGoal > 0 ? raw.kcalGoal : 2000,
    sleep: (() => {
      const sleep = raw.sleep === undefined ? {} : raw.sleep;
      const t = (x) => isStr(x) && /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
      if (!isObj(sleep) || !Object.entries(sleep).every(([k, v]) => isDay(k) && isObj(v) && t(v.bed) && t(v.wake) && isNum(v.min) && v.min >= 1 && v.min <= 1440 && SLEEP_Q.includes(v.q))) fail("sono");
      return sleep;
    })(),
    restDays: Array.isArray(raw.restDays) ? [...new Set(raw.restDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [],
    sleepGoal: isNum(raw.sleepGoal) && raw.sleepGoal >= 180 && raw.sleepGoal <= 840 ? Math.round(raw.sleepGoal) : 480,
    macroGoals: isObj(raw.macroGoals) && ["protein", "carbs", "fat", "fiber"].every((k) => isNum(raw.macroGoals[k]) && raw.macroGoals[k] >= 0 && raw.macroGoals[k] <= 2000) ? { protein: raw.macroGoals.protein, carbs: raw.macroGoals.carbs, fat: raw.macroGoals.fat, fiber: raw.macroGoals.fiber } : null,
  };
};
const parseBackup = (content) => {
  let json;
  try { json = JSON.parse(content); } catch (e) { throw new Error("O arquivo não é um JSON válido."); }
  return normalize(isObj(json) && json.data ? json.data : json);
};
const backupText = (data) => JSON.stringify({ app: "rotina-mono", version: 1, exportedAt: new Date().toISOString(), data }, null, 2);

const STORE = "rotina-pb:v2";
const load = () => {
  let saved = null;
  try {
    saved = localStorage.getItem(STORE);
    if (saved) return normalize(JSON.parse(saved));
  } catch (e) {
    // preserva uma cópia do que não pôde ser lido antes de começar vazio
    try { if (saved) localStorage.setItem(STORE + ":recuperacao", saved); } catch (x) { /* sem acesso */ }
  }
  return emptyData();
};

/* ---------- componentes base ---------- */
const CSS = `
 @import url("https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap");
 .rt{background:#000;color:#fff;font-family:Outfit,Inter,ui-sans-serif,system-ui,sans-serif;height:100vh;height:100dvh;min-height:560px;color-scheme:dark}
 .rt .glow{background:radial-gradient(70% 34% at 92% -2%,rgba(255,75,20,.34),rgba(255,75,20,0) 72%),radial-gradient(60% 30% at 8% 0%,rgba(255,75,20,.07),rgba(255,75,20,0) 70%),#050505}
 .rt .card{background:#161718;border:0;border-radius:28px;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
 .rt .sheet-card{background:#111114;border-radius:26px 26px 0 0}
 .rt .soft{background:#232426}
 .rt .field{width:100%;min-width:0;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:11px 14px;font-size:16px;color:#fff}
 .rt .field::placeholder{color:#71717A}
 .rt .fire{color:#FF3B00}
 .rt .bg-fire{background:#FF3B00}
 .rt .btn-main{background:linear-gradient(135deg,#FFA23A,#FF5A1F);color:#2A0A00}
 .rt .bd-fire{border-color:#FF3B00}
 .rt .bg-rest{background:#38BDF8}
 .rt .bd-rest{border-color:#38BDF8}
 .rt .card-rest{border-color:rgba(56,189,248,.35)}
 .rt .tag-auto{display:inline-block;padding:1px 8px;border-radius:9999px;font-size:11px;font-weight:600}
 .rt .tag-auto.fire{color:#FF3B00;background:rgba(255,59,0,.12);border:1px solid rgba(255,59,0,.35)}
 .rt .tag-auto.rest{color:#38BDF8;background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.4)}
 .rt .chip-rest{background:rgba(56,189,248,.16);border:1px solid #38BDF8;color:#38BDF8}
 .rt .fillbar{background:linear-gradient(90deg,#FF3B00,#FF9A1F)}
 .rt .tint{background:rgba(255,59,0,.12);border:1px solid rgba(255,59,0,.4)}
 .rt .ghost{border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#fff}
 .rt .quick{border:0;background:#202123}
 .rt .quick:active{background:#FF3B00}
 .rt .icon-circle{display:flex;align-items:center;justify-content:center;flex-shrink:0;width:48px;height:48px;border-radius:9999px;background:#1B1B1F;font-size:22px;font-family:"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif}
 .rt .pill-type{display:inline-block;padding:1px 10px;border-radius:9999px;font-size:12px;font-weight:500;color:#8B93FF;background:rgba(99,102,241,.14);border:1px solid rgba(129,140,248,.28)}
 .rt .pill-type.dim{color:#52525B;background:transparent;border-color:#27272A}
 .rt .status-off{border:2px solid #3F3F46;background:transparent}
 .rt .status-part{border:2px solid #FF3B00;background:rgba(255,59,0,.12);color:#FF3B00}
 .rt .pill-new{display:flex;align-items:center;gap:6px;flex-shrink:0;padding:9px 16px;border-radius:9999px;background:linear-gradient(135deg,#FFA23A,#FF5A1F);color:#2A0A00;font-weight:600;font-size:15px;box-shadow:0 6px 18px rgba(255,90,31,.28)}
 .rt .avatar{display:flex;align-items:center;justify-content:center;flex-shrink:0;width:44px;height:44px;border-radius:9999px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);color:#E4E4E7}
 .rt .streak{display:flex;align-items:center;gap:6px;flex-shrink:0;padding:10px 16px;border-radius:9999px;background:rgba(255,59,0,.12);border:1px solid rgba(255,59,0,.45);color:#FF3B00;font-weight:700}
 .rt .day{flex:0 0 calc((100% - 36px) / 7);min-width:0;display:flex;flex-direction:column;align-items:center;gap:6px;padding:4px 0;border:0;background:none;color:#A1A1AA;font-size:13px;font-weight:600}
 .rt .day b{display:grid;place-items:center;width:38px;height:38px;border-radius:9999px;font-size:16px;font-weight:600;color:#fff}
 .rt .day.on{color:#fff}
 .rt .day.on b{background:linear-gradient(145deg,#FF6A2B,#F03A00);color:#fff;box-shadow:0 4px 14px rgba(255,75,20,.35)}
 .rt .dot{width:4px;height:4px;border-radius:9999px;background:#FF3B00}
 .rt .nav{position:absolute;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:10;display:flex;gap:4px;padding:7px;border-radius:9999px;background:rgba(62,62,66,.5);-webkit-backdrop-filter:blur(22px) saturate(1.4);backdrop-filter:blur(22px) saturate(1.4);box-shadow:0 10px 30px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.08)}
 .rt .unit{color:#A1A1AA;font-weight:400}
 .rt .struck{color:#52525B;text-decoration:line-through}
 .rt .sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
 .rt .pick:focus-within{outline:2px solid #FF3B00;outline-offset:2px}
 .rt .scan-bar{position:relative;height:6px;border-radius:9999px;background:rgba(255,255,255,.08);overflow:hidden}
 .rt .scan-bar::after{content:"";position:absolute;top:0;bottom:0;left:0;width:40%;background:linear-gradient(90deg,transparent,#FF3B00,transparent);animation:scan 1s linear infinite}
 @keyframes scan{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
 @media (prefers-reduced-motion:reduce){.rt .scan-bar::after{animation:none;width:100%}}
 .rt .badge-ok{padding:3px 12px;border-radius:9999px;font-size:12px;font-weight:700;color:#4ADE80;background:rgba(34,197,94,.14);border:1px solid rgba(74,222,128,.4)}
 .rt .photo-fade{background:linear-gradient(to top,#121215,rgba(18,18,21,0))}
 .rt .phone{position:relative}
 .rt .z-20{position:absolute;inset:0;z-index:30}
 .rt .nav-btn{position:relative;display:grid;place-items:center;width:50px;height:50px;border-radius:9999px;color:#D4D4D8;background:none;border:0}
 .rt .nav-btn[aria-current=page]{background:linear-gradient(145deg,#FF6A2B,#E8400C);color:#fff;box-shadow:0 4px 14px rgba(255,75,20,.4)}
 .rt .topbar{display:flex;align-items:center;gap:8px;padding:16px 16px 6px}
 .rt .greet{flex:1;min-width:0;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:20px;font-weight:500;letter-spacing:-.02em}
 .rt .main{min-height:0;flex:1;overflow-y:auto;padding:0 16px 120px}
 .rt .hero{padding:14px 0 18px}
 .rt .hero-eyebrow{margin:0;font-size:12px;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#D4D4D8}
 .rt .hero-title{margin:6px 0 14px;font-size:48px;line-height:1.02;font-weight:500;letter-spacing:-.04em}
 .rt .hero-chip{display:inline-flex;align-items:center;gap:8px;margin:0;padding:8px 14px;border-radius:9999px;background:rgba(255,80,30,.13);font-size:14px;font-weight:500;color:#F4F4F5}
 .rt .hero-chip svg{color:#FF5A1F;flex-shrink:0}
 .rt .bento{display:grid;grid-template-columns:1.12fr 1fr;grid-auto-rows:auto;gap:12px}
 .rt .tile{position:relative;overflow:hidden;min-width:0;display:flex;flex-direction:column;justify-content:space-between;gap:8px;padding:16px;border:0;border-radius:28px;background:#161718;color:#fff;text-align:left;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
 .rt .tile.big{grid-row:span 2;background:linear-gradient(160deg,#4a3326 0%,#262220 46%,#1a1a1a 100%)}
 .rt .tile{min-height:112px}
 .rt .tile.wide{min-height:0;grid-column:span 2;flex-direction:row;align-items:center;justify-content:space-between;padding:14px 18px}
 .rt .tile.wide .t-value{font-size:26px}
 .rt .tile .t-label{position:relative;z-index:1;display:flex;align-items:center;gap:7px;font-size:14px;font-weight:500;color:#E4E4E7}
 .rt .tile .t-label svg{color:#FF7A3D;flex-shrink:0}
 .rt .tile .t-value{position:relative;z-index:1;font-size:34px;line-height:1.05;font-weight:500;letter-spacing:-.03em;word-break:break-word}
 .rt .tile .t-value b{font-weight:500}
 .rt .tile .t-value .unit{font-size:14px;font-weight:500;letter-spacing:0}
 .rt .tile .t-extra{position:relative;z-index:1;font-size:12px;color:#A1A1AA}
 .rt .tile.big .t-value b,.rt .tile.big .t-value span{display:block;font-size:40px;line-height:1}
 .rt .tile.big .t-value .unit{font-size:40px;color:#fff}
 .rt .art{position:absolute;pointer-events:none}
 .rt .art-dumb{right:-18%;top:34%;width:104%;opacity:.8}
 .rt .art-web{right:-10px;top:-6px;width:58%;max-width:230px;height:auto}
 .rt .has-art{position:relative;overflow:hidden}
 .rt .has-art>*:not(.art){position:relative;z-index:1}
 .rt .has-art .art-web{right:-46px;top:-34px;width:50%;opacity:.95}
 .rt .goal-empty{position:relative;overflow:hidden;padding:22px;min-height:290px;display:flex;flex-direction:column;align-items:flex-start;gap:12px}
 .rt .goal-empty>*:not(.art){position:relative;z-index:1}
 .rt .goal-empty h3{margin:6px 0 0;max-width:62%;font-size:26px;line-height:1.1;font-weight:500;letter-spacing:-.03em}
 .rt .goal-empty p{margin:0;max-width:62%;font-size:14px;line-height:1.35;color:#D4D4D8}
 .rt .goal-ico{display:grid;place-items:center;width:52px;height:52px;border-radius:18px;background:rgba(255,80,30,.16);color:#FF7A3D}
 .rt .auth-bg{background:radial-gradient(90% 38% at 50% -6%,rgba(255,75,20,.30),rgba(255,75,20,0) 72%),#050505}
 .rt .auth-head{padding:18px 0 14px;text-align:center}
 .rt .auth-tag{margin:18px 0 0;font-size:16px;font-weight:400;color:#B4B4BA;letter-spacing:.01em}
 .rt .auth-card{background:#161718;border-radius:24px;padding:20px;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
 .rt .seg{display:flex;gap:4px;padding:4px;border-radius:9999px;background:#0D0D0E}
 .rt .seg-btn{flex:1;min-width:0;padding:11px 8px;border:0;border-radius:9999px;background:none;color:#A1A1AA;font-size:15px;font-weight:600}
 .rt .seg-btn[aria-pressed=true]{background:#2B2C2F;color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.35)}
 .rt .auth .field{background:#141414;border:0;border-radius:18px;padding:15px 18px;font-size:16px}
 .rt .auth .card .field,.rt .auth .auth-card .field{background:#0F0F10}
 .rt .auth .btn-main{padding:15px 22px;font-size:16px;border-radius:9999px;background:linear-gradient(135deg,#FF8A2B,#FF4B14);color:#fff;box-shadow:0 8px 22px rgba(255,75,20,.32)}
 .rt .auth .btn-main:disabled{opacity:.5;box-shadow:none}
 .rt .auth .ghost{background:#202123;border:0;padding:14px 20px;font-size:15px;font-weight:500;color:#fff}
 .rt .auth-or{display:flex;align-items:center;gap:12px;margin:18px 0 14px;font-size:12px;color:#71717A}
 .rt .auth-or span{height:1px;flex:1;background:rgba(255,255,255,.08)}
 .rt .auth-social{display:flex;flex-direction:column;gap:10px}
 .rt .auth-social>*:last-child{margin-bottom:0}
 .rt .auth-or{margin:16px 0 12px}
 .rt .auth-demo{align-self:center;border:0;background:none;padding:8px 12px;font-size:12px;color:#71717A;text-decoration:underline}
 .rt .hide-scroll{scrollbar-width:none}.rt .hide-scroll::-webkit-scrollbar{display:none}
 .rt button:focus-visible,.rt .field:focus-visible{outline:2px solid #FF3B00;outline-offset:2px}
 .rt.light{background:#F5F5F7;color:#111111;color-scheme:light}
 .rt.light .glow{background:radial-gradient(130% 30% at 50% -4%,rgba(255,59,0,.12),rgba(255,59,0,0) 70%),#F5F5F7}
 .rt.light .card{background:#FFFFFF;border:0;box-shadow:0 1px 3px rgba(0,0,0,.07)}
 .rt.light .sheet-card{background:#FFFFFF}
 .rt.light .soft,.rt.light .icon-circle{background:#EDEDF0}
 .rt.light .field{background:#FFFFFF;border-color:rgba(0,0,0,.18);color:#111111}
 .rt.light .field::placeholder{color:#9CA3AF}
 .rt.light .ghost{border-color:rgba(0,0,0,.14);background:rgba(0,0,0,.04);color:#111111}
 .rt.light .quick{border-color:rgba(0,0,0,.1);background:rgba(0,0,0,.03)}
 .rt.light .pill-new{color:#111111}
 .rt.light .avatar{color:#111111}
 .rt.light .day{background:none;border:0;color:#6B7280}
 .rt.light .day b{color:#111111}
 .rt.light .day.on{color:#111111}
 .rt.light .day.on b{color:#fff}
 .rt.light .nav{background:rgba(255,255,255,.7);border-top-color:transparent;box-shadow:0 10px 30px rgba(0,0,0,.14)}
 .rt.light .unit{color:#6B7280}
 .rt.light .struck{color:#9CA3AF}
 .rt.light .scan-bar{background:rgba(0,0,0,.08)}
 .rt.light .pill-type.dim{color:#9CA3AF;border-color:#D4D4D8}
 .rt.light .status-off{border-color:#C4C4CC}
 .rt.light .tag-auto.rest,.rt.light .chip-rest{color:#0369A1}
 .rt.light .photo-fade{background:linear-gradient(to top,#FFFFFF,rgba(255,255,255,0))}
 .rt.light .text-white{color:#111111}
 .rt.light .text-zinc-200{color:#27272A}
 .rt.light .text-zinc-300{color:#3F3F46}
 .rt.light .nav-btn{color:#52525B}
 .rt.light .nav-btn[aria-current=page]{color:#fff}
 .rt.light .hero-eyebrow{color:#52525B}
 .rt.light .hero-chip{color:#27272A}
 .rt.light .tile{background:#FFFFFF;color:#111111;box-shadow:0 1px 3px rgba(0,0,0,.07)}
 .rt.light .tile.big{background:linear-gradient(160deg,#FFE9DC,#FFFFFF 70%)}
 .rt.light .tile .t-label{color:#27272A}
 .rt.light .tile.big .t-value .unit{color:#111111}
 .rt.light .auth-bg{background:radial-gradient(90% 38% at 50% -6%,rgba(255,75,20,.16),rgba(255,75,20,0) 72%),#F5F5F7}
 .rt.light .auth-card{background:#FFFFFF;box-shadow:0 1px 3px rgba(0,0,0,.07)}
 .rt.light .seg{background:#EDEDF0}
 .rt.light .seg-btn[aria-pressed=true]{background:#FFFFFF;color:#111111;box-shadow:0 1px 4px rgba(0,0,0,.12)}
 .rt.light .auth .field,.rt.light .auth .auth-card .field{background:#F0F0F2;color:#111111}
 .rt.light .auth .ghost{background:#EDEDF0;color:#111111}
 .rt.light .auth-tag{color:#52525B}
 .rt.light .goal-ico{background:rgba(255,80,30,.12)}
 .rt.light .goal-empty p{color:#52525B}
 .rt.light .avatar{background:rgba(0,0,0,.05);border-color:rgba(0,0,0,.12)}
 .rt.light .text-zinc-400{color:#52525B}
 .rt.light .text-zinc-500{color:#71717A}
 .rt.light .text-zinc-600{color:#A1A1AA}
 .rt.light .bg-zinc-700{background-color:#D4D4D8}
 .rt.light .bg-zinc-800{background-color:#E4E4E7}
 .rt.light .bg-zinc-900{background-color:#F0F0F2}
 .rt.light .border-zinc-500,.rt.light .border-zinc-600,.rt.light .border-zinc-700{border-color:#D4D4D8}
 .rt.light .border-zinc-800,.rt.light .divide-zinc-800>*{border-color:#E4E4E7}
 .rt.light .bg-fire,.rt.light .bg-fire.text-white{color:#FFFFFF}
 .rt.light .status-part,.rt.light .fire,.rt.light .streak{color:#FF3B00}
 .rt.light .badge-ok{color:#15803D;background:rgba(34,197,94,.12);border-color:rgba(21,128,61,.35)}
 .rt .ob{padding:0}
 .rt .ob-top{display:flex;align-items:center;justify-content:space-between;padding:18px 20px 12px}
 .rt .ob-back{display:flex;align-items:center;gap:2px;color:#A1A1AA;font-size:14px;background:none;border:0;padding:6px 8px 6px 0;cursor:pointer}
 .rt .ob-step{font-size:13px;color:#A1A1AA;font-weight:500}
 .rt .ob-bar{height:4px;margin:0 20px;border-radius:4px;background:#1c1c1c;overflow:hidden}
 .rt .ob-bar i{display:block;height:100%;border-radius:4px;background:linear-gradient(90deg,#FF5A1F,#FF8A3D);transition:width .35s ease}
 .rt .ob-body{flex:1;overflow-y:auto;padding:30px 20px 12px;display:flex;flex-direction:column;gap:14px}
 .rt .ob-body h1{font-size:28px;line-height:1.15;font-weight:700;letter-spacing:-.02em;color:#fff}
 .rt .ob-body>p{font-size:14px;color:#A1A1AA;margin-top:-6px}
 .rt .ob-label{font-size:13px;color:#A1A1AA;margin:8px 0 -4px!important}
 .rt .ob-label span{opacity:.7}
 .rt .ob-field{width:100%;background:#141414;border:0;outline:0;border-radius:18px;padding:18px 20px;font-size:18px;color:#fff;margin-top:6px}
 .rt .ob-field:focus,.rt .ob-num div:focus-within{box-shadow:0 0 0 2px rgba(255,90,31,.7)}
 .rt .ob-list{display:flex;flex-direction:column;gap:10px}
 .rt .ob-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
 .rt .ob-seg{display:grid;grid-template-columns:1fr 1fr;gap:10px}
 .rt .ob-opt{background:#171717;color:#E4E4E7;border:1.5px solid transparent;border-radius:20px;padding:16px 18px;text-align:left;font-size:15px;font-weight:500;cursor:pointer;transition:all .15s}
 .rt .ob-seg .ob-opt{text-align:center}
 .rt .ob-opt.on{border-color:#FF5A1F;box-shadow:0 0 22px rgba(255,90,31,.32);color:#fff;background:#1d130e}
 .rt .ob-nums{display:flex;flex-direction:column;gap:10px}
 .rt .ob-num{display:block}
 .rt .ob-num>span{display:block;font-size:13px;color:#A1A1AA;margin:0 0 6px 4px}
 .rt .ob-num div{display:flex;align-items:baseline;gap:8px;background:#141414;border-radius:20px;padding:12px 20px}
 .rt .ob-num input{flex:1;min-width:0;background:none;border:0;outline:0;color:#fff;font-size:34px;font-weight:700;width:100%}
 .rt .ob-num em{font-style:normal;color:#A1A1AA;font-size:15px}
 .rt .ob-err{color:#FF8A6B;font-size:13px}
 .rt .ob-foot{padding:12px 20px 24px;display:flex;flex-direction:column;gap:6px}
 .rt .ob-cta{color:#fff;border:0;font-weight:700;width:100%;padding:17px;font-size:16px;border-radius:999px}
 .rt .ob-skip{background:none;border:0;color:#FF8A3D;font-size:15px;font-weight:600;padding:12px;cursor:pointer}
 .rt .ob-bento{display:grid;grid-template-columns:1fr 1fr;gap:10px}
 .rt .ob-tile{background:#171717;border-radius:24px;padding:18px;display:flex;flex-direction:column;gap:4px}
 .rt .ob-tile.wide{grid-column:1/-1;background:linear-gradient(160deg,#2a140b,#171717 70%)}
 .rt .ob-tile small{font-size:12px;color:#A1A1AA}
 .rt .ob-tile b{font-size:36px;font-weight:700;color:#fff;line-height:1.1}
 .rt .ob-tile b.sm{font-size:20px}
 .rt .ob-tile b span{font-size:14px;color:#A1A1AA;font-weight:500}
 .rt .ob-tile em{font-style:normal;font-size:12px;color:#FF8A3D}
 .rt.light .ob-body h1,.rt.light .ob-tile b{color:#111}
 .rt.light .ob-field,.rt.light .ob-num div{background:#EDEDF0}
 .rt.light .ob-field,.rt.light .ob-num input{color:#111}
 .rt.light .ob-opt{background:#fff;color:#27272A;box-shadow:0 1px 3px rgba(0,0,0,.07)}
 .rt.light .ob-opt.on{background:#FFF1EA;color:#111}
 .rt.light .ob-tile{background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.07)}
 .rt.light .ob-tile.wide{background:linear-gradient(160deg,#FFE9DC,#fff 70%)}
 .rt.light .ob-bar{background:#E4E4E7}
 .rt .page-title{font-size:26px;font-weight:600;letter-spacing:-.03em}
 .rt .sub-chip{margin:2px 0 14px}
 .rt .lvl{padding:6px 0 2px}
 .rt .lvl-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:8px}
 .rt .lvl-title{margin:0;font-size:26px;line-height:1.1;font-weight:600;letter-spacing:-.03em}
 .rt .lvl-xp{font-size:12px;font-weight:500;color:#A1A1AA}
 .rt .lvl-row{display:flex;align-items:center;gap:12px}
 .rt .lvl-row .hero-chip{flex:0 0 auto;padding:6px 12px;font-size:13px}
 .rt .xp-bar{flex:1;min-width:40px;height:6px;border-radius:9999px;background:rgba(255,255,255,.1);overflow:hidden}
 .rt .xp-bar i{display:block;height:100%;border-radius:9999px;background:linear-gradient(90deg,#FF8A3D,#FF4B14);transition:width .4s ease}
 .rt .bento{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
 .rt .tile{min-height:92px;padding:12px;border-radius:22px;gap:4px}
 .rt .tile.big{grid-row:auto;grid-column:auto}
 .rt .tile.wide{grid-column:1/-1;min-height:0;padding:10px 16px}
 .rt .tile .t-label{font-size:12px;gap:5px}
 .rt .tile .t-label svg{width:14px;height:14px}
 .rt .tile .t-value{font-size:20px}
 .rt .tile.wide .t-value{font-size:20px}
 .rt .tile .t-value .unit{font-size:11px}
 .rt .tile.big .t-value b,.rt .tile.big .t-value span{display:block;font-size:17px;line-height:1.1}
 .rt .tile.big .t-value .unit{font-size:17px}
 .rt .tile .t-extra{font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .rt .day span:first-child{font-size:12px}
 .rt .nav{gap:2px;padding:6px}
 .rt .nav-btn{width:46px;height:46px;transition:width .25s ease,background .2s}
 .rt .nav-btn[aria-current=page]{display:flex;align-items:center;justify-content:center;gap:8px;width:auto;padding:0 18px}
 .rt .nav-btn[aria-current=page] .sr{position:static;width:auto;height:auto;margin:0;clip:auto;overflow:visible;font-size:14px;font-weight:600;color:#fff}
 .rt .main{padding-bottom:calc(112px + env(safe-area-inset-bottom,0px))}
 .rt.light .lvl-xp{color:#52525B}
 .rt.light .xp-bar{background:rgba(0,0,0,.1)}
 .rt .avatar-img{width:100%;height:100%;border-radius:9999px;object-fit:cover}
 .rt .avatar{overflow:hidden;padding:0}
 .rt.light .avatar-big{background:#EDEDF0}
 .rt.light .avatar-badge{border-color:#F5F5F7}
 .rt .avatar-pick{display:flex;flex-direction:column;align-items:center;gap:6px;margin:4px 0 24px}
 .rt .avatar-wrap{position:relative;flex-shrink:0}
 .rt .avatar-big{display:grid;place-items:center;width:100%;height:100%;aspect-ratio:1/1;border-radius:9999px;overflow:hidden;flex-shrink:0;background:#1B1B1F;color:#A1A1AA;border:2px solid rgba(255,90,31,.55);box-shadow:0 0 24px rgba(255,90,31,.2);padding:0;cursor:pointer}
 .rt .avatar-big img{width:100%;height:100%;max-width:none;object-fit:cover;display:block}
 .rt .avatar-badge{position:absolute;right:2px;bottom:2px;display:grid;place-items:center;width:30px;height:30px;border-radius:9999px;background:linear-gradient(145deg,#FF6A2B,#E8400C);color:#fff;border:2px solid #050505;pointer-events:none}
 .rt .icon-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
 .rt .icon-opt{display:grid;place-items:center;aspect-ratio:1/1;border-radius:16px;background:#1B1B1F;color:#D4D4D8;border:1.5px solid transparent;cursor:pointer}
 .rt .icon-opt.on{background:rgba(255,90,31,.16);border-color:#FF5A1F;color:#FF8A3D}
 .rt .icon-circle svg{color:#FF8A3D}
 .rt.light .icon-opt{background:#EDEDF0;color:#3F3F46}
 .rt.light .icon-opt.on{background:#FFE9DC;color:#E8400C}
 .rt.light .avatar-badge{border-color:#F5F5F7}
 .crop-modal{position:fixed;inset:0;z-index:9500;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center;padding:16px;font-family:inherit}
 .crop-card{width:100%;max-width:380px;display:flex;flex-direction:column;align-items:center;gap:14px;color:#fff}
 .crop-card h3{margin:0;font-size:20px;font-weight:600}
 .crop-card p{margin:-8px 0 0;font-size:13px;color:#A1A1AA;text-align:center}
 .crop-stage{position:relative;overflow:hidden;border-radius:12px;background:#000;touch-action:none;cursor:grab;user-select:none}
 .crop-stage img{position:absolute;left:50%;top:50%;max-width:none;transform-origin:center;pointer-events:none}
 .crop-mask{position:absolute;inset:0;border-radius:9999px;box-shadow:0 0 0 999px rgba(0,0,0,.62);border:2px solid #FF5A1F;pointer-events:none}
 .crop-zoom{width:100%;max-width:300px;accent-color:#FF5A1F}
 .crop-actions{display:flex;gap:10px;width:100%}
 .crop-actions button{flex:1;padding:14px;border-radius:9999px;font-size:15px;font-weight:700;border:0;cursor:pointer}
 .crop-cancel{background:#27272A;color:#fff}
 .crop-save{color:#fff}
 .rt .sync-spin{width:34px;height:34px;border-radius:9999px;border:3px solid rgba(255,255,255,.12);border-top-color:#FF5A1F;animation:syncspin .8s linear infinite}
 @keyframes syncspin{to{transform:rotate(360deg)}}
`;
const IconBtn = ({ icon: I, label, className = "", filled, ...p }) => (
  <button type="button" aria-label={label} title={label} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl hover:text-white ${filled ? "text-white" : "text-zinc-400"} ${className}`} {...p}><I size={20} fill={filled ? "currentColor" : "none"} /></button>
);
const Square = ({ icon }) => { const C = ICON_OF[icon] || Target; return <span className="icon-circle" aria-hidden="true"><C size={22} /></span>; };
const NAMES = { done: "Concluído", fail: "Falhado", partial: "Em andamento", pending: "Pendente" };
const Status = ({ s, label, onClick, disabled, rest }) => (
  <button type="button" onClick={onClick} disabled={disabled} aria-label={`${label}: ${NAMES[s]}`}
    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-90 disabled:opacity-30 ${s === "done" ? (rest ? "bg-rest text-white" : "bg-fire text-white") : s === "fail" ? "status-off text-zinc-400" : s === "partial" ? "status-part" : "status-off"}`}>
    {s === "done" && <Check size={22} strokeWidth={3.5} />}
    {s === "fail" && <X size={20} strokeWidth={3} />}
    {s === "partial" && <MoreHorizontal size={22} strokeWidth={3} />}
  </button>
);
const Bar = ({ value }) => <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><div className="fillbar h-full rounded-full transition-all duration-500" style={{ width: `${value}%` }} /></div>;
const Btn = ({ ghost, className = "", children, ...p }) => (
  <button type="button" {...p} className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold active:scale-95 ${ghost ? "ghost" : "btn-main"} ${className}`}>{children}</button>
);
const Tabs = ({ options, value, onChange }) => (
  <div className="flex gap-6 border-b border-zinc-800">
    {options.map((o) => <button type="button" key={o} onClick={() => onChange(o)} aria-pressed={value === o}
      className={`border-b-2 pb-2 text-sm font-semibold ${value === o ? "bd-fire fire" : "border-transparent text-zinc-500"}`}>{o}</button>)}
  </div>
);
const Empty = ({ children = "Nenhum item cadastrado ainda", action, onAdd }) => (
  <div className="space-y-4 px-4 py-8 text-center">
    <p className="text-sm text-zinc-400">{children}</p>
    {action && <Btn onClick={onAdd}><Plus size={16} />{action}</Btn>}
  </div>
);
const Sheet = ({ title, onClose, children }) => (
  <div className="absolute inset-0 z-20 flex items-end bg-black bg-opacity-80" onClick={onClose}>
    <div role="dialog" aria-label={title} className="card sheet-card max-h-full w-full space-y-4 overflow-y-auto p-4" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between gap-2"><h2 className="min-w-0 break-words text-base font-bold">{title}</h2><IconBtn icon={X} label="Fechar" onClick={onClose} /></div>
      {children}
    </div>
  </div>
);

/* reduz a imagem (lado maior até 960 px) e a converte em JPEG antes de guardá-la nos dados */
const drawJpeg = (img, max = 960, q = 0.72) => {
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", q);
};
const compressImage = (file, max = 960, q = 0.72) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
  reader.onload = () => {
    const img = new Image();
    img.onerror = () => reject(new Error("Esse arquivo não é uma imagem válida."));
    img.onload = () => resolve(drawJpeg(img, max, q));
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});
// o link só funciona se o ambiente liberar o site da imagem; caso contrário, avisamos
const imageFromUrl = (url, max = 960, q = 0.72) => new Promise((resolve, reject) => {
  if (!/^https:\/\/\S+$/i.test(url)) return reject(new Error("Cole um link que comece com https://"));
  const img = new Image();
  const timer = setTimeout(() => reject(new Error("O link demorou demais para responder. Tente outro ou escolha uma capa pronta.")), 10000);
  img.crossOrigin = "anonymous";
  img.onerror = () => { clearTimeout(timer); reject(new Error("Não consegui carregar esse link aqui. Escolha uma capa pronta ou envie um arquivo.")); };
  img.onload = () => {
    clearTimeout(timer);
    try { resolve(drawJpeg(img, max, q)); } catch (e) { reject(new Error("Esse site não permite usar a imagem. Escolha uma capa pronta ou envie um arquivo.")); }
  };
  img.src = url;
});
// capas prontas, desenhadas no próprio aparelho (funcionam sem internet nem galeria)
const PRESETS = [["Treino", "💪"], ["Finanças", "📈"], ["Estudos", "📚"], ["Viagem", "✈️"]];
const presetCover = (index) => {
  const canvas = document.createElement("canvas");
  canvas.width = 960; canvas.height = 400;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0B0B0D";
  ctx.fillRect(0, 0, 960, 400);
  const [cx, cy] = [[760, 90], [200, 120], [740, 340], [220, 320]][index];
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 560);
  glow.addColorStop(0, "rgba(255,59,0,0.6)");
  glow.addColorStop(1, "rgba(255,59,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 960, 400);
  ctx.font = '190px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(PRESETS[index][1], 480, 210);
  return canvas.toDataURL("image/jpeg", 0.8);
};
const CROP0 = { x: 50, y: 50, z: 1 };
// capa com enquadramento salvo: posição (object-position em %) e zoom, idênticos na edição e no card
const cropStyle = (c) => { const { x, y, z } = c || CROP0; return { objectPosition: `${x}% ${y}%`, transformOrigin: `${x}% ${y}%`, transform: `scale(${z})` }; };
// editor de recorte: imagem inteira num palco escuro, moldura na proporção da capa, grade 3x3 e recorte real no canvas
const COVER_RATIO = 12 / 5;
function CropEditor({ src, onCancel, onSave }) {
  const stage = useRef(null), drag = useRef(null);
  const [nat, setNat] = useState(null), [box, setBox] = useState(null), [v, setV] = useState(null), [err, setErr] = useState("");
  useEffect(() => { const i = new Image(); i.onload = () => setNat({ w: i.naturalWidth, h: i.naturalHeight }); i.src = src; }, [src]);
  useEffect(() => {
    const measure = () => { if (stage.current) { const r = stage.current.getBoundingClientRect(); setBox({ w: r.width, h: r.height }); } };
    measure(); window.addEventListener("resize", measure); return () => window.removeEventListener("resize", measure);
  }, []);
  useEffect(() => {
    if (!nat || !box || v) return;
    const s0 = Math.min(box.w / nat.w, box.h / nat.h), dw = nat.w * s0, dh = nat.h * s0;
    const fw = Math.min(dw, dh * COVER_RATIO), fh = fw / COVER_RATIO, tx = (box.w - dw) / 2, ty = (box.h - dh) / 2;
    setV({ s0, s: s0, tx, ty, fx: tx + (dw - fw) / 2, fy: ty + (dh - fh) / 2, fw });
  }, [nat, box, v]);
  const MIN = 80;
  const fit = (n, x) => { // mantém a imagem cobrindo a moldura
    const fh = x.fw / COVER_RATIO, s = Math.max(x.s, x.fw / n.w, fh / n.h);
    const lim = (t, f, len, size) => Math.min(f, Math.max(f + len - size * s, t));
    return { ...x, s, tx: lim(x.tx, x.fx, x.fw, n.w), ty: lim(x.ty, x.fy, fh, n.h) };
  };
  const pos = (e) => { const r = stage.current.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const down = (e) => {
    if (!v) return;
    const p = pos(e), fh = v.fw / COVER_RATIO;
    const corners = [[v.fx, v.fy], [v.fx + v.fw, v.fy], [v.fx, v.fy + fh], [v.fx + v.fw, v.fy + fh]];
    const hit = corners.findIndex(([cx, cy]) => Math.hypot(p.x - cx, p.y - cy) < 30);
    drag.current = hit >= 0 ? { mode: "resize", a: corners[3 - hit], base: v } : { mode: "pan", p, base: v };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* sem captura */ }
  };
  const move = (e) => {
    const d = drag.current; if (!d) return;
    const p = pos(e);
    if (d.mode === "pan") return setV(fit(nat, { ...d.base, tx: d.base.tx + p.x - d.p.x, ty: d.base.ty + p.y - d.p.y }));
    const b = d.base, sx = p.x >= d.a[0] ? 1 : -1, sy = p.y >= d.a[1] ? 1 : -1;
    const L = Math.max(b.tx, 0), R = Math.min(b.tx + nat.w * b.s, box.w), T = Math.max(b.ty, 0), B = Math.min(b.ty + nat.h * b.s, box.h);
    const availX = sx > 0 ? R - d.a[0] : d.a[0] - L, availY = sy > 0 ? B - d.a[1] : d.a[1] - T;
    const want = Math.max(Math.abs(p.x - d.a[0]), Math.abs(p.y - d.a[1]) * COVER_RATIO);
    const fw = Math.max(MIN, Math.min(want, availX, availY * COVER_RATIO)), fh = fw / COVER_RATIO;
    setV({ ...b, fw, fx: sx > 0 ? d.a[0] : d.a[0] - fw, fy: sy > 0 ? d.a[1] : d.a[1] - fh });
  };
  const up = () => { drag.current = null; };
  const minZ = v ? Math.max(v.fw / nat.w, v.fw / COVER_RATIO / nat.h) / v.s0 : 1;
  const zoom = (z) => setV((old) => {
    const s = Math.max(old.s0 * z, old.fw / nat.w, old.fw / COVER_RATIO / nat.h), cx = old.fx + old.fw / 2, cy = old.fy + old.fw / COVER_RATIO / 2;
    return fit(nat, { ...old, s, tx: cx - ((cx - old.tx) / old.s) * s, ty: cy - ((cy - old.ty) / old.s) * s });
  });
  const save = () => {
    try {
      const fh = v.fw / COVER_RATIO, sw = v.fw / v.s, sh = fh / v.s;
      const sx = Math.max(0, Math.min(nat.w - sw, (v.fx - v.tx) / v.s)), sy = Math.max(0, Math.min(nat.h - sh, (v.fy - v.ty) / v.s));
      const W = Math.max(60, Math.min(1200, Math.round(sw))), H = Math.round(W / COVER_RATIO);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas"); c.width = W; c.height = H;
        const ctx = c.getContext("2d"); ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
        onSave(c.toDataURL("image/jpeg", 0.88));
      };
      img.onerror = () => setErr("Não foi possível recortar a imagem.");
      img.src = src;
    } catch (e) { setErr("Não foi possível recortar a imagem."); }
  };
  const fh = v ? v.fw / COVER_RATIO : 0, line = (st) => <span style={{ position: "absolute", background: "rgba(255,255,255,.5)", ...st }} />;
  const corner = (name, st) => <span key={name} data-corner={name} style={{ position: "absolute", width: 24, height: 24, borderColor: "#fff", borderStyle: "solid", borderWidth: 0, ...st }} />;
  const btn = { padding: "8px 16px", borderRadius: 9999, fontSize: 14, fontWeight: 600, border: 0, cursor: "pointer" };
  return (
    <div role="dialog" aria-label="Recortar foto" style={{ position: "fixed", inset: 0, zIndex: 100, background: "#000", color: "#fff", display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", gap: 8 }}>
        <button type="button" onClick={onCancel} style={{ ...btn, background: "rgba(255,255,255,.12)", color: "#fff" }}>Cancelar</button>
        <span style={{ fontSize: 14, fontWeight: 600 }}>Recortar capa</span>
        <button type="button" onClick={save} disabled={!v} style={{ ...btn, background: "#FF3B00", color: "#fff", opacity: v ? 1 : 0.5 }}>Salvar</button>
      </div>
      <div ref={stage} data-testid="crop-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        style={{ position: "relative", flex: 1, minHeight: 0, overflow: "hidden", touchAction: "none", userSelect: "none", background: "#000", cursor: "grab" }}>
        {v && <img src={src} alt="Foto para recortar" draggable={false} style={{ position: "absolute", left: 0, top: 0, width: nat.w, height: nat.h, maxWidth: "none", transformOrigin: "0 0", transform: `translate(${v.tx}px,${v.ty}px) scale(${v.s})`, pointerEvents: "none" }} />}
        {v && (
          <div data-testid="crop-frame" data-rect={`${Math.round(v.fx)},${Math.round(v.fy)},${Math.round(v.fw)},${Math.round(fh)}`}
            style={{ position: "absolute", left: v.fx, top: v.fy, width: v.fw, height: fh, boxShadow: "0 0 0 9999px rgba(0,0,0,.65)", border: "1px solid rgba(255,255,255,.85)", pointerEvents: "none" }}>
            {line({ left: "33.333%", top: 0, bottom: 0, width: 1 })}{line({ left: "66.666%", top: 0, bottom: 0, width: 1 })}
            {line({ top: "33.333%", left: 0, right: 0, height: 1 })}{line({ top: "66.666%", left: 0, right: 0, height: 1 })}
            {corner("tl", { left: -2, top: -2, borderTopWidth: 3, borderLeftWidth: 3 })}{corner("tr", { right: -2, top: -2, borderTopWidth: 3, borderRightWidth: 3 })}
            {corner("bl", { left: -2, bottom: -2, borderBottomWidth: 3, borderLeftWidth: 3 })}{corner("br", { right: -2, bottom: -2, borderBottomWidth: 3, borderRightWidth: 3 })}
          </div>
        )}
        {!v && <p style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, color: "#A1A1AA" }}>Carregando imagem...</p>}
      </div>
      <div style={{ padding: "12px 16px 20px", display: "flex", flexDirection: "column", gap: 8 }}>
        {err && <p role="alert" style={{ fontSize: 13 }}>{err}</p>}
        <p style={{ fontSize: 12, color: "#A1A1AA", textAlign: "center" }}>Arraste a imagem para mover e puxe os cantos para redimensionar</p>
        <label style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 12, color: "#D4D4D8" }}>Zoom
          <input type="range" aria-label="Zoom da foto" min={Math.max(0.1, minZ)} max={6} step="any" value={v ? v.s / v.s0 : 1} onChange={(e) => zoom(Number(e.target.value))} style={{ flex: 1, minWidth: 0, accentColor: "#FF3B00" }} />
          <span style={{ width: 40, textAlign: "right" }}>{(v ? v.s / v.s0 : 1).toFixed(1)}x</span>
        </label>
      </div>
    </div>
  );
}
function PhotoField({ label, value, onChange, crop }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [url, setUrl] = useState("");
  const [editing, setEditing] = useState(null);
  const run = async (job, edit) => {
    setBusy(true); setError("");
    try { const out = await job(); if (edit) setEditing(out); else onChange(out); } catch (err) { setError(err.message || "Não foi possível usar essa imagem."); }
    setBusy(false);
  };
  const pick = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (file) run(() => compressImage(file, 2400, 0.9), true);
  };
  return (
    <div className="space-y-2 text-xs font-medium text-zinc-400">{label}
      {value && (
        <div className="relative">
          <div style={{ height: 144, overflow: "hidden", isolation: "isolate" }} className="relative h-36 w-full overflow-hidden rounded-2xl">
            <img src={value} alt="Pré-visualização da foto da meta" className="h-36 w-full object-cover" style={{ ...cropStyle(crop), width: "100%", height: 144, objectFit: "cover" }} />
          </div>
          <button type="button" aria-label="Ajustar recorte" title="Ajustar recorte" onClick={() => setEditing(value)} className="absolute left-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black bg-opacity-70 text-zinc-200"><Pencil size={16} /></button>
          <button type="button" aria-label="Remover foto" onClick={() => onChange("")} className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black bg-opacity-70 text-zinc-200"><X size={16} /></button>
        </div>
      )}
      {editing && <CropEditor src={editing} onCancel={() => setEditing(null)} onSave={(u) => { setEditing(null); onChange(u); }} />}
      <label className="ghost pick relative flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold active:scale-95">
        <Camera size={16} />{busy ? "Processando..." : value ? "Alterar foto" : "Adicionar foto"}
        <input type="file" accept="image/*" aria-label="Arquivo da foto" className="sr" onChange={pick} />
      </label>
      <p>Ou escolha uma capa pronta:</p>
      <div className="grid grid-cols-4 gap-2">
        {PRESETS.map(([name, emoji], i) => (
          <button type="button" key={name} aria-label={`Capa pronta ${name}`} onClick={() => run(async () => presetCover(i))} className="quick flex min-w-0 flex-col items-center gap-1 rounded-2xl py-2 text-xs font-medium text-white">
            <span className="text-xl" aria-hidden="true">{emoji}</span>{name}
          </button>
        ))}
      </div>
      <button type="button" onClick={() => setShowUrl(!showUrl)} aria-expanded={showUrl} className="underline">Colar link da imagem (URL)</button>
      {showUrl && (
        <div className="flex gap-2">
          <input className="field" aria-label="Link da imagem" inputMode="url" placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} />
          <Btn ghost onClick={() => run(() => imageFromUrl(url.trim(), 2400, 0.9), true)}>Usar</Btn>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-white">{error}</p>}
    </div>
  );
}

/* formulário genérico: salva por clique ou Enter, sem depender de envio de <form> */
function Form({ fields, submit, onSubmit }) {
  const initial = (f) => f.init !== undefined ? f.init : f.options ? f.options[0][0] : f.type === "days" ? [] : "";
  const [v, setV] = useState(() => Object.fromEntries(fields.map((f) => [f.k, initial(f)])));
  const [error, setError] = useState("");
  const send = () => {
    const problem = onSubmit(v);
    if (problem) return setError(problem);
    setError("");
    setV((old) => ({ ...old, ...Object.fromEntries(fields.filter((f) => !f.options && f.init === undefined).map((f) => [f.k, initial(f)])) }));
  };
  const set = (k, x) => setV((old) => ({ ...old, [k]: x }));
  return (
    <div className="space-y-3">
      {fields.filter((f) => !f.show || f.show(v)).map((f) => f.type === "hidden" ? null : f.type === "photo" ? (
        <PhotoField key={f.k} label={f.label} value={v[f.k]} onChange={(x) => { set(f.k, x); if (f.cropKey) set(f.cropKey, CROP0); }} crop={f.cropKey ? v[f.cropKey] : undefined} />
      ) : f.type === "startnow" ? (
        <div key={f.k} className="space-y-2">
          <label className="block space-y-1 text-xs font-medium text-zinc-400">{f.label}
            <input className="field" aria-label={f.label} type="datetime-local" value={v[f.k]} onChange={(e) => { set(f.k, e.target.value); set(f.k + "Now", false); }} />
          </label>
          <Btn ghost className="w-full" onClick={() => { set(f.k, localInput(Date.now())); set(f.k + "Now", true); }}>Começar agora</Btn>
        </div>
      ) : f.type === "icons" ? (
        <div key={f.k} className="space-y-1 text-xs font-medium text-zinc-400">{f.label}
          <div className="icon-grid" role="group" aria-label={f.label}>
            {ICON_SET.map(([k, C, l]) => <button type="button" key={k} title={l} aria-label={l} aria-pressed={v[f.k] === k} className={`icon-opt${v[f.k] === k ? " on" : ""}`} onClick={() => set(f.k, k)}><C size={22} /></button>)}
          </div>
        </div>
      ) : f.type === "days" ? (
        <div key={f.k} className="space-y-1 text-xs font-medium text-zinc-400">{f.label}
          <div className="grid grid-cols-7 gap-1">
            {WD.map((name, i) => {
              const on = v[f.k].includes(i);
              return <button type="button" key={name} aria-pressed={on} onClick={() => set(f.k, on ? v[f.k].filter((x) => x !== i) : [...v[f.k], i].sort())}
                className={`rounded-full border py-2 text-xs font-semibold ${on ? "bd-fire bg-fire text-white" : "border-zinc-700 text-zinc-400"}`}>{name}</button>;
            })}
          </div>
        </div>
      ) : (
        <label key={f.k} className="block space-y-1 text-xs font-medium text-zinc-400">{f.label}
          {f.options ? (
            <select className="field" aria-label={f.label} value={v[f.k]} onChange={(e) => set(f.k, e.target.value)}>
              {f.options.map(([o, t]) => <option key={o} value={o}>{t}</option>)}
            </select>
          ) : f.type === "textarea" ? (
            <textarea className="field" aria-label={f.label} rows={3} maxLength={500} placeholder={f.hint} value={v[f.k]} style={{ resize: "vertical", minHeight: 76 }}
              onChange={(e) => set(f.k, e.target.value)} />
          ) : <input className="field" aria-label={f.label} type={f.type || "text"} inputMode={f.mode} placeholder={f.hint} value={v[f.k]}
                onChange={(e) => set(f.k, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); send(); } }} />}
        </label>
      ))}
      {error && <p role="alert" className="text-sm text-white">{error}</p>}
      <button type="button" data-save="true" onClick={send} className="w-full rounded-full bg-fire py-3 text-sm font-bold text-white">{submit}</button>
    </div>
  );
}
const iconField = (init) => ({ k: "icon", label: "Ícone", type: "icons", init: init || "book", options: ICON_SET.map(([k, , l]) => [k, l]) });
const text = (n) => n === undefined ? undefined : String(n).replace(".", ",");
const opts = (list) => list.map((c) => [c, c]);
// cria o item ou, se já existir, atualiza
const upsert = (update, list, item, values, front) => update((d) => ({
  ...d, [list]: item ? d[list].map((x) => x.id === item.id ? { ...x, ...values } : x)
    : front ? [{ id: uid(), ...values }, ...d[list]] : [...d[list], { id: uid(), ...values }],
}));

function HabitForm({ update, today, done, item, plans }) {
  const f = item && item.freq;
  const build = (v) => v.type !== "quit";
  return <Form submit={item ? "Salvar alterações" : "Criar hábito"} fields={[
    { k: "type", label: "Tipo de hábito", init: (item && item.type) || "build", options: [["build", "Construir hábito"], ["quit", "Abandonar vício"]], show: () => !item },
    { k: "name", label: "Nome do hábito", init: item && item.name },
    { k: "mode", label: "Frequência", init: f ? (f.type === "days" ? "days" : String(f.every)) : "1", options: [["1", "Todos os dias"], ["days", "Dias específicos"], ["2", "A cada 2 dias"], ["3", "A cada 3 dias"]], show: build },
    { k: "days", label: "Escolha os dias", type: "days", init: f && f.type === "days" ? f.days : [], show: (v) => build(v) && v.mode === "days" },
    { k: "link", label: "Tipo de contagem", show: build, init: (item && item.link) || "", options: [["", "Manual"], ["water", "Automática pela água (100% da meta)"], ["gym", "Automática pelas séries do treino"], ["diet", "Automática pelas calorias (90% da meta)"], ["sleep", "Automática pelo sono (meta de horas)"]] },
    { k: "plan", label: "Ficha de treino", init: (item && item.plan) || "", options: [["", "Automática (ficha com o nome do hábito)"], ...(plans || []).map((x) => [x.id, x.name])], show: (v) => build(v) && (v.link === "gym" || (!v.link && /^trein/i.test((v.name || "").trim()))) },
    { k: "target", label: "Meta numérica (opcional)", hint: "Ex.: 8", mode: "numeric", init: item && item.target > 1 ? text(item.target) : "", show: (v) => build(v) && !v.link },
    { k: "unit", label: "Unidade (opcional)", hint: "Ex.: copos", init: item && item.unit, show: (v) => build(v) && !v.link },
    { k: "time", label: "Horário (opcional)", type: "time", init: item && item.time, show: build },
    { k: "start", label: "Data de início", type: "date", init: item ? item.start : today, show: build },
    { k: "startDate", label: "Data e hora de início", type: "startnow", init: item && item.startDate ? localInput(Date.parse(item.startDate)) : localInput(Date.now()), show: (v) => v.type === "quit" },
    { k: "startDateNow", type: "hidden", init: !(item && item.type === "quit") },
    { k: "desc", label: "Descrição (opcional)", type: "textarea", hint: "Anotações, motivo, detalhes...", init: (item && item.desc) || "" },
    iconField(item && item.icon),
  ]} onSubmit={(v) => {
    if (v.type === "quit") {
      if (!(v.name || "").trim()) return "Informe o nome do vício.";
      const keep = item && item.startDate && !v.startDateNow && v.startDate === localInput(Date.parse(item.startDate));
      const startMs = keep ? Date.parse(item.startDate) : v.startDateNow ? Date.now() : new Date(v.startDate).getTime();
      if (!Number.isFinite(startMs)) return "Informe a data e a hora de início.";
      upsert(update, "habits", item, { type: "quit", name: v.name.trim(), icon: v.icon, desc: (v.desc || "").trim().slice(0, 500), time: "", freq: { type: "every", every: 1 }, target: 1, unit: "", link: "", plan: "", start: key(new Date(startMs)), startDate: new Date(startMs).toISOString(), ...(item ? {} : { archived: false, log: {}, bestStreakSeconds: 0, relapses: [], claimed: [] }) });
      done();
      return;
    }
    const target = String(v.target || "").trim() ? Math.round(num(v.target)) : 1;
    if (!(v.name || "").trim()) return "Informe o nome do hábito.";
    if (v.mode === "days" && v.days.length === 0) return "Escolha pelo menos um dia.";
    if (!v.link && !(target >= 1)) return "A meta numérica deve ser 1 ou mais.";
    if (!v.start) return "Informe a data de início.";
    const freq = v.mode === "days" ? { type: "days", days: v.days } : { type: "every", every: Number(v.mode) };
    const unit = v.link === "water" ? "ml" : v.link === "gym" ? "séries" : v.link === "diet" ? "kcal" : v.link === "sleep" ? "h" : (v.unit || "").trim();
    upsert(update, "habits", item, { type: "build", name: v.name.trim(), icon: v.icon, time: v.time || "", freq, target, unit, link: v.link, plan: v.link === "gym" || (!v.link && /^trein/i.test(v.name.trim())) ? v.plan || "" : "", start: v.start, desc: (v.desc || "").trim().slice(0, 500), ...(item ? {} : { archived: false, log: {} }) });
    done();
  }} />;
}
function TaskForm({ update, day, today, done, item }) {
  return <Form submit={item ? "Salvar alterações" : "Criar tarefa"} fields={[
    { k: "title", label: "Nome da tarefa", init: item && item.title },
    { k: "date", label: "Data de início", type: "date", init: item ? item.date : (today || day) },
    { k: "time", label: "Horário (opcional)", type: "time", init: item && item.time },
    { k: "desc", label: "Descrição (opcional)", type: "textarea", hint: "Anotações, detalhes...", init: (item && item.desc) || "" },
    iconField(item ? item.icon : "work"),
  ]} onSubmit={(v) => {
    if (!(v.title || "").trim() || !v.date) return "Informe o nome e a data de início.";
    upsert(update, "tasks", item, { title: v.title.trim(), icon: v.icon, date: v.date, time: v.time || "", desc: (v.desc || "").trim().slice(0, 500), ...(item ? {} : { s: null }) });
    done(v.date);
  }} />;
}
function TxForm({ update, today, done, item }) {
  return <Form submit={item ? "Salvar alterações" : "Lançar"} fields={[
    { k: "type", label: "Tipo", init: item ? item.type : "out", options: [["out", "Saída (−)"], ["in", "Entrada (+)"]] },
    { k: "value", label: "Valor (R$)", mode: "decimal", hint: "Ex.: 45,90", init: item && text(item.value) },
    { k: "desc", label: "Descrição", init: item && item.desc },
    { k: "cat", label: "Categoria", init: item ? item.cat : "Alimentação", options: opts(["Alimentação", "Transporte", "Saúde", "Lazer", "Contas", "Moradia", "Educação", "Salário", "Extra", "Outros"]) },
    { k: "date", label: "Data", type: "date", init: item ? item.date : today },
  ]} onSubmit={(v) => {
    const value = Math.round(num(v.value || "") * 100) / 100;
    if (!(value > 0) || !(v.desc || "").trim() || !v.date) return "Informe um valor maior que zero, a descrição e a data.";
    upsert(update, "txs", item, { type: v.type, value, desc: v.desc.trim(), cat: v.cat, date: v.date }, true);
    done && done();
  }} />;
}
function GoalForm({ update, done, item }) {
  return <Form submit={item ? "Salvar alterações" : "Criar meta"} fields={[
    { k: "name", label: "Título da meta", init: item && item.name },
    { k: "photo", label: "Foto da meta (opcional)", type: "photo", cropKey: "crop", init: (item && item.photo) || "" },
    { k: "crop", type: "hidden", init: (item && item.crop) || CROP0 },
    { k: "total", label: "Valor alvo", mode: "decimal", hint: "Ex.: 5.000 ou 10", init: item && text(item.total) },
    { k: "unit", label: "Unidade", hint: "Ex.: reais, livros", init: item && item.unit },
    { k: "current", label: "Progresso atual", mode: "decimal", init: item ? text(item.current) : "0" },
    { k: "step", label: "Quanto vale cada avanço", mode: "decimal", init: item ? text(item.step) : "1" },
    { k: "term", label: "Prazo", init: item ? item.term : "Médio prazo", options: opts(["Curto prazo", "Médio prazo", "Longo prazo"]) },
  ]} onSubmit={(v) => {
    const total = num(v.total || ""), step = num(v.step), current = num(v.current);
    if (!(v.name || "").trim() || !(total > 0) || !(step > 0) || !(current >= 0)) return "Informe título, alvo e avanço maiores que zero, e um progresso válido.";
    upsert(update, "goals", item, { photo: v.photo || "", crop: v.photo ? v.crop : null, link: (item && item.link) || "", name: v.name.trim(), term: v.term, total, step, unit: (v.unit || "").trim(), current: Math.min(total, current) });
    done();
  }} />;
}
function MealEdit({ update, today, done, item }) {
  const [type, setType] = useState(item ? item.type : "Café da manhã");
  const [name, setName] = useState(item ? item.name : "");
  const [grams, setGrams] = useState("100");
  const [food, setFood] = useState(null);
  const [n, setN] = useState({ kcal: item ? text(item.kcal) : "", prot: item ? text(item.protein || 0) : "", carb: item ? text(item.carbs || 0) : "", gord: item ? text(item.fat || 0) : "", fib: item ? text(item.fiber || 0) : "" });
  const [error, setError] = useState("");
  const dec = (v) => String(r1(v)).replace(".", ",");
  // preenche kcal e macros a partir da tabela (valores por 100 g) e da quantidade
  const fill = (f, g) => {
    const q = nutrients(f, gramsOf(g));
    setN(gramsOf(g) > 0 ? { kcal: String(Math.round(q.kcal)), prot: dec(q.prot), carb: dec(q.carb), gord: dec(q.gord), fib: dec(q.fib) } : { kcal: "", prot: "", carb: "", gord: "", fib: "" });
  };
  const pickFood = (f) => { setFood(f); setName(f.nome); setGrams(String(f.porcao)); fill(f, String(f.porcao)); setError(""); };
  const onName = (v) => { setName(v); setError(""); if (food && v !== food.nome) setFood(null); };
  const onGrams = (v) => { setGrams(v); setError(""); if (food) fill(food, v); };
  const setNutrient = (k, v) => { setN({ ...n, [k]: v }); setError(""); };
  const q = plain(name.trim());
  const suggestions = !food && q ? FOODS.filter((f) => plain(f.nome).includes(q)).slice(0, 6) : [];
  const save = () => {
    const kcal = Math.round(num(n.kcal || ""));
    if (!name.trim() || !(kcal > 0)) return setError("Informe os alimentos e as calorias.");
    const vals = [n.prot, n.carb, n.gord, n.fib].map((x) => (String(x).trim() === "" ? 0 : num(x)));
    if (!vals.every((x) => Number.isFinite(x) && x >= 0 && x <= 5000)) return setError("Proteínas, carboidratos, gorduras e fibras devem ser números de 0 a 5000 g.");
    const g = gramsOf(grams);
    upsert(update, "meals", item, {
      date: item ? item.date : today, type, name: food && g > 0 ? `${food.nome} (${fmt(g)} g)` : name.trim(), kcal,
      protein: r1(vals[0]), carbs: r1(vals[1]), fat: r1(vals[2]), fiber: r1(vals[3]), ...(item ? {} : { scan: false }),
    });
    done();
  };
  const onEnter = (e) => { if (e.key === "Enter") { e.preventDefault(); save(); } };
  const field = (k, label) => (
    <label key={k} className="block space-y-1 text-xs font-medium text-zinc-400">{label}
      <input className="field" aria-label={label} inputMode="decimal" value={n[k]} onChange={(e) => setNutrient(k, e.target.value)} onKeyDown={onEnter} />
    </label>
  );
  return (
    <div className="space-y-3">
      <label className="block space-y-1 text-xs font-medium text-zinc-400">Refeição
        <select className="field" aria-label="Refeição" value={type} onChange={(e) => setType(e.target.value)}>{opts(["Café da manhã", "Almoço", "Lanche", "Jantar"]).map(([o, t]) => <option key={o} value={o}>{t}</option>)}</select>
      </label>
      <div className="space-y-1">
        <label className="block space-y-1 text-xs font-medium text-zinc-400">Alimentos
          <input className="field" aria-label="Alimentos" placeholder="Digite para buscar: arroz, ovo, banana..." autoComplete="off" value={name} onChange={(e) => onName(e.target.value)} onKeyDown={onEnter} />
        </label>
        {suggestions.length > 0 && <div role="listbox" aria-label="Sugestões de alimentos" className="card max-h-44 space-y-1 overflow-y-auto p-1">
          {suggestions.map((f) => (
            <button type="button" role="option" key={f.id} aria-label={`Selecionar ${f.nome}`} onClick={() => pickFood(f)} className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm active:bg-zinc-800">
              <span className="min-w-0 break-words">{f.nome}</span><span className="shrink-0 text-xs text-zinc-400">{f.kcal} kcal/100 g</span>
            </button>
          ))}
        </div>}
      </div>
      <label className="block space-y-1 text-xs font-medium text-zinc-400">Quantidade (g)
        <input className="field" aria-label="Quantidade (g)" inputMode="decimal" value={grams} onChange={(e) => onGrams(e.target.value)} onKeyDown={onEnter} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        {field("kcal", "Calorias (kcal)")}{field("prot", "Proteínas (g)")}{field("carb", "Carboidratos (g)")}{field("gord", "Gorduras (g)")}{field("fib", "Fibras (g)")}
      </div>
      <p className="text-xs text-zinc-500">Ao escolher um alimento da lista, os valores são calculados pela quantidade (tabela TACO, aproximada). Todos os campos podem ser editados, inclusive para alimentos fora da lista ou valores do rótulo.</p>
      {error && <p role="alert" className="text-sm text-white">{error}</p>}
      <button type="button" data-save="true" onClick={save} className="w-full rounded-full bg-fire py-3 text-sm font-bold text-white">{item ? "Salvar alterações" : "Registrar refeição"}</button>
    </div>
  );
}
/* montagem de prato com vários alimentos de uma vez */
function MealPlate({ update, today, done }) {
  const [type, setType] = useState("Café da manhã");
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [custom, setCustom] = useState({ nome: "", g: "100", kcal: "", prot: "", carb: "", gord: "", fib: "" });
  const [customOpen, setCustomOpen] = useState(false);
  const seq = useRef(0);
  const q = plain(query.trim());
  const matches = (t) => { const x = plain(t.trim()); if (!x) return []; const all = FOODS.filter((f) => plain(f.nome).includes(x)); return [...all.filter((f) => plain(f.nome).startsWith(x)), ...all.filter((f) => !plain(f.nome).startsWith(x))]; };
  const suggestions = q ? matches(query).slice(0, 6) : [];
  const addFood = (f) => { seq.current += 1; setItems((list) => [...list, { id: seq.current, nome: f.nome, g: String(f.porcao), per: { kcal: f.kcal, prot: f.prot, carb: f.carb, gord: f.gord, fib: f.fib || 0 } }]); setQuery(""); setError(""); };
  // vírgula ou Enter: adiciona o primeiro alimento correspondente e limpa a busca
  const commit = (text) => {
    if (!text.trim()) return setQuery("");
    const first = matches(text)[0];
    if (first) addFood(first); else { setQuery(text); setError(`Nenhum alimento encontrado para "${text.trim()}". Use "Alimento fora da lista" abaixo.`); }
  };
  const onQuery = (v) => { setError(""); if (v.includes(",")) { commit(v.split(",")[0]); } else setQuery(v); };
  const setGrams = (id, v) => setItems((list) => list.map((i) => i.id === id ? { ...i, g: v } : i));
  const remove = (id) => setItems((list) => list.filter((i) => i.id !== id));
  const part = (i) => nutrients(i.per, gramsOf(i.g));
  const total = items.reduce((a, i) => { const n = part(i); return { kcal: a.kcal + n.kcal, prot: a.prot + n.prot, carb: a.carb + n.carb, gord: a.gord + n.gord, fib: a.fib + n.fib }; }, { kcal: 0, prot: 0, carb: 0, gord: 0, fib: 0 });
  const addCustom = () => {
    const g = gramsOf(custom.g), kcal = num(custom.kcal || ""), vals = ["prot", "carb", "gord", "fib"].map((k) => (String(custom[k]).trim() === "" ? 0 : num(custom[k])));
    if (!custom.nome.trim() || !(g > 0) || !(kcal > 0)) return setError("Informe nome, quantidade em gramas e calorias do alimento.");
    if (!vals.every((x) => Number.isFinite(x) && x >= 0 && x <= 5000)) return setError("Proteínas, carboidratos, gorduras e fibras devem ser números de 0 a 5000 g.");
    const k = 100 / g; // valores digitados são do total informado; guarda por 100 g para ajustar as gramas depois
    seq.current += 1;
    setItems((list) => [...list, { id: seq.current, nome: custom.nome.trim(), g: String(custom.g).trim(), per: { kcal: kcal * k, prot: vals[0] * k, carb: vals[1] * k, gord: vals[2] * k, fib: vals[3] * k } }]);
    setCustom({ nome: "", g: "100", kcal: "", prot: "", carb: "", gord: "", fib: "" }); setCustomOpen(false); setError("");
  };
  const save = () => {
    if (!items.length) return setError("Adicione pelo menos um alimento ao prato.");
    if (items.some((i) => !(gramsOf(i.g) > 0))) return setError("Informe a quantidade em gramas de todos os itens.");
    upsert(update, "meals", null, {
      date: today, type, name: items.map((i) => `${i.nome} (${fmt(gramsOf(i.g))} g)`).join(", "), kcal: Math.round(total.kcal),
      protein: r1(total.prot), carbs: r1(total.carb), fat: r1(total.gord), fiber: r1(total.fib), scan: false,
    });
    done();
  };
  const cf = (k, label, mode = "decimal") => (
    <label key={k} className="block space-y-1 text-xs font-medium text-zinc-400">{label}
      <input className="field" aria-label={label} inputMode={mode} value={custom[k]} onChange={(e) => { setCustom({ ...custom, [k]: e.target.value }); setError(""); }} />
    </label>
  );
  return (
    <div className="space-y-3">
      <label className="block space-y-1 text-xs font-medium text-zinc-400">Refeição
        <select className="field" aria-label="Refeição" value={type} onChange={(e) => setType(e.target.value)}>{opts(["Café da manhã", "Almoço", "Lanche", "Jantar"]).map(([o, t]) => <option key={o} value={o}>{t}</option>)}</select>
      </label>
      <section className="card space-y-2 p-3" aria-label="Itens do prato">
        <h3 className="text-sm font-bold">Itens do prato</h3>
        {!items.length && <p className="text-xs text-zinc-400">Digite um alimento abaixo e use vírgula ou Enter para ir adicionando ao prato.</p>}
        <ul className="space-y-2">
          {items.map((i) => { const n = part(i); return (
            <li key={i.id} className="flex items-center gap-2">
              <span className="min-w-0 flex-1"><span className="block break-words text-sm font-semibold">{i.nome}</span><span className="block text-xs text-zinc-400">{fmt(Math.round(n.kcal))} kcal • P {fmt(r1(n.prot))} • C {fmt(r1(n.carb))} • G {fmt(r1(n.gord))} • F {fmt(r1(n.fib))}</span></span>
              <input className="field !w-20 !px-2 text-center" inputMode="decimal" aria-label={`Quantidade de ${i.nome} (g)`} value={i.g} onChange={(e) => { setGrams(i.id, e.target.value); setError(""); }} />
              <span className="text-xs text-zinc-400">g</span>
              <IconBtn icon={X} label={`Remover ${i.nome}`} className="!h-8 !w-8" onClick={() => remove(i.id)} />
            </li>); })}
        </ul>
        {items.length > 0 && <p className="border-t border-zinc-800 pt-2 text-sm" role="status" aria-label="Total do prato"><b>{fmt(Math.round(total.kcal))} kcal</b> <span className="text-xs text-zinc-400">• P {fmt(r1(total.prot))} g • C {fmt(r1(total.carb))} g • G {fmt(r1(total.gord))} g • F {fmt(r1(total.fib))} g</span></p>}
      </section>
      <div className="space-y-1">
        <label className="block space-y-1 text-xs font-medium text-zinc-400">Alimentos
          <input className="field" aria-label="Alimentos" placeholder="Digite um alimento e aperte vírgula ou Enter" autoComplete="off" value={query} onChange={(e) => onQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(query); } }} />
        </label>
        {suggestions.length > 0 && <div role="listbox" aria-label="Sugestões de alimentos" className="card max-h-44 space-y-1 overflow-y-auto p-1">
          {suggestions.map((f) => (
            <button type="button" role="option" key={f.id} aria-label={`Selecionar ${f.nome}`} onClick={() => addFood(f)} className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm active:bg-zinc-800">
              <span className="min-w-0 break-words">{f.nome}</span><span className="shrink-0 text-xs text-zinc-400">{f.kcal} kcal/100 g</span>
            </button>
          ))}
        </div>}
      </div>
      <details className="card p-3 text-sm" open={customOpen} onToggle={(e) => setCustomOpen(e.currentTarget.open)}>
        <summary className="cursor-pointer font-semibold">Alimento fora da lista</summary>
        <div className="space-y-2 pt-3">
          <label className="block space-y-1 text-xs font-medium text-zinc-400">Nome
            <input className="field" aria-label="Nome do alimento" value={custom.nome} onChange={(e) => { setCustom({ ...custom, nome: e.target.value }); setError(""); }} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            {cf("g", "Quantidade informada (g)")}{cf("kcal", "Calorias (kcal)")}{cf("prot", "Proteínas (g)")}{cf("carb", "Carboidratos (g)")}{cf("gord", "Gorduras (g)")}{cf("fib", "Fibras (g)")}
          </div>
          <p className="text-xs text-zinc-500">Digite os valores do rótulo para a quantidade informada. Depois você ajusta as gramas na lista.</p>
          <Btn ghost className="w-full" onClick={addCustom}><Plus size={16} />Adicionar ao prato</Btn>
        </div>
      </details>
      {error && <p role="alert" className="text-sm text-white">{error}</p>}
      <button type="button" data-save="true" onClick={save} className="w-full rounded-full bg-fire py-3 text-sm font-bold text-white">Registrar Refeição Completa</button>
    </div>
  );
}
function MealForm(props) { return props.item ? <MealEdit {...props} /> : <MealPlate {...props} />; }
function ExForm({ update, planId, done, item }) {
  return <Form submit={item ? "Salvar alterações" : "Adicionar exercício"} fields={[
    { k: "name", label: "Exercício", init: item && item.name },
    { k: "sets", label: "Séries", mode: "numeric", init: item ? text(item.sets) : "3" },
    { k: "reps", label: "Repetições", init: item ? item.reps : "10" },
    { k: "load", label: "Carga (kg)", mode: "decimal", init: item ? text(item.load) : "0" },
  ]} onSubmit={(v) => {
    const sets = Math.round(num(v.sets)), kg = num(v.load);
    if (!(v.name || "").trim() || !(sets >= 1 && sets <= 20) || !v.reps.trim() || !(kg >= 0)) return "Informe nome, 1 a 20 séries, repetições e carga.";
    const values = { name: v.name.trim(), sets, reps: v.reps.trim(), load: kg };
    update((d) => ({ ...d, plans: d.plans.map((p) => p.id !== planId ? p : { ...p, exercises: item ? p.exercises.map((e) => e.id === item.id ? { ...e, ...values } : e) : [...p.exercises, { id: uid(), ...values }] }) }));
    done();
  }} />;
}
function WaterConfig({ data, update }) {
  const [goal, setGoal] = useState(String(data.waterGoal)), [msg, setMsg] = useState(""), [saved, setSaved] = useState(false);
  const weight = data.profile.weight;
  const byWeight = () => {
    if (!weight) return setMsg("Cadastre seu peso no Perfil para calcular.");
    setGoal(String(Math.round((weight * 35) / 250) * 250)); setMsg(`Calculado com ${text(weight)} kg (35 ml por kg). Toque em Salvar meta para aplicar.`); setSaved(false);
  };
  const save = () => {
    const n = Math.round(num(goal));
    if (!(n >= 250 && n <= 10000)) { setSaved(false); return setMsg("Digite uma meta entre 250 e 10000 ml."); }
    update((d) => ({ ...d, waterGoal: n })); setGoal(String(n)); setSaved(true); setMsg("Meta salva.");
  };
  return (
    <div className="space-y-5">
      <section className="space-y-3" aria-label="Meta diária">
        <h3 className="text-sm font-bold">Meta diária</h3>
        <label className="block space-y-1 text-xs font-medium text-zinc-400">Meta diária de água (ml)
          <input className="field" inputMode="numeric" aria-label="Meta diária de água (ml)" value={goal} onChange={(e) => { setGoal(e.target.value); setMsg(""); setSaved(false); }} onKeyDown={(e) => { if (e.key === "Enter") save(); }} />
        </label>
        {msg && <p role="status" className="text-xs text-white">{msg}</p>}
        <div className="flex gap-2">
          <Btn className="flex-1" onClick={save}>{saved ? "Meta salva" : "Salvar meta"}</Btn>
          <Btn ghost onClick={byWeight}>Calcular pelo meu peso</Btn>
        </div>
      </section>
      <section className="space-y-3 border-t border-zinc-800 pt-4" aria-label="Atalhos rápidos">
        <h3 className="text-sm font-bold">Atalhos rápidos</h3>
        <WaterShortcuts data={data} update={update} />
      </section>
    </div>
  );
}
function WaterShortcuts({ data, update }) {
  const [value, setValue] = useState(""), [err, setErr] = useState("");
  const list = data.waterShortcuts;
  const set = (next) => update((d) => ({ ...d, waterShortcuts: next }));
  const add = () => {
    const n = Math.round(num(value));
    if (!(n >= 1 && n <= 5000)) return setErr("Digite uma quantidade entre 1 e 5000 ml.");
    if (list.includes(n)) return setErr("Esse atalho já existe.");
    if (list.length >= 12) return setErr("Máximo de 12 atalhos. Exclua algum para criar outro.");
    set([...list, n].sort((a, b) => a - b)); setValue(""); setErr("");
  };
  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-400">Toque na lixeira para excluir um atalho ou crie um novo com a quantidade em ml.</p>
      <ul className="flex flex-wrap gap-2">
        {list.map((n) => (
          <li key={n} className="inline-flex items-center gap-1 rounded-full border border-zinc-800 py-1 pl-3 pr-1 text-sm font-semibold">
            +{waterLabel(n)}
            <IconBtn icon={Trash2} label={`Excluir atalho de ${waterLabel(n)}`} className="!h-8 !w-8" onClick={() => set(list.filter((x) => x !== n))} />
          </li>
        ))}
        {!list.length && <li className="text-sm text-zinc-400">Nenhum atalho. Crie o primeiro abaixo.</li>}
      </ul>
      <div className="flex gap-2">
        <input className="field" inputMode="numeric" aria-label="Nova quantidade em ml" placeholder="Quantidade em ml (ex.: 650)" value={value} onChange={(e) => { setValue(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") add(); }} />
        <Btn onClick={add}><Plus size={16} />Criar</Btn>
      </div>
      {err && <p role="alert" className="text-xs">{err}</p>}
      <Btn ghost className="w-full" onClick={() => { set(WATER_DEFAULT); setErr(""); }}>Restaurar padrão</Btn>
    </div>
  );
}
/* cálculo automático de metas (Mifflin-St Jeor) */
const ACTIVITY = [["sedentario", "Sedentário (1,2)", 1.2], ["leve", "Leve (1,375)", 1.375], ["moderado", "Moderado (1,55)", 1.55], ["intenso", "Intenso (1,725)", 1.725]];
const GOALS = [["emagrecer", "Emagrecer"], ["manter", "Manter"], ["ganhar", "Ganhar massa"]];
const FOCUS = [["habitos", "Criar disciplina e hábitos"], ["shape", "Melhorar shape, treino e dieta"], ["financas", "Organizar minhas finanças"], ["tudo", "Evoluir em todas as áreas"]];
const calcTargets = ({ sexo, idade, peso, altura, atividade, objetivo }) => {
  const tmb = 10 * peso + 6.25 * altura - 5 * idade + (sexo === "M" ? 5 : -161);
  const get = tmb * ACTIVITY.find((a) => a[0] === atividade)[2];
  const kcal = objetivo === "manter" ? Math.round(get) : objetivo === "emagrecer" ? Math.max(sexo === "M" ? 1500 : 1200, Math.round(get - 400)) : Math.round(get + 350);
  const protein = Math.round(peso * (atividade === "sedentario" ? 1.2 : 1.6));
  const fat = Math.round(peso * 0.8);
  return { kcal, water: Math.round((peso * 35) / 250) * 250, protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)), fiber: Math.round((kcal / 1000) * 14) };
};
function TargetsForm({ data, update, done, scope }) {
  const m = data.macroGoals;
  const [mode, setMode] = useState(m ? "Editar manualmente" : "Calcular automaticamente");
  const [c, setC] = useState({ sexo: data.profile.sex || "M", idade: ageOf(data.profile.birth) !== null ? String(ageOf(data.profile.birth)) : data.profile.age ? String(data.profile.age) : "", peso: data.profile.weight ? text(data.profile.weight) : "", altura: data.profile.height ? String(data.profile.height) : "", atividade: "leve", objetivo: "manter" });
  const [t, setT] = useState({ kcal: String(data.kcalGoal), water: String(data.waterGoal), protein: m ? String(m.protein) : "", carbs: m ? String(m.carbs) : "", fat: m ? String(m.fat) : "", fiber: m ? String(m.fiber) : "" });
  const [error, setError] = useState("");
  const setCalc = (k, v) => { setC({ ...c, [k]: v }); setError(""); };
  const setTarget = (k, v) => { setT({ ...t, [k]: v }); setError(""); };
  const calculate = () => {
    const idade = num(c.idade), peso = num(c.peso), altura = num(c.altura);
    if (!(idade >= 10 && idade <= 100) || !(peso >= 30 && peso <= 300) || !(altura >= 100 && altura <= 250)) return setError("Informe idade (10 a 100 anos), peso (30 a 300 kg) e altura (100 a 250 cm).");
    const r = calcTargets({ ...c, idade, peso, altura });
    setT({ kcal: String(r.kcal), water: scope === "kcal" ? t.water : String(r.water), protein: String(r.protein), carbs: String(r.carbs), fat: String(r.fat), fiber: String(r.fiber) });
    setError(""); setMode("Editar manualmente");
  };
  const save = () => {
    const v = Object.fromEntries(Object.entries(t).map(([k, x]) => [k, Math.round(num(x))]));
    if (!(v.kcal > 0) || (scope !== "kcal" && !(v.water >= 250))) return setError(scope === "kcal" ? "Informe calorias acima de zero." : "Informe calorias acima de zero e pelo menos 250 ml de água.");
    if (![v.protein, v.carbs, v.fat, v.fiber].every((x) => x >= 0 && x <= 2000)) return setError("Informe proteínas, carboidratos, gorduras e fibras entre 0 e 2000 g.");
    update((d) => ({ ...d, kcalGoal: v.kcal, waterGoal: scope === "kcal" ? d.waterGoal : v.water, macroGoals: { protein: v.protein, carbs: v.carbs, fat: v.fat, fiber: v.fiber } }));
    done();
  };
  const input = (obj, set, k, label, hint) => (
    <label key={k} className="block space-y-1 text-sm"><span className="text-zinc-400">{label}</span>
      <input className="field" inputMode="numeric" aria-label={label} placeholder={hint} value={obj[k]} onChange={(e) => set(k, e.target.value)} />
    </label>
  );
  return (
    <div className="space-y-4">
      <Tabs options={["Calcular automaticamente", "Editar manualmente"]} value={mode} onChange={(x) => { setMode(x); setError(""); }} />
      {mode === "Calcular automaticamente" ? (
        <div className="space-y-3">
          <div className="space-y-1 text-sm"><span className="text-zinc-400">Sexo</span>
            <div className="flex gap-2">{[["M", "Masculino"], ["F", "Feminino"]].map(([k, l]) => <Btn key={k} ghost={c.sexo !== k} className="flex-1" aria-pressed={c.sexo === k} onClick={() => setCalc("sexo", k)}>{l}</Btn>)}</div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {input(c, setCalc, "idade", "Idade (anos)", "30")}{input(c, setCalc, "peso", "Peso (kg)", "70")}{input(c, setCalc, "altura", "Altura (cm)", "170")}
          </div>
          <label className="block space-y-1 text-sm"><span className="text-zinc-400">Atividade física</span>
            <select className="field" aria-label="Atividade física" value={c.atividade} onChange={(e) => setCalc("atividade", e.target.value)}>{ACTIVITY.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="block space-y-1 text-sm"><span className="text-zinc-400">Objetivo</span>
            <select className="field" aria-label="Objetivo" value={c.objetivo} onChange={(e) => setCalc("objetivo", e.target.value)}>{GOALS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          {error && <p role="alert" className="text-sm">{error}</p>}
          <Btn className="w-full" onClick={calculate}>Calcular</Btn>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {input(t, setTarget, "kcal", "Calorias (kcal)")}{scope !== "kcal" && input(t, setTarget, "water", "Água (ml)")}
            {input(t, setTarget, "protein", "Proteínas (g)")}{input(t, setTarget, "carbs", "Carboidratos (g)")}
            {input(t, setTarget, "fat", "Gorduras (g)")}{input(t, setTarget, "fiber", "Fibras (g)")}
          </div>
          <p className="text-xs text-zinc-500">Os cálculos são apenas estimativas gerais e podem ser ajustados livremente conforme orientação profissional.</p>
          {error && <p role="alert" className="text-sm">{error}</p>}
          <Btn className="w-full" onClick={save}>Salvar metas</Btn>
        </div>
      )}
    </div>
  );
}
function PlanForm({ update, plan, today, done }) {
  return <Form submit={plan ? "Salvar ficha" : "Criar ficha"} fields={[
    { k: "name", label: "Nome da ficha", hint: "Ex.: Treino A", init: plan && plan.name },
    { k: "days", label: "Dias programados (opcional)", type: "days", init: plan ? plan.days : [] },
  ]} onSubmit={(v) => {
    if (!(v.name || "").trim()) return "Informe o nome da ficha.";
    const id = plan ? plan.id : uid();
    const values = { name: v.name.trim(), days: v.days };
    update((d) => ({
      ...d,
      plans: plan ? d.plans.map((p) => p.id === id ? { ...p, ...values } : p) : [...d.plans, { id, exercises: [], ...values }],
      workout: plan ? d.workout : { ...d.workout, [today]: { ...d.workout[today], plan: id } },
    }));
    done();
  }} />;
}

/* ---------- Hoje ---------- */
/* ---------- grafismos sutis (SVG, só decorativos) ---------- */
function DumbbellArt() {
  const ln = { fill: "none", stroke: "#E0B08A", strokeWidth: 1.3, strokeLinejoin: "round", strokeLinecap: "round" };
  return (
    <svg className="art art-dumb" viewBox="0 0 220 150" aria-hidden="true" focusable="false">
      <g transform="rotate(-28 110 75)" opacity=".75">
        <rect x="14" y="52" width="26" height="46" rx="9" {...ln} /><rect x="20" y="58" width="14" height="34" rx="6" {...ln} />
        <rect x="44" y="38" width="30" height="74" rx="11" {...ln} /><rect x="51" y="46" width="16" height="58" rx="7" {...ln} />
        <path d="M74 68h72v14H74z" {...ln} />
        <rect x="146" y="38" width="30" height="74" rx="11" {...ln} /><rect x="153" y="46" width="16" height="58" rx="7" {...ln} />
        <rect x="180" y="52" width="26" height="46" rx="9" {...ln} /><rect x="186" y="58" width="14" height="34" rx="6" {...ln} />
      </g>
    </svg>
  );
}
// geometria em teia laranja (hexágonos concêntricos + brilho)
function WebArt({ id }) {
  const hex = (r) => Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i - Math.PI / 2; return `${(100 + r * Math.cos(a)).toFixed(1)},${(100 + r * Math.sin(a)).toFixed(1)}`; }).join(" ");
  const spokes = Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i - Math.PI / 2; return [100 + 92 * Math.cos(a), 100 + 92 * Math.sin(a)]; });
  return (
    <svg className="art art-web" viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      <defs><radialGradient id={id} cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#FF5A1F" stopOpacity=".95" /><stop offset=".45" stopColor="#FF4B14" stopOpacity=".45" /><stop offset="1" stopColor="#FF4B14" stopOpacity="0" /></radialGradient></defs>
      <circle cx="100" cy="100" r="98" fill={`url(#${id})`} />
      {[22, 40, 58, 76, 94].map((r) => <polygon key={r} points={hex(r)} fill="none" stroke="#FF6A3D" strokeOpacity={0.62 - r / 260} strokeWidth="1" />)}
      {spokes.map(([x, y], i) => <line key={i} x1="100" y1="100" x2={x} y2={y} stroke="#FF6A3D" strokeOpacity=".5" strokeWidth="1" />)}
      {[[150, 60], [64, 132], [138, 124], [88, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.4" fill="#FFB347" />)}
    </svg>
  );
}
const Hero = ({ eyebrow, title, chip, icon: I }) => (
  <section className="hero" aria-label={title}>
    <p className="hero-eyebrow">{eyebrow}</p>
    <h1 className="hero-title">{title}</h1>
    <p className="hero-chip">{I && <I size={16} />}<span>{chip}</span></p>
  </section>
);
function Summary({ data, today, goTo }) {
  const left = data.kcalGoal - data.meals.filter((m) => m.date === today).reduce((s, m) => s + m.kcal, 0);
  const sleepToday = data.sleep[today];
  const plan = programmed(data, today);
  const x = progress(plan, (data.workout[today] || {}).done || {});
  const balance = data.txs.reduce((s, t) => s + (t.type === "in" ? 1 : -1) * Math.round(t.value * 100), 0) / 100;
  const [reais, cents] = brl(balance).split(",");
  const shown = plan || data.plans[0] || null;
  const words = shown ? shown.name.split(" ") : [];
  const nextDays = shown && !plan && shown.days.length ? [...shown.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => WD[d]).join(", ") : "";
  const items = [
    ["Treino", "Treino", Dumbbell, shown ? <span className="t-big">{words.map((w, i) => i === 0 ? <b key={i}>{w}</b> : <span key={i} className="unit"> {w}</span>)}</span> : <span className="unit" style={{ fontSize: 16 }}>Não programado</span>, () => goTo("Saúde", "Treino"), plan && x.total > 0 ? `${x.count}/${x.total} séries` : nextDays, "big"],
    ["Calorias", left >= 0 ? "Calorias" : "Calorias acima", Flame, <><b>{fmt(Math.abs(left))}</b><span className="unit"> kcal</span></>, () => goTo("Saúde", "Dieta"), "", ""],
    ["Saldo", "Saldo", Wallet, <><span className="unit">R$ </span><b>{reais.replace(/^R\$\s*/, "")},{cents}</b></>, () => goTo("Finanças"), "", ""],
    ["Sono", "Sono", Clock, sleepToday ? <b>{durShort(sleepToday.min)}</b> : <span className="unit" style={{ fontSize: 16 }}>Registrar</span>, () => goTo("Saúde", "Sono"), sleepToday ? sleepToday.q : "", "wide"],
  ];
  return (
    <section aria-label="Resumo de hoje" className="bento">
      {items.map(([key, label, I, value, click, extra, cls]) => (
        <button type="button" key={key} onClick={click} className={`tile ${cls}`}>
          {key === "Treino" && <DumbbellArt />}
          <span className="t-label"><I size={16} />{label}</span>
          <span className="t-value">{value}</span>
          {extra && <span className="t-extra">{extra}</span>}
        </button>
      ))}
    </section>
  );
}
function XpCard({ g }) {
  return (
    <section aria-label="Nível e experiência" className="card p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-zinc-400">Nível {g.level}</p>
          <p className="mt-1 text-xl font-bold">{fmt(g.into)}<span className="unit">/{fmt(g.band)} XP</span></p>
        </div>
        <span className="streak" title="Dias seguidos com hábito, tarefa ou treino concluído"><Flame size={22} />{g.streak} {g.streak === 1 ? "dia" : "dias"}</span>
      </div>
      <div className="mt-4"><Bar value={g.pct} /></div>
      <div className="mt-2 flex justify-between gap-2 text-sm"><span className="fire">{g.pct}%</span><span className="text-zinc-400">{fmt(g.band - g.into)} XP para o próximo nível</span></div>
    </section>
  );
}
function DateStrip({ day, setDay, today }) {
  const ref = useRef(null);
  useEffect(() => {
    const box = ref.current, el = box && box.querySelector('[aria-pressed="true"]');
    if (el) box.scrollLeft = el.offsetLeft - box.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2;
  }, [day]);
  const monday = add(day, -((date(day).getDay() + 6) % 7));
  const first = add(monday, -7);
  return (
    <div ref={ref} className="hide-scroll flex gap-1.5 overflow-x-auto">
      {Array.from({ length: 21 }, (_, i) => add(first, i)).map((k) => (
        <button type="button" key={k} onClick={() => setDay(k)} aria-pressed={k === day} aria-label={date(k).toLocaleDateString("pt-BR")} className={`day ${k === day ? "on" : ""}`}>
          <span>{WD[date(k).getDay()]}</span>
          <b>{date(k).getDate()}</b>
          <span className={k === today ? "dot" : "h-1"} />
        </button>
      ))}
    </div>
  );
}
function Today({ data, update, day, setDay, today, query, filter, open, goTo, searching, onSearch, onPickDate }) {
  const g = useMemo(() => progressOf(data, today), [data, today]);
  const [openDesc, setOpenDesc] = useState({});
  const items = [
    ...data.habits.filter((h) => !h.archived && scheduled(h, day)).map((h) => {
      const s = statusOf(data, h, day), t = targetOf(data, h, day);
      const v = s === "done" ? Math.max(t, valueOf(data, h, day)) : valueOf(data, h, day);
      const ai = autoInfo(data, h, day), tag = autoTag(data, h, day);
      return { id: h.id, list: "habits", item: h, kind: "Hábito", desc: h.desc || "", name: h.name, icon: h.icon, time: h.time, s, tag, extra: ai && ai.extra ? ai.extra : t > 1 ? `Atual: ${fmt(v)}/${fmt(t)} ${h.unit}` : "" };
    }),
    ...(day === today ? data.habits.filter((h) => !h.archived && h.type === "quit").map((h) => ({ id: h.id, list: "habits", item: h, kind: "Hábito", quit: true, desc: h.desc || "", name: h.name, icon: h.icon, time: "", s: "pending", extra: "" })) : []),
    ...data.tasks.filter((t) => t.date === day || (day === today && t.date < today && !t.s)).map((t) => ({ id: t.id, list: "tasks", item: t, kind: "Tarefa", desc: t.desc || "", name: t.title, icon: t.icon, time: t.time, s: t.s || "pending", extra: t.date < day ? `Atrasada: ${date(t.date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}` : "" })),
  ].filter((i) => i.name.toLowerCase().includes(query) && (filter === "Tudo" || i.kind + "s" === filter))
    .sort((a, b) => (a.s === "done") - (b.s === "done") || (a.time || "99").localeCompare(b.time || "99"));
  const toggle = (i) => update((d) => i.kind === "Hábito" ? cycleHabit(d, i.id, day) : { ...d, tasks: d.tasks.map((t) => t.id === i.id ? { ...t, s: nextMark(t.s || "pending") } : t) });
  const counted = items.filter((i) => !i.quit), done = counted.filter((i) => i.s === "done").length;
  return (
    <div className="space-y-4">
      <section aria-label="Seu progresso" className="lvl">
        <div className="lvl-top"><h1 className="lvl-title">Nível {g.level}</h1><span className="lvl-xp">{fmt(g.into)}/{fmt(g.band)} XP</span></div>
        <div className="lvl-row">
          <p className="hero-chip"><Flame size={16} /><span>{g.streak} {g.streak === 1 ? "dia" : "dias"} de ofensiva</span></p>
          <div className="xp-bar" role="progressbar" aria-label="Progresso de XP" aria-valuemin={0} aria-valuemax={100} aria-valuenow={g.pct}><i style={{ width: `${g.pct}%` }} /></div>
        </div>
      </section>
      <DateStrip day={day} setDay={setDay} today={today} />
      <Summary data={data} today={today} goTo={goTo} />
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 flex-1 whitespace-nowrap text-xl font-medium tracking-tight">{day === today ? "Execução de hoje" : `Execução de ${WD[date(day).getDay()]}`}</h2>
        <IconBtn icon={Search} label="Buscar e filtrar" aria-pressed={searching} onClick={onSearch} />
        <IconBtn icon={Calendar} label="Escolher data" onClick={onPickDate} />
        <button type="button" onClick={() => goTo("Hábitos")} className="fire text-sm font-medium">Ver tudo</button>
      </div>
      <p className="-mt-2 text-xs text-zinc-400">{date(day).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}: {done} de {counted.length} concluídos{day > today && ". Hábitos futuros só podem ser marcados na data."}</p>
      <div className="space-y-2.5">
        {items.length === 0 && (query || filter !== "Tudo" ? <Empty>Nenhum item encontrado.</Empty>
          : <Empty action={data.habits.length + data.tasks.length ? "Adicionar item" : "Adicionar o primeiro"} onAdd={() => open({ type: "add" })}>{data.habits.length + data.tasks.length ? "Nada programado para este dia" : undefined}</Empty>)}
        {items.map((i) => (
          <article key={i.id} style={{ flexWrap: "wrap" }} className={`card flex items-center gap-3 p-3 ${i.tag && i.tag.tone === "rest" ? "card-rest" : ""}`}>
            <button type="button" onClick={() => open({ type: i.kind === "Hábito" ? "item" : "task", id: i.id })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <Square icon={i.icon} />
              <span className="min-w-0">
                <span className={`block break-words text-base font-bold ${i.s === "done" ? "struck" : "text-white"}`}>{i.name}</span>
                <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
                  <span className={`pill-type ${i.s === "done" ? "dim" : ""}`}>{i.quit ? "Abandonar" : i.kind}</span>
                  {i.time && <span className="flex items-center gap-1"><Clock size={12} />{i.time}</span>}
                  {i.extra && <span>{i.extra}</span>}
                  {i.tag && <span className={`tag-auto ${i.tag.tone}`}>{i.tag.tag}</span>}
                </span>
                {i.quit && <span className="mt-1 block"><QuitTimer h={i.item} compact /></span>}
              </span>
            </button>
            {i.desc && <IconBtn icon={FileText} label={openDesc[i.id] ? "Ocultar descrição" : "Ver descrição"} aria-pressed={!!openDesc[i.id]} onClick={() => setOpenDesc((o) => ({ ...o, [i.id]: !o[i.id] }))} />}
            {!i.quit && <Status s={i.s} label={i.name} rest={!!(i.tag && i.tag.tone === "rest")} disabled={i.kind === "Hábito" && day > today} onClick={() => toggle(i)} />}
            {i.desc && openDesc[i.id] && <p data-desc="true" style={{ flexBasis: "100%", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }} className="border-t border-zinc-800 pt-2 text-xs text-zinc-400">{i.desc}</p>}
          </article>
        ))}
      </div>
    </div>
  );
}

/* ---------- Hábitos ---------- */
function DayDot({ data, h, k, today, update }) {
  const on = scheduled(h, k), s = on ? statusOf(data, h, k) : "off";
  const rest = on && s === "done" && (autoTag(data, h, k) || {}).tone === "rest";
  const look = { done: rest ? "bd-rest border-4 text-white" : "bd-fire border-4 text-white", fail: "border-2 border-dashed border-zinc-500 text-zinc-400", partial: "border border-zinc-600 bg-zinc-700 text-white", pending: "border border-zinc-700 bg-zinc-900 text-white", off: "bg-zinc-900 text-zinc-600" }[s];
  return (
    <button type="button" disabled={!on || k > today || h.archived} onClick={() => update((d) => cycleHabit(d, h.id, k))}
      aria-label={`${h.name}, ${date(k).toLocaleDateString("pt-BR")}: ${on ? NAMES[s] : "sem registro"}`}
      className={`flex h-9 w-9 flex-col items-center justify-center rounded-full text-xs font-bold leading-none ${look}`}>
      {date(k).getDate()}{s === "partial" && <span className="leading-none">···</span>}
    </button>
  );
}
function HabitCard(props) { return props.h.type === "quit" ? <QuitCard h={props.h} open={props.open} /> : <BuildHabitCard {...props} />; }
function QuitCard({ h, open }) {
  const [showDesc, setShowDesc] = useState(false);
  return (
    <article className="card overflow-hidden">
      <div className="flex items-start gap-3 p-3">
        <span className="h-10 w-1 shrink-0 rounded-full bg-fire" />
        <div className="min-w-0 flex-1"><h3 className="break-words text-sm font-semibold">{h.name}</h3><p className="text-xs text-zinc-400"><QuitSince h={h} /></p></div>
        <Square icon={h.icon} />
      </div>
      <div className="px-4 pb-3"><QuitTimer h={h} /></div>
      {h.desc && showDesc && <p data-desc="true" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }} className="px-4 pb-3 text-xs text-zinc-400">{h.desc}</p>}
      <footer className="flex flex-wrap items-center border-t border-zinc-800 px-3 py-1">
        <div className="min-w-0 flex-1 break-words"><QuitRecord h={h} /></div>
        {h.desc && <IconBtn icon={FileText} label={showDesc ? "Ocultar descrição" : "Ver descrição"} aria-pressed={showDesc} onClick={() => setShowDesc(!showDesc)} />}
        <IconBtn icon={BarChart3} label="Ver histórico de recaídas" onClick={() => open({ type: "item", id: h.id })} />
        <IconBtn icon={RotateCcw} label="Registrar recaída" onClick={() => open({ type: "relapse", id: h.id })} />
        <IconBtn icon={MoreVertical} label="Mais opções" onClick={() => open({ type: "more", id: h.id })} />
      </footer>
    </article>
  );
}
function BuildHabitCard({ data, h, today, update, open }) {
  const [closed, setClosed] = useState(false);
  const [showDesc, setShowDesc] = useState(false);
  const s = stats(data, h, today);
  return (
    <article className="card overflow-hidden">
      <div className="flex items-start gap-3 p-3">
        <span className="h-10 w-1 shrink-0 rounded-full bg-fire" />
        <div className="min-w-0 flex-1"><h3 className={`break-words text-sm font-semibold ${statusOf(data, h, today) === "done" ? "struck" : ""}`}>{h.name}</h3><p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">{daysText(data, h)}{autoTag(data, h, today) && <span className={`tag-auto ${autoTag(data, h, today).tone}`}>{autoTag(data, h, today).tag}</span>}</p></div>
        <Square icon={h.icon} />
      </div>
      {h.desc && showDesc && <p data-desc="true" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }} className="px-4 pb-3 text-xs text-zinc-400">{h.desc}</p>}
      {!closed && (
        <div className="grid grid-cols-7 gap-1 px-2 pb-3">
          {Array.from({ length: 7 }, (_, i) => add(today, i - 6)).map((k) => (
            <div key={k} className="flex flex-col items-center gap-1">
              <span className={`text-xs ${k === today ? "font-bold text-white" : "text-zinc-500"}`}>{WD[date(k).getDay()]}</span>
              <DayDot data={data} h={h} k={k} today={today} update={update} />
            </div>
          ))}
        </div>
      )}
      <footer className="flex flex-wrap items-center border-t border-zinc-800 px-3 py-1">
        <div className="flex flex-1 flex-wrap items-center gap-x-2 text-xs font-bold">
          <span className="flex items-center gap-1"><Link2 size={15} />{s.streak} {s.streak === 1 ? "dia" : "dias"}</span><span className="text-zinc-600">•</span>
          <span className="flex items-center gap-1" title="Consistência nos últimos 30 dias"><CheckCircle2 size={15} />{s.pct}%</span>
        </div>
        {h.desc && <IconBtn icon={FileText} label={showDesc ? "Ocultar descrição" : "Ver descrição"} aria-pressed={showDesc} onClick={() => setShowDesc(!showDesc)} />}
        <IconBtn icon={Calendar} label="Ver calendário" onClick={() => open({ type: "month", id: h.id })} />
        <IconBtn icon={BarChart3} label="Ver estatísticas" onClick={() => open({ type: "stats", id: h.id })} />
        <IconBtn icon={closed ? ChevronsUpDown : ChevronsDownUp} label={closed ? "Expandir" : "Recolher"} onClick={() => setClosed(!closed)} />
        <IconBtn icon={MoreVertical} label="Mais opções" onClick={() => open({ type: "more", id: h.id })} />
      </footer>
    </article>
  );
}
function Habits({ data, update, today, query, open }) {
  const [tab, setTab] = useState("Hábitos ativos");
  const list = data.habits.filter((h) => h.archived === (tab === "Arquivados") && h.name.toLowerCase().includes(query));
  return (
    <div className="space-y-3">
      <Tabs options={["Hábitos ativos", "Arquivados"]} value={tab} onChange={setTab} />
      {list.length === 0 && (query ? <Empty>Nenhum hábito encontrado.</Empty> : tab === "Arquivados" ? <Empty>Nenhum hábito arquivado.</Empty> : <Empty action="Adicionar o primeiro hábito" onAdd={() => open({ type: "add" })} />)}
      {list.map((h) => <HabitCard key={h.id} data={data} h={h} today={today} update={update} open={open} />)}
    </div>
  );
}

/* ---------- Metas ---------- */
function Goals({ data, update, query, open }) {
  const list = data.goals.filter((g) => g.name.toLowerCase().includes(query));
  const move = (id, dir) => update((d) => ({ ...d, goals: d.goals.map((g) => g.id !== id ? g : { ...g, current: Math.round(Math.min(g.total, Math.max(0, g.current + dir * g.step)) * 100) / 100 }) }));
  return (
    <div className="space-y-3">
      {list.length === 0 && (query ? <Empty>Nenhuma meta encontrada.</Empty> : (
        <section className="card goal-empty">
          <WebArt id="web-goals" />
          <span className="goal-ico"><Target size={26} /></span>
          <h3>Toda evolução tem um começo</h3>
          <p>Escolha algo que você quer alcançar e acompanhe seu progresso por aqui.</p>
          <Btn onClick={() => open({ type: "add" })}><Plus size={16} />Adicionar a primeira meta</Btn>
        </section>
      ))}
      {list.map((g) => (
        <article key={g.id} className="card overflow-hidden">
          {g.photo && (
            <div className="relative h-36 w-full overflow-hidden" style={{ isolation: "isolate", overflow: "hidden", height: 144 }}>
              <img src={g.photo} alt={`Capa da meta ${g.name}`} className="pointer-events-none h-36 w-full object-cover" style={{ ...cropStyle(g.crop), pointerEvents: "none", width: "100%", height: 144, objectFit: "cover" }} />
              <div className="photo-fade absolute inset-x-0 bottom-0 h-16" />
            </div>
          )}
          <div className="space-y-3 p-3">
          <div className="flex items-start gap-3">
            <span className="h-10 w-1 shrink-0 rounded-full bg-fire" />
            <div className="min-w-0 flex-1"><h3 className={`break-words text-sm font-semibold ${g.current >= g.total ? "struck" : ""}`}>{g.name}</h3><p className="text-xs text-zinc-400">{g.term}{g.link === "gym" && " • ligada a treinos"}</p></div>
            <IconBtn icon={Pencil} label={`Editar ${g.name}`} onClick={() => open({ type: "edit", list: "goals", id: g.id })} />
          </div>
          <Bar value={pct(g.current, g.total)} />
          <div className="flex justify-between gap-2 text-xs"><span className="text-zinc-400">{fmt(g.current)} de {fmt(g.total)} {g.unit}</span><b className="fire">{pct(g.current, g.total)}%</b></div>
          <div className="flex gap-2">
            <Btn ghost aria-label="Desfazer avanço" onClick={() => move(g.id, -1)}><Minus size={16} /></Btn>
            <Btn className="flex-1" onClick={() => move(g.id, 1)}><Plus size={16} />Registrar avanço (+{fmt(g.step)})</Btn>
          </div>
          </div>
        </article>
      ))}
    </div>
  );
}

/* ---------- Saúde ---------- */
const waterLabel = (n) => n >= 1000 && n % 1000 === 0 ? `${n / 1000} L` : `${fmt(n)} ml`;
const WATER_DEFAULT = [200, 300, 500, 1000];
const WATER_UNDO = {}; // histórico de adições de água por dia (para desfazer) durante a sessão
/* ---------- sono ---------- */
const SLEEP_Q = ["Exausto", "Regular", "Bom", "Excelente"];
const durText = (m) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
const durShort = (m) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
const sleepMinutes = (bed, wake) => {
  const ok = (t) => /^\d{2}:\d{2}$/.test(t || "");
  if (!ok(bed) || !ok(wake)) return null;
  const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  return (mins(wake) - mins(bed) + 1440) % 1440;
};
function SleepForm({ data, update, today, done }) {
  const ex = data.sleep[today];
  const [day, setDay] = useState(today);
  const [bed, setBed] = useState(ex ? ex.bed : "23:00");
  const [wake, setWake] = useState(ex ? ex.wake : "07:00");
  const [q, setQ] = useState(ex ? ex.q : "Bom");
  const [error, setError] = useState("");
  const dur = sleepMinutes(bed, wake);
  const existing = data.sleep[day];
  const save = () => {
    if (!isDay(day) || day > today) return setError("Escolha o dia em que você acordou (até hoje).");
    if (dur === null) return setError("Informe a hora que foi dormir e a hora que acordou.");
    if (dur === 0) return setError("Os horários não podem ser iguais.");
    if (dur > 960) return setError("A duração passa de 16 horas. Confira os horários.");
    update((d) => ({ ...d, sleep: { ...d.sleep, [day]: { bed, wake, min: dur, q } } }));
    done();
  };
  const remove = () => { update((d) => { const sleep = { ...d.sleep }; delete sleep[day]; return { ...d, sleep }; }); done(); };
  return (
    <div className="space-y-3">
      <label className="block space-y-1 text-xs font-medium text-zinc-400">Dia em que acordou
        <input type="date" className="field" aria-label="Dia em que acordou" max={today} value={day} onChange={(e) => { setDay(e.target.value); setError(""); }} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1 text-xs font-medium text-zinc-400">Dormiu às
          <input type="time" className="field" aria-label="Dormiu às" value={bed} onChange={(e) => { setBed(e.target.value); setError(""); }} />
        </label>
        <label className="block space-y-1 text-xs font-medium text-zinc-400">Acordou às
          <input type="time" className="field" aria-label="Acordou às" value={wake} onChange={(e) => { setWake(e.target.value); setError(""); }} />
        </label>
      </div>
      <p className="text-center text-sm text-zinc-400" role="status">Duração: <b className="text-lg text-white">{dur === null ? "--" : durText(dur)}</b></p>
      <div className="space-y-1 text-xs font-medium text-zinc-400">Qualidade do sono
        <div className="grid grid-cols-4 gap-2">{SLEEP_Q.map((k) => <Btn key={k} ghost={q !== k} className="min-w-0 !px-1" aria-pressed={q === k} onClick={() => setQ(k)}>{k}</Btn>)}</div>
      </div>
      {existing && <p className="text-xs text-zinc-500">Já existe um registro neste dia ({durText(existing.min)}). Salvar substitui.</p>}
      {error && <p role="alert" className="text-sm text-white">{error}</p>}
      <Btn className="w-full" onClick={save}>{existing ? "Atualizar registro" : "Registrar sono"}</Btn>
      {existing && <Btn ghost className="w-full" onClick={remove}><Trash2 size={16} />Excluir registro</Btn>}
      <p className="text-center text-xs text-zinc-500">Cada noite registrada vale +15 XP, e +10 se bater a meta.</p>
    </div>
  );
}
function SleepGoalForm({ data, update, done }) {
  return <Form submit="Salvar meta" fields={[{ k: "h", label: "Meta de sono por noite (horas)", mode: "decimal", hint: "Ex.: 8 ou 7,5", init: text(r1(data.sleepGoal / 60)) }]} onSubmit={(v) => {
    const h = num(v.h || "");
    if (!(h >= 3 && h <= 14)) return "Digite uma meta entre 3 e 14 horas.";
    update((d) => ({ ...d, sleepGoal: Math.round(h * 60) }));
    done();
  }} />;
}
function SleepTab({ data, today, open }) {
  const goal = data.sleepGoal, cur = data.sleep[today], mins = cur ? cur.min : 0;
  const week = Array.from({ length: 7 }, (_, i) => { const k = add(today, i - 6); return { k, min: (data.sleep[k] || {}).min || 0 }; });
  const logged = week.filter((d) => d.min > 0), avg = logged.length ? Math.round(logged.reduce((s, d) => s + d.min, 0) / logged.length) : 0;
  const top = Math.max(goal, ...week.map((d) => d.min), 1);
  return (
    <>
      <section className="card space-y-3 p-4" aria-label="Meta de sono">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold">Sono de hoje</h3>
          <button type="button" aria-label="Editar meta de sono" title="Editar meta de sono" className="flex items-center gap-1 text-xs text-zinc-400" onClick={() => open({ type: "sleepGoal" })}>
            <span className="underline decoration-dotted underline-offset-4">{durText(mins)} / {durText(goal)}</span><Pencil size={12} />
          </button>
        </div>
        <Bar value={pct(mins, goal)} />
        <p className="text-xs text-zinc-400">{!cur ? "Nenhum sono registrado hoje." : mins >= goal ? `Meta atingida: ${durText(mins)} de sono.` : `Faltaram ${durText(goal - mins)} para a meta.`}</p>
        {cur && <p className="text-xs text-zinc-400">Dormiu às {cur.bed} • Acordou às {cur.wake} • Qualidade: <b className="fire">{cur.q}</b></p>}
        <Btn className="w-full" onClick={() => open({ type: "sleep" })}><Plus size={16} />{cur ? "Editar sono de hoje" : "Registrar sono"}</Btn>
      </section>
      <section className="card space-y-3 p-4" aria-label="Histórico semanal de sono">
        <div className="flex items-baseline justify-between gap-2"><h3 className="text-sm font-semibold">Últimos 7 dias</h3><span className="text-xs text-zinc-400">{logged.length ? `Média: ${durText(avg)}` : "Sem registros"}</span></div>
        <div className="flex h-36 items-end gap-2" role="img" aria-label={"Horas dormidas nos últimos 7 dias: " + week.map((d) => `${WD[date(d.k).getDay()]} ${d.min ? durText(d.min) : "sem registro"}`).join(", ")}>
          {week.map((d) => (
            <div key={d.k} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${WD[date(d.k).getDay()]}: ${d.min ? durText(d.min) : "sem registro"}`}>
              <span className="text-xs text-zinc-400">{d.min ? r1(d.min / 60).toString().replace(".", ",") : ""}</span>
              <div className="relative flex w-full flex-1 items-end rounded-lg bg-zinc-800">
                <div className="bg-fire w-full rounded-lg" style={{ height: `${d.min ? Math.max(4, Math.round((d.min / top) * 100)) : 0}%` }} />
              </div>
              <span className={`text-xs ${d.k === today ? "fire font-bold" : "text-zinc-500"}`}>{WD[date(d.k).getDay()]}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-zinc-500">Horas por noite, no dia em que você acordou. Meta: {abstText(goal)}.</p>
      </section>
    </>
  );
}

function Health({ data, update, today, query, sub, setSub, open }) {
  const meals = data.meals.filter((m) => m.date === today);
  const kcal = meals.reduce((s, m) => s + m.kcal, 0);
  const macros = meals.reduce((a, m) => m.scan ? { scanned: a.scanned + 1, p: a.p + m.protein, c: a.c + m.carbs, f: a.f + m.fat } : a, { scanned: 0, p: 0, c: 0, f: 0 });
  const water = data.water[today] || 0;
  const eaten = meals.reduce((a, m) => ({ p: a.p + (m.protein || 0), c: a.c + (m.carbs || 0), f: a.f + (m.fat || 0), fi: a.fi + (m.fiber || 0) }), { p: 0, c: 0, f: 0, fi: 0 });
  const w = setsInfo(data, today);
  const drink = (n) => update((d) => ({ ...d, water: { ...d.water, [today]: Math.max(0, (d.water[today] || 0) + n) } }));
  const [, setWTick] = useState(0), [wReset, setWReset] = useState(false);
  const wStack = WATER_UNDO[today] || (WATER_UNDO[today] = []);
  const shortcuts = data.waterShortcuts;
  const addWater = (n) => { wStack.push(n); drink(n); setWTick((x) => x + 1); };
  const undoWater = () => { const n = wStack.pop(); if (n) { drink(-n); setWTick((x) => x + 1); } };
  const day = (d, patch) => ({ ...d, workout: { ...d.workout, [today]: { plan: w.plan.id, ...d.workout[today], ...patch } } });
  const sameMeal = (a, b) => a.name === b.name && a.kcal === b.kcal && a.type === b.type;
  const favorite = (m) => update((d) => ({ ...d, favorites: d.favorites.some((f) => sameMeal(f, m)) ? d.favorites.filter((f) => !sameMeal(f, m)) : [...d.favorites, { id: uid(), name: m.name, kcal: m.kcal, type: m.type, protein: m.protein || 0, carbs: m.carbs || 0, fat: m.fat || 0, fiber: m.fiber || 0 }] }));
  const repeat = (f) => update((d) => ({ ...d, meals: [...d.meals, { id: uid(), date: today, name: f.name, kcal: f.kcal, type: f.type, protein: f.protein || 0, carbs: f.carbs || 0, fat: f.fat || 0, fiber: f.fiber || 0, scan: false }] }));
  const applied = (data.workout[today] || {}).applied;
  const toggle = (id, i) => update((d) => {
    const done = (d.workout[today] || {}).done || {}, l = done[id] || [];
    return day(d, { done: { ...done, [id]: l.includes(i) ? l.filter((x) => x !== i) : [...l, i] } });
  });
  const load = (id, n) => update((d) => ({ ...d, plans: d.plans.map((p) => ({ ...p, exercises: p.exercises.map((e) => e.id === id ? { ...e, load: Math.max(0, e.load + n) } : e) })) }));
  if (sub === "Sono") return <div className="space-y-3"><Tabs options={["Dieta", "Treino", "Sono"]} value={sub} onChange={setSub} /><SleepTab data={data} today={today} open={open} /></div>;
  return (
    <div className="space-y-3">
      <Tabs options={["Dieta", "Treino", "Sono"]} value={sub} onChange={setSub} />
      {sub === "Dieta" ? <>
        <section className="card space-y-3 p-4">
          <div className="flex items-baseline justify-between gap-2"><h3 className="text-sm font-semibold">Calorias</h3><button type="button" aria-label="Editar meta de calorias" title="Editar meta de calorias e macros" className="flex items-center gap-1 text-xs text-zinc-400" onClick={() => open({ type: "kcalGoal" })}><span className="underline decoration-dotted underline-offset-4">{fmt(kcal)} / {fmt(data.kcalGoal)} kcal</span><Pencil size={12} /></button></div>
          <Bar value={pct(kcal, data.kcalGoal)} />
          <p className="text-xs text-zinc-400">{kcal <= data.kcalGoal ? `Restam ${fmt(data.kcalGoal - kcal)} kcal` : `${fmt(kcal - data.kcalGoal)} kcal acima da meta`}</p>
          {data.macroGoals && <div className="space-y-2 pt-1">
            {[["Proteínas", eaten.p, data.macroGoals.protein], ["Carboidratos", eaten.c, data.macroGoals.carbs], ["Gorduras", eaten.f, data.macroGoals.fat], ["Fibras", eaten.fi, data.macroGoals.fiber]].map(([label, v, goal]) => (
              <div key={label} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-xs text-zinc-400"><span>{label}</span><span>{fmt(r1(v))} / {fmt(goal)} g</span></div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-800" role="progressbar" aria-label={label} aria-valuenow={pct(v, goal)} aria-valuemin={0} aria-valuemax={100}><div className="fillbar h-full rounded-full transition-all duration-500" style={{ width: `${pct(v, goal)}%` }} /></div>
              </div>
            ))}
          </div>}
          {macros.scanned > 0 && <p className="text-xs text-zinc-400">Macros dos pratos escaneados: P {fmt(r1(macros.p))} g • C {fmt(r1(macros.c))} g • G {fmt(r1(macros.f))} g</p>}
        </section>
        <section className="card space-y-3 p-4">
          <div className="flex items-baseline justify-between gap-2"><h3 className="min-w-0 flex-1 text-sm font-semibold">Água</h3><button type="button" aria-label="Corrigir total de água de hoje" title="Toque para corrigir o total" className="text-xs text-zinc-400 underline decoration-dotted underline-offset-4" onClick={() => open({ type: "waterSet" })}>{fmt(water)} / {fmt(data.waterGoal)} ml</button></div>
          <Bar value={pct(water, data.waterGoal)} />
          <div className="flex flex-wrap items-center gap-2">
            {shortcuts.map((n, i) => <Btn key={n + "-" + i} className="min-w-0 !px-3.5 !py-2" onClick={() => addWater(n)}>{"+" + waterLabel(n)}</Btn>)}
            <IconBtn icon={Undo2} label={wStack.length ? `Desfazer +${waterLabel(wStack[wStack.length - 1])}` : "Desfazer última adição de água"} disabled={!wStack.length} onClick={undoWater} style={wStack.length ? undefined : { opacity: 0.35 }} />
            <IconBtn icon={Pencil} label="Configurar água" onClick={() => open({ type: "waterConfig" })} />
            <IconBtn icon={Trash2} label="Zerar água de hoje" disabled={!water} aria-expanded={wReset} onClick={() => setWReset(!wReset)} style={water ? undefined : { opacity: 0.35 }} />
          </div>
          {wReset && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
            <span className="min-w-0 flex-1">Zerar os {fmt(water)} ml de hoje?</span>
            <Btn className="!px-4 !py-2" onClick={() => { wStack.length = 0; update((d) => ({ ...d, water: { ...d.water, [today]: 0 } })); setWReset(false); }}>Zerar</Btn>
            <Btn ghost className="!px-4 !py-2" onClick={() => setWReset(false)}>Cancelar</Btn>
          </div>}
        </section>
        <h3 className="pt-2 text-sm font-bold">Refeições Favoritas</h3>
        {data.favorites.length === 0 && <p className="text-xs text-zinc-400">Toque na estrela de uma refeição para repeti-la aqui com um clique.</p>}
        {data.favorites.map((f) => (
          <div key={f.id} className="card flex items-center gap-2 p-2">
            <button type="button" aria-label={`Adicionar favorita ${f.name}`} onClick={() => repeat(f)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fire text-white"><Plus size={20} strokeWidth={3} /></span>
              <span className="min-w-0"><span className="block break-words text-sm font-semibold">{f.name}</span><span className="block text-xs text-zinc-400">{f.type} • {fmt(f.kcal)} kcal</span></span>
            </button>
            <IconBtn icon={X} label={`Remover favorita ${f.name}`} onClick={() => open({ type: "remove", list: "favorites", id: f.id, name: f.name })} />
          </div>
        ))}
        <h3 className="pt-2 text-sm font-bold">Refeições de hoje</h3>
        <div className="flex flex-wrap gap-2"><Btn onClick={() => open({ type: "scan" })}>📷 Escanear prato com IA</Btn><Btn ghost onClick={() => open({ type: "add" })}><Plus size={14} />Registrar manualmente</Btn></div>
        {meals.filter((m) => m.name.toLowerCase().includes(query)).map((m) => (
          <article key={m.id} className="card flex items-center gap-3 p-3">
            <Square icon="food" />
            <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{m.name}</p><p className="text-xs text-zinc-400">{m.type} • {fmt(m.kcal)} kcal{!!(m.scan || m.protein || m.carbs || m.fat || m.fiber) && ` • P ${fmt(r1(m.protein || 0))} g • C ${fmt(r1(m.carbs || 0))} g • G ${fmt(r1(m.fat || 0))} g • F ${fmt(r1(m.fiber || 0))} g`}</p></div>
            <IconBtn icon={Star} label={`Favoritar ${m.name}`} filled={data.favorites.some((f) => sameMeal(f, m))} aria-pressed={data.favorites.some((f) => sameMeal(f, m))} onClick={() => favorite(m)} />
            <IconBtn icon={Pencil} label={`Editar ${m.name}`} onClick={() => open({ type: "edit", list: "meals", id: m.id })} />
            
          </article>
        ))}
        {meals.length === 0 && <Empty action="Adicionar a primeira refeição" onAdd={() => open({ type: "add" })}>Nenhum item cadastrado ainda hoje</Empty>}
      </> : !w.plan ? <Empty action="Criar a primeira ficha de treino" onAdd={() => open({ type: "newplan" })}>Nenhuma ficha cadastrada ainda</Empty> : <>
        <div className="flex flex-wrap gap-2">{data.plans.map((p) => <Btn key={p.id} ghost={p.id !== w.plan.id} aria-pressed={p.id === w.plan.id} onClick={() => update((d) => day(d, { plan: p.id }))}>{p.name}</Btn>)}<Btn ghost onClick={() => open({ type: "newplan" })}><Plus size={14} />Nova ficha</Btn></div>
        <section className="card space-y-2 p-4">
          <div className="flex justify-between gap-2 text-sm"><b className={w.total > 0 && w.count === w.total ? "struck" : ""}>{w.plan.name}</b><span className="text-zinc-400">{w.count}/{w.total} séries</span></div>
          <p className="text-xs text-zinc-400">{w.plan.days.length ? `Programado: ${w.plan.days.map((n) => WD[n]).join(", ")}` : "Sem dias programados"}</p>
          <Bar value={pct(w.count, w.total)} />
          {applied && <p role="status" className="tint rounded-xl p-2 text-xs font-bold">{applied.plan} concluído. Hábitos de treino marcados: {applied.habits.length}. Metas com +1: {applied.goals.length}.</p>}
          <div className="flex flex-wrap gap-2"><Btn onClick={() => open({ type: "add" })}><Plus size={14} />Exercício</Btn><Btn ghost onClick={() => open({ type: "plan", id: w.plan.id })}><Pencil size={14} />Editar ficha</Btn><Btn ghost onClick={() => open({ type: "clear" })}>Zerar séries</Btn><Btn ghost onClick={() => open({ type: "remove", list: "plans", id: w.plan.id, name: w.plan.name })}><Trash2 size={14} />Excluir ficha</Btn></div>
        </section>
        {w.plan.exercises.length === 0 && <Empty action="Adicionar o primeiro exercício" onAdd={() => open({ type: "add" })} />}
        {w.plan.exercises.filter((e) => e.name.toLowerCase().includes(query)).map((e) => {
          const l = w.done[e.id] || [];
          return (
            <article key={e.id} className="card space-y-3 p-3">
              <div className="flex items-center gap-3">
                <Square icon="gym" />
                <div className="min-w-0 flex-1"><p className={`break-words text-sm font-semibold ${Array.from({ length: e.sets }, (_, i) => i).every((i) => l.includes(i)) ? "struck" : ""}`}>{e.name}</p><p className="text-xs text-zinc-400">{e.sets} × {e.reps} • {fmt(e.load)} kg</p></div>
                <IconBtn icon={Pencil} label={`Editar ${e.name}`} onClick={() => open({ type: "edit", list: "exercises", id: e.id })} />
              </div>
              <div className="flex items-center gap-2 text-xs text-zinc-400">Carga
                <IconBtn icon={Minus} label="Diminuir carga" onClick={() => load(e.id, -2.5)} /><b className="text-white">{fmt(e.load)} kg</b><IconBtn icon={Plus} label="Aumentar carga" onClick={() => load(e.id, 2.5)} />
              </div>
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: e.sets }, (_, i) => (
                  <button type="button" key={i} onClick={() => toggle(e.id, i)} aria-pressed={l.includes(i)} aria-label={`${e.name}, série ${i + 1}`}
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold ${l.includes(i) ? "bg-fire text-white" : "bg-zinc-800 text-zinc-300"}`}>
                    {l.includes(i) ? <Check size={18} strokeWidth={3.5} /> : i + 1}
                  </button>
                ))}
              </div>
            </article>
          );
        })}
      </>}
    </div>
  );
}

/* ---------- Finanças ---------- */
const QUICK = ["Alimentação", "Transporte", "Saúde", "Lazer", "Contas"];
function QuickExpense({ update, today, open }) {
  const [value, setValue] = useState("");
  const [desc, setDesc] = useState("");
  const [message, setMessage] = useState("");
  const launch = (cat) => {
    const n = Math.round(num(value) * 100) / 100;
    if (!(n > 0)) return setMessage("Digite o valor e toque em uma categoria.");
    update((d) => ({ ...d, txs: [{ id: uid(), type: "out", value: n, desc: desc.trim() || cat, cat, date: today }, ...d.txs] }));
    setValue(""); setDesc(""); setMessage(`Gasto de ${brl(n)} lançado em ${cat}.`);
  };
  return (
    <section className="card space-y-3 p-4">
      <h3 className="text-sm font-bold">Gasto rápido</h3>
      <input className="field" inputMode="decimal" aria-label="Valor do gasto" placeholder="Valor (R$)" value={value} onChange={(e) => setValue(e.target.value)} />
      <input className="field" aria-label="Descrição do gasto" placeholder="Descrição (opcional)" value={desc} onChange={(e) => setDesc(e.target.value)} />
      <div className="grid grid-cols-3 gap-2">
        {QUICK.map((c) => { const I = CAT_ICON[c]; return <button type="button" key={c} onClick={() => launch(c)} className="flex min-w-0 flex-col items-center gap-1 quick rounded-2xl py-3 text-xs font-semibold"><I size={18} />{c}</button>; })}
        <button type="button" onClick={open} className="flex min-w-0 flex-col items-center gap-1 rounded-2xl bg-fire py-3 text-xs font-semibold text-white"><Plus size={18} />Entrada / mais</button>
      </div>
      {message && <p role="status" className="text-xs text-zinc-300">{message}</p>}
    </section>
  );
}
const CAT_ICON = { Contas: FileText, Moradia: Home, Transporte: Car, Alimentação: ShoppingCart, Salário: Briefcase, Saúde: Heart, Lazer: Gamepad2 };
function Finance({ data, update, today, query, open }) {
  const total = (list, t) => list.filter((x) => x.type === t).reduce((s, x) => s + Math.round(x.value * 100), 0) / 100;
  const month = data.txs.filter((t) => t.date.startsWith(today.slice(0, 7)));
  const list = data.txs.filter((t) => (t.desc + t.cat).toLowerCase().includes(query)).sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="space-y-3">
      <section className="card has-art p-5">
        <WebArt id="web-balance" />
        <p className="text-sm text-zinc-400">Saldo atual</p>
        <p className="mt-1 break-words text-4xl font-extrabold">{brl(Math.round((total(data.txs, "in") - total(data.txs, "out")) * 100) / 100)}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-zinc-800 pt-3 text-xs text-zinc-400">
          <span><span className="flex items-center gap-1"><ArrowUpRight size={14} className="fire" />Entradas no mês</span><b className="mt-1 block break-words text-base text-white">{brl(total(month, "in"))}</b></span>
          <span><span className="flex items-center gap-1"><ArrowDownRight size={14} className="fire" />Saídas no mês</span><b className="mt-1 block break-words text-base text-white">{brl(total(month, "out"))}</b></span>
        </div>
      </section>
      <QuickExpense update={update} today={today} open={() => open({ type: "add" })} />
      <h3 className="pt-2 text-sm font-bold">Transações recentes</h3>
      {list.length === 0 && (query ? <Empty>Nenhuma transação encontrada.</Empty> : <Empty action="Adicionar o primeiro lançamento" onAdd={() => open({ type: "add" })} />)}
      {list.map((t) => {
        const I = CAT_ICON[t.cat] || Wallet;
        return (
          <article key={t.id} className="card flex items-center gap-3 p-3">
            <span className="icon-circle"><I size={20} /></span>
            <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{t.desc}</p><p className="text-xs text-zinc-400">{t.cat} • {date(t.date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</p></div>
            <span className={`text-sm font-bold ${t.type === "in" ? "fire" : "text-white"}`}>{t.type === "in" ? "+" : "−"}{brl(t.value)}</span>
            <IconBtn icon={Pencil} label={`Editar ${t.desc}`} className="-mx-2" onClick={() => open({ type: "edit", list: "txs", id: t.id })} />
          </article>
        );
      })}
    </div>
  );
}

/* ---------- painéis ---------- */
/* ---------- escanear prato com IA ---------- */
// Mini-base de alimentos comuns no Brasil. Valores aproximados por 100 g (referência: tabela TACO).
const FOODS = [
  { id: "arroz-branco", nome: "Arroz branco cozido", kcal: 128, prot: 2.5, carb: 28.1, gord: 0.2, fib: 1.6, porcao: 100 },
  { id: "arroz-integral", nome: "Arroz integral cozido", kcal: 124, prot: 2.6, carb: 25.8, gord: 1, fib: 2.7, porcao: 100 },
  { id: "feijao-carioca", nome: "Feijão carioca", kcal: 76, prot: 4.8, carb: 13.6, gord: 0.5, fib: 8.5, porcao: 100 },
  { id: "feijao-preto", nome: "Feijão preto", kcal: 77, prot: 4.5, carb: 14, gord: 0.5, fib: 8.4, porcao: 100 },
  { id: "frango-peito", nome: "Peito de frango grelhado", kcal: 159, prot: 32, carb: 0, gord: 2.5, fib: 0, porcao: 100 },
  { id: "ovo-cozido", nome: "Ovo cozido", kcal: 146, prot: 13.3, carb: 0.6, gord: 9.5, fib: 0, porcao: 50 },
  { id: "carne-patinho", nome: "Carne bovina grelhada (patinho)", kcal: 219, prot: 35.9, carb: 0, gord: 7.3, fib: 0, porcao: 100 },
  { id: "carne-moida", nome: "Carne moída refogada", kcal: 212, prot: 26.7, carb: 0, gord: 10.9, fib: 0, porcao: 100 },
  { id: "tilapia", nome: "Tilápia grelhada", kcal: 128, prot: 26, carb: 0, gord: 2.7, fib: 0, porcao: 100 },
  { id: "banana", nome: "Banana prata", kcal: 98, prot: 1.3, carb: 26, gord: 0.1, fib: 2, porcao: 80 },
  { id: "maca", nome: "Maçã", kcal: 56, prot: 0.3, carb: 15.2, gord: 0, fib: 1.3, porcao: 130 },
  { id: "aveia", nome: "Aveia em flocos", kcal: 394, prot: 13.9, carb: 66.6, gord: 8.5, fib: 9.1, porcao: 30 },
  { id: "pao-frances", nome: "Pão francês", kcal: 300, prot: 8, carb: 58.6, gord: 3.1, fib: 2.3, porcao: 50 },
  { id: "pao-integral", nome: "Pão de forma integral", kcal: 253, prot: 9.4, carb: 49.9, gord: 3.7, fib: 6.9, porcao: 50 },
  { id: "macarrao", nome: "Macarrão cozido", kcal: 102, prot: 3.4, carb: 19.9, gord: 0.5, fib: 1.5, porcao: 120 },
  { id: "batata", nome: "Batata cozida", kcal: 52, prot: 1.2, carb: 11.9, gord: 0, fib: 1.3, porcao: 100 },
  { id: "batata-doce", nome: "Batata-doce cozida", kcal: 77, prot: 0.6, carb: 18.4, gord: 0.1, fib: 2.2, porcao: 100 },
  { id: "mandioca", nome: "Mandioca cozida", kcal: 125, prot: 0.6, carb: 30.1, gord: 0.3, fib: 1.9, porcao: 100 },
  { id: "leite", nome: "Leite integral", kcal: 61, prot: 3.2, carb: 4.5, gord: 3.3, fib: 0, porcao: 200 },
  { id: "iogurte", nome: "Iogurte natural", kcal: 51, prot: 4.1, carb: 1.9, gord: 3, fib: 0, porcao: 170 },
  { id: "queijo-mussarela", nome: "Queijo mussarela", kcal: 330, prot: 22.6, carb: 3, gord: 25.2, fib: 0, porcao: 30 },
  { id: "alface", nome: "Alface crespa", kcal: 11, prot: 1.3, carb: 1.7, gord: 0.2, fib: 2.1, porcao: 40 },
  { id: "tomate", nome: "Tomate", kcal: 15, prot: 1.1, carb: 3.1, gord: 0.2, fib: 1.2, porcao: 80 },
  { id: "cenoura", nome: "Cenoura cozida", kcal: 30, prot: 0.8, carb: 6.7, gord: 0.2, fib: 2.6, porcao: 60 },
  { id: "brocolis", nome: "Brócolis cozido", kcal: 25, prot: 2.1, carb: 4.4, gord: 0.5, fib: 3.4, porcao: 80 },
  { id: "azeite", nome: "Azeite de oliva", kcal: 884, prot: 0, carb: 0, gord: 100, fib: 0, porcao: 10 },
  { id: "amendoim", nome: "Amendoim torrado", kcal: 544, prot: 27.2, carb: 20.3, gord: 43.9, fib: 8, porcao: 30 },
  { id: "ovo-mexido", nome: "Ovo mexido", kcal: 187, prot: 11.1, carb: 1.2, gord: 14.9, fib: 0, porcao: 50 },
  { id: "leite-desnatado", nome: "Leite desnatado", kcal: 35, prot: 3.4, carb: 5, gord: 0.1, fib: 0, porcao: 200 },
  { id: "whey", nome: "Whey protein (pó)", kcal: 400, prot: 80, carb: 8, gord: 6, fib: 0, porcao: 30 },
  { id: "queijo-minas", nome: "Queijo minas frescal", kcal: 264, prot: 17.4, carb: 3.2, gord: 20.2, fib: 0, porcao: 30 },
  { id: "pao-queijo", nome: "Pão de queijo", kcal: 363, prot: 5.1, carb: 34.2, gord: 24.6, fib: 0.6, porcao: 40 },
  { id: "cuscuz", nome: "Cuscuz de milho", kcal: 113, prot: 2.2, carb: 25.3, gord: 0.7, fib: 2.1, porcao: 100 },
  { id: "salmao", nome: "Salmão grelhado", kcal: 229, prot: 24, carb: 0, gord: 14, fib: 0, porcao: 100 },
  { id: "atum", nome: "Atum em conserva", kcal: 116, prot: 26, carb: 0, gord: 1, fib: 0, porcao: 60 },
  { id: "lentilha", nome: "Lentilha cozida", kcal: 93, prot: 6.3, carb: 16.3, gord: 0.5, fib: 7.9, porcao: 100 },
  { id: "grao-bico", nome: "Grão-de-bico cozido", kcal: 164, prot: 8.9, carb: 27.4, gord: 2.6, fib: 7.6, porcao: 100 },
  { id: "mamao", nome: "Mamão papaia", kcal: 40, prot: 0.5, carb: 10.4, gord: 0.1, fib: 1.8, porcao: 150 },
  { id: "laranja", nome: "Laranja", kcal: 46, prot: 1, carb: 11.5, gord: 0.1, fib: 1.8, porcao: 130 },
  { id: "abacate", nome: "Abacate", kcal: 96, prot: 1.2, carb: 6, gord: 8.4, fib: 6.3, porcao: 100 },
  { id: "uva", nome: "Uva", kcal: 53, prot: 0.7, carb: 13.6, gord: 0.2, fib: 0.9, porcao: 100 },
  { id: "morango", nome: "Morango", kcal: 30, prot: 0.9, carb: 6.8, gord: 0.3, fib: 1.7, porcao: 100 },
  { id: "pasta-amendoim", nome: "Pasta de amendoim", kcal: 588, prot: 25, carb: 20, gord: 50, fib: 6, porcao: 15 },
  { id: "castanha-para", nome: "Castanha-do-pará", kcal: 643, prot: 14.5, carb: 15.1, gord: 63.5, fib: 7.9, porcao: 15 },
  { id: "manteiga", nome: "Manteiga", kcal: 726, prot: 0.4, carb: 0.1, gord: 82, fib: 0, porcao: 10 },
  { id: "tapioca", nome: "Tapioca (goma hidratada)", kcal: 240, prot: 0, carb: 60, gord: 0, fib: 0, porcao: 50 },
  { id: "coxa-frango", nome: "Coxa de frango assada", kcal: 215, prot: 26, carb: 0, gord: 12, fib: 0, porcao: 100 },
];
const FOOD = Object.fromEntries(FOODS.map((f) => [f.id, f]));
const plain = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const gramsOf = (text) => { const n = Number(String(text).replace(",", ".")); return Number.isFinite(n) && n > 0 ? Math.min(n, 5000) : 0; };
// nutrientes de um alimento para uma quantidade em gramas (base: valores por 100 g)
const nutrients = (food, g) => ({ kcal: (food.kcal * g) / 100, prot: (food.prot * g) / 100, carb: (food.carb * g) / 100, gord: (food.gord * g) / 100, fib: ((food.fib || 0) * g) / 100 });
const mealTypeNow = () => { const h = new Date().getHours(); return h < 10 ? "Café da manhã" : h < 15 ? "Almoço" : h < 18 ? "Lanche" : "Jantar"; };

/* ====================================================================
   ANÁLISE DE PRATO POR IA
   O app NÃO guarda nem pede chave. A foto vai para a Supabase Edge Function
   "analisar-prato", que lê OPENROUTER_API_KEY no servidor, chama a OpenRouter e
   devolve só a lista de alimentos já validada (código em supabase/functions).
   Exige usuário logado (o token da sessão vai junto) e tem limite por usuário.
   ==================================================================== */
const LEGACY_KEY_STORE = "rotina-pb:openrouter-key"; // chave antiga colada pelo usuário: apagada do aparelho
try { localStorage.removeItem(LEGACY_KEY_STORE); } catch (e) { /* ignora */ }
const IA_FUNCTION = "analisar-prato";
const erroIA = (message, extra) => Object.assign(new Error(message), extra);
const numeroIA = (v, max) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : 0; };
// confere de novo o que veio do servidor: [{ nome, gramas, kcal, prot, carb, gord, fib }] (valores por 100 g)
const itensSeguros = (lista) => (Array.isArray(lista) ? lista : [])
  .filter((i) => i && typeof i.nome === "string" && i.nome.trim() && Number(i.gramas) > 0)
  .map((i) => ({ nome: i.nome.trim().slice(0, 60), gramas: Math.round(numeroIA(i.gramas, 5000)), kcal: numeroIA(i.kcal, 1000), prot: numeroIA(i.prot, 100), carb: numeroIA(i.carb, 100), gord: numeroIA(i.gord, 100), fib: numeroIA(i.fib, 100) }))
  .filter((i) => i.gramas > 0);
// Recebe a foto em base64 (data URL) e devolve os itens do prato.
async function analisarPratoComIA(imagemBase64) {
  const sb = getSb();
  const { data: sessao } = sb ? await sb.auth.getSession() : { data: null };
  if (!sb || !sessao || !sessao.session) throw erroIA("Entre na sua conta para analisar pratos com IA. Sem conta, cadastre a refeição manualmente.");
  const { data, error } = await sb.functions.invoke(IA_FUNCTION, { body: { image: imagemBase64 } });
  if (error) {
    const resp = error.context && typeof error.context.status === "number" ? error.context : null;
    let msg = "";
    if (resp) { try { msg = (await resp.json()).message || ""; } catch (e) { /* sem corpo */ } }
    const status = resp ? resp.status : 0;
    if (!resp) throw erroIA("Não consegui conectar ao servidor. Verifique sua internet e tente de novo.");
    if (status === 401) throw erroIA("Sua sessão expirou. Entre de novo para usar a análise por IA.");
    if (status === 429) throw erroIA(msg || "Você atingiu o limite de análises por enquanto. Tente mais tarde ou cadastre manualmente.");
    if (status === 413) throw erroIA("A foto ficou grande demais. Tente outra foto.");
    throw erroIA(msg || "O serviço de análise está indisponível agora. Cadastre a refeição manualmente.");
  }
  return itensSeguros(data && data.itens);
}
function ScanPanel({ update, today, close, open }) {
  const [stage, setStage] = useState("start");
  const [photo, setPhoto] = useState("");
  const [items, setItems] = useState([]);
  const [notice, setNotice] = useState("");
  const [type, setType] = useState(mealTypeNow);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const wait = () => new Promise((resolve) => setTimeout(resolve, 1400));
  const analyse = async (image) => {
    setPhoto(image); setStage("analyzing"); setNotice("");
    // a animação dura pelo menos 1,4 s, mesmo quando a análise falha de imediato
    const job = Promise.resolve().then(() => analisarPratoComIA(image)).then((found) => ({ found }), (error) => ({ error }));
    const [res] = await Promise.all([job, wait()]);
    if (res.error) {
      setItems([]); setNotice(res.error.message || "Não foi possível analisar a imagem.");
    } else {
      setItems(res.found.map((i) => ({ key: uid(), food: { nome: i.nome, kcal: i.kcal, prot: i.prot, carb: i.carb, gord: i.gord, fib: i.fib }, grams: String(i.gramas) })));
      setNotice(res.found.length ? "Confira os itens e ajuste as gramas." : "Nenhum alimento reconhecido. Adicione manualmente.");
    }
    setStage("review");
  };
  const pick = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try { analyse(await compressImage(file)); } catch (err) { setNotice(err.message); }
  };
  const rows = items.map((it) => ({ ...it, n: nutrients(it.food, gramsOf(it.grams)) }));
  const total = rows.reduce((a, r) => ({ kcal: a.kcal + r.n.kcal, prot: a.prot + r.n.prot, carb: a.carb + r.n.carb, gord: a.gord + r.n.gord, fib: a.fib + r.n.fib }), { kcal: 0, prot: 0, carb: 0, gord: 0, fib: 0 });
  const valid = rows.filter((r) => gramsOf(r.grams) > 0);
  const matches = FOODS.filter((f) => plain(f.nome).includes(plain(query.trim())));
  const confirm = () => {
    if (!valid.length) return;
    const meal = { id: uid(), date: today, type, scan: true, name: valid.map((r) => r.food.nome).join(", "), kcal: Math.round(total.kcal), protein: r1(total.prot), carbs: r1(total.carb), fat: r1(total.gord), fiber: r1(total.fib) };
    update((d) => ({ ...d, meals: [...d.meals, meal] }));
    close();
  };
  if (stage === "start") return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-400">Tire uma foto do prato ou escolha uma da galeria. Depois você confere os alimentos e ajusta as gramas antes de salvar.</p>
      <div className="grid grid-cols-2 gap-2">
        <label className="ghost pick relative flex cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-3 text-sm font-semibold active:scale-95">
          <Camera size={16} />Tirar Foto
          <input type="file" accept="image/*" capture="environment" aria-label="Câmera: foto do prato" className="sr" onChange={pick} />
        </label>
        <label className="ghost pick relative flex cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-3 text-sm font-semibold active:scale-95">
          <Upload size={16} />Galeria
          <input type="file" accept="image/*" aria-label="Galeria: foto do prato" className="sr" onChange={pick} />
        </label>
      </div>
      {notice && <p role="alert" className="text-sm text-white">{notice}</p>}
      <p className="text-xs text-zinc-500">A foto é enviada com segurança ao servidor do Evolution para identificar os alimentos e não fica guardada. Se a análise falhar, você pode cadastrar a refeição manualmente.</p>
    </div>
  );
  if (stage === "analyzing") return (
    <div className="space-y-4 py-4 text-center" role="status">
      {photo && <img src={photo} alt="Foto do prato" className="h-32 w-full rounded-2xl object-cover" />}
      <p className="text-sm font-semibold">Analisando alimentos no prato...</p>
      <div className="scan-bar" />
    </div>
  );
  return (
    <div className="space-y-3">
      {photo && <img src={photo} alt="Foto do prato" className="h-28 w-full rounded-2xl object-cover" />}
      {notice && <p role="status" className="tint rounded-xl p-2 text-xs font-medium">{notice}</p>}
      {rows.length === 0 && <p className="py-2 text-center text-sm text-zinc-400">Nenhum alimento no prato ainda.</p>}
      {rows.map((r) => (
        <div key={r.key} className="card flex items-center gap-2 p-3">
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-semibold">{r.food.nome}</p>
            <p className="text-xs text-zinc-400">{fmt(Math.round(r.n.kcal))} kcal • P {fmt(r1(r.n.prot))} g • C {fmt(r1(r.n.carb))} g • G {fmt(r1(r.n.gord))} g • F {fmt(r1(r.n.fib))} g</p>
          </div>
          <input className="field" style={{ width: 78, textAlign: "right", padding: "8px 10px" }} inputMode="decimal" aria-label={`Gramas de ${r.food.nome}`} value={r.grams}
            onChange={(e) => setItems((list) => list.map((x) => x.key === r.key ? { ...x, grams: e.target.value } : x))} />
          <span className="text-xs text-zinc-400">g</span>
          <IconBtn icon={X} label={`Remover ${r.food.nome}`} onClick={() => setItems((list) => list.filter((x) => x.key !== r.key))} />
        </div>
      ))}
      {adding ? (
        <div className="card space-y-2 p-3">
          <input autoFocus className="field" aria-label="Buscar alimento" placeholder="Buscar: arroz, ovo, banana..." value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="max-h-44 space-y-1 overflow-y-auto">
            {matches.length === 0 && <p className="py-2 text-center text-xs text-zinc-400">Nenhum alimento encontrado.</p>}
            {matches.map((f) => (
              <button type="button" key={f.id} aria-label={`Adicionar ${f.nome}`} onClick={() => { setItems((list) => [...list, { key: uid(), food: f, grams: String(f.porcao) }]); setAdding(false); setQuery(""); }}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm active:bg-zinc-800">
                <span className="min-w-0 break-words">{f.nome}</span><span className="shrink-0 text-xs text-zinc-400">{f.kcal} kcal/100 g</span>
              </button>
            ))}
          </div>
          <Btn ghost className="w-full" onClick={() => { setAdding(false); setQuery(""); }}>Fechar busca</Btn>
        </div>
      ) : <Btn ghost className="w-full" onClick={() => setAdding(true)}><Plus size={16} />Adicionar alimento</Btn>}
      <section className="card p-4" aria-label="Total do prato">
        <p className="text-sm text-zinc-400">Total do prato</p>
        <p className="text-3xl font-extrabold">{fmt(Math.round(total.kcal))}<span className="unit text-base"> kcal</span></p>
        <p className="mt-1 text-sm text-zinc-300">Proteínas {fmt(r1(total.prot))} g • Carboidratos {fmt(r1(total.carb))} g • Gorduras {fmt(r1(total.gord))} g • Fibras {fmt(r1(total.fib))} g</p>
      </section>
      <label className="block space-y-1 text-xs font-medium text-zinc-400">Refeição
        <select className="field" aria-label="Tipo da refeição" value={type} onChange={(e) => setType(e.target.value)}>{["Café da manhã", "Almoço", "Lanche", "Jantar"].map((t) => <option key={t}>{t}</option>)}</select>
      </label>
      <Btn className="w-full disabled:opacity-40" disabled={valid.length === 0} onClick={confirm}>Confirmar Refeição</Btn>
      <p className="text-center text-xs text-zinc-500">Valores aproximados por 100 g (tabela TACO). Ao confirmar você ganha +30 XP.</p>
    </div>
  );
}

/* ---------- tela de Configurações (abre pelo avatar) ---------- */
const APP_VERSION = "1.0.0";
const PREFS_KEY = "rotina-pb:prefs"; // preferências do aparelho (tema e lembretes), fora do backup
const readPrefs = () => {
  try { const j = JSON.parse(localStorage.getItem(PREFS_KEY) || "null"); if (isObj(j)) return { theme: j.theme === "light" ? "light" : "dark", remindHabits: j.remindHabits === true, remindWater: j.remindWater === true }; } catch (e) { /* usa o padrão */ }
  return { theme: "dark", remindHabits: false, remindWater: false };
};
const writePrefs = (p) => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch (e) { /* ignora */ } };
const notify = (title, body) => { try { if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(title, { body }); } catch (e) { /* ignora */ } };
const BRAND = "#FF3B00";
const LOCK_KEY = "rotina-pb:lock"; // senha de bloqueio: só neste aparelho, fora do backup
const readLock = () => { try { const j = JSON.parse(localStorage.getItem(LOCK_KEY) || "null"); return j && isStr(j.salt) && isStr(j.hash) ? j : null; } catch (e) { return null; } };
const writeLock = (v) => { try { if (v) localStorage.setItem(LOCK_KEY, JSON.stringify(v)); else localStorage.removeItem(LOCK_KEY); return true; } catch (e) { return false; } };
const hashPin = async (pin, salt) => {
  try {
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${salt}:${pin}`));
      return Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, "0")).join("");
    }
  } catch (e) { /* cai no hash simples abaixo */ }
  let h = 5381; const t = `${salt}:${pin}`;
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return "f" + h.toString(16);
};
const validPin = (p) => /^\d{4,6}$/.test(p);
const Toggle = ({ on, label, onChange, disabled }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
    style={{ width: 46, height: 28, borderRadius: 9999, padding: 3, flexShrink: 0, background: on ? BRAND : "#3F3F46", opacity: disabled ? 0.45 : 1, transition: "background .2s" }}>
    <span style={{ display: "block", width: 22, height: 22, borderRadius: 9999, background: "#fff", transform: on ? "translateX(18px)" : "translateX(0)", transition: "transform .2s" }} />
  </button>
);
const SectionTitle = ({ children }) => <h3 className="px-1 pt-2 text-xs font-bold uppercase tracking-wider" style={{ color: BRAND }}>{children}</h3>;
const Fold = ({ title, children }) => (
  <details className="card p-4 text-sm">
    <summary className="cursor-pointer font-semibold">{title}</summary>
    <div className="space-y-2 pt-3 text-zinc-400">{children}</div>
  </details>
);

function LockScreen({ onUnlock, theme }) {
  const [pin, setPin] = useState(""), [error, setError] = useState(""), [forgot, setForgot] = useState(false), [busy, setBusy] = useState(false);
  const submit = async () => {
    const lock = readLock();
    if (!lock) return onUnlock();
    setBusy(true);
    const h = await hashPin(pin, lock.salt);
    setBusy(false);
    if (h === lock.hash) return onUnlock();
    setPin(""); setError("Senha incorreta. Tente de novo.");
  };
  const wipe = () => { try { localStorage.removeItem(STORE); } catch (e) { /* ignora */ } writeLock(null); onUnlock(); };
  return (
    <div className={`rt${theme === "light" ? " light" : ""}`}><style>{CSS}</style>
    <div role="dialog" aria-label="App bloqueado" className="glow" style={{ position: "fixed", inset: 0, zIndex: 9000, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: "0 24px" }}>
      <p className="text-2xl font-extrabold" style={{ color: BRAND }}>EVOLION</p>
      {!forgot ? (
        <div className="w-full space-y-3" style={{ maxWidth: 320 }}>
          <p className="text-center text-sm text-zinc-400">Digite sua senha para entrar.</p>
          <input autoFocus className="field" type="password" inputMode="numeric" maxLength={6} autoComplete="off" aria-label="Senha de bloqueio" value={pin} style={{ textAlign: "center", letterSpacing: "0.4em" }}
            onChange={(e) => { setPin(e.target.value.replace(/\D/g, "")); setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} />
          {error && <p role="alert" className="text-center text-sm">{error}</p>}
          <Btn className="w-full" disabled={busy || !pin} onClick={submit}>Desbloquear</Btn>
          <button type="button" className="w-full text-center text-xs text-zinc-500 underline" onClick={() => setForgot(true)}>Esqueci minha senha</button>
        </div>
      ) : (
        <div className="w-full space-y-3" style={{ maxWidth: 320 }}>
          <p className="text-center text-sm text-zinc-300">Não há como recuperar a senha. Para voltar a usar o app, é preciso apagar todos os dados deste aparelho e remover o bloqueio. Se você tem um backup, poderá restaurá-lo depois.</p>
          <Btn className="w-full" onClick={wipe}>Apagar dados e remover bloqueio</Btn>
          <Btn ghost className="w-full" onClick={() => setForgot(false)}>Voltar</Btn>
        </div>
      )}
    </div>
    </div>
  );
}

const TERMS = [
  "O Evolion é um app de organização pessoal (hábitos, metas, saúde e finanças). Ele não oferece aconselhamento médico, nutricional, financeiro ou jurídico.",
  "Calorias, macronutrientes, metas e leituras por IA são estimativas aproximadas (tabela TACO, fórmula de Mifflin-St Jeor e modelos de IA que podem errar). Use como referência e consulte um profissional.",
  "Você é responsável por manter backups dos seus dados e pela guarda da senha de bloqueio. O app é fornecido \"como está\", sem garantia de funcionamento ininterrupto.",
  "Idade mínima: o uso do Evolion é permitido apenas para maiores de 16 anos. Ao criar a conta, você declara ter 16 anos ou mais e se compromete a manter seus dados de acesso em sigilo.",
  "Você pode encerrar sua conta e apagar todos os seus dados a qualquer momento em Configurações > Conta.",
];
const PRIVACY = [
  "Seus dados (hábitos, metas, refeições, finanças, perfil) ficam salvos neste aparelho, no armazenamento local do navegador. Não há análise de uso nem venda de dados. A conta (nome, e-mail, data de nascimento e a prova de aceite destes termos, com data e versão) fica no serviço de autenticação Supabase, que atua como operador dos dados; a senha é protegida por hash e nunca é lida pelo app. No login com Google ou Apple, recebemos apenas nome e e-mail.",
  "Ao escanear um prato, a foto é enviada ao nosso servidor (Supabase) e, de lá, a um provedor de IA (OpenRouter) apenas para identificar os alimentos. Ela não é guardada por nós e o provedor segue a política de privacidade dele. Você pode evitar isso cadastrando a refeição manualmente.",
  "A senha de bloqueio é guardada apenas como um código (hash) neste aparelho. Ela trava o acesso ao app, mas não criptografa os dados armazenados.",
  "Backups exportados são arquivos seus: guarde-os em local seguro. Você pode apagar tudo a qualquer momento em Segurança e Dados > Resetar dados.",
  "LGPD: tratamos apenas os dados necessários para o funcionamento do app, com base no seu consentimento. Coletamos a data de nascimento somente para verificar a idade mínima de 16 anos e calcular sua idade. Você pode, a qualquer momento, acessar e corrigir seus dados no Perfil, exportá-los em Backup e restauração, revogar o consentimento e eliminar a conta e todos os dados em Configurações > Conta > Excluir minha conta permanentemente.",
];
const FAQ = [
  ["Como faço backup?", "Em Segurança e Dados, toque em Backup e restauração. Exporte o arquivo .json e guarde-o; para voltar, use Importar Backup."],
  ["Esqueci a senha de bloqueio.", "Na tela de bloqueio, use Esqueci minha senha. Isso apaga os dados deste aparelho e remove o bloqueio, então restaure um backup depois."],
  ["Como as metas são calculadas?", "Em Saúde > Dieta > Editar metas, use Calcular automaticamente. Ele usa Mifflin-St Jeor com seu peso, altura, idade, atividade e objetivo, e você pode ajustar tudo."],
  ["O escaneamento de prato não funciona.", "Confira se você está logado e com internet. A análise por IA tem um limite de usos por hora; se falhar, cadastre a refeição manualmente."],
];

function Profile({ data, update, today, close, open }) {
  const g = useMemo(() => progressOf(data, today), [data, today]);
  const pr = data.profile;
  const [name, setName] = useState(pr.name), [weight, setWeight] = useState(pr.weight ? text(pr.weight) : ""), [height, setHeight] = useState(pr.height ? text(pr.height) : "");
  const [profileMsg, setProfileMsg] = useState(""), [birth, setBirth] = useState(pr.birth || ""), [birthErr, setBirthErr] = useState("");
  const { account } = React.useContext(AccountCtx);
  const liveAge = ageOf(birth), liveUnder = liveAge !== null && liveAge < MIN_AGE;
  const saveProfile = async () => {
    if (birth && ageOf(birth) === null) return setBirthErr("Informe uma data de nascimento válida.");
    if (liveUnder) return setBirthErr("A idade mínima é 16 anos. Informe uma data de nascimento válida.");
    setBirthErr("");
    const w = String(weight).trim() === "" ? null : num(weight), h = String(height).trim() === "" ? null : num(height);
    if ((w !== null && !(w >= 30 && w <= 300)) || (h !== null && !(h >= 100 && h <= 250))) return setProfileMsg("Informe peso entre 30 e 300 kg e altura entre 100 e 250 cm, ou deixe em branco.");
    const changed = !!birth && birth !== pr.birth;
    if (changed && account && !account.demo && authProvider.isConfigured()) {
      const r = await authProvider.updateBirth(birth);
      if (!r.ok) return setBirthErr(r.code === "underage" ? "A idade mínima é 16 anos. Informe uma data de nascimento válida." : "Não foi possível salvar a data de nascimento agora. Tente de novo.");
    }
    const profile = { ...pr, name: name.trim().slice(0, 40), weight: w === null ? null : r1(w), height: h === null ? null : Math.round(h) };
    if (birth) { profile.birth = birth; profile.age = ageOf(birth); }
    const recalculated = !!(changed && profile.sex && profile.activity && profile.goal && profile.weight && profile.height && profile.age);
    const t = recalculated ? calcTargets({ sexo: profile.sex, idade: profile.age, peso: profile.weight, altura: profile.height, atividade: profile.activity, objetivo: profile.goal }) : null;
    update((d) => ({ ...d, profile: { ...d.profile, ...profile }, ...(t ? { kcalGoal: t.kcal, macroGoals: { protein: t.protein, carbs: t.carbs, fat: t.fat, fiber: t.fiber } } : {}) }));
    setProfileMsg(changed ? (recalculated ? "Perfil salvo. Metas recalculadas com a nova idade." : "Perfil salvo. Idade atualizada. Para recalcular as metas, ajuste-as em Saúde > Dieta.") : "Perfil salvo.");
  };
  const stats = [["Hábitos concluídos", g.habits], ["Tarefas concluídas", g.tasks], ["Treinos concluídos", g.workouts], ["Metas atingidas", g.goals], ...(g.quitMarks ? [["Marcos de abstinência", g.quitMarks]] : [])];
  return (
    <div role="dialog" aria-label="Perfil" className="glow absolute inset-0 z-20 space-y-3 overflow-y-auto px-4 pb-8 pt-4">
      <header className="flex items-center gap-2">
        <IconBtn icon={ChevronLeft} label="Voltar" onClick={close} className="-ml-2" />
        <h2 className="min-w-0 flex-1 text-2xl font-extrabold">Perfil</h2>
        <IconBtn icon={Settings} label="Configurações" onClick={() => open({ type: "config" })} />
      </header>

      <SectionTitle>Perfil e dados físicos</SectionTitle>
      <section className="card space-y-3 p-4" aria-label="Perfil e dados físicos">
        <AvatarPicker value={pr.avatar} onChange={(v) => update((d) => ({ ...d, profile: { ...d.profile, avatar: v } }))} />
        <div className="text-center">
          <p className="break-words text-xl font-bold">{data.profile.name || "Seu nome"}</p>
          <p className="text-sm font-semibold" style={{ color: BRAND }}>Nível {g.level}</p>
        </div>
        <label className="block space-y-1 text-xs font-medium text-zinc-400">Seu nome
          <input className="field" aria-label="Seu nome" value={name} maxLength={40} onChange={(e) => { setName(e.target.value); setProfileMsg(""); }} onKeyDown={(e) => { if (e.key === "Enter") saveProfile(); }} />
        </label>
        <label className="block space-y-1 text-xs font-medium text-zinc-400">Data de nascimento
          <input className="field" type="date" aria-label="Data de nascimento" value={birth} max={key(new Date())} onChange={(e) => { setBirth(e.target.value); setBirthErr(""); setProfileMsg(""); }} />
        </label>
        {liveAge !== null && !liveUnder && <p className="text-xs text-zinc-400">Idade: <b className="text-white">{liveAge} {liveAge === 1 ? "ano" : "anos"}</b></p>}
        {(liveUnder || birthErr) && <p role="alert" className="text-sm" style={{ color: "#F87171" }}>{birthErr || "A idade mínima é 16 anos. Informe uma data de nascimento válida."}</p>}
        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1 text-xs font-medium text-zinc-400">Peso (kg)
            <input className="field" inputMode="decimal" aria-label="Peso (kg)" placeholder="70" value={weight} onChange={(e) => { setWeight(e.target.value); setProfileMsg(""); }} onKeyDown={(e) => { if (e.key === "Enter") saveProfile(); }} />
          </label>
          <label className="block space-y-1 text-xs font-medium text-zinc-400">Altura (cm)
            <input className="field" inputMode="numeric" aria-label="Altura (cm)" placeholder="170" value={height} onChange={(e) => { setHeight(e.target.value); setProfileMsg(""); }} onKeyDown={(e) => { if (e.key === "Enter") saveProfile(); }} />
          </label>
        </div>
        <p className="text-xs text-zinc-500">Peso e altura ficam só neste aparelho e já vêm preenchidos na calculadora de metas da aba Saúde.</p>
        {profileMsg && <p role="status" className="text-xs text-white">{profileMsg}</p>}
        <Btn className="w-full" onClick={saveProfile}>Salvar perfil</Btn>
      </section>

      <SectionTitle>Progresso e XP</SectionTitle>
      <XpCard g={g} />
      <div className="grid grid-cols-2 gap-3">
        {stats.map(([label, value]) => <div key={label} className="card p-4"><p className="text-2xl font-extrabold">{value}</p><p className="text-xs text-zinc-400">{label}</p></div>)}
      </div>
      <section className="card space-y-1 p-4 text-sm">
        <h3 className="font-bold">Como ganhar XP</h3>
        <p className="text-zinc-400">Hábito concluído: +10 XP. Tarefa concluída: +15 XP. Treino completo: +30 XP. Prato escaneado: +30 XP. Sono registrado: +15 XP (+10 se bater a meta). Meta atingida: +50 XP. A sequência conta os dias seguidos com algo concluído.</p>
      </section>
    </div>
  );
}

function AppConfig({ data, close, open, prefs, setPrefs }) {
  const { account, signOut } = React.useContext(AccountCtx);
  const [lockOn, setLockOn] = useState(() => !!readLock());
  const [lockMode, setLockMode] = useState(null); // "set" | "off"
  const [pin1, setPin1] = useState(""), [pin2, setPin2] = useState(""), [lockMsg, setLockMsg] = useState("");
  const [fbType, setFbType] = useState("Sugestão"), [fbText, setFbText] = useState(""), [fbMsg, setFbMsg] = useState("");
  const fbRef = useRef(null);
  const [notifMsg, setNotifMsg] = useState("");
  const ensurePermission = async () => {
    if (typeof Notification === "undefined") { setNotifMsg("Este navegador ou visualizador não oferece notificações."); return false; }
    let perm = Notification.permission;
    if (perm === "default") { try { perm = await Notification.requestPermission(); } catch (e) { perm = "denied"; } }
    if (perm !== "granted") { setNotifMsg("A permissão de notificação não foi concedida. Libere nas configurações do navegador."); return false; }
    return true;
  };
  const toggleReminder = async (k, on) => {
    setNotifMsg("");
    if (on && !(await ensurePermission())) return;
    setPrefs({ [k]: on });
  };
  const testNotification = async () => { setNotifMsg(""); if (await ensurePermission()) { notify("Evolion", "Os lembretes estão funcionando."); setNotifMsg("Notificação de teste enviada."); } };
  const toggleLock = (want) => { setLockMsg(""); setPin1(""); setPin2(""); setLockMode(want ? "set" : "off"); };
  const confirmLock = async () => {
    if (lockMode === "set") {
      if (!validPin(pin1)) return setLockMsg("A senha deve ter de 4 a 6 números.");
      if (pin1 !== pin2) return setLockMsg("As senhas não são iguais.");
      const salt = uid() + Math.random().toString(36).slice(2);
      if (!writeLock({ salt, hash: await hashPin(pin1, salt) })) return setLockMsg("Não foi possível salvar neste navegador.");
      setLockOn(true); setLockMode(null); setLockMsg("Bloqueio ativado. Ele vale a partir da próxima vez que o app abrir.");
    } else {
      const lock = readLock();
      if (lock && (await hashPin(pin1, lock.salt)) !== lock.hash) return setLockMsg("Senha atual incorreta.");
      writeLock(null); setLockOn(false); setLockMode(null); setLockMsg("Bloqueio desativado.");
    }
    setPin1(""); setPin2("");
  };
  const sendFeedback = async () => {
    if (fbText.trim().length < 5) return setFbMsg("Escreva pelo menos algumas palavras.");
    const body = `[Evolion ${APP_VERSION}] ${fbType}\n\n${fbText.trim()}`;
    try {
      if (navigator.share) { await navigator.share({ title: "Feedback do Evolion", text: body }); setFbMsg("Obrigado pelo feedback!"); setFbText(""); return; }
    } catch (e) { if (e && e.name === "AbortError") return setFbMsg("Envio cancelado."); }
    try { await navigator.clipboard.writeText(body); setFbMsg("Feedback copiado. Cole na conversa ou e-mail para quem cuida do app."); setFbText(""); }
    catch (e) { setFbMsg("Não consegui copiar. Selecione o texto e copie manualmente."); }
  };
  const Row = ({ icon: I, label, hint, onClick, danger }) => (
    <button type="button" aria-label={label} onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl px-1 py-2 text-left active:bg-zinc-800">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-800" style={{ color: danger ? "#F87171" : BRAND }}><I size={18} /></span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span>{hint && <span className="block text-xs text-zinc-400">{hint}</span>}</span>
      <ChevronRight size={18} className="shrink-0 text-zinc-500" />
    </button>
  );
  return (
    <div role="dialog" aria-label="Configurações do app" className="glow absolute inset-0 z-20 space-y-3 overflow-y-auto px-4 pb-8 pt-4">
      <header className="flex items-center gap-2">
        <IconBtn icon={ChevronLeft} label="Voltar" onClick={() => open({ type: "profile" })} className="-ml-2" />
        <h2 className="text-2xl font-extrabold">Configurações</h2>
      </header>

      <SectionTitle>Aparência</SectionTitle>
      <section className="card space-y-3 p-4" aria-label="Aparência">
        <div className="grid grid-cols-2 gap-3">
          {[["dark", "Modo Escuro", "#0A0A0A", "#1A1A1D", "#FFFFFF"], ["light", "Modo Claro", "#F5F5F7", "#FFFFFF", "#111111"]].map(([k, label, bg, card, ink]) => (
            <button type="button" key={k} aria-pressed={prefs.theme === k} aria-label={label} onClick={() => setPrefs({ theme: k })}
              className={`space-y-2 rounded-2xl border-2 p-3 text-left ${prefs.theme === k ? "" : "border-zinc-700"}`} style={prefs.theme === k ? { borderColor: BRAND } : undefined}>
              <span className="block rounded-xl p-2" style={{ background: bg, border: "1px solid rgba(128,128,128,.35)" }} aria-hidden="true">
                <span className="mb-1.5 block h-1.5 w-8 rounded-full" style={{ background: BRAND }} />
                <span className="block h-6 rounded-lg" style={{ background: card, border: "1px solid rgba(128,128,128,.25)" }}><span className="m-1.5 block h-1 w-10 rounded-full" style={{ background: ink, opacity: 0.7 }} /></span>
              </span>
              <span className="flex items-center justify-between gap-2 text-sm font-semibold"><span>{label}</span>{prefs.theme === k && <Check size={16} style={{ color: BRAND }} />}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-zinc-500">A escolha vale para todas as telas e fica salva neste aparelho.</p>
      </section>

      <SectionTitle>Notificações</SectionTitle>
      <section className="card space-y-3 p-4" aria-label="Notificações">
        {[["remindHabits", "Lembretes de hábitos", "Avisa no horário de cada hábito ainda não concluído."], ["remindWater", "Lembretes de água", "Avisa às 10h, 12h, 14h, 16h, 18h e 20h se faltar água para a meta."]].map(([k, label, hint]) => (
          <div key={k} className="flex items-center gap-3">
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{label}</p><p className="text-xs text-zinc-400">{hint}</p></div>
            <Toggle on={prefs[k]} label={label} onChange={(on) => toggleReminder(k, on)} />
          </div>
        ))}
        {notifMsg && <p role="status" className="text-xs text-white">{notifMsg}</p>}
        <Btn ghost className="w-full" onClick={testNotification}>Testar notificação</Btn>
        <p className="text-xs text-zinc-500">Na versão web, os lembretes só disparam com o app aberto.</p>
      </section>

      <SectionTitle>Backup e segurança</SectionTitle>
      <section className="card space-y-3 p-4" aria-label="Backup e segurança">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><p className="text-sm font-semibold">Bloqueio por senha</p><p className="text-xs text-zinc-400">Pede uma senha de 4 a 6 números ao abrir o app.</p></div>
          <Toggle on={lockOn} label="Bloqueio por senha" onChange={toggleLock} />
        </div>
        {lockMode && (
          <div className="space-y-2">
            {lockMode === "set" ? <>
              <input className="field" type="password" inputMode="numeric" maxLength={6} autoComplete="off" aria-label="Nova senha" placeholder="Nova senha (4 a 6 números)" value={pin1} onChange={(e) => { setPin1(e.target.value.replace(/\D/g, "")); setLockMsg(""); }} />
              <input className="field" type="password" inputMode="numeric" maxLength={6} autoComplete="off" aria-label="Confirmar senha" placeholder="Repita a senha" value={pin2} onChange={(e) => { setPin2(e.target.value.replace(/\D/g, "")); setLockMsg(""); }} onKeyDown={(e) => { if (e.key === "Enter") confirmLock(); }} />
            </> : <input className="field" type="password" inputMode="numeric" maxLength={6} autoComplete="off" aria-label="Senha atual" placeholder="Senha atual" value={pin1} onChange={(e) => { setPin1(e.target.value.replace(/\D/g, "")); setLockMsg(""); }} onKeyDown={(e) => { if (e.key === "Enter") confirmLock(); }} />}
            <div className="flex gap-2"><Btn className="flex-1" onClick={confirmLock}>{lockMode === "set" ? "Ativar bloqueio" : "Desativar bloqueio"}</Btn><Btn ghost onClick={() => { setLockMode(null); setLockMsg(""); }}>Cancelar</Btn></div>
          </div>
        )}
        {lockMsg && <p role="status" className="text-xs text-white">{lockMsg}</p>}
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><p className="text-sm font-semibold">Biometria</p><p className="text-xs text-zinc-400">Indisponível na versão web. Use a senha.</p></div>
          <Toggle on={false} label="Bloqueio biométrico" disabled onChange={() => {}} />
        </div>
        <p className="text-xs text-zinc-500">A senha trava o acesso ao app, mas não criptografa os dados salvos neste aparelho.</p>
        <div className="border-t border-zinc-800 pt-2">
          <Row icon={Download} label="Backup e restauração" hint="Exportar, importar ou copiar seus dados" onClick={() => open({ type: "settings" })} />
          <Row icon={Trash2} danger label="Resetar dados" hint="Apaga tudo, com confirmação" onClick={() => open({ type: "reset" })} />
        </div>
      </section>

      <SectionTitle>Sobre</SectionTitle>
      <section className="card space-y-2 p-4 text-sm" aria-label="Sobre">
        <div className="flex items-center justify-between gap-2"><span className="text-zinc-400">App</span><span className="font-semibold">Evolion</span></div>
        <div className="flex items-center justify-between gap-2"><span className="text-zinc-400">Versão</span><span className="font-semibold">{APP_VERSION}</span></div>
        <Btn ghost className="w-full" onClick={() => { if (fbRef.current) { fbRef.current.open = true; fbRef.current.scrollIntoView({ behavior: "smooth", block: "center" }); } }}>Enviar feedback</Btn>
      </section>

      <SectionTitle>Termos e privacidade</SectionTitle>
      <Fold title="Termos de Uso">{TERMS.map((t, i) => <p key={i}>{t}</p>)}</Fold>
      <Fold title="Política de Privacidade">{PRIVACY.map((t, i) => <p key={i}>{t}</p>)}</Fold>

      <SectionTitle>Central de ajuda</SectionTitle>
      {FAQ.map(([q, a]) => <Fold key={q} title={q}><p>{a}</p></Fold>)}
      <details ref={fbRef} className="card p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Enviar feedback</summary>
        <div className="space-y-2 pt-3">
          <select className="field" aria-label="Tipo de feedback" value={fbType} onChange={(e) => setFbType(e.target.value)}>{["Sugestão", "Problema", "Elogio"].map((t) => <option key={t}>{t}</option>)}</select>
          <textarea className="field" rows={4} aria-label="Mensagem de feedback" placeholder="Conte o que você achou, o que não funcionou ou o que gostaria de ver." value={fbText} onChange={(e) => { setFbText(e.target.value); setFbMsg(""); }} />
          {fbMsg && <p role="status" className="text-xs text-white">{fbMsg}</p>}
          <Btn className="w-full" onClick={sendFeedback}>Enviar feedback</Btn>
        </div>
      </details>

      <SectionTitle>Conta</SectionTitle>
      <section className="card space-y-1 p-4" aria-label="Conta">
        <p className="break-words pb-1 text-xs text-zinc-400">{account && account.demo ? "Modo demonstração (sem conta)" : account && account.email ? account.email : ""}</p>
        <Row icon={LogOut} label="Sair da conta" hint="Seus dados continuam salvos neste aparelho" onClick={signOut} />
        <Row icon={Trash2} danger label="Excluir minha conta permanentemente" hint="Apaga a conta e todos os dados, sem volta" onClick={() => open({ type: "deleteAccount1" })} />
      </section>
    </div>
  );
}

function SettingsPanel({ data, today, close, open, restore }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(null);
  const [manual, setManual] = useState("");
  const picker = useRef(null);
  const filename = `rotina-backup-${today}.json`;
  const exportFile = async () => {
    const content = backupText(data);
    try {
      // dentro do Claude, o download passa pela permissão da própria página
      const host = window.claude && window.claude.use ? await window.claude.use("downloads") : null;
      if (host) {
        await host.save({ filename, data: content });
        return setMessage("Backup exportado.");
      }
      const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Download solicitado. Se o arquivo não aparecer, use Copiar backup.");
    } catch (e) {
      setMessage(e && e.code === "declined" ? "Exportação cancelada." : "Não foi possível baixar o arquivo. Use Copiar backup.");
    }
  };
  const copy = async () => {
    const content = backupText(data);
    try { await navigator.clipboard.writeText(content); setMessage("Backup copiado. Cole em um arquivo .json para guardar."); }
    catch (e) { setManual(content); setMessage("Selecione o texto abaixo e copie."); }
  };
  const pick = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try { setPending({ name: file.name, data: parseBackup(reader.result) }); setMessage(""); }
      catch (err) { setPending(null); setMessage(`${err.message} Nada foi alterado.`); }
    };
    reader.onerror = () => setMessage("Não foi possível ler o arquivo. Nada foi alterado.");
    reader.readAsText(file);
  };
  if (pending) {
    const d = pending.data;
    return (
      <Sheet title="Substituir os dados atuais?" onClose={close}>
        <p className="break-words text-sm text-zinc-300">{pending.name} contém {d.habits.length} hábitos, {d.tasks.length} tarefas, {d.goals.length} metas, {d.plans.length} fichas de treino, {d.meals.length} refeições e {d.txs.length} lançamentos.</p>
        <p className="text-sm text-zinc-400">Tudo o que está no app agora será substituído.</p>
        <Btn className="w-full" onClick={() => restore(d)}>Restaurar backup</Btn>
        <Btn ghost className="w-full" onClick={() => setPending(null)}>Cancelar</Btn>
      </Sheet>
    );
  }
  return (
    <Sheet title="Backup e dados" onClose={close}>
      <p className="text-sm text-zinc-400">Seus dados ficam salvos somente neste navegador. Exporte um backup com frequência.</p>
      <Btn className="w-full" onClick={exportFile}><Download size={16} />Exportar Backup (.json)</Btn>
      <Btn className="w-full" onClick={() => picker.current.click()}><Upload size={16} />Importar Backup (.json)</Btn>
      <input ref={picker} type="file" accept=".json,application/json" aria-label="Arquivo de backup" onChange={pick} hidden />
      <Btn ghost className="w-full" onClick={copy}><Copy size={16} />Copiar backup</Btn>
      {message && <p role="status" className="text-sm">{message}</p>}
      {manual && <textarea readOnly className="field" rows={6} aria-label="Texto do backup" value={manual} onFocus={(e) => e.target.select()} />}
      <div className="border-t border-zinc-800 pt-4"><Btn ghost className="w-full" onClick={() => open({ type: "reset" })}><Trash2 size={16} />Resetar / Limpar todos os dados</Btn></div>
    </Sheet>
  );
}

function Panel({ prefs, setPrefs, sheet, close, data, update, today, day, tab, sub, planId, reset, restore, showDay, open }) {
  const [kind, setKind] = useState("Hábito");
  const [offset, setOffset] = useState(0);
  const [value, setValue] = useState("");
  const h = data.habits.find((x) => x.id === sheet.id);
  const remove = (list, id) => {
    update((d) => list === "exercises" ? { ...d, plans: d.plans.map((p) => ({ ...p, exercises: p.exercises.filter((e) => e.id !== id) })) } : { ...d, [list]: d[list].filter((x) => x.id !== id) });
    close();
  };
  if (sheet.type === "add") {
    const p = { update, today, plans: data.plans, done: close };
    const taskDone = (k) => { showDay(k); close(); };
    const [title, body] = tab === "Hoje" ? ["Adicionar", <><Tabs options={["Hábito", "Tarefa"]} value={kind} onChange={setKind} />{kind === "Hábito" ? <HabitForm {...p} /> : <TaskForm {...p} day={day} done={taskDone} />}</>]
      : tab === "Hábitos" ? ["Novo hábito", <HabitForm {...p} />] : tab === "Metas" ? ["Nova meta", <GoalForm {...p} />]
      : tab === "Finanças" ? ["Novo lançamento", <TxForm {...p} />] : sub === "Sono" ? ["Registrar sono", <SleepForm data={data} update={update} today={today} done={close} />] : sub === "Dieta" ? ["Nova refeição", <MealForm {...p} />] : planId ? ["Novo exercício", <ExForm {...p} planId={planId} />] : ["Nova ficha de treino", <PlanForm {...p} />];
    return <Sheet title={title} onClose={close}>{body}</Sheet>;
  }
  if (sheet.type === "date") return <Sheet title="Ir para uma data" onClose={close}><input type="date" className="field" aria-label="Data" value={day} onChange={(e) => e.target.value && sheet.pick(e.target.value)} /><Btn className="w-full" onClick={() => sheet.pick(today)}>Voltar para hoje</Btn></Sheet>;
  if (sheet.type === "scan") return <Sheet title="Escanear prato com IA" onClose={close}><ScanPanel update={update} today={today} close={close} open={open} /></Sheet>;
  if (sheet.type === "profile") return <Profile data={data} update={update} today={today} close={close} open={open} />;
  if (sheet.type === "config") return <AppConfig data={data} close={close} open={open} prefs={prefs} setPrefs={setPrefs} />;
  if (sheet.type === "settings") return <SettingsPanel data={data} today={today} close={close} open={open} restore={restore} />;
  if (sheet.type === "newplan") return <Sheet title="Nova ficha de treino" onClose={close}><PlanForm update={update} today={today} done={close} /></Sheet>;
  if (sheet.type === "clear") return <Sheet title="Zerar as séries de hoje?" onClose={close}><p className="text-sm text-zinc-400">As marcações de hoje serão apagadas.</p><Btn className="w-full" onClick={() => { update((d) => ({ ...d, workout: { ...d.workout, [today]: { ...d.workout[today], done: {} } } })); close(); }}>Zerar séries</Btn><Btn ghost className="w-full" onClick={close}>Cancelar</Btn></Sheet>;
  if (sheet.type === "deleteAccount1") return <DeleteAccountSheet step={1} close={close} open={open} />;
  if (sheet.type === "deleteAccount2") return <DeleteAccountSheet step={2} close={close} open={open} />;
  if (sheet.type === "reset") return <Sheet title="Limpar todos os dados?" onClose={close}><p className="text-sm text-zinc-400">Hábitos, tarefas, metas, refeições, treinos e finanças serão apagados. Não dá para desfazer.</p><Btn className="w-full" onClick={reset}>Apagar tudo</Btn><Btn ghost className="w-full" onClick={close}>Cancelar</Btn></Sheet>;
  if (sheet.type === "waterSet") return <Sheet title="Água de hoje" onClose={close}><Form submit="Salvar total" fields={[{ k: "ml", label: "Total bebido hoje (ml)", mode: "numeric", init: String(data.water[today] || 0) }]} onSubmit={(v) => {
    const n = Math.round(num(v.ml));
    if (!(n >= 0 && n <= 20000)) return "Digite um valor entre 0 e 20000 ml.";
    (WATER_UNDO[today] || []).length = 0;
    update((d) => ({ ...d, water: { ...d.water, [today]: n } }));
    close();
  }} /></Sheet>;
  if (sheet.type === "sleep") return <Sheet title="Registrar sono" onClose={close}><SleepForm data={data} update={update} today={today} done={close} /></Sheet>;
  if (sheet.type === "sleepGoal") return <Sheet title="Meta de sono" onClose={close}><SleepGoalForm data={data} update={update} done={close} /></Sheet>;
  if (sheet.type === "waterConfig") return <Sheet title="Configurar Água" onClose={close}><WaterConfig data={data} update={update} /></Sheet>;
  if (sheet.type === "kcalGoal") return <Sheet title="Meta de calorias e macros" onClose={close}><TargetsForm data={data} update={update} done={close} scope="kcal" /></Sheet>;
  if (sheet.type === "targets") return <Sheet title="Metas diárias" onClose={close}><TargetsForm data={data} update={update} done={close} /></Sheet>;
  if (sheet.type === "plan") return <Sheet title="Editar ficha" onClose={close}><PlanForm plan={data.plans.find((x) => x.id === sheet.id)} update={update} today={today} done={close} /></Sheet>;
  if (sheet.type === "edit") {
    const list = sheet.list === "exercises" ? data.plans.flatMap((x) => x.exercises) : data[sheet.list];
    const item = list.find((x) => x.id === sheet.id);
    if (!item) return null;
    const p = { update, today, day, item, plans: data.plans, done: close };
    return (
      <Sheet title="Editar" onClose={close}>
        {sheet.list === "habits" && <HabitForm {...p} />}
        {sheet.list === "tasks" && <TaskForm {...p} done={(k) => { showDay(k); close(); }} />}
        {sheet.list === "goals" && <GoalForm {...p} />}
        {sheet.list === "meals" && <MealForm {...p} />}
        {sheet.list === "txs" && <TxForm {...p} />}
        {sheet.list === "exercises" && <ExForm {...p} planId={data.plans.find((x) => x.exercises.some((e) => e.id === item.id)).id} />}
        <Btn ghost className="w-full" onClick={() => open({ type: "remove", list: sheet.list, id: sheet.id, name: item.name || item.title || item.desc })}><Trash2 size={16} />Excluir</Btn>
      </Sheet>
    );
  }
  if (sheet.type === "remove") return <Sheet title={`Excluir “${sheet.name}”?`} onClose={close}><p className="text-sm text-zinc-400">Essa ação não pode ser desfeita.</p><Btn className="w-full" onClick={() => remove(sheet.list, sheet.id)}><Trash2 size={16} />Excluir</Btn><Btn ghost className="w-full" onClick={close}>Cancelar</Btn></Sheet>;
  if (sheet.type === "task") {
    const t = data.tasks.find((x) => x.id === sheet.id);
    return t ? <Sheet title={t.title} onClose={close}>{t.desc && <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }} className="text-sm text-zinc-400">{t.desc}</p>}<Btn ghost className="w-full" onClick={() => open({ type: "edit", list: "tasks", id: t.id })}><Pencil size={16} />Editar tarefa</Btn><Btn ghost className="w-full" onClick={() => open({ type: "remove", list: "tasks", id: t.id, name: t.title })}><Trash2 size={16} />Excluir tarefa</Btn></Sheet> : null;
  }
  if (!h) return null;
  if (h.type === "quit" && sheet.type === "item") {
    const past = [...(h.relapses || [])].reverse().slice(0, 8);
    return (
      <Sheet title={h.name} onClose={close}>
        <QuitTimer h={h} />
        <p className="text-xs text-zinc-400">{startsInFuture(h, Date.now()) ? "Começa em" : "Início"}: {new Date(h.startDate).toLocaleString("pt-BR")}</p>
        <p><QuitRecord h={h} /></p>
        {h.desc && <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }} className="text-sm text-zinc-400">{h.desc}</p>}
        <div className="space-y-1" aria-label="Histórico de recaídas">
          <p className="text-xs font-semibold text-zinc-400">Histórico de recaídas</p>
          {past.length === 0 ? <p className="text-xs text-zinc-500">Nenhuma recaída registrada.</p> : past.map((r, i) => <p key={i} className="break-words text-xs text-zinc-300">{new Date(r.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })} • durou {abstText(r.seconds)}</p>)}
        </div>
        <Btn ghost className="w-full" onClick={() => open({ type: "relapse", id: h.id })}><RotateCcw size={16} />Registrar recaída</Btn>
        <Btn ghost className="w-full" onClick={() => open({ type: "edit", list: "habits", id: h.id })}><Pencil size={16} />Editar vício</Btn>
        <Btn ghost className="w-full" onClick={() => open({ type: "remove", list: "habits", id: h.id, name: h.name })}><Trash2 size={16} />Excluir definitivamente</Btn>
      </Sheet>
    );
  }
  if (h.type === "quit" && sheet.type === "relapse" && startsInFuture(h, Date.now())) {
    return (
      <Sheet title="Ainda não começou" onClose={close}>
        <p className="text-sm text-zinc-400">“{h.name}” começa em {new Date(h.startDate).toLocaleString("pt-BR")}. Não há o que registrar antes disso. Para mudar a data, edite o vício.</p>
        <Btn ghost className="w-full" onClick={close}>Fechar</Btn>
      </Sheet>
    );
  }
  if (h.type === "quit" && sheet.type === "relapse") {
    return (
      <Sheet title="Registrar recaída?" onClose={close}>
        <p className="text-sm text-zinc-400">O contador de “{h.name}” volta a zero agora. Você havia chegado a:</p>
        <QuitTimer h={h} compact />
        <p className="text-xs text-zinc-400">Essa tentativa fica no histórico e, se for seu melhor tempo, vira o novo recorde. Os marcos de XP já conquistados são mantidos.</p>
        <Btn className="w-full" onClick={() => { update((d) => applyRelapse(d, h.id, Date.now())); close(); }}><RotateCcw size={16} />Confirmar recaída</Btn>
        <Btn ghost className="w-full" onClick={close}>Cancelar</Btn>
      </Sheet>
    );
  }
  if (sheet.type === "item") {
    const v = valueOf(data, h, day), t = targetOf(data, h, day);
    const set = (n) => update((d) => h.link === "water"
      ? { ...d, water: { ...d.water, [day]: Math.max(0, n * 250) }, habits: d.habits.map((x) => x.id === h.id ? { ...x, log: { ...x.log, [day]: {} } } : x) }
      : { ...d, habits: d.habits.map((x) => x.id === h.id ? { ...x, log: { ...x.log, [day]: { v: Math.max(0, n) } } } : x) });
    return (
      <Sheet title={h.name} onClose={close}>
        <p className="text-sm text-zinc-400">{daysText(data, h)}</p>
        {h.desc && <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }} className="text-sm text-zinc-400">{h.desc}</p>}
        <Btn ghost className="w-full" onClick={() => open({ type: "edit", list: "habits", id: h.id })}><Pencil size={16} />Editar hábito</Btn>
        <Btn ghost className="w-full" onClick={() => open({ type: "remove", list: "habits", id: h.id, name: h.name })}><Trash2 size={16} />Excluir hábito</Btn>
        {h.link === "gym" ? <p className="text-sm">{v} de {t} séries. Marque as séries em Saúde, na aba Treino.</p>
          : ["water", "diet", "sleep"].includes(autoKind(h)) ? <p className="text-sm">{(autoInfo(data, h, day) || {}).extra} (automático). Registre em Saúde, na aba {autoKind(h) === "water" ? "Dieta" : autoKind(h) === "diet" ? "Dieta" : "Sono"}.</p>
          : day > today ? <p className="text-sm">Registre o progresso quando a data chegar.</p>
          : t > 1 ? <>
            <p className="text-center text-3xl font-black">{fmt(v)}<span className="text-base text-zinc-400"> / {fmt(t)} {h.unit}</span></p>
            <div className="flex gap-2"><Btn ghost className="flex-1" onClick={() => set(v - 1)}><Minus size={16} />1</Btn><Btn className="flex-1" onClick={() => set(v + 1)}><Plus size={16} />1</Btn></div>
            {!h.link && <div className="flex gap-2"><input className="field" inputMode="decimal" aria-label="Valor atual" placeholder="Valor atual" value={value} onChange={(e) => setValue(e.target.value)} /><Btn ghost onClick={() => { const n = num(value); if (n >= 0) { set(n); setValue(""); } }}>Salvar</Btn></div>}
          </> : <p className="text-sm">Use o botão circular na lista para marcar este hábito.</p>}
      </Sheet>
    );
  }
  if (sheet.type === "month") {
    const base = date(today.slice(0, 8) + "01"); base.setMonth(base.getMonth() + offset);
    const first = key(base), days = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    return (
      <Sheet title={h.name} onClose={close}>
        <div className="flex items-center justify-between"><IconBtn icon={ChevronLeft} label="Mês anterior" onClick={() => setOffset(offset - 1)} /><b className="text-sm">{base.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</b><IconBtn icon={ChevronRight} label="Próximo mês" onClick={() => setOffset(offset + 1)} /></div>
        <div className="grid grid-cols-7 justify-items-center gap-1">
          {WD.map((d) => <span key={d} className="text-xs text-zinc-500">{d}</span>)}
          {Array.from({ length: base.getDay() }, (_, i) => <span key={i} />)}
          {Array.from({ length: days }, (_, i) => <DayDot key={i} data={data} h={h} k={add(first, i)} today={today} update={update} />)}
        </div>
      </Sheet>
    );
  }
  if (sheet.type === "stats") {
    const s = stats(data, h, today);
    const weeks = [3, 2, 1, 0].map((w) => Array.from({ length: 7 }, (_, i) => add(today, -w * 7 - i)).filter((k) => scheduled(h, k)));
    return (
      <Sheet title={h.name} onClose={close}>
        <div className="grid grid-cols-3 gap-2 text-center">{[["Sequência", s.streak], ["Consistência", s.pct + "%"], ["Feitos em 30d", `${s.done}/${s.total}`]].map(([a, b]) => <div key={a} className="soft rounded-xl p-3"><p className="text-lg font-black">{b}</p><p className="text-xs text-zinc-400">{a}</p></div>)}</div>
        {weeks.map((days, i) => { const n = days.filter((k) => statusOf(data, h, k) === "done").length; return <div key={i} className="space-y-1"><p className="flex justify-between text-xs text-zinc-400"><span>{i === 3 ? "Últimos 7 dias" : `${3 - i} semana(s) antes`}</span><span>{n}/{days.length}</span></p><Bar value={pct(n, days.length)} /></div>; })}
      </Sheet>
    );
  }
  return (
    <Sheet title={h.name} onClose={close}>
      <Btn ghost className="w-full" onClick={() => open({ type: "edit", list: "habits", id: h.id })}><Pencil size={16} />Editar hábito</Btn>
      <Btn ghost className="w-full" onClick={() => { update((d) => ({ ...d, habits: d.habits.map((x) => x.id === h.id ? { ...x, archived: !x.archived } : x) })); close(); }}><Archive size={16} />{h.archived ? "Reativar hábito" : "Arquivar hábito"}</Btn>
      <Btn ghost className="w-full" onClick={() => open({ type: "remove", list: "habits", id: h.id, name: h.name })}><Trash2 size={16} />Excluir definitivamente</Btn>
    </Sheet>
  );
}

/* ---------- app ---------- */
const NAV = [["Hoje", CalendarCheck], ["Hábitos", Repeat], ["Metas", Target], ["Saúde", Activity], ["Finanças", Wallet]];

/* ---------- splash (logo Evolion, 1.0s = timeline de 1.8s a 1.8x) ---------- */
const SP_WORD = ["M482.0 883.0L592.0 1042.0L605.0 1054.0L611.0 1057.0L620.0 1059.0L629.0 1059.0L640.0 1056.0L647.0 1052.0L658.0 1041.0L770.0 883.0L708.0 883.0L626.0 1001.0L545.0 883.0Z", "M767.0 926.0L762.0 938.0L758.0 958.0L759.0 987.0L764.0 1006.0L773.0 1022.0L782.0 1032.0L798.0 1043.0L817.0 1051.0L838.0 1056.0L853.0 1057.0L854.0 1058.0L866.0 1058.0L867.0 1059.0L902.0 1059.0L903.0 1058.0L915.0 1058.0L916.0 1057.0L923.0 1057.0L924.0 1056.0L941.0 1054.0L965.0 1046.0L978.0 1039.0L986.0 1033.0L995.0 1024.0L1001.0 1015.0L1008.0 999.0L1011.0 985.0L1011.0 974.0L1012.0 973.0L1011.0 956.0L1007.0 937.0L1001.0 924.0L994.0 914.0L978.0 900.0L965.0 893.0L951.0 888.0L923.0 882.0L902.0 881.0L901.0 880.0L868.0 880.0L867.0 881.0L846.0 882.0L830.0 885.0L809.0 891.0L793.0 899.0L778.0 911.0ZM814.0 947.0L819.0 939.0L828.0 932.0L850.0 926.0L857.0 926.0L858.0 925.0L911.0 925.0L912.0 926.0L920.0 926.0L934.0 929.0L946.0 935.0L951.0 940.0L956.0 949.0L958.0 957.0L958.0 968.0L959.0 969.0L957.0 987.0L952.0 998.0L947.0 1003.0L937.0 1009.0L926.0 1012.0L913.0 1013.0L912.0 1014.0L857.0 1014.0L856.0 1013.0L848.0 1013.0L839.0 1011.0L825.0 1005.0L819.0 1000.0L814.0 992.0L811.0 980.0L811.0 957.0Z", "M1039.0 883.0L1039.0 1056.0L1193.0 1056.0L1227.0 1012.0L1094.0 1012.0L1092.0 1010.0L1092.0 883.0Z", "M1246.0 883.0L1246.0 1056.0L1299.0 1056.0L1299.0 883.0Z", "M1335.0 930.0L1331.0 941.0L1328.0 957.0L1329.0 988.0L1334.0 1006.0L1342.0 1021.0L1352.0 1032.0L1368.0 1043.0L1387.0 1051.0L1408.0 1056.0L1423.0 1057.0L1424.0 1058.0L1436.0 1058.0L1437.0 1059.0L1485.0 1058.0L1486.0 1057.0L1500.0 1056.0L1518.0 1052.0L1537.0 1045.0L1556.0 1033.0L1564.0 1025.0L1571.0 1015.0L1578.0 999.0L1581.0 984.0L1581.0 956.0L1578.0 941.0L1571.0 924.0L1564.0 914.0L1548.0 900.0L1537.0 894.0L1521.0 888.0L1493.0 882.0L1472.0 881.0L1471.0 880.0L1438.0 880.0L1437.0 881.0L1416.0 882.0L1400.0 885.0L1379.0 891.0L1366.0 897.0L1357.0 903.0L1346.0 913.0ZM1383.0 949.0L1386.0 943.0L1392.0 936.0L1398.0 932.0L1414.0 927.0L1427.0 926.0L1428.0 925.0L1481.0 925.0L1482.0 926.0L1490.0 926.0L1500.0 928.0L1509.0 931.0L1517.0 936.0L1521.0 940.0L1526.0 949.0L1528.0 958.0L1528.0 969.0L1529.0 970.0L1527.0 987.0L1523.0 996.0L1517.0 1003.0L1507.0 1009.0L1496.0 1012.0L1483.0 1013.0L1482.0 1014.0L1427.0 1014.0L1426.0 1013.0L1418.0 1013.0L1400.0 1008.0L1391.0 1002.0L1384.0 992.0L1381.0 981.0L1381.0 957.0Z", "M1614.0 891.0L1609.0 903.0L1609.0 1056.0L1660.0 1056.0L1660.0 957.0L1661.0 956.0L1770.0 1055.0L1780.0 1059.0L1791.0 1059.0L1800.0 1056.0L1808.0 1049.0L1811.0 1044.0L1814.0 1034.0L1814.0 883.0L1764.0 883.0L1764.0 983.0L1763.0 984.0L1658.0 888.0L1651.0 883.0L1642.0 880.0L1628.0 881.0L1620.0 885.0Z"];
const SP_ICON = ["M565.0 466.0L564.0 1223.0L776.0 1474.0L792.0 1482.0L795.0 685.0Z", "M911.0 774.0L908.0 1480.0L1097.0 1482.0L1101.0 954.0Z", "M1228.0 460.0L1224.0 1481.0L1234.0 1482.0L1453.0 1224.0L1453.0 630.0Z"];
const SP_IB=[[564.0, 466.0, 795.0, 1482.0], [908.0, 774.0, 1101.0, 1482.0], [1224.0, 460.0, 1453.0, 1482.0]],SP_P0=[1008.5, 971.0],SP_K=0.298,SP_CF=[336.22666666666663, 924.4646666666667],SP_CYS=SP_CF[1];
const SP_SPEED = 1.8, SP_TOTAL = 1.8, SP_S0 = 0.6, SP_FADE = 260;
const spClamp = (x) => Math.min(1, Math.max(0, x));
const spSeg = (t, a, b) => spClamp((t - a) / (b - a));
const spIO = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const spO = (x) => 1 - Math.pow(1 - x, 3);
const spO5 = (x) => 1 - Math.pow(1 - x, 5);
function spRender(svg, t, p = "sp") {
  const q = (s) => svg.querySelector(s);
  for (let i = 0; i < 3; i++) {
    const b = SP_IB[i], h = (b[3] - b[1] + 4) * spO(spSeg(t, i * 0.12, i * 0.12 + 0.36)), r = q("#" + p + "-cr" + i);
    r.setAttribute("x", b[0] - 4); r.setAttribute("width", b[2] - b[0] + 8); r.setAttribute("y", b[3] + 2 - h); r.setAttribute("height", h);
  }
  const r = spIO(spSeg(t, 0.6, 1.2)), sc = SP_S0 + (SP_K - SP_S0) * r;
  const m = spO5(spSeg(t, 1.1, 1.8)), cx = 1000 + (SP_CF[0] - 1000) * m;
  q("#" + p + "-icon").setAttribute("transform", `translate(${cx} ${SP_CYS}) rotate(${90 * r}) scale(${sc}) translate(${-SP_P0[0]} ${-SP_P0[1]})`);
  q("#" + p + "-cwr").setAttribute("x", cx + 150);
  const w = q("#" + p + "-word"); w.setAttribute("transform", `translate(${-320 * (1 - m)} 0)`); w.setAttribute("opacity", spClamp(m * 3));
}
function Splash({ onDone }) {
  const svg = useRef(null);
  const [out, setOut] = useState(false);
  useEffect(() => {
    let raf = 0, timer = 0, dead = false;
    const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finish = () => { if (dead) return; setOut(true); timer = setTimeout(onDone, SP_FADE); };
    if (reduce) { spRender(svg.current, SP_TOTAL); timer = setTimeout(finish, 500); }
    else {
      const t0 = performance.now();
      const f = (now) => {
        if (dead) return;
        const t = Math.min(SP_TOTAL, (now - t0) / 1000 * SP_SPEED);
        spRender(svg.current, t);
        if (t < SP_TOTAL) raf = requestAnimationFrame(f); else finish();
      };
      spRender(svg.current, 0); raf = requestAnimationFrame(f);
    }
    return () => { dead = true; cancelAnimationFrame(raf); clearTimeout(timer); };
  }, []);
  return (
    <div aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 9999, background: "#0A0A0A", display: "flex", alignItems: "center", justifyContent: "center", padding: "0 16px", opacity: out ? 0 : 1, transition: `opacity ${SP_FADE}ms ease-out`, pointerEvents: out ? "none" : "auto" }}>
      <svg ref={svg} viewBox="0 480 2000 880" style={{ width: "100%", maxWidth: 560, display: "block" }}>
        <defs>
          <clipPath id="sp-cw"><rect id="sp-cwr" x="0" y="0" width="2000" height="2000" /></clipPath>
          {[0, 1, 2].map((i) => <clipPath key={i} id={"sp-c" + i}><rect id={"sp-cr" + i} x="0" y="0" width="0" height="0" /></clipPath>)}
        </defs>
        <g fill="#FF3B00">
          <g clipPath="url(#sp-cw)"><g id="sp-word">{SP_WORD.map((d, i) => <path key={i} d={d} fillRule="evenodd" />)}</g></g>
          <g id="sp-icon">{SP_ICON.map((d, i) => <path key={i} d={d} clipPath={"url(#sp-c" + i + ")"} />)}</g>
        </g>
      </svg>
    </div>
  );
}

/* ---------- foto de perfil ---------- */
function AvatarCropper({ src, onCancel, onSave }) {
  const S = Math.min(300, (typeof window !== "undefined" ? window.innerWidth : 360) - 64), OUT = 320;
  const [img, setImg] = useState(null), [z, setZ] = useState(1), [pos, setPos] = useState({ x: 0, y: 0 });
  const pts = useRef(new Map()), last = useRef({ d: 0, z: 1 });
  useEffect(() => { const im = new Image(); im.onload = () => setImg(im); im.src = src; }, [src]);
  const base = img ? S / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const clamp = (p, zz) => { if (!img) return p; const mx = Math.max(0, (img.naturalWidth * base * zz - S) / 2), my = Math.max(0, (img.naturalHeight * base * zz - S) / 2); return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) }; };
  const setZoom = (nz) => { const zz = Math.min(3, Math.max(1, nz)); setZ(zz); setPos((p) => clamp(p, zz)); };
  const dist = () => { const a = [...pts.current.values()]; return a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0; };
  const down = (e) => { e.currentTarget.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); last.current = { d: dist(), z }; };
  const move = (e) => {
    const old = pts.current.get(e.pointerId); if (!old) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size > 1) { const d = dist(); if (last.current.d > 0) setZoom(last.current.z * (d / last.current.d)); return; }
    setPos((p) => clamp({ x: p.x + e.clientX - old.x, y: p.y + e.clientY - old.y }, z));
  };
  const up = (e) => { pts.current.delete(e.pointerId); last.current = { d: dist(), z }; };
  const save = () => {
    if (!img) return;
    const c = document.createElement("canvas"); c.width = c.height = OUT;
    const ctx = c.getContext("2d"), k = OUT / S, dw = img.naturalWidth * base * z, dh = img.naturalHeight * base * z;
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, OUT, OUT);
    ctx.drawImage(img, (S / 2 - dw / 2 + pos.x) * k, (S / 2 - dh / 2 + pos.y) * k, dw * k, dh * k);
    onSave(c.toDataURL("image/jpeg", 0.85));
  };
  const dw = img ? img.naturalWidth * base : 0, dh = img ? img.naturalHeight * base : 0;
  return (
    <div role="dialog" aria-label="Recortar foto" className="crop-modal">
      <div className="crop-card">
        <h3>Ajustar foto</h3>
        <p>Arraste para mover e use o zoom ou a pinça.</p>
        <div className="crop-stage" style={{ width: S, height: S }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={(e) => setZoom(z - e.deltaY / 500)}>
          {img && <img src={src} alt="" draggable={false} style={{ width: dw, height: dh, transform: `translate(-50%,-50%) translate(${pos.x}px,${pos.y}px) scale(${z})` }} />}
          <div className="crop-mask" />
        </div>
        <input type="range" min="1" max="3" step="0.01" value={z} aria-label="Zoom" onChange={(e) => setZoom(Number(e.target.value))} className="crop-zoom" />
        <div className="crop-actions">
          <button type="button" className="crop-cancel" onClick={onCancel}>Cancelar</button>
          <button type="button" className="btn-main crop-save" disabled={!img} onClick={save}>Salvar foto</button>
        </div>
      </div>
    </div>
  );
}
function AvatarPicker({ value, onChange, size = 112, label = "Alterar foto de perfil" }) {
  const ref = useRef(null), [err, setErr] = useState(""), [src, setSrc] = useState("");
  const onFile = async (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = "";
    if (!file) return;
    try { setSrc(await compressImage(file, 1600, 0.9)); setErr(""); } catch (x) { setErr(x.message || "Não foi possível usar essa imagem."); }
  };
  return (
    <div className="avatar-pick">
      <div className="avatar-wrap" style={{ width: size, height: size }}>
        <button type="button" aria-label={label} className="avatar-big" onClick={() => ref.current && ref.current.click()}>
          {value ? <img src={value} alt="Foto de perfil" /> : <User size={size * 0.46} />}
        </button>
        <span className="avatar-badge" aria-hidden="true"><Camera size={14} /></span>
      </div>
      <input ref={ref} type="file" accept="image/*" hidden aria-label="Escolher foto de perfil" onChange={onFile} />
      {err && <p role="alert" className="ob-err">{err}</p>}
      {src && <AvatarCropper src={src} onCancel={() => setSrc("")} onSave={(d) => { onChange(d); setSrc(""); }} />}
    </div>
  );
}
/* ---------- onboarding (primeiro acesso) ---------- */
const OB_ACT = [["sedentario", "Sedentário", 0], ["leve", "1 a 2x/semana", 2], ["moderado", "3 a 4x/semana", 3], ["intenso", "5x ou mais/semana", 5]];
const OB_GOAL = [["emagrecer", "Perder gordura"], ["manter", "Manter peso"], ["ganhar", "Ganhar massa muscular"]];
const obPlan = (act, sport) => {
  const name = (sport || "").trim();
  if (act === "sedentario" && !name) return null;
  const days = act === "intenso" ? [1, 2, 3, 4, 5] : act === "moderado" ? [1, 3, 5] : act === "leve" ? [1, 4] : [6];
  return { name: name || "Treino", days };
};
const obTargets = (f, idade) => {
  const peso = num(f.peso), t = calcTargets({ sexo: f.sexo, idade, peso, altura: Math.round(num(f.altura)), atividade: f.act, objetivo: f.goal });
  return { ...t, water: Math.max(250, Math.round((peso * 35) / 50) * 50), plan: obPlan(f.act, f.sport) };
};
const ObOpt = ({ on, onClick, children }) => <button type="button" aria-pressed={on} onClick={onClick} className={`ob-opt${on ? " on" : ""}`}>{children}</button>;
const ObNum = ({ id, label, unit, mode = "numeric", max, value, onChange }) => <label className="ob-num"><span>{label}</span><div><input id={id} inputMode={mode} value={value} maxLength={max} onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="0" autoComplete="off" /><em>{unit}</em></div></label>;
function Onboarding({ prefs, update, initialName, knownAge }) {
  const [step, setStep] = useState(0), [err, setErr] = useState("");
  const [f, setF] = useState({ name: initialName, focus: "", sexo: "M", idade: "", peso: "", altura: "", goal: "", act: "", sport: "", avatar: "" });
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setErr(""); };
  const TOTAL = 5;
  const check = () => {
    if (step === 0 && !f.name.trim()) return "Digite como quer ser chamado.";
    if (step === 1 && !f.focus) return "Escolha um foco para continuar.";
    if (step === 2) {
      const p = num(f.peso), a = num(f.altura);
      if (knownAge === null) { const i = num(f.idade); if (!(i >= MIN_AGE && i <= 100)) return `Informe uma idade entre ${MIN_AGE} e 100 anos.`; }
      if (!(p >= 30 && p <= 300)) return "Informe um peso entre 30 e 300 kg.";
      if (!(a >= 100 && a <= 250)) return "Informe uma altura entre 100 e 250 cm.";
    }
    if (step === 3 && (!f.goal || !f.act)) return "Escolha sua meta e seu nível de treino.";
    return "";
  };
  const next = () => {
    const e = check(); if (e) { setErr(e); return; }
    setStep(step + 1); setErr("");
  };
  const back = () => { setStep(Math.max(0, step - 1)); setErr(""); };
  const age = knownAge !== null ? knownAge : Math.round(num(f.idade));
  const finish = () => {
    const t = obTargets(f, age), plan = t.plan ? { id: uid(), name: t.plan.name, days: t.plan.days, exercises: [] } : null;
    update((d) => ({
      ...d,
      profile: { ...d.profile, name: f.name.trim().slice(0, 40), weight: r1(num(f.peso)), height: Math.round(num(f.altura)), sex: f.sexo, age, focus: f.focus, goal: f.goal, activity: f.act, sport: f.sport.trim().slice(0, 40), avatar: f.avatar || d.profile.avatar || "", onboarded: true },
      kcalGoal: t.kcal, waterGoal: t.water, macroGoals: { protein: t.protein, carbs: t.carbs, fat: t.fat, fiber: t.fiber },
      plans: plan ? [...d.plans, plan] : d.plans,
    }));
  };
  const summary = step === 4 ? obTargets(f, age) : null;
  const goalName = (OB_GOAL.find((g) => g[0] === f.goal) || [])[1];
  return (
    <div className={`rt${prefs.theme === "light" ? " light" : ""} flex justify-center sm:p-4`}>
      <style>{CSS}</style>
      <div className="phone glow auth-bg ob relative flex h-full w-full max-w-md flex-col overflow-hidden sm:rounded-3xl">
        <div className="ob-top">
          <button type="button" className="ob-back" onClick={back} style={{ visibility: step > 0 ? "visible" : "hidden" }}><ChevronLeft size={18} />Voltar</button>
          <span className="ob-step">Passo {step + 1} de {TOTAL}</span>
        </div>
        <div className="ob-bar" role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL} aria-valuenow={step + 1}><i style={{ width: `${((step + 1) / TOTAL) * 100}%` }} /></div>
        <div className="ob-body">
          {step === 0 && <><h1>Como você gostaria de ser chamado?</h1><p>Vamos usar seu nome para deixar o app com a sua cara. A foto é opcional.</p>
            <AvatarPicker value={f.avatar} onChange={(v) => set("avatar", v)} />
            <input id="ob-name" className="ob-field" aria-label="Seu nome" autoFocus maxLength={40} value={f.name} onChange={(e) => set("name", e.target.value)} onKeyDown={(e) => e.key === "Enter" && next()} placeholder="Seu nome" /></>}
          {step === 1 && <><h1>Qual é o seu foco principal agora?</h1><p>Você pode mudar isso depois.</p>
            <div className="ob-list">{FOCUS.map(([k, l]) => <ObOpt key={k} on={f.focus === k} onClick={() => set("focus", k)}>{l}</ObOpt>)}</div></>}
          {step === 2 && <><h1>Seus dados para calcularmos suas metas:</h1>
            <div className="ob-seg" role="group" aria-label="Sexo biológico">{[["M", "Masculino"], ["F", "Feminino"]].map(([k, l]) => <ObOpt key={k} on={f.sexo === k} onClick={() => set("sexo", k)}>{l}</ObOpt>)}</div>
            <div className="ob-nums">{knownAge === null && <ObNum id="ob-idade" label="Idade" unit="anos" max={3} value={f.idade} onChange={(v) => set("idade", v)} />}<ObNum id="ob-peso" label="Peso atual" unit="kg" mode="decimal" max={6} value={f.peso} onChange={(v) => set("peso", v)} /><ObNum id="ob-altura" label="Altura" unit="cm" max={3} value={f.altura} onChange={(v) => set("altura", v)} /></div></>}
          {step === 3 && <><h1>Qual sua meta física e nível de treino?</h1>
            <p className="ob-label">Meta</p><div className="ob-list">{OB_GOAL.map(([k, l]) => <ObOpt key={k} on={f.goal === k} onClick={() => set("goal", k)}>{l}</ObOpt>)}</div>
            <p className="ob-label">Nível de atividade</p><div className="ob-grid">{OB_ACT.map(([k, l]) => <ObOpt key={k} on={f.act === k} onClick={() => set("act", k)}>{l}</ObOpt>)}</div>
            <p className="ob-label">Qual treino você pratica? <span>(opcional)</span></p>
            <input id="ob-sport" className="ob-field" aria-label="Qual treino você pratica?" maxLength={40} value={f.sport} onChange={(e) => set("sport", e.target.value)} placeholder="Ex.: Musculação, Muay Thai, Corrida" /></>}
          {step === 4 && summary && <><h1>Seu plano está pronto!</h1><p>Calculado com base nas suas respostas. Você pode ajustar tudo depois.</p>
            <div className="ob-bento">
              <div className="ob-tile wide"><small>Calorias diárias</small><b data-t="kcal">{fmt(summary.kcal)}<span> kcal</span></b><em>{goalName}</em></div>
              <div className="ob-tile"><small>Água por dia</small><b data-t="water">{(summary.water / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}<span> L</span></b><em>35 ml por kg</em></div>
              <div className="ob-tile"><small>Treino principal</small><b data-t="plan" className="sm">{summary.plan ? summary.plan.name : "A definir"}</b><em>{summary.plan ? summary.plan.days.map((d) => WD[d]).join(", ") : "Sem treino por enquanto"}</em></div>
            </div></>}
          {err && <p className="ob-err" role="alert">{err}</p>}
        </div>
        <div className="ob-foot">
          {step < 4 ? <button type="button" className="btn-main ob-cta" onClick={() => next()}>Continuar</button> : <button type="button" className="btn-main ob-cta" onClick={finish}>Começar minha evolução</button>}
        </div>
      </div>
    </div>
  );
}

function AppMain({ prefs, setPrefs }) {
  const [data, setData] = useState(load);
  // lembretes (só disparam com o app aberto e a permissão de notificação concedida)
  const dataRef = useRef(data); dataRef.current = data;
  useEffect(() => {
    if (!prefs.remindHabits && !prefs.remindWater) return undefined;
    const fired = new Set();
    const tick = () => {
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      const now = new Date(), d = dataRef.current, day = key(now), hour = now.getHours(), hm = `${String(hour).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      if (prefs.remindHabits) d.habits.filter((h) => !h.archived && h.time === hm && scheduled(h, day) && statusOf(d, h, day) !== "done").forEach((h) => { const k = day + h.id + hm; if (!fired.has(k)) { fired.add(k); notify("Hora do hábito", h.name); } });
      if (prefs.remindWater && now.getMinutes() === 0 && [10, 12, 14, 16, 18, 20].includes(hour) && (d.water[day] || 0) < d.waterGoal) { const k = `${day}w${hour}`; if (!fired.has(k)) { fired.add(k); notify("Hora de beber água", `Você está em ${fmt(d.water[day] || 0)} de ${fmt(d.waterGoal)} ml.`); } }
    };
    const t = setInterval(tick, 20000);
    return () => clearInterval(t);
  }, [prefs.remindHabits, prefs.remindWater]);
  // toda alteração passa por aqui para manter treino, hábitos e metas em sincronia
  const update = (change) => setData((d) => syncWorkout(typeof change === "function" ? change(d) : change, key(new Date())));
  // resgata sozinho os marcos de abstinência (24h, 3d, 7d...) assim que o tempo é atingido
  useEffect(() => {
    const run = () => update((d) => claimMilestones(d, Date.now()));
    run();
    const t = setInterval(run, 15000);
    return () => clearInterval(t);
  }, [data.habits]);
  const [today, setToday] = useState(() => key(new Date()));
  const [day, setDay] = useState(today);
  const [tab, setTab] = useState("Hoje");
  const [sub, setSub] = useState("Dieta");
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Tudo");
  const [sheet, setSheet] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { try { localStorage.setItem(STORE, JSON.stringify(data)); setFailed(false); } catch (e) { setFailed(true); } }, [data]);
  // nuvem: salva (com atraso curto) a cada mudança e puxa alterações de outro aparelho ao voltar para o app
  const { account: cloudAcc } = React.useContext(AccountCtx);
  const cloudOn = cloud.on(cloudAcc), cloudId = cloudAcc && cloudAcc.id;
  const sync = useRef({ sig: null, prof: null, timer: null, busy: false }), latestData = useRef(data);
  latestData.current = data;
  const pushNow = async () => {
    const c = sync.current; if (!cloudOn || c.busy) return;
    const d = latestData.current, sig = JSON.stringify(d); if (sig === c.sig) return;
    c.busy = true;
    const ps = JSON.stringify(profileRow(cloudId, d)), r = await cloud.push(cloudId, d, ps !== c.prof);
    c.busy = false;
    if (r.ok) { c.sig = sig; c.prof = ps; lsSet(CLOUD_AT + cloudId, r.at); if (JSON.stringify(latestData.current) === sig) lsSet(CLOUD_DIRTY + cloudId, null); else pushNow(); }
  };
  const pullNewer = async () => {
    if (!cloudOn || lsGet(CLOUD_DIRTY + cloudId) === "1" || sync.current.busy) return;
    const r = await cloud.pull(cloudId); if (!r.ok || !r.row) return;
    const at = lsGet(CLOUD_AT + cloudId); if (at && tms(r.row.updated_at) <= tms(at)) return;
    try { const nd = normalize(r.row.data); if (r.profile && r.profile.onboarded) nd.profile.onboarded = true; sync.current.sig = JSON.stringify(nd); lsSet(CLOUD_AT + cloudId, r.row.updated_at); setData(nd); } catch (e) { /* ignora dado ilegível */ }
  };
  useEffect(() => {
    if (!cloudOn) return undefined;
    const c = sync.current, sig = JSON.stringify(data);
    if (c.sig === null) { c.sig = lsGet(CLOUD_DIRTY + cloudId) === "1" ? "" : sig; c.prof = JSON.stringify(profileRow(cloudId, data)); }
    if (sig !== c.sig) { lsSet(CLOUD_DIRTY + cloudId, "1"); clearTimeout(c.timer); c.timer = setTimeout(pushNow, 1200); }
    return () => clearTimeout(c.timer);
  }, [data]);
  useEffect(() => {
    if (!cloudOn) return undefined;
    cloudFlush = pushNow;
    const vis = () => { if (document.visibilityState === "hidden") pushNow(); else pullNewer(); };
    const on = () => { pushNow(); pullNewer(); };
    document.addEventListener("visibilitychange", vis); window.addEventListener("online", on); window.addEventListener("pagehide", pushNow);
    const t = setInterval(() => { if (lsGet(CLOUD_DIRTY + cloudId) === "1") pushNow(); }, 20000);
    return () => { document.removeEventListener("visibilitychange", vis); window.removeEventListener("online", on); window.removeEventListener("pagehide", pushNow); clearInterval(t); cloudFlush = null; };
  }, [cloudOn, cloudId]);
  useEffect(() => { const t = setInterval(() => setToday(key(new Date())), 30000); return () => clearInterval(t); }, []);
  const previous = useRef(today);
  useEffect(() => { const old = previous.current; previous.current = today; setDay((d) => d === old ? today : d); }, [today]);
  const go = (t) => { setTab(t); setSearching(false); setQuery(""); setFilter("Tudo"); setSheet(null); };
  const goTo = (t, s) => { go(t); if (s) setSub(s); };
  const toggleSearch = () => { setSearching(!searching); setQuery(""); setFilter("Tudo"); };
  const pickDate = () => setSheet({ type: "date", pick: (k) => { setDay(k); setSheet(null); } });
  const p = { data, update, today, query: query.trim().toLowerCase(), open: setSheet };
  const { account } = React.useContext(AccountCtx);
  // primeiro nome: perfil do app, senão o da conta; no Modo Demo sem nome, "Visitante"
  const firstName = ((data.profile.name || (account && account.name) || "").trim().split(/\s+/)[0]) || (account && account.demo ? "Visitante" : "");
  const greeting = firstName ? `Olá, ${firstName}` : "Olá";
  const wk = weekMarks(data, today), goalsDone = data.goals.filter((g) => g.current >= g.total).length;
  const heroOf = { "Hábitos": { eyebrow: "Sua rotina", title: "Hábitos", icon: Repeat, chip: `${wk.done} de ${wk.total} marcações na semana` },
    "Metas": { eyebrow: "Seus objetivos", title: "Metas", icon: Target, chip: `${goalsDone} de ${data.goals.length} metas concluídas` },
    "Saúde": { eyebrow: "Seu bem-estar", title: "Saúde", icon: Heart, chip: "Alimentação, água e descanso" },
    "Finanças": { eyebrow: "Seu dinheiro", title: "Finanças", icon: Wallet, chip: "Entradas e saídas em um só lugar" } }[tab];
  const needsOnboarding = !ENV.SKIP_ONBOARDING && !data.profile.onboarded && !["habits", "tasks", "goals", "meals", "txs", "plans"].some((k) => data[k].length) && Object.keys(data.workout).length === 0;
  if (needsOnboarding) return <Onboarding prefs={prefs} update={update} knownAge={(() => { const a = ageOf(data.profile.birth); return a !== null ? a : account && account.birth ? ageOf(account.birth) : null; })()} initialName={((data.profile.name || (account && account.name) || "").trim().split(/\s+/)[0]) || ""} />;
  return (
    <div className={`rt${prefs.theme === "light" ? " light" : ""} flex justify-center sm:p-4`}>
      <style>{CSS}</style>
      <div className="phone glow relative flex h-full w-full max-w-md flex-col overflow-hidden sm:rounded-3xl sm:border sm:border-zinc-800">
        <header className="topbar">
          {tab === "Hoje" ? <p className="greet">{greeting}</p> : <h1 className="greet page-title">{heroOf.title}</h1>}
          {tab !== "Hoje" && <IconBtn icon={Search} label="Buscar e filtrar" aria-pressed={searching} onClick={toggleSearch} />}
          <button type="button" aria-label="Adicionar" onClick={() => setSheet({ type: "add" })} className="pill-new active:scale-95"><Plus size={18} strokeWidth={2.5} />Novo</button>
          <button type="button" aria-label="Perfil" onClick={() => setSheet({ type: "profile" })} className="avatar active:scale-95">{data.profile.avatar ? <img src={data.profile.avatar} alt="" className="avatar-img" /> : <User size={22} />}</button>
        </header>
        {searching && <div className="space-y-2 px-4 pb-3"><input autoFocus className="field" aria-label="Buscar" placeholder={`Buscar em ${tab}`} value={query} onChange={(e) => setQuery(e.target.value)} />
          {tab === "Hoje" && <div className="flex gap-2">{["Tudo", "Hábitos", "Tarefas"].map((f) => <Btn key={f} ghost={filter !== f} onClick={() => setFilter(f)}>{f}</Btn>)}</div>}</div>}
        <main key={tab} className="main">
          {failed && <p role="alert" className="pb-2 text-sm">Não foi possível salvar neste navegador.</p>}
          {tab !== "Hoje" && <p className="hero-chip sub-chip">{heroOf.icon && <heroOf.icon size={16} />}<span>{heroOf.chip}</span></p>}
          {tab === "Hoje" && <Today {...p} day={day} setDay={setDay} filter={filter} goTo={goTo} searching={searching} onSearch={toggleSearch} onPickDate={pickDate} />}
          {tab === "Hábitos" && <Habits {...p} />}
          {tab === "Metas" && <Goals {...p} />}
          {tab === "Saúde" && <Health {...p} sub={sub} setSub={setSub} />}
          {tab === "Finanças" && <Finance {...p} />}
        </main>
        <nav className="nav" aria-label="Navegação principal">
          {NAV.map(([t, I]) => (
            <button type="button" key={t} onClick={() => go(t)} aria-current={tab === t ? "page" : undefined} className="nav-btn">
              <I size={22} /><span className="sr">{t}</span>
            </button>
          ))}
        </nav>
        {sheet && <Panel key={sheet.type + sheet.id} prefs={prefs} setPrefs={setPrefs} sheet={sheet} close={() => setSheet(null)} data={data} update={update} today={today} day={day} tab={tab} sub={sub} planId={(setsInfo(data, today).plan || {}).id} open={setSheet} showDay={(k) => { setTab("Hoje"); setDay(k); }}
          restore={(d) => { update(d); setDay(today); go("Hoje"); }}
          reset={() => {
            try { ["rotina-pb:v1", STORE, STORE + ":recuperacao"].forEach((k) => localStorage.removeItem(k)); } catch (e) { /* sem acesso */ }
            setData(emptyData()); setDay(today); go("Hoje");
          }} />}
      </div>
    </div>
  );
}

/* =====================================================================
   AUTENTICAÇÃO (módulo isolado) — Supabase Auth + tabela public.profiles
   Camadas: 1) configuração (ENV)  2) regras puras (idade, senha, e-mail)
   3) limitador de tentativas  4) PROVEDOR supabaseAuthProvider
   5) telas (login, cadastro, recuperação, "Quase lá").
   Configuração: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_ENABLE_DEMO_MODE, VITE_AUTH_REDIRECT_URL
   (a chave publishable/anon só é segura porque as tabelas têm RLS — veja supabase-setup.sql)
   ===================================================================== */
// Variáveis do Vite (Vercel > Settings > Environment Variables). A chave publishable/anon é pública por desenho:
// quem protege os dados é o RLS do banco. NUNCA coloque a service_role aqui.
const viteEnv = import.meta.env || {};
const ENV = {
  SUPABASE_URL: viteEnv.VITE_SUPABASE_URL || "https://rfuuremnogjrfnohhskv.supabase.co",
  SUPABASE_ANON_KEY: viteEnv.VITE_SUPABASE_ANON_KEY || "sb_publishable_gOdBWmwQ3MCTOHMU27guxg_JC1bRGQS",
  ENABLE_DEMO_MODE: viteEnv.VITE_ENABLE_DEMO_MODE === "true", // padrão: desligado
  AUTH_REDIRECT_URL: viteEnv.VITE_AUTH_REDIRECT_URL || "",
};
const ENABLE_DEMO_MODE = ENV.ENABLE_DEMO_MODE === true || ENV.ENABLE_DEMO_MODE === "true"; // padrão: desligado
const TERMS_VERSION = "1.0";
const MIN_AGE = 16; // idade mínima (LGPD / política do app); o gatilho SQL aplica a mesma regra no servidor
// acesso antecipado: código de convite exigido só no PRIMEIRO cadastro (e-mail ou Google); quem já tem conta entra sem código
const INVITE_CODE = "EVOLIONVIP";
const INVITE_MSG = "Código inválido. O Evolion está em acesso antecipado — peça seu convite no Instagram @evolion.app";
const inviteOk = (v) => String(v || "").trim().toUpperCase() === INVITE_CODE;
const InviteField = ({ value, onChange }) => (
  <label className="block space-y-1 text-xs font-medium text-zinc-400">Código de Convite
    <input className="field" id="invite-code" aria-label="Código de Convite" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={30} placeholder="Seu código" value={value} onChange={(e) => onChange(e.target.value)} />
  </label>
);
const AGE_MSG = "O Evolion é permitido apenas para maiores de 16 anos. Que pena! Volte quando completar a idade mínima.";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const normEmail = (e) => String(e || "").trim().toLowerCase();
// idade em anos completos a partir de "AAAA-MM-DD"; null se a data for inválida, futura ou absurda
const ageOf = (birth, now = new Date()) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth || "")) return null;
  const [y, m, d] = birth.split("-").map(Number), dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d || dt > now) return null;
  let a = now.getFullYear() - y;
  if (now.getMonth() < m - 1 || (now.getMonth() === m - 1 && now.getDate() < d)) a--;
  return a > 120 ? null : a;
};
const PW_RULES = [["Mínimo de 8 caracteres", (p) => p.length >= 8], ["1 letra maiúscula", (p) => /[A-ZÀ-Þ]/.test(p)], ["1 número", (p) => /\d/.test(p)]];
const pwOk = (p) => PW_RULES.every(([, f]) => f(p));

/* limitador de tentativas por e-mail (proteção na tela; o Supabase também limita no servidor) */
const RL_KEY = "rotina-pb:auth-rl", RL_MAX = 5, RL_WARN_AT = 3, RL_LOCK_MS = 5 * 60 * 1000;
const rlRead = () => { try { const j = JSON.parse(localStorage.getItem(RL_KEY) || "{}"); return isObj(j) ? j : {}; } catch (e) { return {}; } };
const rlWrite = (o) => { try { localStorage.setItem(RL_KEY, JSON.stringify(o)); } catch (e) { /* ignora */ } };
const rlState = (email, now = Date.now()) => {
  const all = rlRead(), e = all[email];
  if (!e) return { fails: 0, until: 0 };
  if (e.until && e.until <= now) { delete all[email]; rlWrite(all); return { fails: 0, until: 0 }; }
  return { fails: e.fails || 0, until: e.until || 0 };
};
const rlFail = (email, now = Date.now()) => {
  const all = rlRead(), fails = rlState(email, now).fails + 1;
  all[email] = { fails, until: fails >= RL_MAX ? now + RL_LOCK_MS : 0 };
  rlWrite(all);
  return all[email];
};
const rlClear = (email) => { const all = rlRead(); delete all[email]; rlWrite(all); };
const mmss = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };


/* ---------- provedor Supabase ---------- */
const SESSION_KEY = "rotina-pb:session", OWNER_KEY = "rotina-pb:owner", VAULT_KEY = "rotina-pb:vault:";
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignora */ } };
// os dados do app ficam separados por conta: ao sair, guardamos os do dono; ao entrar, devolvemos os da conta
const dataAttach = (id) => {
  const owner = lsGet(OWNER_KEY);
  if (owner && owner !== id) { const cur = lsGet(STORE); if (cur !== null) lsSet(VAULT_KEY + owner, cur); lsSet(STORE, null); }
  if (lsGet(STORE) === null) { const v = lsGet(VAULT_KEY + id); if (v !== null) { lsSet(STORE, v); lsSet(VAULT_KEY + id, null); } }
  lsSet(OWNER_KEY, id);
};
const dataDetach = () => {
  const owner = lsGet(OWNER_KEY), cur = lsGet(STORE);
  if (!owner) return; // sem dono registrado, não mexe nos dados
  if (cur !== null) lsSet(VAULT_KEY + owner, cur);
  lsSet(STORE, null); lsSet(OWNER_KEY, null);
};
const wipeEverything = () => { try { Object.keys(localStorage).filter((k) => k.startsWith("rotina-pb:") || k.startsWith("sb-")).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* ignora */ } };
let sbClient = null;
const getSb = () => {
  if (sbClient) return sbClient;
  if (!ENV.SUPABASE_URL || !ENV.SUPABASE_ANON_KEY) return null;
  sbClient = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_ANON_KEY, { auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  return sbClient;
};
// endereço de retorno do login social: o do ambiente atual (ou AUTH_REDIRECT_URL); precisa estar na lista de URLs permitidas no Supabase
const redirectUrl = () => { if (ENV.AUTH_REDIRECT_URL) return ENV.AUTH_REDIRECT_URL; const l = window.location; return /^https?:$/.test(l.protocol) ? l.origin + l.pathname : ""; };
const netError = (e) => !!e && (e.name === "AuthRetryableFetchError" || e.status === 0 || /failed to fetch|network|fetch/i.test(e.message || ""));
const failCode = (e) => netError(e) ? "network" : e && e.status === 429 ? "rate_limited" : "failed";
const DEMO_SESSION = { id: "demo", email: "", name: "", birth: "", provider: "demo", demo: true, needsProfile: false };
const sessionFrom = (user, prof) => {
  const md = user.user_metadata || {}, birth = (prof && prof.birth_date) || "", age = ageOf(birth);
  return { id: user.id, email: user.email || "", name: (prof && prof.full_name) || md.full_name || md.name || "", birth, provider: (user.app_metadata && user.app_metadata.provider) || "email", demo: false,
    needsProfile: !prof || age === null || age < MIN_AGE || !prof.terms_accepted_at };
};
const fetchProfile = async (sb, uid) => {
  const { data, error } = await sb.from("profiles").select("full_name,birth_date,terms_accepted_at,terms_version").eq("id", uid).maybeSingle();
  return error ? null : data; // sem perfil legível: o app pede a data de nascimento e o aceite ("Quase lá")
};
const supabaseAuthProvider = {
  isConfigured: () => !!getSb(),
  async getSession() {
    if (ENABLE_DEMO_MODE && lsGet(SESSION_KEY) === "demo") return DEMO_SESSION;
    const sb = getSb(); if (!sb) return null;
    const { data } = await sb.auth.getSession(), user = data && data.session && data.session.user;
    return user ? sessionFrom(user, await fetchProfile(sb, user.id)) : null;
  },
  onChange(cb) { const sb = getSb(); if (!sb) return null; const { data } = sb.auth.onAuthStateChange((event, s) => cb(event, s)); return () => data.subscription.unsubscribe(); },
  async signIn(email, password) {
    const sb = getSb(); if (!sb) return { ok: false, code: "not_configured" };
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error || !data || !data.user) return { ok: false, code: error ? (failCode(error) === "failed" ? "invalid" : failCode(error)) : "invalid" };
    return { ok: true, session: sessionFrom(data.user, await fetchProfile(sb, data.user.id)) };
  },
  // data de nascimento e aceite vão nos metadados; o gatilho handle_new_user (SQL) valida 16+ e grava em profiles
  async signUp({ name, birth, email, password }) {
    const sb = getSb(); if (!sb) return { ok: false, code: "not_configured" };
    const age = ageOf(birth); if (age === null || age < MIN_AGE) return { ok: false, code: "underage" };
    const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectUrl() || undefined,
      data: { full_name: name.trim().slice(0, 40), birth_date: birth, terms_accepted: true, terms_accepted_at: new Date().toISOString(), terms_version: TERMS_VERSION } } });
    if (error) return { ok: false, code: failCode(error) };
    if (!data.session) return { ok: true, needsConfirmation: true }; // mesma resposta exista ou não o e-mail
    return { ok: true, session: sessionFrom(data.user, await fetchProfile(sb, data.user.id)) };
  },
  async signInWithProvider(kind) {
    if (kind !== "google") return { ok: false, code: "unavailable" };
    const sb = getSb(); if (!sb) return { ok: false, code: "not_configured" };
    const redirectTo = redirectUrl(); if (!redirectTo) return { ok: false, code: "redirect" };
    const { error } = await sb.auth.signInWithOAuth({ provider: kind, options: { redirectTo } });
    return error ? { ok: false, code: failCode(error) } : { ok: true, redirecting: true };
  },
  async updateBirth(birth) {
    const sb = getSb(); if (!sb) return { ok: false, code: "not_configured" };
    const age = ageOf(birth); if (age === null || age < MIN_AGE) return { ok: false, code: "underage" };
    const { data } = await sb.auth.getSession(), user = data && data.session && data.session.user;
    if (!user) return { ok: false, code: "no_session" };
    const { error } = await sb.from("profiles").update({ birth_date: birth }).eq("id", user.id);
    return error ? { ok: false, code: error.code === "23514" ? "underage" : failCode(error) } : { ok: true };
  },
  async completeSocialProfile({ birth }) {
    const sb = getSb(); if (!sb) return { ok: false, code: "not_configured" };
    const age = ageOf(birth); if (age === null || age < MIN_AGE) return { ok: false, code: "underage" };
    const { data } = await sb.auth.getSession(), user = data && data.session && data.session.user;
    if (!user) return { ok: false, code: "no_session" };
    const md = user.user_metadata || {}, row = { id: user.id, full_name: String(md.full_name || md.name || "").slice(0, 40) || null, birth_date: birth, terms_accepted_at: new Date().toISOString(), terms_version: TERMS_VERSION };
    const { error } = await sb.from("profiles").upsert(row, { onConflict: "id" });
    if (error) return { ok: false, code: error.code === "23514" ? "underage" : failCode(error) };
    return { ok: true, session: sessionFrom(user, row) };
  },
  async requestPasswordReset(email) {
    const sb = getSb(); if (!sb) return { ok: false, code: "not_configured" };
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() || undefined });
    return error && netError(error) ? { ok: false, code: "network" } : { ok: true }; // resposta igual exista ou não a conta
  },
  async updatePassword(password) {
    const sb = getSb(); if (!sb) return { ok: false, code: "not_configured" };
    const { error } = await sb.auth.updateUser({ password });
    return error ? { ok: false, code: failCode(error) } : { ok: true };
  },
  async signInDemo() { if (!ENABLE_DEMO_MODE) return { ok: false }; lsSet(SESSION_KEY, "demo"); return { ok: true, session: DEMO_SESSION }; },
  async signOut() {
    lsSet(SESSION_KEY, null);
    const sb = getSb();
    if (sb) { try { await sb.auth.signOut({ scope: "local" }); } catch (e) { /* já saiu */ } }
    return { ok: true };
  },
  // a exclusão do usuário em auth.users precisa rodar no servidor: função RPC delete_my_account (SQL)
  async deleteAccount(session) {
    const sb = getSb();
    if (!(session && session.demo)) {
      if (!sb) return { ok: false, code: "not_configured" };
      const { error } = await sb.rpc("delete_my_account");
      if (error) return { ok: false, code: failCode(error) };
      try { await sb.auth.signOut({ scope: "local" }); } catch (e) { /* o usuário já não existe */ }
    }
    wipeEverything();
    return { ok: true };
  },
};
const authProvider = supabaseAuthProvider;

// grava nome e data de nascimento da conta no perfil do app (a idade é calculada a partir dela)
const seedProfile = (sess) => {
  if (!sess || sess.demo) return;
  let d;
  try { const raw = lsGet(STORE); d = raw ? normalize(JSON.parse(raw)) : emptyData(); } catch (e) { return; }
  const profile = { ...d.profile, name: d.profile.name || sess.name || "", birth: d.profile.birth || sess.birth || "" };
  lsSet(STORE, JSON.stringify({ ...d, profile }));
};
const AccountCtx = React.createContext({ account: null, signOut: () => {}, deleteAccount: () => {} });

/* ---------- telas ---------- */
function EvoLogo({ width = 240 }) {
  const svg = useRef(null);
  useEffect(() => { spRender(svg.current, SP_TOTAL, "lg"); }, []);
  return (
    <svg ref={svg} role="img" aria-label="Evolion" viewBox="0 480 2000 880" style={{ width: "100%", maxWidth: width, display: "block", margin: "0 auto" }}>
      <defs>
        <clipPath id="lg-cw"><rect id="lg-cwr" x="0" y="0" width="2000" height="2000" /></clipPath>
        {[0, 1, 2].map((i) => <clipPath key={i} id={"lg-c" + i}><rect id={"lg-cr" + i} x="0" y="0" width="0" height="0" /></clipPath>)}
      </defs>
      <g fill="#FF3B00">
        <g clipPath="url(#lg-cw)"><g id="lg-word">{SP_WORD.map((d, i) => <path key={i} d={d} fillRule="evenodd" />)}</g></g>
        <g id="lg-icon">{SP_ICON.map((d, i) => <path key={i} d={d} clipPath={"url(#lg-c" + i + ")"} />)}</g>
      </g>
    </svg>
  );
}
function PwField({ label, value, onChange, onEnter, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <label className="block space-y-1 text-xs font-medium text-zinc-400">{label}
      <span className="relative block">
        <input className="field" style={{ paddingRight: 46 }} type={show ? "text" : "password"} aria-label={label} autoComplete={autoComplete} value={value}
          onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && onEnter) onEnter(); }} />
        <button type="button" aria-label={show ? "Ocultar senha" : "Mostrar senha"} aria-pressed={show} onClick={() => setShow(!show)}
          className="flex items-center justify-center text-zinc-400" style={{ position: "absolute", right: 4, top: "50%", transform: "translateY(-50%)", width: 38, height: 38, background: "transparent", border: 0 }}>
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
    </label>
  );
}
const PwRules = ({ value }) => (
  <ul aria-label="Requisitos da senha" className="space-y-1 text-xs">
    {PW_RULES.map(([t, f]) => { const ok = f(value); return (
      <li key={t} data-ok={ok} className="flex items-center gap-2" style={{ color: ok ? "#22C55E" : "#A1A1AA" }}>
        {ok ? <Check size={14} strokeWidth={3} /> : <X size={14} />}<span>{t}</span>
      </li>); })}
  </ul>
);
function LegalModal({ which, onClose }) {
  const terms = which === "terms";
  return (
    <div role="dialog" aria-label={terms ? "Termos de Uso" : "Política de Privacidade"} style={{ position: "fixed", inset: 0, zIndex: 9500, background: "rgba(0,0,0,.8)", display: "flex", alignItems: "flex-end" }} onClick={onClose}>
      <div className="sheet-card w-full space-y-3 overflow-y-auto p-4" style={{ maxHeight: "85%" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2"><h2 className="text-base font-bold">{terms ? "Termos de Uso" : "Política de Privacidade"}</h2><IconBtn icon={X} label="Fechar" onClick={onClose} /></div>
        <div className="space-y-2 text-sm text-zinc-300">{(terms ? TERMS : PRIVACY).map((t, i) => <p key={i}>{t}</p>)}</div>
        <Btn className="w-full" onClick={onClose}>Entendi</Btn>
      </div>
    </div>
  );
}
function ConsentBox({ checked, onChange, onLegal }) {
  return (
    <div className="space-y-1">
    <div className="flex items-start gap-3 text-sm">
      <input type="checkbox" id="consent-box" aria-label="Li e concordo com os Termos de Uso e a Política de Privacidade" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ width: 22, height: 22, marginTop: 1, accentColor: "#FF3B00", flexShrink: 0 }} />
      <span className="text-zinc-300">Li e concordo com os{" "}
        <button type="button" className="underline" style={{ color: BRAND }} onClick={() => onLegal("terms")}>Termos de Uso</button> e a{" "}
        <button type="button" className="underline" style={{ color: BRAND }} onClick={() => onLegal("privacy")}>Política de Privacidade</button></span>
    </div>
    {!checked && <p role="note" className="text-xs text-zinc-500">Marque o aceite dos Termos de Uso e da Política de Privacidade para continuar.</p>}
    </div>
  );
}
function AuthShell({ theme, children }) {
  return (
    <div className={`rt${theme === "light" ? " light" : ""}`}><style>{CSS}</style>
      <div className="glow auth-bg auth" style={{ position: "fixed", inset: 0, zIndex: 8000, overflowY: "auto", padding: "40px 20px", display: "flex", justifyContent: "center" }}>
        <div className="w-full" style={{ maxWidth: 380, margin: "auto 0", display: "flex", flexDirection: "column", gap: 16 }}>{children}</div>
      </div>
    </div>
  );
}
// seletor em pílula (segmented control)
const Segmented = ({ options, value, onChange }) => (
  <div className="seg" role="group">
    {options.map((o) => <button type="button" key={o} onClick={() => onChange(o)} aria-pressed={value === o} className="seg-btn">{o}</button>)}
  </div>
);
const Err = ({ children }) => children ? <p role="alert" className="text-sm" style={{ color: "#F87171" }}>{children}</p> : null;

const AUTH_MSGS = {
  network: "Sem conexão com o servidor. Verifique sua internet e tente de novo.",
  rate_limited: "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.",
  not_configured: "O login ainda não está disponível neste momento. Tente novamente mais tarde.",
  social_unconfigured: "O login com Google ainda não está disponível. Entre com e-mail e senha.",
  redirect: "O login com Google precisa que o app esteja hospedado em um endereço https (configure AUTH_REDIRECT_URL).",
};
function LoginForm({ onAuthed, goForgot }) {
  const [email, setEmail] = useState(""), [pw, setPw] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [now, setNow] = useState(Date.now());
  const em = normEmail(email), rl = rlState(em, now), left = Math.max(0, rl.until - now), blocked = left > 0;
  useEffect(() => { if (!blocked) return undefined; const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, [blocked, em]);
  const submit = async () => {
    if (blocked || busy) return;
    if (!EMAIL_RE.test(em) || !pw) return setErr("Informe seu e-mail e sua senha.");
    setBusy(true); setErr("");
    const res = await authProvider.signIn(em, pw);
    setBusy(false);
    if (res.ok) { rlClear(em); return onAuthed(res.session); }
    if (res.code !== "invalid") return setErr(AUTH_MSGS[res.code] || AUTH_MSGS.network); // falha técnica não conta como tentativa
    const f = rlFail(em); setNow(Date.now());
    if (f.fails >= RL_MAX) setErr("E-mail ou senha inválidos. O acesso por senha foi bloqueado por 5 minutos. Você pode recuperar a senha agora por e-mail.");
    else if (f.fails >= RL_WARN_AT) setErr(`E-mail ou senha inválidos. Você tem mais ${RL_MAX - f.fails} ${RL_MAX - f.fails === 1 ? "tentativa" : "tentativas"} antes do bloqueio temporário.`);
    else setErr("E-mail ou senha inválidos");
  };
  return (
    <div className="space-y-3">
      <label className="block space-y-1 text-xs font-medium text-zinc-400">E-mail
        <input className="field" type="email" inputMode="email" autoComplete="email" aria-label="E-mail" value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} />
      </label>
      <PwField label="Senha" value={pw} onChange={(v) => { setPw(v); setErr(""); }} onEnter={submit} autoComplete="current-password" />
      <Err>{err}</Err>
      <Btn className="w-full" disabled={blocked || busy} onClick={submit} aria-live="polite">{blocked ? `Tente novamente em ${mmss(left)}` : busy ? "Entrando..." : "Entrar"}</Btn>
      <button type="button" onClick={() => goForgot(email)} className="w-full text-center text-sm underline"
        style={blocked ? { color: "#fff", background: BRAND, borderRadius: 9999, padding: "10px 16px", textDecoration: "none", fontWeight: 600 } : { color: BRAND }}>
        {blocked ? "Recuperar senha por e-mail" : "Esqueci minha senha"}
      </button>
    </div>
  );
}
function SignupForm({ onAuthed, onLegal, onConfirmSent }) {
  const [invite, setInvite] = useState(""), [name, setName] = useState(""), [birth, setBirth] = useState(""), [email, setEmail] = useState(""), [pw, setPw] = useState(""), [consent, setConsent] = useState(false), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const age = ageOf(birth), under = age !== null && age < MIN_AGE;
  const submit = async () => {
    if (busy) return;
    if (!inviteOk(invite)) return setErr(INVITE_MSG);
    if (!name.trim()) return setErr("Informe seu nome.");
    if (age === null) return setErr("Informe uma data de nascimento válida.");
    if (under) return setErr(AGE_MSG);
    if (!EMAIL_RE.test(normEmail(email))) return setErr("Informe um e-mail válido.");
    if (!pwOk(pw)) return setErr("A senha ainda não cumpre todos os requisitos.");
    if (!consent) return setErr("Marque o aceite dos Termos de Uso e da Política de Privacidade para continuar.");
    setBusy(true); setErr("");
    const res = await authProvider.signUp({ name, birth, email: normEmail(email), password: pw });
    setBusy(false);
    if (res.ok && res.needsConfirmation) return onConfirmSent(normEmail(email));
    if (res.ok) return onAuthed(res.session);
    setErr(AUTH_MSGS[res.code] || "Não foi possível criar a conta agora. Confira os dados e tente de novo.");
  };
  return (
    <div className="space-y-3">
      <InviteField value={invite} onChange={(v) => { setInvite(v); setErr(""); }} />
      <label className="block space-y-1 text-xs font-medium text-zinc-400">Nome
        <input className="field" autoComplete="name" maxLength={40} aria-label="Nome" value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} />
      </label>
      <label className="block space-y-1 text-xs font-medium text-zinc-400">Data de nascimento
        <input className="field" type="date" aria-label="Data de nascimento" value={birth} max={key(new Date())} onChange={(e) => { setBirth(e.target.value); setErr(""); }} />
      </label>
      {under && <p role="alert" className="text-sm" style={{ color: "#F87171" }}>{AGE_MSG}</p>}
      {age !== null && !under && <p role="status" className="text-xs text-zinc-400">Idade: {age} anos</p>}
      <label className="block space-y-1 text-xs font-medium text-zinc-400">E-mail
        <input className="field" type="email" inputMode="email" autoComplete="email" aria-label="E-mail" value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} />
      </label>
      <PwField label="Senha" value={pw} onChange={(v) => { setPw(v); setErr(""); }} autoComplete="new-password" />
      <PwRules value={pw} />
      <ConsentBox checked={consent} onChange={setConsent} onLegal={onLegal} />
      <Err>{err}</Err>
      <Btn className="w-full" disabled={!consent || under || busy} onClick={submit}>{busy ? "Criando..." : "Criar Conta"}</Btn>
    </div>
  );
}
function ForgotFlow({ initialEmail, onDone }) {
  const [email, setEmail] = useState(initialEmail || ""), [err, setErr] = useState(""), [sent, setSent] = useState(false), [busy, setBusy] = useState(false);
  const send = async () => {
    if (!EMAIL_RE.test(normEmail(email))) return setErr("Informe um e-mail válido.");
    setBusy(true); setErr("");
    const r = await authProvider.requestPasswordReset(normEmail(email));
    setBusy(false);
    if (r.ok) setSent(true); else setErr(AUTH_MSGS[r.code] || AUTH_MSGS.network);
  };
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-bold">Recuperar senha</h2>
      {sent ? <p role="status" className="text-sm text-zinc-300">Se existir uma conta com este e-mail, enviamos um link para você criar uma nova senha. Confira também a caixa de spam.</p> : <>
        <p className="text-sm text-zinc-400">Informe o e-mail da sua conta. Enviaremos um link para criar uma nova senha.</p>
        <label className="block space-y-1 text-xs font-medium text-zinc-400">E-mail
          <input className="field" type="email" inputMode="email" aria-label="E-mail" value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") send(); }} />
        </label>
        <Err>{err}</Err>
        <Btn className="w-full" disabled={busy} onClick={send}>Enviar link</Btn>
      </>}
      <button type="button" className="w-full text-center text-sm text-zinc-400 underline" onClick={() => onDone(email)}>Voltar ao login</button>
    </div>
  );
}
// tela aberta quando o usuário volta pelo link do e-mail de recuperação
function RecoveryScreen({ theme, onDone }) {
  const [pw, setPw] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const go = async () => {
    if (!pwOk(pw)) return setErr("A nova senha ainda não cumpre todos os requisitos.");
    setBusy(true); setErr("");
    const r = await authProvider.updatePassword(pw);
    setBusy(false);
    if (r.ok) onDone(); else setErr(AUTH_MSGS[r.code] || "Não foi possível salvar a nova senha. O link pode ter expirado: peça um novo.");
  };
  return (
    <AuthShell theme={theme}>
      <div className="auth-head"><EvoLogo /></div>
      <h2 className="text-lg font-bold">Criar nova senha</h2>
      <PwField label="Nova senha" value={pw} onChange={(v) => { setPw(v); setErr(""); }} onEnter={go} autoComplete="new-password" />
      <PwRules value={pw} />
      <Err>{err}</Err>
      <Btn className="w-full" disabled={busy} onClick={go}>Salvar nova senha</Btn>
    </AuthShell>
  );
}
function AuthScreen({ theme, onAuthed }) {
  const [mode, setMode] = useState("Entrar"), [forgot, setForgot] = useState(null), [legal, setLegal] = useState(null), [err, setErr] = useState(""), [wait, setWait] = useState(""), [sentTo, setSentTo] = useState("");
  const configured = authProvider.isConfigured();
  const social = async (kind) => {
    if (!configured) return setErr(AUTH_MSGS.social_unconfigured); // aviso amigável só quando a pessoa tenta o login social
    setErr(""); setWait(kind);
    const r = await authProvider.signInWithProvider(kind);
    if (!r.ok) { setWait(""); setErr(AUTH_MSGS[r.code] || "Não foi possível iniciar o login agora. Tente de novo."); }
  };
  const demo = async () => { const r = await authProvider.signInDemo(); if (r.ok) onAuthed(r.session); };
  return (
    <AuthShell theme={theme}>
      <div className="auth-head">
        <EvoLogo />
        <p className="auth-tag">Sua evolução diária em um só lugar</p>
      </div>
      {forgot !== null ? <section className="auth-card"><ForgotFlow initialEmail={forgot} onDone={() => { setForgot(null); setMode("Entrar"); }} /></section>
      : sentTo ? <section className="auth-card space-y-3">
        <p role="status" className="text-sm text-zinc-300">Enviamos um link de confirmação para o e-mail informado. Abra o link para ativar a conta e depois entre. Confira também a caixa de spam.</p>
        <Btn className="w-full" onClick={() => { setSentTo(""); setMode("Entrar"); }}>Voltar ao login</Btn>
      </section> : <>
        <section className="auth-card">
          <Segmented options={["Entrar", "Criar Conta"]} value={mode} onChange={setMode} />
          <div style={{ height: 16 }} />
          {mode === "Entrar" ? <LoginForm onAuthed={onAuthed} goForgot={(e) => setForgot(e)} /> : <SignupForm onAuthed={onAuthed} onLegal={setLegal} onConfirmSent={setSentTo} />}
          <div className="auth-or"><span />ou<span /></div>
          <div className="auth-social">
            <Btn ghost className="w-full" disabled={!!wait} onClick={() => social("google")}><span aria-hidden="true" style={{ fontWeight: 700, fontSize: 16 }}>G</span>{wait === "google" ? "Abrindo o Google..." : "Continuar com Google"}</Btn>
            <Err>{err}</Err>
          </div>
        </section>
        {ENABLE_DEMO_MODE && <button type="button" onClick={demo} className="auth-demo">Testar sem conta (Modo Demo)</button>}
      </>}
      {legal && <LegalModal which={legal} onClose={() => setLegal(null)} />}
    </AuthShell>
  );
}
function SocialProfileScreen({ theme, session, onDone, onCancel }) {
  const [invite, setInvite] = useState(""), [birth, setBirth] = useState(""), [consent, setConsent] = useState(false), [err, setErr] = useState(""), [legal, setLegal] = useState(null), [busy, setBusy] = useState(false);
  const age = ageOf(birth), under = age !== null && age < MIN_AGE;
  const go = async () => {
    if (!inviteOk(invite)) return setErr(INVITE_MSG);
    if (age === null) return setErr("Informe uma data de nascimento válida.");
    if (under) return setErr(AGE_MSG);
    if (!consent) return;
    setBusy(true);
    const r = await authProvider.completeSocialProfile({ birth });
    setBusy(false);
    if (r.ok) onDone(r.session); else setErr("Não foi possível salvar agora. Tente de novo.");
  };
  return (
    <AuthShell theme={theme}>
      <div className="auth-head"><EvoLogo /></div>
      <h2 className="text-lg font-bold">Quase lá{session.name ? `, ${session.name}` : ""}</h2>
      <p className="text-sm text-zinc-400">Para liberar o app, precisamos só da sua data de nascimento e do aceite dos termos.</p>
      <InviteField value={invite} onChange={(v) => { setInvite(v); setErr(""); }} />
      <label className="block space-y-1 text-xs font-medium text-zinc-400">Data de nascimento
        <input className="field" type="date" aria-label="Data de nascimento" value={birth} max={key(new Date())} onChange={(e) => { setBirth(e.target.value); setErr(""); }} />
      </label>
      {under && <p role="alert" className="text-sm" style={{ color: "#F87171" }}>{AGE_MSG}</p>}
      <ConsentBox checked={consent} onChange={setConsent} onLegal={setLegal} />
      <Err>{err}</Err>
      <Btn className="w-full" disabled={!consent || under || busy} onClick={go}>Continuar</Btn>
      <button type="button" onClick={onCancel} className="w-full text-center text-sm text-zinc-400 underline">Cancelar e sair</button>
      {legal && <LegalModal which={legal} onClose={() => setLegal(null)} />}
    </AuthShell>
  );
}
function DeleteAccountSheet({ step, close, open }) {
  const { deleteAccount } = React.useContext(AccountCtx);
  const [typed, setTyped] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  if (step === 1) return (
    <Sheet title="Excluir sua conta?" onClose={close}>
      <p className="text-sm text-zinc-400">Sua conta e todos os seus dados (cadastro, hábitos, metas, refeições, treinos, finanças e perfil) serão apagados. Não dá para desfazer.</p>
      <div className="flex gap-2"><Btn ghost className="flex-1" onClick={close}>Cancelar</Btn><Btn className="flex-1" onClick={() => open({ type: "deleteAccount2" })}>Continuar</Btn></div>
    </Sheet>
  );
  return (
    <Sheet title="Confirmação final" onClose={close}>
      <p className="text-sm text-zinc-400">Esta é a última etapa. Digite EXCLUIR para apagar sua conta e todos os dados permanentemente.</p>
      <input className="field" aria-label="Digite EXCLUIR para confirmar" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
      <Err>{err}</Err>
      <div className="flex gap-2">
        <Btn ghost className="flex-1" onClick={close}>Cancelar</Btn>
        <Btn className="flex-1" disabled={typed.trim() !== "EXCLUIR" || busy} onClick={async () => { setBusy(true); setErr(""); const r = await deleteAccount(); if (r && !r.ok) { setBusy(false); setErr("Não foi possível excluir agora. Verifique a conexão e tente de novo; nada foi apagado."); } }}>Excluir definitivamente</Btn>
      </div>
    </Sheet>
  );
}

/* ---------- sincronização na nuvem (Supabase) ---------- */
// perfil nas colunas de public.profiles; estado completo (hábitos, progresso, tarefas, metas...) em public.user_data
const CLOUD_AT = "rotina-pb:cloudat:", CLOUD_DIRTY = "rotina-pb:dirty:";
const hasContent = (d) => !!d.profile.onboarded || ["habits", "tasks", "goals", "meals", "txs", "plans"].some((k) => d[k].length > 0);
const tms = (v) => { const t = Date.parse(v); return Number.isNaN(t) ? 0 : t; };
const profileRow = (uid, d) => {
  const p = d.profile, r = { id: uid, full_name: p.name || null, avatar: p.avatar || null, sex: p.sex || null, weight: p.weight, height: p.height, activity: p.activity || null, goal: p.goal || null, focus: p.focus || null, sport: p.sport || null, kcal_goal: d.kcalGoal, water_goal: d.waterGoal, onboarded: !!p.onboarded };
  const a = p.birth ? ageOf(p.birth) : null;
  if (a !== null && a >= MIN_AGE) r.birth_date = p.birth;
  return r;
};
const cloud = {
  on: (s) => !!(s && !s.demo && s.id && authProvider.isConfigured()),
  async pull(uid) {
    const sb = getSb(); if (!sb) return { ok: false };
    try {
      const [a, b] = await Promise.all([sb.from("profiles").select("*").eq("id", uid).maybeSingle(), sb.from("user_data").select("data,updated_at").eq("user_id", uid).maybeSingle()]);
      if (a.error || b.error) return { ok: false };
      return { ok: true, profile: a.data || null, row: b.data || null };
    } catch (e) { return { ok: false }; }
  },
  async push(uid, d, withProfile) {
    const sb = getSb(); if (!sb) return { ok: false };
    try {
      const r = await sb.from("user_data").upsert({ user_id: uid, data: d }, { onConflict: "user_id" }).select("updated_at").single();
      if (r.error) return { ok: false };
      if (withProfile) { const p = await sb.from("profiles").upsert(profileRow(uid, d), { onConflict: "id" }); if (p.error) return { ok: false }; }
      return { ok: true, at: (r.data && r.data.updated_at) || new Date().toISOString() };
    } catch (e) { return { ok: false }; }
  },
};
const fromProfileRow = (base, row) => {
  const n = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
  const d = { ...base, profile: { ...base.profile, name: row.full_name || base.profile.name, avatar: row.avatar || base.profile.avatar, birth: row.birth_date || base.profile.birth, sex: row.sex || base.profile.sex, weight: n(row.weight) ?? base.profile.weight, height: n(row.height) ?? base.profile.height, activity: row.activity || base.profile.activity, goal: row.goal || base.profile.goal, focus: row.focus || base.profile.focus, sport: row.sport || base.profile.sport, onboarded: true } };
  if (n(row.kcal_goal)) d.kcalGoal = n(row.kcal_goal);
  if (n(row.water_goal)) d.waterGoal = n(row.water_goal);
  const a = ageOf(d.profile.birth); if (a !== null) d.profile.age = a;
  return normalize(d);
};
// ao entrar (qualquer aparelho): consulta a nuvem antes de abrir o app. Perfil já existe => pula o onboarding.
const cloudBoot = async (s) => {
  const uid = s.id, pull = await cloud.pull(uid);
  const raw = lsGet(STORE); let local = null;
  try { local = raw ? normalize(JSON.parse(raw)) : null; } catch (e) { local = null; }
  const localHas = !!(local && hasContent(local));
  if (!pull.ok) return localHas ? { ok: true, offline: true } : { ok: false };
  const at = lsGet(CLOUD_AT + uid), dirty = lsGet(CLOUD_DIRTY + uid) === "1", row = pull.row, prof = pull.profile;
  const save = (d, when) => { lsSet(STORE, JSON.stringify(d)); if (when) lsSet(CLOUD_AT + uid, when); lsSet(CLOUD_DIRTY + uid, null); };
  const upload = async (d) => { const r = await cloud.push(uid, d, true); if (r.ok) { lsSet(CLOUD_AT + uid, r.at); lsSet(CLOUD_DIRTY + uid, null); } else lsSet(CLOUD_DIRTY + uid, "1"); };
  let remote = null;
  if (row) { try { remote = normalize(row.data); } catch (e) { remote = null; } }
  if (remote) {
    if (prof && prof.onboarded) remote.profile.onboarded = true;
    if (dirty && localHas) { // edições feitas neste aparelho sem conexão: valem sobre a nuvem
      lsSet(STORE + ":recuperacao-nuvem", JSON.stringify(remote));
      await upload(local); return { ok: true };
    }
    if (localHas && !at && raw) lsSet(STORE + ":recuperacao-local", raw); // primeiro acesso deste aparelho: a nuvem vence, o local fica guardado
    if (!at || tms(row.updated_at) > tms(at) || !localHas) save(remote, row.updated_at);
    return { ok: true };
  }
  if (prof && prof.onboarded) { // perfil existe na nuvem mas ainda sem estado: monta a partir das colunas
    const d = fromProfileRow(local || emptyData(), prof); save(d); await upload(d); return { ok: true };
  }
  if (localHas) await upload(local); // conta criada antes da sincronização: sobe o que já existe
  return { ok: true };
};
let cloudFlush = null;
function SyncScreen({ theme, state, onRetry, onSignOut }) {
  return (
    <div className={`rt${theme === "light" ? " light" : ""} flex justify-center sm:p-4`}>
      <style>{CSS}</style>
      <div className="phone glow auth-bg relative flex h-full w-full max-w-md flex-col items-center justify-center gap-4 overflow-hidden p-8 text-center sm:rounded-3xl">
        {state === "error" ? <>
          <h1 className="text-xl font-semibold">Não conseguimos carregar seus dados</h1>
          <p className="text-sm text-zinc-400">Verifique sua conexão e tente novamente. Seus dados continuam salvos na sua conta.</p>
          <Btn className="w-full" onClick={onRetry}>Tentar de novo</Btn>
          <button type="button" className="ob-skip" onClick={onSignOut}>Sair da conta</button>
        </> : <><div className="sync-spin" aria-hidden="true" /><p role="status" className="text-sm text-zinc-400">Sincronizando seus dados...</p></>}
      </div>
    </div>
  );
}

export default function App() {
  const [splash, setSplash] = useState(true);
  const [session, setSession] = useState(undefined); // undefined = verificando a sessão
  const [recovery, setRecovery] = useState(false);
  const [locked, setLocked] = useState(() => !!readLock());
  const [prefs, setPrefsState] = useState(readPrefs);
  const cur = useRef(undefined);
  const [syncSt, setSyncSt] = useState({ id: null, state: "idle" }), [syncTick, setSyncTick] = useState(0);
  const setPrefs = (patch) => setPrefsState((old) => { const next = { ...old, ...patch }; writePrefs(next); return next; });
  // prepara os dados da conta antes de abrir o app (cofre por conta + nome/idade no perfil)
  const activate = (s) => { if (!s || s.needsProfile) return; dataAttach(s.id); seedProfile(s); };
  const enter = (s) => { activate(s); cur.current = s; setSession(s); setLocked(false); };
  useEffect(() => {
    let alive = true;
    const refresh = async () => {
      const s = await authProvider.getSession();
      if (!alive) return;
      const c = cur.current;
      if (!s) { cur.current = null; setSession(null); return; }
      if (c && c.id === s.id && c.needsProfile === s.needsProfile) return;
      activate(s); cur.current = s; setSession(s);
    };
    refresh();
    const off = authProvider.onChange && authProvider.onChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      else if (event === "SIGNED_OUT") { if (cur.current && !cur.current.demo) dataDetach(); cur.current = null; setSession(null); }
      else if (event === "SIGNED_IN" || event === "USER_UPDATED") setTimeout(refresh, 0);
    });
    return () => { alive = false; if (off) off(); };
  }, []);
  const sid = session && session.id, sneeds = session && session.needsProfile;
  useEffect(() => {
    if (!session || sneeds) return undefined;
    if (!cloud.on(session)) { setSyncSt({ id: sid, state: "ready" }); return undefined; }
    let alive = true; setSyncSt({ id: sid, state: "loading" });
    cloudBoot(session).then((r) => { if (alive) setSyncSt({ id: sid, state: r.ok ? "ready" : "error" }); });
    return () => { alive = false; };
  }, [sid, sneeds, syncTick]);
  const signOut = async () => { if (cloudFlush) { try { await Promise.race([cloudFlush(), new Promise((r) => setTimeout(r, 4000))]); } catch (e) { /* segue */ } } await authProvider.signOut(); dataDetach(); cur.current = null; setSession(null); setLocked(false); };
  const deleteAccount = async () => {
    const r = await authProvider.deleteAccount(cur.current);
    if (!r.ok) return r;
    cur.current = null; setSession(null); setLocked(false); setPrefsState(readPrefs());
    return r;
  };
  return (
    <AccountCtx.Provider value={{ account: session || null, signOut, deleteAccount }}>
      {session === undefined ? <div style={{ position: "fixed", inset: 0, background: "#0A0A0A" }} />
        : recovery ? <RecoveryScreen theme={prefs.theme} onDone={async () => { setRecovery(false); const s = await authProvider.getSession(); if (s) enter(s); else setSession(null); }} />
        : !session ? <AuthScreen theme={prefs.theme} onAuthed={enter} />
        : session.needsProfile ? <SocialProfileScreen theme={prefs.theme} session={session} onDone={enter} onCancel={signOut} />
        : locked ? <LockScreen theme={prefs.theme} onUnlock={() => setLocked(false)} />
        : syncSt.id !== session.id || syncSt.state !== "ready" ? <SyncScreen theme={prefs.theme} state={syncSt.id === session.id ? syncSt.state : "loading"} onRetry={() => setSyncTick((n) => n + 1)} onSignOut={signOut} />
        : <AppMain key={session.id} prefs={prefs} setPrefs={setPrefs} />}
      {splash && <Splash onDone={() => setSplash(false)} />}
    </AccountCtx.Provider>
  );
}
