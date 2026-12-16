/**
 * 桌面小组件（独立透明窗口）
 * 与主工作台共享 localStorage 中的同一份日程数据；
 * 主窗口写入 → storage 事件 → 小组件实时刷新，反之亦然。
 */
import { isTauri } from "@tauri-apps/api/core";
import { currentMonitor, getCurrentWindow } from "@tauri-apps/api/window";
import { LogicalPosition } from "@tauri-apps/api/dpi";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";

const STORAGE_KEY = "hamster_planner_v6_state";
const WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

const MOOD_NOTE: Record<string, string> = {
  seed: "团子陪你一起把今天的任务啃完~",
  study: "先专注 25 分钟，再起来伸个懒腰",
  cheer: "今天也元气满满，逐个击破 DDL！",
  sleepy: "别熬太晚，剩下的交给明天的团子",
};

interface Course {
  dow: number;
  title: string;
  start: string;
  end: string;
  room?: string;
}

interface Schedule {
  id: string;
  date: string;
  title: string;
  start: string;
  end: string;
  room?: string;
  type?: string;
  tag?: string;
  done?: boolean;
}

interface Ddl {
  id: string;
  title: string;
  dueDate: string;
  dueTime?: string;
  course?: string;
  done?: boolean;
}

interface TimerItem {
  id: string;
  kind: "countdown" | "countup";
  title: string;
  date: string;
}

interface WidgetState {
  hasInitialized?: boolean;
  theme?: "pink" | "blue";
  selectedDate?: string;
  hamsterMood?: string;
  folders: unknown[];
  files: unknown[];
  timers: TimerItem[];
  lockedCourses: Course[];
  schedules: Schedule[];
  ddls: Ddl[];
  archivedDdls: unknown[];
  messages: Array<{ role: string; text?: string; html?: string }>;
}

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const cardEl = $<HTMLDivElement>("wg-card");
const dateEl = $<HTMLSpanElement>("wg-date");
const kickerEl = $<HTMLDivElement>("wg-kicker");
const titleEl = $<HTMLDivElement>("wg-focus-title");
const subEl = $<HTMLDivElement>("wg-focus-sub");
const badgeEl = $<HTMLSpanElement>("wg-badge");
const listEl = $<HTMLDivElement>("wg-list");
const countEl = $<HTMLSpanElement>("wg-count");
const formEl = $<HTMLFormElement>("wg-form");
const inputEl = $<HTMLInputElement>("wg-input");
const flashEl = $<HTMLDivElement>("wg-flash");
const noteEl = $<HTMLSpanElement>("wg-note-text");
const timersEl = $<HTMLDivElement>("wg-timers");

/* ------------------------------------------------------------------ */
/* 日期 / 时间工具                                                     */
/* ------------------------------------------------------------------ */

const pad = (n: number) => String(n).padStart(2, "0");

function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const todayStr = () => toDateStr(new Date());

function toDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function plusDays(s: string, n: number): string {
  const d = toDate(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

function daysBetween(a: string, b: string): number {
  return Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86400000);
}

function nextWeekday(dow: number): string {
  const diff = (dow - toDate(todayStr()).getDay() + 7) % 7;
  return plusDays(todayStr(), diff);
}

function strToMins(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
}

function minsToStr(mins: number): string {
  const c = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
  return `${pad(Math.floor(c / 60))}:${pad(c % 60)}`;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  );

/* ------------------------------------------------------------------ */
/* 数据读写                                                            */
/* ------------------------------------------------------------------ */

function defaultState(): WidgetState {
  return {
    hasInitialized: false,
    selectedDate: todayStr(),
    hamsterMood: "seed",
    folders: [],
    files: [],
    timers: [],
    lockedCourses: [],
    schedules: [],
    ddls: [],
    archivedDdls: [],
    messages: [
      {
        role: "hamster",
        text: "叽叽~ 我是团子，这条是从桌面小组件记下来的，主工作台里也能看到。",
      },
    ],
  };
}

function readState(): WidgetState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WidgetState>;
    return {
      ...defaultState(),
      ...parsed,
      folders: parsed.folders ?? [],
      files: parsed.files ?? [],
      timers: parsed.timers ?? [],
      lockedCourses: parsed.lockedCourses ?? [],
      schedules: parsed.schedules ?? [],
      ddls: parsed.ddls ?? [],
      archivedDdls: parsed.archivedDdls ?? [],
      messages: parsed.messages ?? [],
    };
  } catch {
    return null;
  }
}

