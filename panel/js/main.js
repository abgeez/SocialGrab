/*
 * SocialGrab v0.5.2 - panel logic
 * Copyright (c) 2026 Abgeez. All rights reserved.
 * Plain ES5 so it also runs in Premiere Pro 2019 (CEP 9, Chromium 57, Node 8).
 *
 * Flow: paste link -> yt-dlp finds the video -> choose Video / Audio / Subtitle
 *       -> download -> host.jsx imports it (and can put it on the timeline).
 */
(function () {
  'use strict';

  var VERSION = '0.5.2';
  var BIN_NAME = 'SocialGrab Downloads';
  var KEY_MODE = 'socialgrab.mode';
  var KEY_TIMELINE = 'socialgrab.addToTimeline';
  var KEY_SUBLANG = 'socialgrab.subLang';
  var KEY_VQ = 'socialgrab.videoQuality';
  var KEY_AQ = 'socialgrab.audioQuality';

  var cs = new CSInterface();

  // SocialGrab server (Cloudflare Worker). Empty = no news, no adverts, no counting.
  var API_BASE = 'https://socialgrab.mandefromanyazewal.workers.dev';
  var KEY_DISMISSED = 'socialgrab.dismissedAnnouncement';
  var KEY_AD_INDEX = 'socialgrab.adIndex';
  var KEY_INSTALL_ID = 'socialgrab.installId';

  // ---------- UI elements ----------
  function $(id) { return document.getElementById(id); }
  var ui = {
    url: $('url'), findBtn: $('findBtn'),
    info: $('info'), thumb: $('thumb'), title: $('title'), meta: $('meta'),
    options: $('options'), modeGroup: $('modeGroup'), subRow: $('subRow'), subLang: $('subLang'),
    qualityRow: $('qualityRow'), quality: $('quality'),
    addToTimeline: $('addToTimeline'),
    downloadBtn: $('downloadBtn'), cancelBtn: $('cancelBtn'),
    progressWrap: $('progressWrap'), progressBar: $('progressBar'), progressText: $('progressText'),
    progressDetail: $('progressDetail'), durBadge: $('durBadge'), clearBtn: $('clearBtn'),
    status: $('status'), openFolderBtn: $('openFolderBtn'), version: $('version'), notices: $('notices')
  };
  ui.version.textContent = 'v' + VERSION;

  function setStatus(text, kind) {
    ui.status.textContent = text || '';
    ui.status.className = 'status' + (kind ? ' ' + kind : '');
  }
  function show(el) { el.classList.remove('hidden'); }
  function hide(el) { el.classList.add('hidden'); }

  function storeGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function storeSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }

  // ---------- Node.js (needs --enable-nodejs in manifest) ----------
  var nodeRequire = null;
  if (window.cep_node && typeof window.cep_node.require === 'function') {
    nodeRequire = window.cep_node.require;
  } else if (typeof window.require === 'function') {
    nodeRequire = window.require;
  }
  if (!nodeRequire) {
    setStatus('Error: Node.js is not enabled for this panel. Please reinstall SocialGrab.', 'error');
    ui.findBtn.disabled = true;
    return;
  }

  var childProcess = nodeRequire('child_process');
  var fs = nodeRequire('fs');
  var path = nodeRequire('path');
  var os = nodeRequire('os');

  var isWin = process.platform === 'win32';
  var extRoot = path.normalize(cs.getSystemPath(SystemPath.EXTENSION));
  var binDir = path.join(extRoot, 'bin');
  var ytdlpPath = path.join(binDir, isWin ? 'yt-dlp.exe' : 'yt-dlp');
  var ffmpegPath = path.join(binDir, isWin ? 'ffmpeg.exe' : 'ffmpeg');
  var downloadDir = path.join(os.homedir(), 'Documents', 'SocialGrab Downloads');
  var OUTPUT_NAME = '%(title).80B [%(id)s].%(ext)s';
  var lastLogPath = path.join(os.tmpdir(), 'SocialGrab_last_run.log');

  // ---------- state ----------
  var busy = false;
  var currentProc = null;
  var cancelled = false;
  var foundInfo = null;   // { url, title, site, duration, subs: [...], videoQ: [...], audioQ: [...] }
  var mode = 'video';

  // ---------- helpers ----------
  function mkdirp(dir) {
    // Node 8 has no fs.mkdirSync(dir, { recursive: true }).
    if (fs.existsSync(dir)) { return; }
    mkdirp(path.dirname(dir));
    fs.mkdirSync(dir);
  }

  function trim(s) { return String(s || '').replace(/^\s+|\s+$/g, ''); }
  function isLink(text) { return /^https?:\/\/\S+$/i.test(text); }
  function hasFfmpeg() { return fs.existsSync(ffmpegPath); }

  function formatDuration(sec) {
    if (!sec && sec !== 0) { return ''; }
    sec = Math.round(sec);
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    var mm = (h > 0 && m < 10) ? '0' + m : String(m);
    var ss = s < 10 ? '0' + s : String(s);
    return (h > 0 ? h + ':' : '') + mm + ':' + ss;
  }

  function childEnv() {
    // Copy the environment, force UTF-8 (Amharic titles) and put our bin folder first on PATH
    // so yt-dlp finds ffmpeg.exe and deno.exe there.
    var env = {};
    var k;
    for (k in process.env) {
      if (Object.prototype.hasOwnProperty.call(process.env, k)) { env[k] = process.env[k]; }
    }
    env.PYTHONIOENCODING = 'utf-8';
    env.PYTHONUTF8 = '1';
    var pathKey = 'PATH';
    for (k in env) {
      if (k.toUpperCase() === 'PATH') { pathKey = k; }
    }
    env[pathKey] = binDir + path.delimiter + (env[pathKey] || '');
    return env;
  }

  function lastErrorLine(text) {
    var lines = String(text || '').split(/\r?\n/);
    var i;
    for (i = lines.length - 1; i >= 0; i--) {
      if (lines[i].indexOf('ERROR') === 0 || /: error: /.test(lines[i])) { return lines[i]; }
    }
    for (i = lines.length - 1; i >= 0; i--) {
      if (trim(lines[i]) !== '') { return lines[i]; }
    }
    return '';
  }

  function friendlyError(stderrText) {
    var t = String(stderrText || '');
    var raw = lastErrorLine(t);
    if (/Unsupported URL|is not a valid URL/i.test(t)) {
      return 'This link is not supported. Check the link and try again.\n' + raw;
    }
    if (/Requested format is not available/i.test(t)) {
      return 'This format is not available for this video.' +
        (hasFfmpeg() ? '' : ' Installing ffmpeg (run INSTALL.bat) may help.') + '\n' + raw;
    }
    if (/Private video|login|log in|sign in|cookies/i.test(t)) {
      return 'This video needs a login or is private, so it cannot be downloaded.\n' + raw;
    }
    if (/getaddrinfo|Failed to resolve|timed out|Connection|Network is unreachable|Unable to download/i.test(t)) {
      return 'Internet problem. Check your connection and try again.\n' + raw;
    }
    return 'Something went wrong.\n' + raw + '\n\nDetails: ' + lastLogPath;
  }

  function setBusy(on) {
    busy = on;
    ui.findBtn.disabled = on;
    ui.url.disabled = on;
    ui.subLang.disabled = on;
    ui.quality.disabled = on;
    var segs = ui.modeGroup.getElementsByTagName('button');
    for (var i = 0; i < segs.length; i++) { segs[i].disabled = on; }
    updateDownloadButton();
  }

  function killProc(proc) {
    if (!proc) { return; }
    try {
      if (isWin) {
        // yt-dlp.exe starts child processes (ffmpeg), so kill the whole tree.
        childProcess.spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F'], { windowsHide: true });
      } else {
        proc.kill();
      }
    } catch (e) { /* already closed */ }
  }

  // Runs yt-dlp. onLine(line) is called for every output line (stdout and stderr).
  // done(exitCode, stdoutText, stderrText) is called once at the end.
  function runYtdlp(args, onLine, done) {
    var proc;
    var out = '';
    var err = '';
    var outBuf = '';
    var errBuf = '';
    var finished = false;

    function finish(code) {
      if (finished) { return; }
      finished = true;
      currentProc = null;
      if (outBuf && onLine) { onLine(outBuf); }
      if (errBuf && onLine) { onLine(errBuf); }
      done(code, out, err);
    }

    var logStart = '[' + new Date().toString() + '] SocialGrab ' + VERSION + '\nyt-dlp ' + args.join(' ') + '\n\n';
    var oldDone = done;
    done = function (code, o, e) {
      try { fs.writeFileSync(lastLogPath, logStart + 'exit code: ' + code + '\n\n--- output ---\n' + o + '\n--- errors ---\n' + e, 'utf8'); } catch (ignore) { /* not important */ }
      oldDone(code, o, e);
    };

    try {
      proc = childProcess.spawn(ytdlpPath, args, { env: childEnv(), windowsHide: true });
    } catch (e) {
      err = String(e && e.message ? e.message : e);
      finish(-1);
      return;
    }
    currentProc = proc;

    proc.stdout.setEncoding('utf8');
    proc.stderr.setEncoding('utf8');

    proc.stdout.on('data', function (chunk) {
      out += chunk;
      outBuf += chunk;
      var parts = outBuf.split(/\r?\n|\r/);
      outBuf = parts.pop();
      for (var i = 0; i < parts.length; i++) { if (onLine) { onLine(parts[i]); } }
    });
    proc.stderr.on('data', function (chunk) {
      err += chunk;
      errBuf += chunk;
      var parts = errBuf.split(/\r?\n|\r/);
      errBuf = parts.pop();
      for (var i = 0; i < parts.length; i++) { if (onLine) { onLine(parts[i]); } }
    });
    proc.on('error', function (e) {
      err += '\n' + String(e && e.message ? e.message : e);
      finish(-1);
    });
    proc.on('close', function (code) { finish(code); });
  }

  function checkYtdlp() {
    if (!fs.existsSync(ytdlpPath)) {
      setStatus('yt-dlp.exe is missing.\nClose Premiere Pro and run SocialGrab Setup again.\n\nExpected here:\n' + ytdlpPath, 'error');
      return false;
    }
    return true;
  }

  function setProgress(pct) {
    if (pct < 0) { pct = 0; }
    if (pct > 100) { pct = 100; }
    ui.progressBar.style.width = pct + '%';
    ui.progressText.textContent = (pct >= 100 ? '100' : pct.toFixed(1)) + '%';
  }

  // Reads size, speed and time left from a yt-dlp line like
  // "[download]  45.3% of ~ 12.34MiB at  1.23MiB/s ETA 00:10"
  function setProgressDetail(line) {
    var size = /of\s+~?\s*([\d.]+\s*[KMG]?i?B)/.exec(line);
    var speed = /at\s+([\d.]+\s*[KMG]?i?B\/s)/.exec(line);
    var eta = /ETA\s+([\d:]+)/.exec(line);
    var parts = [];
    if (size) { parts.push(size[1].replace('iB', 'B')); }
    if (speed) { parts.push(speed[1].replace('iB', 'B')); }
    if (eta) { parts.push(eta[1] + ' left'); }
    ui.progressDetail.textContent = parts.join('  •  ');
  }

  // ---------- mode (Video / Audio / Subtitle) ----------
  var MODE_LABEL = { video: 'Download Video', audio: 'Download Audio', subtitle: 'Download Subtitle' };

  function setMode(newMode) {
    if (!MODE_LABEL[newMode]) { newMode = 'video'; }
    mode = newMode;
    storeSet(KEY_MODE, mode);
    var segs = ui.modeGroup.getElementsByTagName('button');
    for (var i = 0; i < segs.length; i++) {
      if (segs[i].getAttribute('data-mode') === mode) {
        segs[i].classList.add('active');
      } else {
        segs[i].classList.remove('active');
      }
    }
    if (mode === 'subtitle') {
      show(ui.subRow);
      hide(ui.qualityRow);
    } else {
      hide(ui.subRow);
      show(ui.qualityRow);
      fillQualityList();
    }
    ui.downloadBtn.textContent = MODE_LABEL[mode];
    updateDownloadButton();
  }

  function updateDownloadButton() {
    var ok = !busy && !!foundInfo;
    if (ok && mode === 'subtitle') { ok = foundInfo.subs.length > 0; }
    ui.downloadBtn.disabled = !ok;
  }

  function own(obj, k) { return Object.prototype.hasOwnProperty.call(obj, k); }

  function langName(entries, code) {
    return (entries && entries[0] && entries[0].name) ? entries[0].name : code;
  }

  function isAmharic(code) { code = code.toLowerCase(); return code === 'am' || code.indexOf('am-') === 0; }
  function isEnglish(code) { code = code.toLowerCase(); return code === 'en' || code.indexOf('en-') === 0; }

  // Builds the subtitle list from yt-dlp's video information.
  // group: 'manual' (made by the uploader), 'orig' (auto, spoken language), 'tr' (auto-translated)
  function readSubtitles(data) {
    var manual = data.subtitles || {};
    var auto = data.automatic_captions || {};
    var list = [];
    var k;

    for (k in manual) {
      if (!own(manual, k) || k === 'live_chat') { continue; }
      list.push({ code: k, auto: false, group: 'manual', name: langName(manual[k], k) });
    }

    // Find the spoken language of the video.
    var origCode = '';
    for (k in auto) {
      if (own(auto, k) && /-orig$/.test(k)) { origCode = k; }
    }
    if (!origCode && data.language && auto[data.language]) { origCode = data.language; }
    var origBase = origCode.replace(/-orig$/, '');

    for (k in auto) {
      if (!own(auto, k) || k === 'live_chat') { continue; }
      if (k === origCode) {
        list.push({ code: k, auto: true, group: 'orig', name: langName(auto[k], k) });
      } else if (k !== origBase) {
        list.push({ code: k, auto: true, group: 'tr', name: langName(auto[k], k) });
      }
    }

    var groupRank = { manual: 0, orig: 1, tr: 2 };
    list.sort(function (x, y) {
      var g = groupRank[x.group] - groupRank[y.group];
      if (g) { return g; }
      // Amharic first, then English, then A-Z
      var rx = isAmharic(x.code) ? 0 : (isEnglish(x.code) ? 1 : 2);
      var ry = isAmharic(y.code) ? 0 : (isEnglish(y.code) ? 1 : 2);
      if (rx !== ry) { return rx - ry; }
      return x.name < y.name ? -1 : (x.name > y.name ? 1 : 0);
    });

    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      it.label = it.name + (it.group === 'orig' ? ' (auto)' : (it.group === 'tr' ? ' (auto-translated)' : '')) +
        '  [' + it.code + ']';
    }
    return list;
  }

  function fillSubtitleList(subs) {
    ui.subLang.innerHTML = '';
    if (!subs || !subs.length) {
      var none = document.createElement('option');
      none.textContent = 'No subtitles for this video';
      none.value = '';
      ui.subLang.appendChild(none);
      return;
    }
    var titles = { manual: 'Subtitles from the uploader', orig: 'Automatic (spoken language)', tr: 'Automatic - translated' };
    var groups = {};
    var wanted = storeGet(KEY_SUBLANG) || '';
    var selected = -1;
    for (var i = 0; i < subs.length; i++) {
      var g = subs[i].group;
      if (!groups[g]) {
        groups[g] = document.createElement('optgroup');
        groups[g].label = titles[g];
        ui.subLang.appendChild(groups[g]);
      }
      var opt = document.createElement('option');
      opt.value = String(i);
      opt.textContent = subs[i].label;
      groups[g].appendChild(opt);
      if (selected < 0 && wanted && subs[i].code.replace(/-orig$/, '') === wanted) { selected = i; }
    }
    // Last language you used, otherwise the first one (uploader's or spoken language).
    ui.subLang.value = String(selected >= 0 ? selected : 0);
  }

  // ---------- quality lists ----------
  function qualityName(p) {
    var extra = p >= 4320 ? ' (8K)' : (p >= 2160 ? ' (4K)' : (p >= 1440 ? ' (2K)' : (p >= 720 ? ' (HD)' : '')));
    return p + 'p' + extra;
  }

  // Video sizes the site offers, e.g. [2160, 1080, 720, 480]. "p" = the short side of the picture,
  // so vertical TikTok videos also show 1080p, not 1920p.
  function readVideoQualities(data) {
    var formats = data.formats || [];
    var ff = hasFfmpeg();
    var map = {};
    var list = [];
    for (var i = 0; i < formats.length; i++) {
      var f = formats[i];
      if (!f.vcodec || f.vcodec === 'none') { continue; }
      // Without ffmpeg only files that already have sound can be used.
      if (!ff && (!f.acodec || f.acodec === 'none')) { continue; }
      var p = (f.width && f.height) ? Math.min(f.width, f.height) : f.height;
      if (!p) { continue; }
      if (!map[p]) { map[p] = { p: p, h264: false }; list.push(map[p]); }
      if (/^(avc|h264)/i.test(f.vcodec)) { map[p].h264 = true; }
    }
    if (!list.length && data.height) {
      var hp = data.width ? Math.min(data.width, data.height) : data.height;
      list.push({ p: hp, h264: true });
    }
    list.sort(function (x, y) { return y.p - x.p; });
    for (var j = 0; j < list.length; j++) {
      list[j].label = qualityName(list[j].p) + (list[j].h264 ? '' : '  •  VP9/AV1 - old Premiere may not open it');
    }
    return list;
  }

  // Audio bitrates the site offers, e.g. [160, 128, 64] kbps.
  function readAudioQualities(data) {
    var formats = data.formats || [];
    var rates = [];
    for (var i = 0; i < formats.length; i++) {
      var f = formats[i];
      if (f.vcodec !== 'none' || !f.acodec || f.acodec === 'none' || !f.abr) { continue; }
      var r = Math.round(f.abr);
      var near = false;
      for (var j = 0; j < rates.length; j++) { if (Math.abs(rates[j] - r) < 12) { near = true; } }
      if (!near) { rates.push(r); }
    }
    rates.sort(function (x, y) { return y - x; });
    return rates;
  }

  function fillQualityList() {
    ui.quality.innerHTML = '';
    var opt, i;
    if (!foundInfo) { return; }

    if (mode === 'video') {
      var vq = foundInfo.videoQ;
      if (!vq.length) {
        opt = document.createElement('option');
        opt.value = 'best';
        opt.textContent = 'Best quality';
        ui.quality.appendChild(opt);
        return;
      }
      var wantV = parseInt(storeGet(KEY_VQ) || '1080', 10);
      var pick = vq[0].p;
      // Remember choice: the saved size, or the biggest size below it.
      for (i = vq.length - 1; i >= 0; i--) { if (vq[i].p <= wantV) { pick = vq[i].p; } }
      for (i = 0; i < vq.length; i++) {
        opt = document.createElement('option');
        opt.value = String(vq[i].p);
        opt.textContent = vq[i].label;
        ui.quality.appendChild(opt);
      }
      ui.quality.value = String(pick);
    } else if (mode === 'audio') {
      var aq = foundInfo.audioQ;
      opt = document.createElement('option');
      opt.value = 'best';
      opt.textContent = 'Best quality' + (aq.length ? ' (' + aq[0] + ' kbps)' : '');
      ui.quality.appendChild(opt);
      for (i = 1; i < aq.length; i++) {
        opt = document.createElement('option');
        opt.value = String(aq[i]);
        opt.textContent = aq[i] + ' kbps';
        ui.quality.appendChild(opt);
      }
      var wantA = storeGet(KEY_AQ) || 'best';
      ui.quality.value = wantA;
      if (ui.quality.value !== wantA) { ui.quality.value = 'best'; }
    }
  }

  // ---------- Step 1: find the video ----------
  function findVideo() {
    if (busy) { return; }
    var link = trim(ui.url.value);
    foundInfo = null;
    hide(ui.info);
    hide(ui.options);
    hide(ui.downloadBtn);
    fillSubtitleList([]);
    updateDownloadButton();

    if (!link) { setStatus('Paste a link first.'); return; }
    if (!isLink(link)) { setStatus('This does not look like a link. It must start with http:// or https://', 'error'); return; }
    if (!checkYtdlp()) { return; }

    setBusy(true);
    cancelled = false;
    show(ui.cancelBtn);
    hide(ui.progressWrap);
    setStatus('Finding video...');

    runYtdlp(
      ['--dump-single-json', '--no-playlist', '--no-warnings', '--encoding', 'utf-8', link],
      null,
      function (code, stdoutText, stderrText) {
        hide(ui.cancelBtn);
        if (cancelled) { setBusy(false); setStatus('Cancelled.'); return; }
        if (code !== 0) { setBusy(false); setStatus(friendlyError(stderrText), 'error'); return; }

        var data;
        try {
          data = JSON.parse(stdoutText);
        } catch (e) {
          setBusy(false);
          setStatus('Could not read the video information.', 'error');
          return;
        }

        foundInfo = {
          url: link,
          title: data.title || data.id || 'video',
          site: data.extractor_key || data.extractor || '',
          duration: data.duration || 0,
          subs: readSubtitles(data),
          videoQ: readVideoQualities(data),
          audioQ: readAudioQualities(data)
        };

        ui.title.textContent = foundInfo.title;
        ui.meta.innerHTML = '';
        function chip(text, cls) {
          var c = document.createElement('span');
          c.className = 'chip' + (cls ? ' ' + cls : '');
          c.textContent = text;
          ui.meta.appendChild(c);
        }
        if (foundInfo.site) { chip(foundInfo.site, 'accent'); }
        if (foundInfo.videoQ.length) { chip('up to ' + qualityName(foundInfo.videoQ[0].p)); }
        chip(foundInfo.subs.length ? foundInfo.subs.length + ' subtitles' : 'No subtitles');

        if (foundInfo.duration) {
          ui.durBadge.textContent = formatDuration(foundInfo.duration);
          show(ui.durBadge);
        } else {
          hide(ui.durBadge);
        }

        if (data.thumbnail) {
          ui.thumb.style.visibility = 'visible';
          ui.thumb.src = data.thumbnail;
        } else {
          ui.thumb.style.visibility = 'hidden';
        }
        fillSubtitleList(foundInfo.subs);
        fillQualityList();
        show(ui.info);
        show(ui.options);
        show(ui.downloadBtn);
        setBusy(false);
        setStatus('Found. Choose Video, Audio or Subtitle, then click Download.', 'ok');
      }
    );
  }

  ui.thumb.onerror = function () { ui.thumb.style.visibility = 'hidden'; };

  // ---------- Step 2: download ----------
  function commonArgs() {
    return ['--no-playlist', '--newline', '--progress', '--no-mtime', '--windows-filenames', '--encoding', 'utf-8'];
  }

  function buildArgs(theMode, outputTemplate) {
    var ff = hasFfmpeg();
    var args = commonArgs();

    var q = ui.quality.value || 'best';

    if (theMode === 'video') {
      // The chosen size (or the closest smaller one). At that size prefer H.264 + AAC,
      // which every Premiere version (2019+) can open.
      var sort = (q === 'best' ? 'res' : 'res:' + q) + ',vcodec:h264,acodec:aac';
      if (ff) {
        args = args.concat(['-f', 'bv*+ba/b', '-S', sort, '--merge-output-format', 'mp4']);
      } else {
        args = args.concat(['-f', 'b', '-S', sort]);
      }
      args = args.concat(['-o', outputTemplate, '--print', 'after_move:filepath', foundInfo.url]);
    } else if (theMode === 'audio') {
      if (ff) {
        // Takes the audio stream, or pulls the audio out of the video, and saves it as .m4a.
        args = args.concat(['-f', 'ba[ext=m4a]/ba/b', '-x', '--audio-format', 'm4a']);
      } else {
        args = args.concat(['-f', 'ba[ext=m4a]']);
      }
      if (q !== 'best') {
        args = args.concat(['-S', 'abr:' + q + ',acodec:aac']);
      }
      args = args.concat(['-o', outputTemplate, '--print', 'after_move:filepath', foundInfo.url]);
    }
    return args;
  }

  function startJob(label) {
    setBusy(true);
    cancelled = false;
    show(ui.cancelBtn);
    show(ui.progressWrap);
    setProgress(0);
    ui.progressDetail.textContent = '';
    setStatus(label);
  }

  function endJobWithError(stderrText) {
    hide(ui.cancelBtn);
    setBusy(false);
    if (cancelled) {
      hide(ui.progressWrap);
      setStatus('Cancelled.');
    } else {
      setStatus(friendlyError(stderrText), 'error');
    }
  }

  function download() {
    if (busy || !foundInfo) { return; }
    if (!checkYtdlp()) { return; }
    try {
      mkdirp(downloadDir);
    } catch (e) {
      setStatus('Cannot create the download folder:\n' + downloadDir, 'error');
      return;
    }
    if (mode === 'subtitle') { downloadSubtitle(); } else { downloadMedia(mode); }
  }

  function downloadMedia(theMode) {
    var outputTemplate = path.join(downloadDir, OUTPUT_NAME);
    var savedFile = null;

    startJob(theMode === 'audio' ? 'Downloading audio...' : 'Downloading video...');

    runYtdlp(buildArgs(theMode, outputTemplate), function (line) {
      var m = /\[download\]\s+([\d.]+)%/.exec(line);
      if (m) {
        setProgress(parseFloat(m[1]));
        setProgressDetail(line);
        return;
      }
      if (/\[(Merger|ExtractAudio|FixupM3u8|VideoConvertor)\]/.test(line)) {
        setStatus(theMode === 'audio' ? 'Extracting audio...' : 'Joining video and audio...');
        return;
      }
      var clean = trim(line);
      if (clean && clean.charAt(0) !== '[' && fs.existsSync(clean)) {
        savedFile = clean;
      }
    }, function (code, stdoutText, stderrText) {
      if (cancelled || code !== 0 || !savedFile) {
        if (!cancelled && code === 0 && !savedFile) {
          hide(ui.cancelBtn);
          setBusy(false);
          setStatus('The download finished but the file was not found in:\n' + downloadDir, 'error');
          return;
        }
        endJobWithError(stderrText);
        return;
      }
      hide(ui.cancelBtn);
      setProgress(100);
      setStatus('Downloaded. Importing into Premiere...');
      importIntoPremiere(savedFile, theMode);
    });
  }

  function listSrtFiles() {
    var result = {};
    try {
      var names = fs.readdirSync(downloadDir);
      for (var i = 0; i < names.length; i++) {
        if (/\.srt$/i.test(names[i])) { result[names[i]] = true; }
      }
    } catch (e) { /* folder may not exist yet */ }
    return result;
  }

  function downloadSubtitle() {
    var idx = parseInt(ui.subLang.value, 10);
    var sub = foundInfo.subs[idx];
    if (!sub) { setStatus('This video has no subtitles.', 'error'); return; }

    var ff = hasFfmpeg();
    var before = listSrtFiles();
    var startTime = new Date().getTime();
    var args = commonArgs().concat([
      '--skip-download',
      sub.auto ? '--write-auto-subs' : '--write-subs',
      '--sub-langs', sub.code
    ]);
    if (ff) {
      args = args.concat(['--convert-subs', 'srt']);
    } else {
      args = args.concat(['--sub-format', 'srt']);
    }
    args = args.concat(['-o', path.join(downloadDir, OUTPUT_NAME), foundInfo.url]);

    startJob('Downloading subtitle...');

    runYtdlp(args, function (line) {
      var m = /\[download\]\s+([\d.]+)%/.exec(line);
      if (m) { setProgress(parseFloat(m[1])); }
    }, function (code, stdoutText, stderrText) {
      if (cancelled || code !== 0) { endJobWithError(stderrText); return; }

      // Find the new .srt file in the download folder.
      var found = null;
      try {
        var names = fs.readdirSync(downloadDir);
        for (var i = 0; i < names.length; i++) {
          if (!/\.srt$/i.test(names[i])) { continue; }
          var full = path.join(downloadDir, names[i]);
          if (!before[names[i]] || fs.statSync(full).mtime.getTime() >= startTime - 2000) {
            found = full;
          }
        }
      } catch (e) { found = null; }

      hide(ui.cancelBtn);
      if (!found) {
        setBusy(false);
        setStatus(ff
          ? 'No subtitle file was saved. This language may not be available.\n' + lastErrorLine(stderrText)
          : 'This subtitle is not in SRT format. ffmpeg is needed to convert it.\nRun INSTALL.bat to add ffmpeg.', 'error');
        return;
      }
      setProgress(100);
      setStatus('Downloaded. Importing into Premiere...');
      importIntoPremiere(found, 'subtitle');
    });
  }

  // ---------- Step 3: import (and timeline) ----------
  var TL_MESSAGES = {
    TL_OK: 'Added to the timeline at the playhead.',
    TL_NEWSEQ: 'No sequence was open, so a new sequence was made for it.',
    TL_NO_SEQ: 'Not added to the timeline: open a sequence first.',
    TL_NO_TRACK: 'Not added to the timeline: no empty track at the playhead. Add a track and drag it from the bin.',
    TL_FAILED: 'Not added to the timeline (Premiere refused). Drag it from the bin.',
    TL_NO_CAPTION_API: 'This Premiere version cannot add subtitles to the timeline by script. Drag the subtitle from the bin.'
  };

  function importIntoPremiere(filePath, kind) {
    var addTl = ui.addToTimeline.checked ? '1' : '0';
    var dur = (foundInfo && foundInfo.duration) ? String(foundInfo.duration) : '0';
    var script = 'SocialGrab_importFile("' + encodeURIComponent(filePath) + '","' +
      encodeURIComponent(BIN_NAME) + '","' + addTl + '","' + kind + '","' + dur + '")';

    cs.evalScript(script, function (result) {
      setBusy(false);
      result = String(result || '');
      var parts = result.split('|');
      var code = parts[0];
      var tl = parts[1] || '';

      if (code === 'OK') {
        var msg = 'Done ✅ Imported into the "' + BIN_NAME + '" bin.';
        if (tl && TL_MESSAGES[tl]) { msg += '\n' + TL_MESSAGES[tl]; }
        setStatus(msg + '\n' + filePath, (tl && tl !== 'TL_OK' && tl !== 'TL_NEWSEQ') ? 'info' : 'ok');
      } else if (code === 'NO_PROJECT') {
        setStatus('Downloaded, but no project is open. The file is here:\n' + filePath, 'error');
      } else {
        setStatus('Downloaded, but import failed (' + result + ').\nThe file is here:\n' + filePath, 'error');
      }
    });
  }

  function cancelJob() {
    if (!currentProc) { return; }
    cancelled = true;
    setStatus('Cancelling...');
    killProc(currentProc);
  }

  function openFolder() {
    try {
      mkdirp(downloadDir);
      childProcess.spawn(isWin ? 'explorer' : 'open', [downloadDir], { detached: true });
    } catch (e) {
      setStatus('Cannot open the folder:\n' + downloadDir, 'error');
    }
  }

  // ---------- events ----------
  ui.findBtn.onclick = findVideo;
  ui.downloadBtn.onclick = download;
  ui.cancelBtn.onclick = cancelJob;
  ui.openFolderBtn.onclick = openFolder;

  ui.modeGroup.onclick = function (e) {
    var t = e.target;
    if (t && t.getAttribute && t.getAttribute('data-mode') && !busy) {
      setMode(t.getAttribute('data-mode'));
    }
  };

  ui.quality.onchange = function () {
    storeSet(mode === 'audio' ? KEY_AQ : KEY_VQ, ui.quality.value);
  };
  ui.subLang.onchange = function () {
    var sub = foundInfo && foundInfo.subs[parseInt(ui.subLang.value, 10)];
    if (sub) { storeSet(KEY_SUBLANG, sub.code.replace(/-orig$/, '')); }
  };

  ui.addToTimeline.onchange = function () {
    storeSet(KEY_TIMELINE, ui.addToTimeline.checked ? 'yes' : 'no');
  };

  function updateClear() {
    if (trim(ui.url.value) && !busy) { show(ui.clearBtn); } else { hide(ui.clearBtn); }
  }
  ui.url.addEventListener('input', updateClear);
  ui.clearBtn.onclick = function () {
    if (busy) { return; }
    ui.url.value = '';
    foundInfo = null;
    hide(ui.info);
    hide(ui.options);
    hide(ui.downloadBtn);
    hide(ui.progressWrap);
    setStatus('');
    updateClear();
    ui.url.focus();
  };

  ui.url.addEventListener('keydown', function (e) {
    if (e.keyCode === 13) { findVideo(); }
  });
  ui.url.addEventListener('paste', function () {
    // Wait until the pasted text is inside the box, then search automatically.
    setTimeout(function () { updateClear(); findVideo(); }, 60);
  });

  // ---------- start ----------
  ui.addToTimeline.checked = storeGet(KEY_TIMELINE) === 'yes';
  setMode(storeGet(KEY_MODE) || 'video');
  fillSubtitleList([]);

  cs.evalScript('SocialGrab_ping()', function (r) {
    if (r !== 'pong') {
      setStatus('Warning: the Premiere script part did not load (' + r + '). Import may not work.', 'error');
    } else if (checkYtdlp()) {
      setStatus(hasFfmpeg()
        ? 'Ready. Paste a link.'
        : 'Ready. Paste a link.\n(ffmpeg is not installed: Audio and Subtitle may not work for every site.)');
    }
  });

  // ---------- news bars from the SocialGrab server ----------
  // Anonymous: only a random ID, the SocialGrab version and the Premiere version are sent.
  function installId() {
    var dir = path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'SocialGrab');
    var file = path.join(dir, 'install_id.txt');
    var id = '';
    try { id = trim(fs.readFileSync(file, 'utf8')); } catch (e) { id = ''; }
    if (!/^[0-9a-f]{32}$/.test(id)) { id = storeGet(KEY_INSTALL_ID) || ''; }
    if (!/^[0-9a-f]{32}$/.test(id)) {
      try { id = nodeRequire('crypto').randomBytes(16).toString('hex'); } catch (e) { id = ''; }
    }
    if (!/^[0-9a-f]{32}$/.test(id)) { return ''; }
    storeSet(KEY_INSTALL_ID, id);
    try { mkdirp(dir); fs.writeFileSync(file, id, 'utf8'); } catch (e) { /* ignore */ }
    return id;
  }

  // 1 if a is newer than b ("0.10.0" > "0.9.3")
  function newerVersion(a, b) {
    var x = String(a).split('.'), y = String(b).split('.');
    for (var i = 0; i < 3; i++) {
      var p = parseInt(x[i], 10) || 0, q = parseInt(y[i], 10) || 0;
      if (p !== q) { return p > q; }
    }
    return false;
  }

  function openLink(url) {
    if (!/^https?:\/\//i.test(url)) { return; }
    try { cs.openURLInDefaultBrowser(url); } catch (e) {
      try { window.cep.util.openURLInDefaultBrowser(url); } catch (e2) { /* ignore */ }
    }
  }

  var ICON_UPDATE = '<svg class="notice-icon" viewBox="0 0 24 24"><path d="M12 19V7m0 0l-5 5m5-5l5 5M5 4h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_ANNOUNCE = '<svg class="notice-icon" viewBox="0 0 24 24"><path d="M4 10v4h3l6 4V6L7 10H4zm13-1.5a4 4 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // Builds one bar. parts: { cls, icon, image, tag, text, cta, url, onClose }
  function makeNotice(parts) {
    var box = document.createElement('div');
    box.className = 'notice ' + parts.cls + (parts.url ? ' clickable' : '');
    if (parts.icon) { box.insertAdjacentHTML('beforeend', parts.icon); }
    if (parts.image) {
      var img = document.createElement('img');
      img.className = 'ad-img';
      img.alt = '';
      img.onerror = function () { if (img.parentNode) { img.parentNode.removeChild(img); } };
      img.src = parts.image;
      box.appendChild(img);
    }
    var body = document.createElement('div');
    body.className = 'notice-body';
    if (parts.tag) {
      var tag = document.createElement('span');
      tag.className = 'ad-tag';
      tag.textContent = parts.tag;
      body.appendChild(tag);
    }
    body.appendChild(document.createTextNode(parts.text));
    if (parts.cta) {
      var cta = document.createElement('span');
      cta.className = 'notice-cta';
      cta.textContent = '  ' + parts.cta;
      body.appendChild(cta);
    }
    box.appendChild(body);
    var close = document.createElement('button');
    close.className = 'notice-close';
    close.title = 'Hide';
    close.innerHTML = '&#x2715;';
    close.onclick = function (e) {
      e.stopPropagation();
      if (parts.onClose) { parts.onClose(); }
      if (box.parentNode) { box.parentNode.removeChild(box); }
      if (!ui.notices.children.length) { hide(ui.notices); }
    };
    box.appendChild(close);
    if (parts.url) { box.onclick = function () { openLink(parts.url); }; }
    return box;
  }

  // State of the bars while the panel is open (refreshes keep the same advert
  // unless a NEW advert was posted; a closed bar stays closed).
  var news = { first: true, adId: null, maxAdId: 0, adClosed: false, updateClosed: '', shown: '' };

  function pickAd(ads) {
    var maxId = 0, i;
    for (i = 0; i < ads.length; i++) { if (ads[i].id > maxId) { maxId = ads[i].id; } }
    if (news.first) {
      // panel start: one advert per start, the next start shows the next one
      i = (parseInt(storeGet(KEY_AD_INDEX), 10) || 0) % ads.length;
      storeSet(KEY_AD_INDEX, String(i + 1));
      news.adId = ads[i].id;
    } else if (maxId > news.maxAdId) {
      // a new advert was just posted from Telegram: show it now
      news.adId = maxId;
      news.adClosed = false;
    }
    news.maxAdId = maxId;
    if (news.adClosed) { return null; }
    for (i = 0; i < ads.length; i++) { if (ads[i].id === news.adId) { return ads[i]; } }
    // the shown advert was deleted: show another one
    news.adId = ads[0].id;
    return ads[0];
  }

  function showNews(data) {
    if (!data || !data.ok) { return; }
    var items = [];

    var latest = data.latest;
    if (latest && latest.version && newerVersion(latest.version, VERSION) && news.updateClosed !== latest.version) {
      items.push({
        cls: 'notice-update', icon: ICON_UPDATE,
        text: 'SocialGrab ' + latest.version + ' is available.',
        cta: latest.url ? 'Download' : '', url: latest.url || '',
        onClose: function () { news.updateClosed = latest.version; }
      });
    }

    var ann = data.announcement;
    if (ann && ann.text && storeGet(KEY_DISMISSED) !== String(ann.id)) {
      items.push({
        cls: 'notice-announce', icon: ICON_ANNOUNCE, text: ann.text,
        cta: ann.url ? 'Open' : '', url: ann.url || '',
        onClose: function () { storeSet(KEY_DISMISSED, String(ann.id)); }
      });
    }

    var ads = data.ads || [];
    var ad = ads.length ? pickAd(ads) : null;
    if (!ads.length) { news.maxAdId = 0; }
    news.first = false;
    if (ad) {
      items.push({
        cls: 'notice-ad', image: ad.image || '', tag: 'Ad', text: ad.text,
        cta: ad.url ? 'Open' : '', url: ad.url || '',
        onClose: function () { news.adClosed = true; }
      });
    }

    // Only rebuild when something changed (no flicker every refresh).
    var sig = JSON.stringify(items.map(function (x) { return [x.cls, x.text, x.url, x.image || '']; }));
    if (sig === news.shown) { return; }
    news.shown = sig;
    ui.notices.innerHTML = '';
    for (var k = 0; k < items.length; k++) { ui.notices.appendChild(makeNotice(items[k])); }
    if (items.length) { show(ui.notices); } else { hide(ui.notices); }
  }

  var newsEveryMs = 3 * 60 * 1000;     // check every 3 minutes while the panel is open (the server can change this)
  var NEWS_FOCUS_MS = 30 * 1000;       // and when the user clicks into the panel (max once per 30 s)
  var newsBusy = false, newsLast = 0, cachedId = null, cachedPpro = null, newsTimer = null;

  function scheduleNews() {
    if (newsTimer) { clearTimeout(newsTimer); }
    newsTimer = setTimeout(loadNews, newsEveryMs);
  }

  function loadNews() {
    if (!API_BASE || newsBusy) { return; }
    newsBusy = true;
    scheduleNews();
    newsLast = new Date().getTime();
    if (cachedId === null) { cachedId = installId(); }
    if (cachedPpro === null) {
      try { cachedPpro = cs.getHostEnvironment().appVersion || ''; } catch (e) { cachedPpro = ''; }
    }
    var url = API_BASE.replace(/\/+$/, '') + '/v1/hello?id=' + encodeURIComponent(cachedId) +
      '&v=' + encodeURIComponent(VERSION) + '&ppro=' + encodeURIComponent(cachedPpro);
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.timeout = 8000;
      xhr.onload = function () {
        newsBusy = false;
        if (xhr.status !== 200) { return; }
        var data = null;
        try { data = JSON.parse(xhr.responseText); } catch (e) { data = null; }
        if (data && data.refresh_minutes >= 1 && data.refresh_minutes <= 120) {
          var ms = data.refresh_minutes * 60 * 1000;
          if (ms !== newsEveryMs) { newsEveryMs = ms; scheduleNews(); }
        }
        try { showNews(data); } catch (e) { /* ignore bad answer */ }
      };
      xhr.onerror = xhr.ontimeout = xhr.onabort = function () { newsBusy = false; };
      xhr.send();
    } catch (e) { newsBusy = false; /* no internet: the panel works the same without news */ }
  }

  loadNews();
  window.addEventListener('focus', function () {
    if (new Date().getTime() - newsLast > NEWS_FOCUS_MS) { loadNews(); }
  });

  // Stop a running download if the panel is closed.
  window.addEventListener('unload', function () { if (currentProc) { killProc(currentProc); } });
})();
