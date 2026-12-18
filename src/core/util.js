'use strict';
/**
 * 通用纯工具函数。
 *
 * 从 main.js 外提，行为与原实现逐字节一致（由 qa/gen-util.js 自动抓取生成）。
 * 这些函数不依赖任何业务状态，可被 main / 其它模块安全引用。
 */

const fs = require('fs');
const path = require('path');

function isDirWritable(dir) {
  try {
    const probe = path.join(dir, `.write-probe-${process.pid}`);
    fs.writeFileSync(probe, '');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

// 数据目录解析顺序（便携优先）：
//   1. exe 同级目录 —— 数据跟着软件走，卸载/重装都不丢；
//   2. 文档\桌面灵动岛 —— 安装目录不可写（如 C:\Program Files）时的可写兜底，用户可见、易找；
//   3. AppData\Roaming —— 最后兜底（隐藏目录，用户找不到）。
// 注意：以前第 2 步缺失，装到 Program Files 时会**静默**落到 AppData，
// 用户在设置里看到路径"被改了"却不知道原因，这里返回 source 供界面明确提示。

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getIsoWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function normalizeStr(s) {
  return String(s || '').toLowerCase().replace(/[\s\-_()（）【】[\]·.,，。'"!！?？]/g, '');
}

function mergeById(primaryList, secondaryList) {
  const map = new Map();
  (Array.isArray(secondaryList) ? secondaryList : []).forEach((it) => {
    if (it && it.id) map.set(it.id, it);
  });
  (Array.isArray(primaryList) ? primaryList : []).forEach((it) => {
    if (it && it.id) map.set(it.id, it);
  });
  return Array.from(map.values()).sort((a, b) => {
    const ta = new Date(a.updatedAt || a.createdAt || 0).getTime();
    const tb = new Date(b.updatedAt || b.createdAt || 0).getTime();
    return tb - ta;
  });
}

function cleanMarkdownText(str) {
  return String(str || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s*(?:>\s*)+/, '')
    .replace(/^\s*[-*+]\s*\[[ xX]\]\s*/, '')
    .replace(/\*\*|__|~~|`/g, '')
    .replace(/^[\s\-*•·\d.、)\]|]+/, '')
    .replace(/\|+$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === ',' && !inQ) {
      out.push(cur.trim()); cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}
module.exports = {
  isDirWritable,
  ensureDir,
  getLocalDateKey,
  getIsoWeekKey,
  normalizeStr,
  mergeById,
  cleanMarkdownText,
  parseCsvLine,
};