function currentState(): WidgetState {
  return readState() ?? defaultState();
}

function writeState(state: WidgetState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* localStorage 不可用时静默失败 */
  }
}

/* ------------------------------------------------------------------ */
/* 渲染                                                                */
/* ------------------------------------------------------------------ */

function dueTimestamp(d: Ddl): number {
  return toDate(d.dueDate).getTime() + strToMins(d.dueTime || "23:59") * 60000;
}

function setBadge(text: string, tone: "calm" | "soon" | "urgent"): void {
  badgeEl.textContent = text;
  badgeEl.className = `wg-badge is-${tone}`;
}

function render(): void {
  const state = currentState();
  const now = new Date();
  const today = todayStr();

  dateEl.textContent = `${now.getMonth() + 1}月${now.getDate()}日 ${WEEK[now.getDay()]}`;
  cardEl.dataset.mood = state.hamsterMood || "seed";
  document.body.dataset.theme = state.theme === "blue" ? "blue" : "pink";
  noteEl.textContent = MOOD_NOTE[cardEl.dataset.mood] || MOOD_NOTE.seed;

  const activeDdls = state.ddls
    .filter((d) => !d.done)
    .sort((a, b) => dueTimestamp(a) - dueTimestamp(b));
  const upcoming = activeDdls.filter((d) => d.dueDate >= today);
  const overdue = activeDdls.filter((d) => d.dueDate < today);
  const focusDdl = upcoming[0] ?? overdue[0];

  const countdowns = state.timers
    .filter((t) => t.kind === "countdown" && t.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const focusTimer = countdowns[0];

  if (focusDdl) {
    const left = daysBetween(today, focusDdl.dueDate);
    kickerEl.textContent = "最紧迫的 DDL";
    titleEl.textContent = focusDdl.title;
    subEl.textContent = `${focusDdl.course || "未分类"} · ${focusDdl.dueDate.slice(5)} ${focusDdl.dueTime || "23:59"} 截止`;
    if (left < 0) setBadge(`逾期 ${Math.abs(left)} 天`, "urgent");
    else if (left === 0) setBadge("今天到期", "urgent");
    else if (left <= 2) setBadge(`剩 ${left} 天`, "urgent");
    else if (left <= 7) setBadge(`剩 ${left} 天`, "soon");
    else setBadge(`剩 ${left} 天`, "calm");
  } else if (focusTimer) {
    const left = daysBetween(today, focusTimer.date);
    kickerEl.textContent = "最近倒计时";
    titleEl.textContent = focusTimer.title;
    subEl.textContent = `目标日 ${focusTimer.date} · 双击卡片打开工作台`;
    setBadge(left === 0 ? "就是今天" : `还有 ${left} 天`, left <= 2 ? "urgent" : "soon");
  } else {
    kickerEl.textContent = "最近关注";
    titleEl.textContent = "今天没有紧迫的 DDL";
    subEl.textContent = "下方随手记一条，团子帮你收进工作台";
    setBadge("轻松", "calm");
  }

  // 按日倒计时 / 正计时：最多两颗，优先「最近倒计时」+「正在进行的天数」
  const countdownChips = state.timers
    .filter((t) => t.kind === "countdown")
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => {
      const left = daysBetween(today, t.date);
      return {
        kind: "倒" as const,
        title: t.title,
        num: left > 0 ? `${left} 天` : left === 0 ? "今天" : `过 ${Math.abs(left)} 天`,
        tip: `目标日 ${t.date}`,
      };
    });
  const countupChips = state.timers
    .filter((t) => t.kind === "countup")
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => ({
      kind: "正" as const,
      title: t.title,
      num: `第 ${Math.max(1, daysBetween(t.date, today) + 1)} 天`,
      tip: `始于 ${t.date}`,
    }));

  const timerChips = countupChips.length
    ? [...countdownChips.slice(0, 1), ...countupChips.slice(0, 1)]
    : countdownChips.slice(0, 2);

  timersEl.innerHTML = timerChips
    .map(
      (t) => `
      <div class="wg-timer ${t.kind === "正" ? "is-up" : ""}" title="${escapeHtml(`${t.title} · ${t.tip}`)}">
        <span class="wg-timer-kind">${t.kind}</span>
        <span class="wg-timer-title">${escapeHtml(t.title)}</span>
        <span class="wg-timer-num">${escapeHtml(t.num)}</span>
      </div>`,
    )
    .join("");

  // 今日课表 + 今日日程，按开始时间排序
  const todayItems = [
    ...state.lockedCourses
      .filter((c) => c.dow === now.getDay())
      .map((c) => ({
        start: c.start,
        time: `${c.start}-${c.end}`,
        title: c.title,
        tag: "课表",
        isDdl: false,
      })),
    ...state.schedules
      .filter((s) => s.date === today && !s.done)
      .map((s) => ({
        start: s.start,
        time: `${s.start}-${s.end}`,
        title: s.title,
        tag: s.type === "goal" ? "计划" : "日程",
        isDdl: false,
      })),
  ].sort((a, b) => strToMins(a.start) - strToMins(b.start));

  const ddlItems = upcoming
    .filter((d) => d.dueDate !== today)
    .slice(0, 2)
    .map((d) => ({
      time: `${d.dueDate.slice(5)} ${d.dueTime || ""}`.trim(),
      title: d.title,
      tag: "DDL",
      isDdl: true,
    }));

  const rows = [...todayItems.slice(0, 3), ...ddlItems].slice(0, 5);

  countEl.textContent = `${todayItems.length + upcoming.length} 项`;

  listEl.classList.toggle("is-empty", rows.length === 0);

  if (rows.length === 0) {
    listEl.innerHTML = `<div class="wg-empty"><b>今天还没有安排</b><span>输入一句话，比如「明天下午3点去图书馆」</span></div>`;
  } else {
    listEl.innerHTML = rows
      .map(
        (r) => `
        <div class="wg-row${r.isDdl ? " is-ddl" : ""}" role="button" title="${escapeHtml(r.title)}">
          <span class="wg-row-time">${escapeHtml(r.time)}</span>
          <span class="wg-row-title">${escapeHtml(r.title)}</span>
          <span class="wg-tag">${escapeHtml(r.tag)}</span>
        </div>`,
      )
      .join("");
  }
}

