'use strict';
/**
 * PowerShell 运行器（重构后）
 *
 * 设计要点
 * --------
 * 1. 脚本以独立 .ps1 文件存放（helpers/ps/*.ps1），用 `-File` 执行。
 *    JS 侧**完全不拼接脚本文本**，因此模板字符串吃掉反斜杠这一整类 bug
 *    （如 `'\.\.'` 变成 `'..'`、正则 `sheet\d+` 变成 `sheetd+`）从根上消失。
 *
 * 2. 参数通过环境变量 DI_PARAMS 传递，内容是 base64(JSON)。
 *    用户输入（文件路径、进程名、窗口标题等）永远不会进入脚本文本，
 *    既避免注入，也避免引号 / 反斜杠转义地狱。
 *
 * 3. 打包后脚本在 app.asar 内，外部进程读不到，所以统一走
 *    resolveExternalScript() 解包到真实目录再执行。
 *
 * 兼容性
 * ------
 * 保留 runPsEncoded()（执行一段内联脚本文本），供尚未迁移的调用点使用；
 * 新代码一律用 runPsScript()。
 */
const path = require('path');
const { spawn, execFile } = require('child_process');

let _deps = null;

/** 由 main.js 注入依赖，避免与 main.js 形成循环 require */
function init({ appDir, resolveExternalScript }) {
  _deps = { appDir, resolveExternalScript };
}

function psDir() {
  if (!_deps) throw new Error('[ps] 未初始化，请先调用 init()');
  return path.join(_deps.appDir, 'helpers', 'ps');
}

/**
 * 脚本真实磁盘路径的解析结果缓存。
 *
 * resolveExternalScript() 需要读 asar、比对内容、必要时写盘，属于同步 I/O。
 * 旧版 runPsEncoded() 完全没有这部分开销；为避免高频工具（进程列表、窗口列表等）
 * 每次调用都付一次磁盘代价，这里按脚本名缓存解析结果。
 * 仅缓存"成功解析"的路径；失败不缓存，以便运行期修复后能重新解析。
 */
const _resolvedCache = new Map();

/** 清空缓存（仅在需要强制重新解包时使用，例如脚本热更新） */
function clearScriptCache() {
  _resolvedCache.clear();
}

/** 定位脚本真实磁盘路径（打包后解包到 runtime/helpers） */
function resolveScriptPath(name) {
  if (!_deps) throw new Error('[ps] 未初始化，请先调用 init()');
  const cached = _resolvedCache.get(name);
  if (cached) return cached;
  const abs = path.join(psDir(), name + '.ps1');
  const real = _deps.resolveExternalScript(abs);
  if (real) _resolvedCache.set(name, real);
  return real;
}

function buildParamsEnv(params) {
  const env = Object.assign({}, process.env);
  if (params && typeof params === 'object' && Object.keys(params).length) {
    env.DI_PARAMS = Buffer.from(JSON.stringify(params), 'utf8').toString('base64');
  } else {
    delete env.DI_PARAMS;
  }
  return env;
}

/**
 * 执行独立 .ps1 脚本并等待输出。
 * @param {string} name    helpers/ps/ 下的脚本名（不含扩展名）
 * @param {object} params  传给脚本的参数对象
 * @param {number} timeoutMs
 * @returns {Promise<{ok:boolean, stdout:string, error?:string}>}
 */
function runPsScript(name, params = {}, timeoutMs = 8000, maxBuffer = 2 * 1024 * 1024) {
  return new Promise((resolve) => {
    let scriptPath = null;
    try {
      scriptPath = resolveScriptPath(name);
    } catch (e) {
      return resolve({ ok: false, stdout: '', error: String(e && e.message ? e.message : e) });
    }
    if (!scriptPath) {
      return resolve({ ok: false, stdout: '', error: '脚本不存在: ' + name });
    }
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', scriptPath],
      { timeout: timeoutMs, windowsHide: true, maxBuffer, env: buildParamsEnv(params) },
      (err, stdout) => {
        if (err) {
          return resolve({ ok: false, stdout: String(stdout || '').trim(), error: err.message });
        }
        resolve({ ok: true, stdout: String(stdout || '').trim() });
      }
    );
  });
}

/**
 * 异步触发脚本，不等待结果（用于朗读等"发射后不管"的场景）。
 * @returns {{ok:boolean, proc?:ChildProcess}}
 */
function spawnPsScript(name, params = {}) {
  try {
    const scriptPath = resolveScriptPath(name);
    if (!scriptPath) return { ok: false };
    const proc = spawn(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', scriptPath],
      { stdio: 'ignore', windowsHide: true, env: buildParamsEnv(params) }
    );
    return { ok: true, proc };
  } catch {
    return { ok: false };
  }
}

/**
 * 旧接口：执行一段内联脚本文本。
 * 仅供尚未迁移的调用点使用；新代码请用 runPsScript()。
 */
function runPsEncoded(scriptText, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const encoded = Buffer.from(scriptText, 'utf16le').toString('base64');
    execFile(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded],
      { timeout: timeoutMs, windowsHide: true, maxBuffer: 2 * 1024 * 1024 },
      (err, stdout) => {
        if (err) return resolve({ ok: false, stdout: String(stdout || '').trim(), error: err.message });
        resolve({ ok: true, stdout: String(stdout || '').trim() });
      }
    );
  });
}

module.exports = {
  init,
  runPsScript,
  spawnPsScript,
  runPsEncoded,
  resolveScriptPath,
  clearScriptCache,
  psDir,
};
