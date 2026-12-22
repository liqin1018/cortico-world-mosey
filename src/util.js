/** 小工具：时间、格式化、URL 白名单、人类化等待。 */

import { execFile, execFileSync, spawn } from 'node:child_process';

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function rand(min, max) {
  return Math.floor(min + Math.random() * (max - min));
}

/** 人类化停顿：动作之间不要像机器一样等固定值。 */
export async function humanPause(minMs = 900, maxMs = 2600) {
  await sleep(rand(minMs, maxMs));
}

export function dayKey(date = new Date(), timeZone = 'Asia/Shanghai') {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/** ISO 周：2026-W44。用于周额度。 */
export function weekKey(date = new Date(), timeZone = 'Asia/Shanghai') {
  const day = dayKey(date, timeZone);
  const d = new Date(day + 'T00:00:00Z');
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function nowIso(timeZone = 'Asia/Shanghai', date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value ?? '00';
  const asUtc = Date.UTC(
    Number(get('year')),
    Number(get('month')) - 1,
    Number(get('day')),
    Number(get('hour')),
    Number(get('minute')),
    Number(get('second')),
  );
  const offsetMin = Math.round((asUtc - date.getTime()) / 60000);
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  const offset = `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}${offset}`;
}

export function hourOf(date, timeZone) {
  try {
    return Number(
      new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hour12: false }).format(date),
    );
  } catch {
    return date.getHours();
  }
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s >= 3600) return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 把 "12:34" / "1:02:03" 这种时长文本转回秒数；读不出来返回 0。 */
export function clockToSec(text) {
  const raw = String(text ?? '').trim();
  if (!raw) return 0;
  const parts = raw.split(':').map((x) => Number(x));
  if (!parts.length || parts.some((x) => !Number.isFinite(x) || x < 0)) return 0;
  if (parts.length === 3) return Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]);
  if (parts.length === 2) return Math.round(parts[0] * 60 + parts[1]);
  if (parts.length === 1) return Math.round(parts[0]);
  return 0;
}

/**
 * 看视频时到底带几句字幕。
 *
 * 主人设的 `base` 是「**20 分钟**的片子该带多少句」这个基准（默认 48）。
 * 比 20 分钟短的按比例加密——短片信息密度更高，48 句对 10 分钟的片子太稀
 * （2026-11-13 网友反馈：长片 48 够用，短的应该抽密点）。
 * 上限 72 句：再多 token 涨得比信息快。
 */
export function subtitleBudget(base, durSec, { ceiling = 72, pivot = 20 * 60 } = {}) {
  const b = Math.max(0, Math.round(Number(base) || 0));
  if (!b) return 0;
  const d = Number(durSec) || 0;
  if (!d) return b;
  const scaled = Math.round((b * pivot) / Math.max(60, d));
  // 只往上加，不往下降：主人设 48 就是「至少 48」
  return Math.min(ceiling, Math.max(b, scaled));
}

/** 先挑未看作品，不足再补最久没看的，按作者和作品去重。 */
export function selectFeed(items, limit, platform, store) {
  const viewed = new Map((store?.data?.viewed ?? [])
    .filter((v) => v.platform === platform)
    .map((v) => [String(v.id), Date.parse(v.at) || 1]));
  const watchedAt = (item) => store?.seenAt?.(`${platform}:open:${item.id}`) || viewed.get(String(item.id)) || 0;
  const authors = new Set();
  const ids = new Set();
  const result = [];
  items.sort((a, b) => watchedAt(a) - watchedAt(b) || b._score - a._score);
  for (const item of items) {
    if (result.length >= limit) break;
    if (ids.has(item.id) || (item.author && authors.has(item.author))) continue;
    ids.add(item.id);
    authors.add(item.author);
    result.push(watchedAt(item) ? { ...item, watched: true } : item);
  }
  return result;
}

export function formatCount(n) {
  const v = Number(n) || 0;
  if (v >= 100000000) return `${(v / 100000000).toFixed(1)}亿`;
  if (v >= 10000) return `${(v / 10000).toFixed(1)}万`;
  return String(v);
}