/* ------------------------------------------------------------------ */
/* 快捷写入                                                            */
/* ------------------------------------------------------------------ */

function resolveMonthDay(month: number, day: number, year?: number): string | null {
  if (!(month >= 1 && month <= 12) || !(day >= 1 && day <= 31)) return null;
  const y = year ?? new Date().getFullYear();
  let dt = new Date(y, month - 1, day);
  if (dt.getMonth() !== month - 1 || dt.getDate() !== day) return null;
  // 没写年份且日期已经过去：顺延到明年
  if (!year && toDateStr(dt) < todayStr()) dt = new Date(y + 1, month - 1, day);
  return toDateStr(dt);
}

function resolveDayOnly(day: number): string | null {
  if (!(day >= 1 && day <= 31)) return null;
  const t = new Date();
  let dt = new Date(t.getFullYear(), t.getMonth(), day);
  if (dt.getMonth() !== t.getMonth() || dt.getDate() !== day) {
    dt = new Date(t.getFullYear(), t.getMonth() + 1, day);
  }
  if (dt.getDate() !== day) return null;
  if (toDateStr(dt) < todayStr()) dt = new Date(t.getFullYear(), t.getMonth() + 1, day);
  if (dt.getDate() !== day) return null;
  return toDateStr(dt);
}

function parseDate(text: string): string {
  const today = todayStr();

  // 明确日期优先：「12月21日」「2027-01-05」「12/21」「21号」
  let m = text.match(/(\d{4})\s*[-\/年]\s*(\d{1,2})\s*[-\/月]\s*(\d{1,2})\s*[日号]?/);
  if (m) {
    const d = resolveMonthDay(Number(m[2]), Number(m[3]), Number(m[1]));
    if (d) return d;
  }
  m = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/);
  if (m) {
    const d = resolveMonthDay(Number(m[1]), Number(m[2]));
    if (d) return d;
  }
  m = text.match(/(\d{1,2})\s*[\/\-]\s*(\d{1,2})(?!\d)(?!\s*[点时:：])/);
  if (m) {
    const d = resolveMonthDay(Number(m[1]), Number(m[2]));
    if (d) return d;
  }
  m = text.match(/(?:^|[^\d])(\d{1,2})\s*号(?![0-9])(?![楼线街院门房库馆车机桌位人])/);
  if (m) {
    const d = resolveDayOnly(Number(m[1]));
    if (d) return d;
  }

  if (/后天/.test(text)) return plusDays(today, 2);
  if (/明天|明日/.test(text)) return plusDays(today, 1);
  if (/今天|今日|今晚/.test(text)) return today;

  const week = text.match(/周([一二三四五六日天])/);
  if (week) {
    const map: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 0, 天: 0 };
    const dow = map[week[1]];
    if (dow !== undefined) return nextWeekday(dow);
  }

  return today;
}

function parseSlot(text: string): { start: string; end: string } | null {
  const pm = /下午|晚上|今晚|傍晚/.test(text);
  const range = text.match(
    /(\d{1,2})(?:[:：点](\d{1,2}|半)?)?\s*(?:到|至|-|~)\s*(\d{1,2})(?:[:：点](\d{1,2}|半)?)?/,
  );
  if (range) {
    let h1 = Number(range[1]);
    let h2 = Number(range[3]);
    const m1 = range[2] === "半" ? 30 : Number(range[2] || 0);
    const m2 = range[4] === "半" ? 30 : Number(range[4] || 0);
    if (pm) {
      if (h1 < 12) h1 += 12;
      if (h2 < 12) h2 += 12;
    }
    if (h2 < h1) h2 += 12;
    return { start: minsToStr(h1 * 60 + m1), end: minsToStr(h2 * 60 + m2) };
  }

  const single = text.match(/(\d{1,2})[:：点](\d{1,2}|半)?/);
  if (single) {
    let h = Number(single[1]);
    const m = single[2] === "半" ? 30 : Number(single[2] || 0);
    if (pm && h < 12) h += 12;
    const start = h * 60 + m;
    return { start: minsToStr(start), end: minsToStr(start + 60) };
  }

  return null;
}

function nextFreeSlot(state: WidgetState, date: string): { start: string; end: string } {
  const duration = 45;
  const busy: Array<[number, number]> = [];
  const dow = toDate(date).getDay();
  state.lockedCourses.filter((c) => c.dow === dow).forEach((c) => busy.push([strToMins(c.start), strToMins(c.end)]));
  state.schedules.filter((s) => s.date === date).forEach((s) => busy.push([strToMins(s.start), strToMins(s.end)]));
  busy.sort((a, b) => a[0] - b[0]);

  const now = new Date();
  const floor = date === todayStr() ? now.getHours() * 60 + now.getMinutes() + 20 : 9 * 60;
  let cursor = Math.max(9 * 60, Math.round(floor / 15) * 15);

  for (const [bs, be] of busy) {
    if (cursor + duration <= bs) break;
    if (be > cursor) cursor = be;
  }
  if (cursor + duration > 23 * 60) cursor = 21 * 60;
  return { start: minsToStr(cursor), end: minsToStr(cursor + duration) };
}

function cleanTitle(text: string): string {
  return text
    .replace(/(\d{4})\s*[-\/年]\s*(\d{1,2})\s*[-\/月]\s*(\d{1,2})\s*[日号]?/g, "")
    .replace(/\d{1,2}\s*月\s*\d{1,2}\s*[日号]?/g, "")
    .replace(/\d{1,2}\s*[\/\-]\s*\d{1,2}(?!\d)(?!\s*[点时:：])/g, "")
    .replace(/(^|[^\d])\d{1,2}\s*号(?![0-9])(?![楼线街院门房库馆车机桌位人])/g, "$1 ")
    .replace(/(今天|今日|明天|明日|后天|周[一二三四五六日天])/g, "")
    .replace(/(上午|下午|晚上|今晚|傍晚|中午)/g, "")
    .replace(/\d{1,2}[:：点]\d{0,2}(半)?/g, "")
    .replace(/(到|至|-|~)/g, "")
    .replace(/(截止|之前交|前交|前完成|提交|要交|ddl|DDL)/g, "")
    .replace(/^\s*(去|在|和|跟|交|要交|提交)/, "")
    .replace(/^[\s，,、。.;；:：]+|[\s，,、。.;；:：]+$/g, "")
    .trim();
}