export function stripTags(s) {
  return String(s ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncate(s, n) {
  const text = String(s ?? '').replace(/\s+/g, ' ').trim();
  const chars = [...text];
  return chars.length <= n ? text : chars.slice(0, Math.max(0, n - 1)).join('') + '…';
}


/**
 * 在主人自己的默认浏览器里打开链接（不是桌宠的后台浏览器）。
 * 只接受 http/https，不接受带账号密码的 URL。
 */
export function openInBrowser(raw) {
  let u;
  try {
    u = new URL(String(raw ?? '').trim());
  } catch {
    return { ok: false, error: '链接格式不对。' };
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    return { ok: false, error: '只打开 http/https 链接。' };
  }
  if (u.username || u.password) return { ok: false, error: '链接里不要带账号密码。' };
  const url = u.href;
  const [cmd, args] =
    process.platform === 'win32'
      ? ['rundll32', ['url.dll,FileProtocolHandler', url]]
      : process.platform === 'darwin'
        ? ['open', [url]]
        : ['xdg-open', [url]];
  try {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', () => {});
    child.unref();
  } catch (error) {
    return { ok: false, error: `打不开浏览器：${error?.message ?? error}` };
  }
  return { ok: true, url };
}

/**
 * PowerShell 的 stdout 走的是控制台代码页（中文机器上是 GBK），
 * Node 按 UTF-8 解就把 `E:\视频` 读成 `E:\��Ƶ`——面板上那串乱码就是这么来的，
 * 而且还会被当成目录名 mkdir 出来一个乱码文件夹。
 * 所以跨进程只传 base64（纯 ASCII），Node 这边再按 UTF-16 还原，绕开代码页。
 */
function psEncode(text) {
  return Buffer.from(String(text ?? ''), 'utf16le').toString('base64');
}

function psDecode(b64) {
  const raw = String(b64 ?? '').trim();
  if (!raw) return '';
  try {
    return Buffer.from(raw, 'base64').toString('utf16le');
  } catch {
    return '';
  }
}

/** 路径里带 U+FFFD（= 解码失败留下的替换符）基本就是被代码页坑过的乱码。 */
export function looksBrokenPath(value) {
  return /[\uFFFD]/.test(String(value ?? ''));
}

/**
 * 把「被 GBK→UTF-8 错解」的路径还原成盘上真实存在的那个目录。
 * 做法：拿同级目录名做一次 GBK 字节 → UTF-8 解码，跟坏字符串比对，唯一命中才算数。
 * 只在真的坏了的时候调一次，找不到就返回空串（调用方退回默认目录）。
 */
export function repairMojibakePath(bad) {
  const broken = String(bad ?? '').trim();
  if (process.platform !== 'win32' || !looksBrokenPath(broken)) return '';
  const script = [
    `$bad = [Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('${psEncode(broken)}'))`,
    '$root = [IO.Path]::GetPathRoot($bad)',
    'if (-not $root) { exit }',
    '$rest = $bad.Substring($root.Length)',
    '$hit = @()',
    `try { foreach ($d in [IO.Directory]::GetDirectories($root)) { $n = [IO.Path]::GetFileName($d); $m = [Text.Encoding]::UTF8.GetString([Text.Encoding]::GetEncoding(936).GetBytes($n)); if ($m -eq $rest) { $hit += $d } } } catch {}`,
    "if ($hit.Count -eq 1) { [Console]::Out.Write([Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($hit[0]))) }",
  ].join('; ');
  try {
    const out = execFileSync('powershell.exe', ['-NoProfile', '-Command', script], {
      timeout: 6000,
      windowsHide: true,
      encoding: 'utf8',
    });
    const fixed = psDecode(out);
    return fixed && !looksBrokenPath(fixed) ? fixed : '';
  } catch {
    return '';
  }
}

/**
 * 弹系统的「选择文件夹」窗口，返回选中的绝对路径；取消或非 Windows 返回空串。
 * 面板只能拿到字符串路径，弹窗只能在 Node 这边开，所以走 PowerShell 的 FolderBrowserDialog。
 */
export function pickFolder(description = '选择文件夹') {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve('');
    const safe = String(description).replace(/'/g, "''");
    const script = [
      'Add-Type -AssemblyName System.Windows.Forms',
      '$d = New-Object System.Windows.Forms.FolderBrowserDialog',
      `$d.Description = '${safe}'`,
      '$d.ShowNewFolderButton = $true',
      'if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write([Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($d.SelectedPath))) }',
    ].join('; ');
    try {
      execFile(
        'powershell.exe',
        ['-NoProfile', '-STA', '-Command', script],
        { timeout: 300000, windowsHide: true, encoding: 'utf8' },
        (error, stdout) => resolve(error ? '' : psDecode(stdout)),
      );
    } catch {
      resolve('');
    }
  });
}

/**
 * 在资源管理器里打开一个目录（不做递归、不动文件）。
 * 以前直接 spawn explorer.exe：路径里带中文/特殊字符时它常常一声不吭地什么都不做，
 * 用 Windows shell 打开并核对目标窗口；路径用 base64 传。
 */
export async function openFolder(dir) {
  const target = String(dir ?? '').trim();
  if (!target) return { ok: false, error: '没有目录。' };
  if (process.platform === 'win32') {
    const script = `
$ErrorActionPreference = 'Stop'
$dir = [Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('${psEncode(target)}'))
if (!(Test-Path -LiteralPath $dir -PathType Container)) { exit 1 }
$dir = (Get-Item -LiteralPath $dir).FullName
Add-Type -Name ExplorerWindow -Namespace Stroll -MemberDefinition '
  [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool IsWindowVisible(System.IntPtr hwnd);
  [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool IsIconic(System.IntPtr hwnd);
  [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool ShowWindowAsync(System.IntPtr hwnd, int mode);
  [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool SetForegroundWindow(System.IntPtr hwnd);
  [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool BringWindowToTop(System.IntPtr hwnd);
  [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool SetWindowPos(System.IntPtr hwnd, System.IntPtr after, int x, int y, int cx, int cy, uint flags);
  [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern System.IntPtr GetForegroundWindow();
  [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr hwnd, out uint processId);
  [System.Runtime.InteropServices.DllImport("user32.dll")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool attach);'
$shell = New-Object -ComObject Shell.Application
function Find-TargetWindow {
  foreach ($window in $shell.Windows()) {
    try { $path = $window.Document.Folder.Self.Path; $hwnd = [IntPtr][long]$window.HWND } catch { continue }
    if (!$path -or $path.TrimEnd([char]92) -ne $dir.TrimEnd([char]92) -or $hwnd -eq [IntPtr]::Zero) { continue }
    if (![Stroll.ExplorerWindow]::IsWindowVisible($hwnd)) { continue }
    if ([Stroll.ExplorerWindow]::IsIconic($hwnd)) {
      [void][Stroll.ExplorerWindow]::ShowWindowAsync($hwnd, 9)
      Start-Sleep -Milliseconds 120
    }
    return $hwnd
  }
  return [IntPtr]::Zero
}
$target = Find-TargetWindow
if ($target -eq [IntPtr]::Zero) {
  $arg = '/n,"' + $dir + '"'
  $explorer = Join-Path $env:SystemRoot 'explorer.exe'
  Start-Process -FilePath $explorer -ArgumentList $arg -ErrorAction Stop | Out-Null
  for ($attempt = 0; $attempt -lt 20; $attempt++) {
    Start-Sleep -Milliseconds 150
    $target = Find-TargetWindow
    if ($target -ne [IntPtr]::Zero) { break }
  }
}
if ($target -eq [IntPtr]::Zero) { 'unconfirmed'; exit }
$foreground = [Stroll.ExplorerWindow]::GetForegroundWindow()
if ($foreground -ne $target) {
  $foregroundPid = 0
  $targetPid = 0
  $foregroundThread = [Stroll.ExplorerWindow]::GetWindowThreadProcessId($foreground, [ref]$foregroundPid)
  $targetThread = [Stroll.ExplorerWindow]::GetWindowThreadProcessId($target, [ref]$targetPid)
  if ($foregroundThread -ne 0 -and $targetThread -ne 0 -and $foregroundThread -ne $targetThread) {
    [void][Stroll.ExplorerWindow]::AttachThreadInput($foregroundThread, $targetThread, $true)
    [void][Stroll.ExplorerWindow]::BringWindowToTop($target)
    [void][Stroll.ExplorerWindow]::SetForegroundWindow($target)
    [void][Stroll.ExplorerWindow]::AttachThreadInput($foregroundThread, $targetThread, $false)
  } else {
    [void][Stroll.ExplorerWindow]::BringWindowToTop($target)
    [void][Stroll.ExplorerWindow]::SetForegroundWindow($target)
  }
}
Start-Sleep -Milliseconds 150
if ([Stroll.ExplorerWindow]::GetForegroundWindow() -eq $target -and [Stroll.ExplorerWindow]::IsWindowVisible($target)) { 'foreground'; exit }
$flags = 0x0001 -bor 0x0002 -bor 0x0040
$raised = [Stroll.ExplorerWindow]::SetWindowPos($target, [IntPtr](-1), 0, 0, 0, 0, $flags)
if ($raised) {
  Start-Sleep -Milliseconds 80
  $raised = [Stroll.ExplorerWindow]::SetWindowPos($target, [IntPtr](-2), 0, 0, 0, 0, $flags)
}
Start-Sleep -Milliseconds 120
if ([Stroll.ExplorerWindow]::GetForegroundWindow() -eq $target) { 'foreground' } elseif ($raised) { 'raised' } else { 'background' }`;
    return new Promise((resolve) => {
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-STA', '-Command', script], { timeout: 8000, windowsHide: true }, (error, stdout) => {
        const windowState = stdout.trim();
        resolve(!error && ['foreground', 'raised', 'background'].includes(windowState)
          ? { ok: true, dir: target, windowState }
          : { ok: false, error: '没能确认资源管理器已显示这个目录。请复制上方路径，粘贴到资源管理器地址栏。' });
      });
    });
  }
  const [cmd, args] = process.platform === 'darwin' ? ['open', [target]] : ['xdg-open', [target]];
  try {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', () => {});
    child.unref();
  } catch (error) {
    return { ok: false, error: String(error?.message ?? error) };
  }
  return { ok: true, dir: target };
}

export function parseBvid(value) {
  const text = String(value ?? '');
  const direct = /\b(BV[0-9A-Za-z]{10})\b/.exec(text);
  if (direct) return direct[1];
  const av = /\bav(\d+)\b/i.exec(text);
  if (av) return `av${av[1]}`;
  return null;
}

/**
 * B站动态 ID：t.bilibili.com/<id>、bilibili.com/opus/<id>、dyn:<id>，或写成纯数字。
 * 纯数字只在明确按 B站 解析时才认，不然会和抖音视频 ID 撞车。
 */
export function parseDynamicId(value) {
  const text = String(value ?? '').trim();
  const fromUrl = /(?:t\.bilibili\.com|bilibili\.com\/opus|bilibili\.com\/dynamic)\/(\d{10,25})/.exec(text);
  if (fromUrl) return fromUrl[1];
  const tagged = /^dyn[:/]?(\d{10,25})$/i.exec(text);
  if (tagged) return tagged[1];
  if (/^\d{15,25}$/.test(text)) return text;
  return null;
}

/** B站专栏：/read/cv123456、cv123456，或 cv:<id>。 */
export function parseCvid(value) {
  const text = String(value ?? '').trim();
  const cv = /\bcv(\d{5,20})\b/i.exec(text) || /^cv[:/]?(\d{5,20})$/i.exec(text);
  if (cv) return cv[1];
  if (/^\d{5,20}$/.test(text)) return text;
  return null;
}