function addQuick(raw: string): void {
  const text = raw.trim();
  if (!text) return;

  const state = currentState();
  const date = parseDate(text);
  const isDdl = /(截止|ddl|DDL|前交|前完成|提交|要交|交.{0,8}(作业|报告|论文|材料|实验|PPT|ppt))/.test(text);
  const title = cleanTitle(text) || text;
  let summary = "";

  if (isDdl) {
    const time = parseSlot(text)?.start ?? "21:00";
    state.ddls.unshift({
      id: `d_${Date.now()}`,
      title,
      dueDate: date,
      dueTime: time,
      course: "小组件速记",
      done: false,
    });
    summary = `DDL「${title}」${date.slice(5)} ${time}`;
  } else {
    const slot = parseSlot(text) ?? nextFreeSlot(state, date);
    state.schedules.push({
      id: `s_${Date.now()}`,
      date,
      title,
      start: slot.start,
      end: slot.end,
      room: "",
      type: "normal",
      done: false,
    });
    summary = `日程「${title}」${date.slice(5)} ${slot.start}-${slot.end}`;
  }

  state.messages = [
    ...state.messages.slice(-48),
    { role: "user", text },
    {
      role: "hamster",
      text: `已从桌面小组件记下 ${summary}，主工作台里可以继续调整~`,
    },
  ];
  state.selectedDate = date;

  writeState(state);
  render();
  flash(`已写入 · ${date.slice(5)}`);
  inputEl.value = "";
}

let flashTimer = 0;
function flash(message: string): void {
  flashEl.textContent = message;
  flashEl.classList.add("is-on");
  window.clearTimeout(flashTimer);
  flashTimer = window.setTimeout(() => flashEl.classList.remove("is-on"), 1800);
}

/* ------------------------------------------------------------------ */
/* 桌面窗口行为                                                        */
/* ------------------------------------------------------------------ */

async function openMain(): Promise<void> {
  if (!isTauri()) return;
  try {
    const main = await WebviewWindow.getByLabel("main");
    if (!main) return;
    await main.show();
    await main.unminimize().catch(() => undefined);
    await main.setFocus();
  } catch {
    /* 忽略 */
  }
}

async function hideWidget(): Promise<void> {
  if (!isTauri()) return;
  try {
    await getCurrentWindow().hide();
  } catch {
    /* 忽略 */
  }
}

/** 首次显示时贴到当前屏幕右下角（macOS Dock 上方） */
async function pinToBottomRight(): Promise<void> {
  if (!isTauri()) return;
  try {
    const win = getCurrentWindow();
    const monitor = await currentMonitor();
    if (!monitor) return;

    const scale = monitor.scaleFactor || (await win.scaleFactor()) || 1;
    const size = await win.outerSize();
    const width = size.width / scale;
    const height = size.height / scale;
    const areaWidth = monitor.size.width / scale;
    const areaHeight = monitor.size.height / scale;

    const x = monitor.position.x / scale + areaWidth - width - 20;
    const y = monitor.position.y / scale + areaHeight - height - 96;
    await win.setPosition(new LogicalPosition(Math.round(x), Math.round(y)));
  } catch {
    /* 忽略定位失败 */
  }
}

/* ------------------------------------------------------------------ */
/* 事件绑定                                                            */
/* ------------------------------------------------------------------ */

formEl.addEventListener("submit", (ev) => {
  ev.preventDefault();
  addQuick(inputEl.value);
});

document.getElementById("wg-hide")?.addEventListener("click", () => void hideWidget());
document.getElementById("wg-work")?.addEventListener("click", () => void openMain());

cardEl.addEventListener("dblclick", (ev) => {
  const target = ev.target as HTMLElement;
  if (target.closest("button, input, form")) return;
  void openMain();
});

listEl.addEventListener("click", (ev) => {
  const row = (ev.target as HTMLElement).closest(".wg-row");
  if (row) void openMain();
});

window.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") void hideWidget();
});

window.addEventListener("storage", (ev) => {
  if (ev.key === STORAGE_KEY) render();
});

window.addEventListener("focus", render);

// 跨过零点 / 长时间挂机时保持天数准确
window.setInterval(render, 60_000);

// 初始化
render();
void pinToBottomRight();