export function parseDouyinId(value) {
  const text = String(value ?? '').trim();
  if (/^\d{10,24}$/.test(text)) return text;
  const fromUrl = /\/(?:video|note)\/(\d{10,24})/.exec(text) || /modal_id=(\d{10,24})/.exec(text);
  return fromUrl?.[1] ?? null;
}


export function randomCode(prefix = 'd') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16).toUpperCase();
  });
}

export function parseKeywords(text) {
  return String(text ?? '')
    .split(/[,，、;；\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 30);
}


/**
 * 正文里自己写了「@昵称」，而发的时候又会前置一个真 @ → 页面上就成了 @ 两次。
 * 插真 @ 之前先把它从正文里剥掉（连带紧跟的一个空格）。name 为空就原样返回。
 */
export function stripAtName(text, name) {
  const s = String(text ?? '');
  const who = String(name ?? '').trim();
  if (!who) return s;
  const escaped = who.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return s
    .replace(new RegExp(`@${escaped}[ \\t]?`, 'g'), '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * 手打的「@你 / @主人」：她不知道主人在抖音叫什么时就会这么写。
 * 这几个字不是昵称，拿去候选面板里永远找不到人；正文里留着也只是个假 @。
 */
export function stripAtPlaceholder(text) {
  return String(text ?? '')
    .replace(/@(你|您|主人|主人你|老板)(?=[\s，。！？、,.!?~～…]|$)/g, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * 从文件头判断图片类型。
 * 宿主的图片附件要带 mime，而抖音/B站的 CDN 地址里不一定有后缀（还有 webp/avif 伪装），
 * 所以只信字节头，不信 URL。
 */
export function imageMimeOf(input) {
  const b = Buffer.isBuffer(input) ? input : Buffer.from(input ?? []);
  if (b.length < 12) return '';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'image/gif';
  if (b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return '';
}


/** 按「字」截断（码点），不会把 emoji 切成半个；不加省略号。 */
export function cutChars(input, n) {
  const text = String(input ?? '');
  const chars = [...text];
  return chars.length <= n ? text : chars.slice(0, Math.max(0, n)).join('');
}
