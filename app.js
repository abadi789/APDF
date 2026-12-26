(function () {
  'use strict';

  /* ---------- أدوات عامة ---------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var tick = function (ms) { return new Promise(function (r) { setTimeout(r, ms || 30); }); };
  var range = function (a, b) { var o = []; for (var n = a; n <= b; n++) o.push(n); return o; };
  var stem = function (name) { return name.replace(/\.[^./\\]+$/, ''); };
  var extOf = function (name) { var m = /\.([^./\\]+)$/.exec(name); return m ? m[1].toLowerCase() : ''; };

  function fmtSize(n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }
  function normDigits(s) {
    return String(s)
      .replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; })
      .replace(/[۰-۹]/g, function (d) { return d.charCodeAt(0) - 1776; })
      .replace(/٫/g, '.').replace(/[،؛]/g, ',').replace(/[–—ـ]/g, '-');
  }
  function num(s) { var v = parseFloat(normDigits(s).replace(',', '.')); return isNaN(v) ? NaN : v; }
  function parsePages(text, total, allowEmpty) {
    var t = normDigits(text).replace(/\s+/g, '');
    if (!t) { if (allowEmpty) return range(1, total); throw new Error('اكتب أرقام الصفحات'); }
    var out = [];
    t.split(',').forEach(function (part) {
      if (!part) return;
      var m = /^(\d+)(?:-(\d+))?$/.exec(part);
      if (!m) throw new Error('صيغة غير صحيحة: ' + part);
      var a = +m[1], b = m[2] ? +m[2] : a;
      if (a > b) throw new Error('نطاق غير صحيح: ' + part);
      for (var n = a; n <= b; n++) {
        if (n < 1 || n > total) throw new Error('الصفحة ' + n + ' خارج النطاق (1 - ' + total + ')');
        out.push(n);
      }
    });
    if (!out.length) throw new Error('لم تحدد أي صفحات');
    return out;
  }
  function moveItems(items, selected, dir) {
    selected = selected.slice().sort(function (a, b) { return a - b; });
    if (!selected.length) return selected;
    if (dir < 0 && selected[0] === 0) return selected;
    if (dir > 0 && selected[selected.length - 1] === items.length - 1) return selected;
    (dir < 0 ? selected : selected.slice().reverse()).forEach(function (i) {
      var t = items[i]; items[i] = items[i + dir]; items[i + dir] = t;
    });
    return selected.map(function (i) { return i + dir; });
  }
  var isPdf = function (f) { return f.type === 'application/pdf' || extOf(f.name) === 'pdf'; };
  var isImg = function (f) { return /^image\//.test(f.type) || ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'heic', 'heif'].indexOf(extOf(f.name)) >= 0; };
  var readBytes = function (f) { return f.arrayBuffer().then(function (b) { return new Uint8Array(b); }); };

  /* ---------- الأيقونات ---------- */
  var ICONS = {
    file: 'M6 3h8l5 5v13H6V3zM14 3v5h5M9 13h7M9 17h5',
    layers: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5',
    scissors: 'M9 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM8.6 7.6L20 19M8.6 16.4L20 5',
    reorder: 'M7 4v16M7 4L4 7M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3',
    crop: 'M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14',
    pencil: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4',
    compress: 'M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7',
    image: 'M4 5h16v14H4V5zM4 16l5-5 4 4 3-3 4 4M16 9.5h.01',
    word: 'M6 3h8l5 5v13H6V3zM14 3v5h5M9 13h7M9 17h7',
    plus: 'M12 5v14M5 12h14',
    up: 'M12 19V5M6 11l6-6 6 6',
    down: 'M12 5v14M6 13l6 6 6-6',
    x: 'M6 6l12 12M18 6L6 18',
    check: 'M5 12l5 5 9-9',
    upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
    rotR: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
    rotL: 'M4 11a8 8 0 1 1 2.3 5.7M4 4v7h7',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    back: 'M5 12h14M13 6l6 6-6 6',
    theme: 'M12 3a9 9 0 1 0 0 18V3z',
    all: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    hand: 'M8 12V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1a5 5 0 0 1-4-2l-3-4a1.5 1.5 0 0 1 2.3-1.8L8 15',
    pen2: 'M3 18c3-7 5 1 8-3s4-7 10-6M17 20l4-4',
    marker: 'M14 4l6 6-8 8H7l-1-1v-4l8-9zM5 21h14',
    box: 'M4 8h16v8H4zM7 12h10',
    type: 'M5 6V4h14v2M12 4v16M9 20h6',
    rect: 'M4 6h16v12H4z',
    circle: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
    line: 'M5 19L19 5',
    arrow: 'M5 19L19 5M10 5h9v9',
    eraser: 'M4 16l9-9 7 7-5 5H8l-4-3zM10 10l7 7',
    undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3'
  };
  function ico(name) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS[name] + '"/></svg>'; }

  /* ---------- نوافذ ورسائل ---------- */
  var toastTimer;
  function toast(msg, err) {
    var t = $('#toast');
    t.textContent = msg; t.className = 'toast' + (err ? ' err' : ''); t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, err ? 6000 : 3000);
  }
  function busyShow(text) { $('#busy-t').textContent = text; $('#busy-b').style.width = '0'; $('#busy').hidden = false; return tick(40); }
  function busyHide() { $('#busy').hidden = true; }
  function busyProgress(frac, text) {
    $('#busy-b').style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%';
    if (text) $('#busy-t').textContent = text;
    return tick(0);
  }
  function work(label, fn) {
    return busyShow(label).then(fn).catch(function (e) {
      console.error(e);
      toast(e && e.message ? e.message : 'حدث خطأ غير متوقع', true);
    }).then(busyHide);
  }

  /* ---------- حفظ الملفات ---------- */
  var downloadsP;
  function getDownloads() {
    if (!downloadsP) {
      downloadsP = (window.claude && typeof window.claude.use === 'function')
        ? window.claude.use('downloads').catch(function () { return null; })
        : Promise.resolve(null);
    }
    return downloadsP;
  }
  /* يرجع: saved | declined | failed */
  function saveBlob(blob, filename) {
    return getDownloads().then(function (dl) {
      if (dl) {
        return dl.save({ filename: filename, data: blob }).then(function () { return 'saved'; }, function (e) {
          if (e && e.code === 'declined') return 'declined';
          if (e && e.code === 'rate_limited') { toast('انتظر لحظة ثم أعد المحاولة', true); return 'declined'; }
          return fallbackSave(blob, filename);
        });
      }
      return fallbackSave(blob, filename);
    });
  }
  function fallbackSave(blob, filename) {
    return Promise.resolve().then(function () {
      var f = new File([blob], filename, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        return navigator.share({ files: [f] }).then(function () { return 'saved'; }, function (e) {
          if (e && e.name === 'AbortError') return 'declined';
          return anchorSave(blob, filename);
        });
      }
      return anchorSave(blob, filename);
    }).catch(function () { return 'failed'; });
  }
  function anchorSave(blob, filename) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    return 'saved';
  }
  function offerFile(o) {
    /* o: {title, detail, blob, filename} */
    var sheet = $('#sheet'), card = $('#sheet-c');
    var url = URL.createObjectURL(o.blob);
    card.innerHTML =
      '<div class="ok">' + ico('check') + '</div>' +
      '<h2 id="sh-t">' + esc(o.title) + '</h2>' +
      '<p>' + esc(o.detail || '') + '</p>' +
      '<span class="fn">' + esc(o.filename) + '</span>' +
      '<div class="acts"><button class="btn ghost" type="button" id="sh-close">إغلاق</button><button class="btn" type="button" id="sh-save">حفظ الملف</button></div>' +
      '<a class="alt" id="sh-open" href="' + url + '" target="_blank" rel="noopener" hidden>إذا لم يظهر الحفظ، افتح الملف من هنا</a>';
    sheet.hidden = false;
    $('#sh-save').focus();
    $('#sh-close').onclick = function () { sheet.hidden = true; };
    $('#sh-save').onclick = function () {
      saveBlob(o.blob, o.filename).then(function (r) {
        if (r === 'saved') { toast('تم الحفظ'); sheet.hidden = true; }
        else if (r === 'failed') { $('#sh-open').hidden = false; toast('تعذر الحفظ المباشر، استخدم رابط فتح الملف', true); }
      });
    };
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('#sheet').hidden = true; });

  /* ---------- المكتبات ---------- */
  var L = window.PDFLib || {};
  function needLib() {
    if (!window.PDFLib) throw new Error('تعذر تحميل مكتبة PDF. تأكد من اتصال الإنترنت ثم أعد فتح الصفحة.');
  }
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.onload = res;
      s.onerror = function () { rej(new Error('تعذر تحميل المكتبة')); };
      document.head.appendChild(s);
    });
  }
  var pdfjsP;
  function getPdfJs() {
    if (!pdfjsP) {
      var base = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
      pdfjsP = loadScript(base + 'pdf.min.js').then(function () {
        return new Promise(function (res, rej) {
          var t0 = Date.now();
          (function wait() {
            if (window.pdfjsLib) return res(window.pdfjsLib);
            if (Date.now() - t0 > 8000) return rej(new Error('تعذر تحميل مكتبة عرض PDF'));
            setTimeout(wait, 50);
          })();
        });
      }).then(function (lib) {
        lib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js';
        return lib;
      });
      pdfjsP.catch(function () { pdfjsP = null; });
    }
    return pdfjsP;
  }
  function renderPageToCanvas(page, maxPx, fixedScale) {
    var v1 = page.getViewport({ scale: 1 });
    var scale = fixedScale || (maxPx / Math.max(v1.width, v1.height));
    var vp = page.getViewport({ scale: scale });
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(vp.width)); canvas.height = Math.max(1, Math.round(vp.height));
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    return page.render({ canvasContext: ctx, canvas: canvas, viewport: vp }).promise.then(function () { return { canvas: canvas, w: v1.width, h: v1.height }; });
  }
  var toBlob = function (canvas, type, q) {
    return new Promise(function (res) { canvas.toBlob(function (b) { res(b); }, type, q); });
  };

  function loadDoc(bytes) {
    needLib();
    return L.PDFDocument.load(bytes, { updateMetadata: false }).catch(function (e) {
      if (e && /encrypt/i.test((e.name || '') + (e.message || ''))) throw new Error('الملف محمي بكلمة مرور. أزل الحماية ثم أعد المحاولة.');
      throw new Error('تعذر قراءة الملف، قد يكون تالفاً.');
    });
  }
  function pdfBlob(bytes) { return new Blob([bytes], { type: 'application/pdf' }); }
  function zipBlob(zip, store) {
    return zip.generateAsync(store ? { type: 'blob', compression: 'STORE' } : { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 9 } });
  }
  function needZip() { if (!window.JSZip) throw new Error('تعذر تحميل مكتبة الضغط. أعد فتح الصفحة.'); }

  /* ---------- مكونات واجهة ---------- */
  function pickerHTML(id, o) {
    return '<div class="picker" data-drop="' + id + '"><input class="vh" type="file" id="' + id + '"' + (o.accept ? ' accept="' + o.accept + '"' : '') + (o.multiple ? ' multiple' : '') + '>' +
      '<label for="' + id + '">' + ico(o.icon || 'upload') + '<b>' + o.label + '</b><span>' + (o.hint || '') + '</span></label></div>';
  }
  function bindPicker(root, id, multiple, filter, cb) {
    var inp = $('#' + id, root), box = $('[data-drop="' + id + '"]', root);
    inp.addEventListener('change', function () {
      var fs = Array.prototype.slice.call(inp.files); inp.value = '';
      fs = fs.filter(filter); if (fs.length) cb(multiple ? fs : fs.slice(0, 1));
    });
    ['dragover', 'dragenter'].forEach(function (ev) { box.addEventListener(ev, function (e) { e.preventDefault(); box.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { box.addEventListener(ev, function (e) { e.preventDefault(); box.classList.remove('over'); }); });
    box.addEventListener('drop', function (e) {
      var fs = Array.prototype.slice.call((e.dataTransfer && e.dataTransfer.files) || []).filter(filter);
      if (fs.length) cb(multiple ? fs : fs.slice(0, 1));
    });
  }
  function actionbar(inner) { return '<div class="actionbar"><div class="in">' + inner + '</div></div>'; }
  function segHTML(id, items, sel) {
    return '<div class="seg" id="' + id + '" role="group">' + items.map(function (it) {
      return '<button type="button" data-v="' + it[0] + '" aria-pressed="' + (it[0] === sel) + '">' + it[1] + '</button>';
    }).join('') + '</div>';
  }
  function bindSeg(root, id, cb) {
    var box = $('#' + id, root);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]'); if (!b) return;
      Array.prototype.forEach.call(box.children, function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
      cb(b.getAttribute('data-v'));
    });
  }
  function optsHTML(id, items, sel) {
    return '<div class="opts" id="' + id + '">' + items.map(function (it) {
      return '<button type="button" data-v="' + it[0] + '" aria-pressed="' + (it[0] === sel) + '"><span class="dot"></span><span><b>' + it[1] + '</b><small>' + (it[2] || '') + '</small></span></button>';
    }).join('') + '</div>';
  }
  function fileInfo(name, meta) {
    return '<div class="fileinfo">' + ico('file') + '<div class="meta" style="min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(name) + '</b><span style="color:var(--muted);font-size:12.5px">' + esc(meta) + '</span></div></div>';
  }
  function rowTools(i, n) {
    return '<button class="tiny" type="button" data-act="up" data-i="' + i + '" aria-label="تحريك للأعلى"' + (i === 0 ? ' disabled' : '') + '>' + ico('up') + '</button>' +
      '<button class="tiny" type="button" data-act="down" data-i="' + i + '" aria-label="تحريك للأسفل"' + (i === n - 1 ? ' disabled' : '') + '>' + ico('down') + '</button>' +
      '<button class="tiny" type="button" data-act="del" data-i="' + i + '" aria-label="حذف">' + ico('x') + '</button>';
  }
  function bindList(box, getItems, rerender) {
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var i = +b.getAttribute('data-i'), act = b.getAttribute('data-act'), items = getItems();
      if (act === 'del') { var gone = items.splice(i, 1)[0]; if (gone && gone.url) URL.revokeObjectURL(gone.url); }
      else if (act === 'up') moveItems(items, [i], -1);
      else if (act === 'down') moveItems(items, [i], 1);
      rerender();
    });
  }

  /* ---------- الأدوات ---------- */
  var TOOLS = [
    { id: 'merge', title: 'دمج', desc: 'اجمع عدة ملفات في ملف واحد.', icon: 'layers', open: openMerge },
    { id: 'split', title: 'فصل', desc: 'افصل الصفحات أو استخرج جزءاً.', icon: 'scissors', open: openSplit },
    { id: 'organize', title: 'ترتيب', desc: 'حرّك الصفحات ودوّرها واحذف.', icon: 'reorder', open: openOrganize },
    { id: 'crop', title: 'قص', desc: 'اقطع الهوامش الزائدة.', icon: 'crop', open: openCrop },
    { id: 'stamp', title: 'نص وصورة', desc: 'ضع نصاً أو شعاراً أو توقيعاً.', icon: 'pencil', open: openStamp },
    { id: 'annotate', title: 'رسم وتعليق', desc: 'اكتب وظلّل وارسم بحرية وأضف أشكالاً.', icon: 'pen2', open: openAnnotate },
    { id: 'compress', title: 'ضغط', desc: 'قلّل حجم PDF والصور وأي ملف.', icon: 'compress', open: openCompress },
    { id: 'images', title: 'صور إلى PDF', desc: 'حوّل صورك إلى ملف واحد.', icon: 'image', open: openImages }
  ];

  /* ===== دمج ===== */
  function openMerge(root) {
    var items = [];
    root.innerHTML =
      '<p class="lead">أضف ملفين أو أكثر ورتّبها، ثم ادمجها في ملف واحد.</p>' +
      pickerHTML('m-in', { label: 'إضافة ملفات PDF', hint: 'اختر من ملفاتك على الجهاز', accept: 'application/pdf,.pdf', multiple: true, icon: 'plus' }) +
      '<div class="list" id="m-list"></div>' +
      actionbar('<button class="btn" type="button" id="m-go" disabled>دمج الملفات</button>');
    var list = $('#m-list', root), go = $('#m-go', root);
    function draw() {
      list.innerHTML = items.map(function (f, i) {
        return '<div class="row"><span class="n">' + (i + 1) + '</span><div class="meta"><b>' + esc(f.name) + '</b><span class="' + (f.err ? 'bad' : '') + '">' + esc(f.err || (f.pages + ' صفحة · ' + fmtSize(f.size))) + '</span></div>' + rowTools(i, items.length) + '</div>';
      }).join('');
      var ok = items.filter(function (f) { return !f.err; }).length;
      go.disabled = ok < 2 || ok !== items.length;
      go.textContent = items.length < 2 ? 'أضف ملفين على الأقل' : 'دمج ' + items.length + ' ملفات';
    }
    bindList(list, function () { return items; }, draw);
    bindPicker(root, 'm-in', true, isPdf, function (fs) {
      work('جاري قراءة الملفات...', function () {
        return fs.reduce(function (p, f) {
          return p.then(function () { return readBytes(f); }).then(function (bytes) {
            return loadDoc(bytes).then(function (d) { items.push({ name: f.name, size: f.size, bytes: bytes, pages: d.getPageCount() }); },
              function (e) { items.push({ name: f.name, size: f.size, err: e.message }); });
          });
        }, Promise.resolve()).then(draw);
      });
    });
    go.addEventListener('click', function () {
      work('جاري الدمج...', function () {
        needLib();
        return L.PDFDocument.create().then(function (out) {
          var total = 0;
          return items.reduce(function (p, f, k) {
            return p.then(function () { return loadDoc(f.bytes); }).then(function (src) {
              return out.copyPages(src, src.getPageIndices());
            }).then(function (pages) {
              pages.forEach(function (pg) { out.addPage(pg); }); total += pages.length;
              return busyProgress((k + 1) / items.length);
            });
          }, Promise.resolve()).then(function () { return out.save(); }).then(function (bytes) {
            offerFile({ title: 'تم دمج الملفات', detail: total + ' صفحة · ' + fmtSize(bytes.length), blob: pdfBlob(bytes), filename: 'ملف_مدمج.pdf' });
          });
        });
      });
    });
    draw();
  }

  /* ===== فصل ===== */
  function openSplit(root) {
    var S = { file: null, bytes: null, pages: 0, mode: 'each' };
    var hints = { each: '', chunks: 'عدد الصفحات في كل جزء', extract: 'الصفحات المطلوبة، مثل 1-3,5,8-10', del: 'الصفحات المراد حذفها، مثل 2,4-6' };
    root.innerHTML =
      '<p class="lead">افصل كل صفحة في ملف، أو قسّم الملف، أو استخرج صفحات محددة، أو احذف ما لا تحتاجه.</p>' +
      pickerHTML('s-in', { label: 'اختيار ملف PDF', hint: 'ملف واحد', accept: 'application/pdf,.pdf', icon: 'upload' }) +
      '<div id="s-info"></div>' +
      '<div class="panel" id="s-panel" hidden><h3>نوع العملية</h3>' +
      optsHTML('s-mode', [['each', 'كل صفحة في ملف مستقل', 'يُحفظ الناتج في ملف ZIP'], ['chunks', 'تقسيم إلى أجزاء', 'عدد ثابت من الصفحات في كل جزء (ZIP)'], ['extract', 'استخراج صفحات', 'ملف PDF جديد بالصفحات المحددة'], ['del', 'حذف صفحات', 'يحفظ الباقي في ملف جديد']], 'each') +
      '<label class="field" id="s-fw" hidden><span id="s-lab"></span><input type="text" id="s-val" inputmode="text" autocomplete="off"></label></div>' +
      actionbar('<button class="btn" type="button" id="s-go" disabled>تنفيذ</button>');
    var go = $('#s-go', root);
    bindPicker(root, 's-in', false, isPdf, function (fs) {
      work('جاري قراءة الملف...', function () {
        return readBytes(fs[0]).then(function (b) { return loadDoc(b).then(function (d) {
          S.file = fs[0]; S.bytes = b; S.pages = d.getPageCount();
          $('#s-info', root).innerHTML = fileInfo(S.file.name, S.pages + ' صفحة · ' + fmtSize(S.file.size));
          $('#s-panel', root).hidden = false; go.disabled = false;
        }); });
      });
    });
    var modeBox = $('#s-mode', root);
    modeBox.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]'); if (!b) return;
      Array.prototype.forEach.call(modeBox.children, function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
      S.mode = b.getAttribute('data-v');
      var fw = $('#s-fw', root); fw.hidden = S.mode === 'each';
      $('#s-lab', root).textContent = hints[S.mode];
      $('#s-val', root).setAttribute('inputmode', S.mode === 'chunks' ? 'numeric' : 'text');
    });
    go.addEventListener('click', function () {
      work('جاري التنفيذ...', function () {
        needLib();
        var val = $('#s-val', root).value, name = stem(S.file.name);
        return loadDoc(S.bytes).then(function (src) {
          var total = S.pages;
          function sub(idxs) { return L.PDFDocument.create().then(function (d) { return d.copyPages(src, idxs).then(function (ps) { ps.forEach(function (p) { d.addPage(p); }); return d.save(); }); }); }
          if (S.mode === 'extract' || S.mode === 'del') {
            var sel = parsePages(val, total, false), keep;
            if (S.mode === 'del') {
              var drop = {}; sel.forEach(function (n) { drop[n] = 1; });
              keep = range(1, total).filter(function (n) { return !drop[n]; });
              if (!keep.length) throw new Error('لا يمكن حذف كل الصفحات');
            } else keep = sel;
            return sub(keep.map(function (n) { return n - 1; })).then(function (bytes) {
              offerFile({ title: S.mode === 'del' ? 'تم حذف الصفحات' : 'تم استخراج الصفحات', detail: keep.length + ' صفحة · ' + fmtSize(bytes.length), blob: pdfBlob(bytes), filename: name + (S.mode === 'del' ? '_بعد_الحذف.pdf' : '_مستخرج.pdf') });
            });
          }
          needZip();
          var groups = [];
          if (S.mode === 'each') range(0, total - 1).forEach(function (i) { groups.push([i]); });
          else {
            var size = parseInt(normDigits(val), 10);
            if (!(size >= 1)) throw new Error('أدخل عدداً صحيحاً أكبر من صفر');
            for (var s = 0; s < total; s += size) groups.push(range(s, Math.min(s + size, total) - 1));
          }
          var zip = new window.JSZip(), digits = String(groups.length).length;
          return groups.reduce(function (p, g, k) {
            return p.then(function () { return sub(g); }).then(function (bytes) {
              var n = String(k + 1); while (n.length < digits) n = '0' + n;
              zip.file(name + (S.mode === 'each' ? '_صفحة_' : '_جزء_') + n + '.pdf', bytes);
              return busyProgress((k + 1) / groups.length);
            });
          }, Promise.resolve()).then(function () { return zipBlob(zip, true); }).then(function (blob) {
            offerFile({ title: 'تم الفصل', detail: groups.length + ' ملف داخل ZIP · ' + fmtSize(blob.size), blob: blob, filename: name + '_ملفات.zip' });
          });
        });
      });
    });
  }

  /* ===== ترتيب الصفحات ===== */
  function openOrganize(root) {
    var S = { file: null, bytes: null, order: [], sel: {}, thumbs: {}, token: 0 };
    root.innerHTML =
      '<p class="lead">اضغط على الصفحات لتحديدها، ثم دوّرها أو حرّكها أو احذفها.</p>' +
      pickerHTML('o-in', { label: 'اختيار ملف PDF', hint: 'ملف واحد', accept: 'application/pdf,.pdf', icon: 'upload' }) +
      '<div id="o-body" hidden>' +
      '<div class="tools" id="o-tools">' +
      '<button type="button" data-a="all">' + ico('all') + 'تحديد الكل</button>' +
      '<button type="button" data-a="rotR" data-need>' + ico('rotR') + 'تدوير يمين</button>' +
      '<button type="button" data-a="rotL" data-need>' + ico('rotL') + 'تدوير يسار</button>' +
      '<button type="button" data-a="up" data-need>' + ico('up') + 'للأمام</button>' +
      '<button type="button" data-a="down" data-need>' + ico('down') + 'للخلف</button>' +
      '<button type="button" data-a="del" data-need>' + ico('trash') + 'حذف</button></div>' +
      '<div class="pages" id="o-grid"></div></div>' +
      actionbar('<button class="btn" type="button" id="o-go" disabled>حفظ الملف الجديد</button>');
    var grid = $('#o-grid', root), go = $('#o-go', root);
    function selected() { return S.order.map(function (o, i) { return S.sel[o.n] ? i : -1; }).filter(function (i) { return i >= 0; }); }
    function draw() {
      grid.innerHTML = '';
      S.order.forEach(function (o) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'pg'; b.setAttribute('data-n', o.n); b.setAttribute('aria-pressed', S.sel[o.n] ? 'true' : 'false');
        b.setAttribute('aria-label', 'صفحة ' + o.n);
        b.innerHTML = '<span class="tick">' + ico('check') + '</span><span class="th"></span><span class="no">' + o.n + '</span>';
        var th = b.querySelector('.th'), c = S.thumbs[o.n];
        if (c) { th.appendChild(c); c.style.transform = o.rot ? 'rotate(' + o.rot + 'deg)' + (o.rot % 180 ? ' scale(.74)' : '') : ''; }
        else th.innerHTML = '<span class="ph">' + o.n + '</span>';
        grid.appendChild(b);
      });
      var n = selected().length;
      Array.prototype.forEach.call($('#o-tools', root).querySelectorAll('[data-need]'), function (b) { b.disabled = !n; });
      go.disabled = !S.order.length;
    }
    grid.addEventListener('click', function (e) {
      var b = e.target.closest('.pg'); if (!b) return;
      var n = +b.getAttribute('data-n'); S.sel[n] = !S.sel[n]; draw();
    });
    $('#o-tools', root).addEventListener('click', function (e) {
      var b = e.target.closest('button[data-a]'); if (!b || b.disabled) return;
      var a = b.getAttribute('data-a'), sel = selected();
      if (a === 'all') { var every = sel.length === S.order.length; S.order.forEach(function (o) { S.sel[o.n] = !every; }); }
      else if (a === 'rotR' || a === 'rotL') sel.forEach(function (i) { S.order[i].rot = (S.order[i].rot + (a === 'rotR' ? 90 : 270)) % 360; });
      else if (a === 'up') moveItems(S.order, sel, -1);
      else if (a === 'down') moveItems(S.order, sel, 1);
      else if (a === 'del') {
        if (sel.length >= S.order.length) { toast('لا يمكن حذف كل الصفحات', true); return; }
        S.order = S.order.filter(function (o) { return !S.sel[o.n]; }); S.sel = {};
      }
      draw();
    });
    function makeThumbs(token) {
      getPdfJs().then(function (lib) {
        return lib.getDocument({ data: S.bytes.slice() }).promise.then(function (doc) {
          var chain = Promise.resolve();
          range(1, doc.numPages).forEach(function (n) {
            chain = chain.then(function () {
              if (S.token !== token) return null;
              return doc.getPage(n).then(function (pg) { return renderPageToCanvas(pg, 220); }).then(function (r) {
                if (S.token !== token) return;
                S.thumbs[n] = r.canvas;
                var host = grid.querySelector('.pg[data-n="' + n + '"] .th');
                var cur = S.order.filter(function (o) { return o.n === n; })[0];
                if (host && cur) { host.innerHTML = ''; host.appendChild(r.canvas); r.canvas.style.transform = cur.rot ? 'rotate(' + cur.rot + 'deg)' + (cur.rot % 180 ? ' scale(.74)' : '') : ''; }
              });
            });
          });
          return chain;
        });
      }).catch(function () { /* بدون معاينات: تبقى أرقام الصفحات */ });
    }
    bindPicker(root, 'o-in', false, isPdf, function (fs) {
      work('جاري قراءة الملف...', function () {
        return readBytes(fs[0]).then(function (b) { return loadDoc(b).then(function (d) {
          S.file = fs[0]; S.bytes = b; S.thumbs = {}; S.sel = {}; S.token++;
          S.order = range(1, d.getPageCount()).map(function (n) { return { n: n, rot: 0 }; });
          $('#o-body', root).hidden = false; draw(); makeThumbs(S.token);
        }); });
      });
    });
    go.addEventListener('click', function () {
      work('جاري الحفظ...', function () {
        return loadDoc(S.bytes).then(function (src) {
          return L.PDFDocument.create().then(function (out) {
            return out.copyPages(src, S.order.map(function (o) { return o.n - 1; })).then(function (pages) {
              pages.forEach(function (p, i) {
                var o = S.order[i];
                if (o.rot) p.setRotation(L.degrees((p.getRotation().angle + o.rot) % 360));
                out.addPage(p);
              });
              return out.save();
            });
          });
        }).then(function (bytes) {
          offerFile({ title: 'تم حفظ الترتيب الجديد', detail: S.order.length + ' صفحة · ' + fmtSize(bytes.length), blob: pdfBlob(bytes), filename: stem(S.file.name) + '_مرتّب.pdf' });
        });
      });
    });
  }

  /* ===== قص ===== */
  function unrotatedMargins(rot, l, r, t, b) {
    if (rot === 90) return [t, b, r, l];
    if (rot === 180) return [r, l, b, t];
    if (rot === 270) return [b, t, l, r];
    return [l, r, t, b];
  }
  function openCrop(root) {
    var S = { file: null, bytes: null, pages: 0 };
    root.innerHTML =
      '<p class="lead">اقطع الأطراف الزائدة من صفحات الملف.</p>' +
      pickerHTML('c-in', { label: 'اختيار ملف PDF', hint: 'ملف واحد', accept: 'application/pdf,.pdf', icon: 'upload' }) +
      '<div id="c-info"></div>' +
      '<div class="panel"><h3>مقدار القص من كل جهة (سنتيمتر)</h3><div class="two">' +
      ['left:اليسار', 'right:اليمين', 'top:الأعلى', 'bottom:الأسفل'].map(function (s) { var p = s.split(':'); return '<label class="field" style="margin-top:0"><span>' + p[1] + '</span><input type="text" inputmode="decimal" id="c-' + p[0] + '" value="0" autocomplete="off"></label>'; }).join('') +
      '</div><label class="field"><span>الصفحات (اتركه فارغاً للكل)</span><input type="text" id="c-pages" placeholder="مثال: 1-3,5" autocomplete="off"></label>' +
      '<p class="hint">القص يُخفي الأطراف ويصغّر الصفحة، لكن الجزء المقصوص قد يبقى داخل الملف تقنياً. لا تعتمد عليه لإخفاء معلومات حساسة.</p></div>' +
      actionbar('<button class="btn" type="button" id="c-go" disabled>قص وحفظ</button>');
    var go = $('#c-go', root);
    bindPicker(root, 'c-in', false, isPdf, function (fs) {
      work('جاري قراءة الملف...', function () {
        return readBytes(fs[0]).then(function (b) { return loadDoc(b).then(function (d) {
          S.file = fs[0]; S.bytes = b; S.pages = d.getPageCount();
          $('#c-info', root).innerHTML = fileInfo(S.file.name, S.pages + ' صفحة · ' + fmtSize(S.file.size)); go.disabled = false;
        }); });
      });
    });
    go.addEventListener('click', function () {
      work('جاري القص...', function () {
        var v = {}; ['left', 'right', 'top', 'bottom'].forEach(function (k) { var x = num($('#c-' + k, root).value || '0'); if (isNaN(x) || x < 0) throw new Error('تحقق من قيم القص'); v[k] = x * 28.3465; });
        if (!(v.left || v.right || v.top || v.bottom)) throw new Error('أدخل مقدار القص في جهة واحدة على الأقل');
        var targets = parsePages($('#c-pages', root).value, S.pages, true), set = {}; targets.forEach(function (n) { set[n] = 1; });
        return loadDoc(S.bytes).then(function (doc) {
          doc.getPages().forEach(function (pg, i) {
            if (!set[i + 1]) return;
            var rot = ((pg.getRotation().angle % 360) + 360) % 360;
            var m = unrotatedMargins(rot, v.left, v.right, v.top, v.bottom);
            var box = pg.getCropBox();
            var w = box.width - m[0] - m[1], h = box.height - m[2] - m[3];
            if (w < 10 || h < 10) throw new Error('القص كبير جداً على الصفحة ' + (i + 1));
            pg.setCropBox(box.x + m[0], box.y + m[3], w, h);
            pg.setMediaBox(box.x + m[0], box.y + m[3], w, h);
          });
          return doc.save();
        }).then(function (bytes) {
          offerFile({ title: 'تم القص', detail: targets.length + ' صفحة · ' + fmtSize(bytes.length), blob: pdfBlob(bytes), filename: stem(S.file.name) + '_مقصوص.pdf' });
        });
      });
    });
  }

  /* ===== نص وصورة ===== */
  var POS = [[0, 0], [0.5, 0], [1, 0], [0, 0.5], [0.5, 0.5], [1, 0.5], [0, 1], [0.5, 1], [1, 1]];
  function textToPng(text, ptSize, color) {
    var scale = 3, px = ptSize * scale, lines = text.split(/\r?\n/);
    var fam = '"IBM Plex Sans Arabic","Segoe UI",Tahoma,system-ui,sans-serif';
    var font = '600 ' + px + 'px ' + fam;
    var ready = document.fonts && document.fonts.load ? document.fonts.load(font, text).catch(function () {}) : Promise.resolve();
    return ready.then(function () {
      var c = document.createElement('canvas'), ctx = c.getContext('2d');
      ctx.font = font;
      var rtl = /[֐-ࣿ]/.test(text);
      var wmax = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }));
      var pad = px * 0.15, lh = px * 1.35;
      c.width = Math.ceil(wmax + pad * 2); c.height = Math.ceil(lh * lines.length + pad * 2);
      ctx = c.getContext('2d'); ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = 'middle';
      ctx.direction = rtl ? 'rtl' : 'ltr'; ctx.textAlign = 'center';
      lines.forEach(function (l, i) { ctx.fillText(l, c.width / 2, pad + lh * (i + 0.5)); });
      return toBlob(c, 'image/png').then(readBytes).then(function (bytes) { return { bytes: bytes, w: c.width / scale, h: c.height / scale }; });
    });
  }
  function drawStamp(page, img, iw, ih, fx, fy) {
    var mb = page.getMediaBox(), rot = ((page.getRotation().angle % 360) + 360) % 360;
    var w = mb.width, h = mb.height, M = 28;
    var VW = rot % 180 ? h : w, VH = rot % 180 ? w : h;
    if (iw > VW - 2 * M) { var k = (VW - 2 * M) / iw; iw *= k; ih *= k; }
    if (ih > VH - 2 * M) { var k2 = (VH - 2 * M) / ih; iw *= k2; ih *= k2; }
    var vx = M + fx * (VW - 2 * M - iw), vy = VH - M - ih - fy * (VH - 2 * M - ih), x, y;
    if (rot === 0) { x = vx; y = vy; }
    else if (rot === 90) { x = w - vy; y = vx; }
    else if (rot === 180) { x = w - vx; y = h - vy; }
    else { x = vy; y = h - vx; }
    page.drawImage(img, { x: mb.x + x, y: mb.y + y, width: iw, height: ih, rotate: L.degrees(rot) });
  }
  function openStamp(root) {
    var S = { file: null, bytes: null, pages: 0, kind: 'text', img: null, pos: 8, size: 'm' };
    root.innerHTML =
      '<p class="lead">اكتب نصاً أو ضع شعاراً أو توقيعاً على صفحات الملف. تدعم الكتابة العربية.</p>' +
      pickerHTML('t-in', { label: 'اختيار ملف PDF', hint: 'ملف واحد', accept: 'application/pdf,.pdf', icon: 'upload' }) +
      '<div id="t-info"></div>' +
      '<div class="panel"><h3>ما الذي تريد إضافته؟</h3>' + segHTML('t-kind', [['text', 'نص'], ['image', 'صورة أو شعار']], 'text') +
      '<div id="t-text"><label class="field"><span>النص</span><textarea id="t-txt" placeholder="مثال: سري" dir="auto"></textarea></label>' +
      '<div class="two"><label class="field"><span>اللون</span><input type="color" id="t-col" value="#1b1b1d"></label></div></div>' +
      '<div id="t-image" hidden>' + pickerHTML('t-img', { label: 'اختيار صورة', hint: 'PNG أو JPG', accept: 'image/png,image/jpeg,.png,.jpg,.jpeg', icon: 'image' }) + '<p class="hint" id="t-imgname"></p></div>' +
      '<label class="field"><span>الحجم</span></label>' + segHTML('t-size', [['s', 'صغير'], ['m', 'متوسط'], ['l', 'كبير']], 'm') +
      '<label class="field"><span>الموضع على الصفحة</span></label><div class="pos" id="t-pos">' + POS.map(function (p, i) { return '<button type="button" data-i="' + i + '" aria-label="الموضع ' + (i + 1) + '" aria-pressed="' + (i === 8) + '"></button>'; }).join('') + '</div>' +
      '<label class="field"><span>الصفحات (اتركه فارغاً للكل)</span><input type="text" id="t-pages" placeholder="مثال: 1-3,5" autocomplete="off"></label>' +
      '<p class="hint">تُضاف العناصر الجديدة فقط، ولا يتغير النص الموجود أصلاً في الملف.</p></div>' +
      actionbar('<button class="btn" type="button" id="t-go" disabled>تطبيق وحفظ</button>');
    var go = $('#t-go', root);
    bindPicker(root, 't-in', false, isPdf, function (fs) {
      work('جاري قراءة الملف...', function () {
        return readBytes(fs[0]).then(function (b) { return loadDoc(b).then(function (d) {
          S.file = fs[0]; S.bytes = b; S.pages = d.getPageCount();
          $('#t-info', root).innerHTML = fileInfo(S.file.name, S.pages + ' صفحة · ' + fmtSize(S.file.size)); go.disabled = false;
        }); });
      });
    });
    bindSeg(root, 't-kind', function (v) { S.kind = v; $('#t-text', root).hidden = v !== 'text'; $('#t-image', root).hidden = v !== 'image'; });
    bindSeg(root, 't-size', function (v) { S.size = v; });
    bindPicker(root, 't-img', false, function (f) { return /^image\/(png|jpe?g)$/.test(f.type) || /\.(png|jpe?g)$/i.test(f.name); }, function (fs) {
      readBytes(fs[0]).then(function (b) { S.img = { bytes: b, png: /png$/i.test(fs[0].type) || /\.png$/i.test(fs[0].name) }; $('#t-imgname', root).textContent = fs[0].name; });
    });
    $('#t-pos', root).addEventListener('click', function (e) {
      var b = e.target.closest('button[data-i]'); if (!b) return;
      S.pos = +b.getAttribute('data-i');
      Array.prototype.forEach.call($('#t-pos', root).children, function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
    });
    go.addEventListener('click', function () {
      work('جاري التطبيق...', function () {
        needLib();
        var text = $('#t-txt', root).value.trim();
        if (S.kind === 'text' && !text) throw new Error('اكتب النص الذي تريد إضافته');
        if (S.kind === 'image' && !S.img) throw new Error('اختر الصورة أولاً');
        var targets = parsePages($('#t-pages', root).value, S.pages, true);
        var fx = POS[S.pos][0], fy = POS[S.pos][1];
        return loadDoc(S.bytes).then(function (doc) {
          var prep;
          if (S.kind === 'text') {
            var pt = { s: 14, m: 24, l: 40 }[S.size];
            prep = textToPng(text, pt, $('#t-col', root).value).then(function (r) { return doc.embedPng(r.bytes).then(function (img) { return { img: img, w: r.w, h: r.h }; }); });
          } else {
            var emb = S.img.png ? doc.embedPng(S.img.bytes) : doc.embedJpg(S.img.bytes);
            prep = emb.then(function (img) { return { img: img, w: img.width, h: img.height }; });
          }
          return prep.then(function (p) {
            var pages = doc.getPages();
            targets.forEach(function (n) {
              var pg = pages[n - 1], mb = pg.getMediaBox(), vw = ((pg.getRotation().angle % 360) + 360) % 180 ? mb.height : mb.width;
              var iw = p.w, ih = p.h;
              if (S.kind === 'image') { iw = vw * { s: 0.2, m: 0.35, l: 0.55 }[S.size]; ih = iw * p.h / p.w; }
              drawStamp(pg, p.img, iw, ih, fx, fy);
            });
            return doc.save();
          });
        }).then(function (bytes) {
          offerFile({ title: 'تمت الإضافة', detail: targets.length + ' صفحة · ' + fmtSize(bytes.length), blob: pdfBlob(bytes), filename: stem(S.file.name) + '_معدّل.pdf' });
        });
      });
    });
  }

  /* ===== ضغط ===== */
  var LEVELS = {
    light: { q: 0.85, side: 3000, dpi: 150, pq: 0.8, name: 'خفيف', hint: 'جودة قريبة من الأصل' },
    medium: { q: 0.7, side: 2000, dpi: 110, pq: 0.65, name: 'متوسط', hint: 'توازن بين الحجم والجودة' },
    strong: { q: 0.5, side: 1400, dpi: 80, pq: 0.5, name: 'قوي', hint: 'أصغر حجم مع نقص واضح في الجودة' }
  };
  function decodeImage(src) {
    if (window.createImageBitmap) {
      return createImageBitmap(src).catch(function () { return decodeViaTag(src); });
    }
    return decodeViaTag(src);
  }
  function decodeViaTag(blob) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(blob), im = new Image();
      im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('تعذر قراءة الصورة')); }; im.src = u;
    });
  }
  function drawScaled(img, maxSide, whiteBg) {
    var w = img.width || img.naturalWidth, h = img.height || img.naturalHeight, k = Math.min(1, maxSide / Math.max(w, h));
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    var ctx = c.getContext('2d');
    if (whiteBg) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  /* يعيد ضغط الصور المضمّنة داخل PDF (JPEG ثم Flate/PNG) مع بقاء النص كما هو */
  function inflateBytes(bytes) {
    var ds = new DecompressionStream('deflate'), w = ds.writable.getWriter();
    w.write(bytes); w.close();
    return new Response(ds.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function unfilterPng(raw, W, H, comps) {
    var rb = W * comps, out = new Uint8Array(rb * H), prev = new Uint8Array(rb);
    for (var y = 0; y < H; y++) {
      var ft = raw[y * (rb + 1)], src = y * (rb + 1) + 1, cur = out.subarray(y * rb, (y + 1) * rb);
      for (var x = 0; x < rb; x++) {
        var v = raw[src + x], a = x >= comps ? cur[x - comps] : 0, b = prev[x], c = x >= comps ? prev[x - comps] : 0, p;
        if (ft === 0) p = 0;
        else if (ft === 1) p = a;
        else if (ft === 2) p = b;
        else if (ft === 3) p = (a + b) >> 1;
        else { var pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); p = (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
        cur[x] = (v + p) & 255;
      }
      prev = cur;
    }
    return out;
  }
  function flateToCanvas(bytes, W, H, comps, predictor) {
    return inflateBytes(bytes).then(function (raw) {
      var px = predictor >= 10 ? unfilterPng(raw, W, H, comps) : raw;
      if (px.length < W * H * comps) throw new Error('bad image');
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var ctx = c.getContext('2d'), id = ctx.createImageData(W, H), d = id.data, n = W * H, i;
      if (comps === 3) for (i = 0; i < n; i++) { d[i * 4] = px[i * 3]; d[i * 4 + 1] = px[i * 3 + 1]; d[i * 4 + 2] = px[i * 3 + 2]; d[i * 4 + 3] = 255; }
      else for (i = 0; i < n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = px[i]; d[i * 4 + 3] = 255; }
      ctx.putImageData(id, 0, 0);
      return c;
    });
  }
  function recompressEmbeddedJpegs(doc, cfg) {
    var P = L, ctx = doc.context, jobs = [], N = function (k) { return P.PDFName.of(k); };
    var numOf = function (o) { o = ctx.lookup(o); return o && o.asNumber ? o.asNumber() : NaN; };
    var canInflate = typeof DecompressionStream === 'function';
    ctx.enumerateIndirectObjects().forEach(function (pair) {
      var ref = pair[0], obj = pair[1];
      if (!(obj instanceof P.PDFRawStream)) return;
      var d = obj.dict;
      if (d.get(N('Subtype')) !== N('Image')) return;
      if (d.has(N('Mask')) || d.has(N('Decode')) || d.has(N('ImageMask'))) return;
      var f = ctx.lookup(d.get(N('Filter')));
      if (f instanceof P.PDFArray) { if (f.size() !== 1) return; f = ctx.lookup(f.get(0)); }
      if (f === N('DCTDecode')) { jobs.push({ ref: ref, obj: obj, kind: 'jpg' }); return; }
      if (f !== N('FlateDecode') || !canInflate) return;
      var cs = ctx.lookup(d.get(N('ColorSpace'))), comps = cs === N('DeviceRGB') ? 3 : (cs === N('DeviceGray') ? 1 : 0);
      var W = numOf(d.get(N('Width'))), H = numOf(d.get(N('Height'))), bpc = numOf(d.get(N('BitsPerComponent')));
      if (!comps || bpc !== 8 || !(W > 0) || !(H > 0) || W * H > 36e6 || obj.getContents().length < 30000) return;
      var dp = ctx.lookup(d.get(N('DecodeParms'))), pred = 1;
      if (dp instanceof P.PDFArray) { if (dp.size() !== 1) return; dp = ctx.lookup(dp.get(0)); }
      if (dp && dp.get) {
        var pr = dp.get(N('Predictor')); pred = pr ? numOf(pr) : 1;
        if (!(pred === 1 || pred >= 10)) return;
        var cc = dp.get(N('Columns')), co = dp.get(N('Colors'));
        if ((cc && numOf(cc) !== W) || (co && numOf(co) !== comps)) return;
      }
      jobs.push({ ref: ref, obj: obj, kind: 'flate', W: W, H: H, comps: comps, pred: pred });
    });
    var changed = 0;
    return jobs.reduce(function (p, j) {
      return p.then(function () {
        var old = j.obj.getContents();
        var src = j.kind === 'jpg' ? decodeImage(new Blob([old], { type: 'image/jpeg' })) : flateToCanvas(old, j.W, j.H, j.comps, j.pred);
        return src.then(function (bmp) {
          var c = drawScaled(bmp, cfg.side, true);
          return toBlob(c, 'image/jpeg', cfg.q).then(readBytes).then(function (nb) {
            if (nb.length >= old.length * 0.95) return;
            var nd = ctx.obj({ Type: 'XObject', Subtype: 'Image', Width: c.width, Height: c.height, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode' });
            var sm = j.obj.dict.get(N('SMask')); if (sm) nd.set(N('SMask'), sm);
            ctx.assign(j.ref, P.PDFRawStream.of(nd, nb)); changed++;
          });
        }).catch(function () { /* نتجاوز الصورة التي يتعذر فكها */ });
      });
    }, Promise.resolve()).then(function () { return changed; });
  }
  function compressPdfSmart(bytes, cfg) {
    return loadDoc(bytes).then(function (doc) {
      return recompressEmbeddedJpegs(doc, cfg).then(function () { return doc.save({ useObjectStreams: true }); });
    });
  }
  function compressPdfRaster(bytes, cfg, onProg) {
    return getPdfJs().then(function (lib) {
      return lib.getDocument({ data: bytes.slice() }).promise.then(function (pdf) {
        return L.PDFDocument.create().then(function (out) {
          var chain = Promise.resolve();
          range(1, pdf.numPages).forEach(function (n) {
            chain = chain.then(function () { return pdf.getPage(n); }).then(function (pg) {
              var v1 = pg.getViewport({ scale: 1 });
              return renderPageToCanvas(pg, 0, cfg.dpi / 72).then(function (r) {
                return toBlob(r.canvas, 'image/jpeg', cfg.pq).then(readBytes).then(function (jb) {
                  r.canvas.width = 0;
                  return out.embedJpg(jb).then(function (img) {
                    var page = out.addPage([v1.width, v1.height]);
                    page.drawImage(img, { x: 0, y: 0, width: v1.width, height: v1.height });
                    return onProg(n / pdf.numPages);
                  });
                });
              });
            });
          });
          return chain.then(function () { return out.save(); });
        });
      });
    });
  }
  function compressImageFile(file, cfg, pngToJpg) {
    var e = extOf(file.name), jpg = /^jpe?g$/.test(e) || file.type === 'image/jpeg', png = e === 'png' || file.type === 'image/png', webp = e === 'webp' || file.type === 'image/webp';
    return decodeImage(file).then(function (bmp) {
      var asJpeg = jpg || (png && pngToJpg) || (!png && !webp), type = asJpeg ? 'image/jpeg' : (webp ? 'image/webp' : 'image/png');
      var c = drawScaled(bmp, cfg.side, asJpeg);
      return toBlob(c, type, cfg.q).then(function (b) {
        var ext = b.type === 'image/jpeg' ? 'jpg' : (b.type === 'image/webp' ? 'webp' : 'png');
        return { blob: b, name: stem(file.name) + '_مضغوط.' + ext };
      });
    });
  }
  function zipOne(file) {
    needZip();
    var z = new window.JSZip(); z.file(file.name, file);
    return zipBlob(z, false).then(function (b) { return { blob: b, name: stem(file.name) + '.zip' }; });
  }
  function openCompress(root) {
    var items = [], S = { level: 'medium', pdfMode: 'smart', pngJpg: false, busy: false };
    root.innerHTML =
      '<p class="lead">أضف أي ملفات. ملفات PDF والصور تُضغط، وأي صيغة أخرى تُحزم في ZIP.</p>' +
      pickerHTML('z-in', { label: 'إضافة ملفات', hint: 'PDF أو صور أو أي صيغة', multiple: true, icon: 'plus' }) +
      '<div class="list" id="z-list"></div>' +
      '<div class="panel"><h3>مستوى الضغط</h3>' + segHTML('z-level', [['light', 'خفيف'], ['medium', 'متوسط'], ['strong', 'قوي']], 'medium') +
      '<p class="hint" id="z-hint">' + LEVELS.medium.hint + '</p>' +
      '<h3 style="margin-top:16px">طريقة ضغط PDF</h3>' +
      optsHTML('z-pdf', [['smart', 'ذكي (موصى به)', 'يضغط الصور داخل الملف ويبقي النص كما هو'], ['raster', 'قوي: تحويل الصفحات إلى صور', 'أصغر حجم، لكن لا يمكن تحديد النص بعد ذلك']], 'smart') +
      '<label class="field"><span><input type="checkbox" id="z-png" style="width:18px;height:18px;vertical-align:-3px;margin-inline-end:8px">تحويل صور PNG إلى JPG لتوفير أكبر</span></label></div>' +
      actionbar('<button class="btn" type="button" id="z-go" disabled>بدء الضغط</button><button class="btn ghost" type="button" id="z-all" hidden>حفظ الكل في ملف مضغوط</button>');
    var list = $('#z-list', root), go = $('#z-go', root), all = $('#z-all', root);
    function draw() {
      list.innerHTML = items.map(function (it, i) {
        var st = it.res;
        var meta = !st ? fmtSize(it.file.size) : st.status === 'ok' ? '<span class="ok">' + fmtSize(it.file.size) + ' ← ' + fmtSize(st.blob.size) + ' · وفّرت ' + Math.round((1 - st.blob.size / it.file.size) * 100) + '%</span>'
          : st.status === 'nogain' ? '<span>لم ينقص الحجم. جرّب مستوى أقوى أو طريقة «قوي».</span>' : '<span class="bad">' + esc(st.err) + '</span>';
        var act = st && st.status === 'ok' ? '<button class="btn ghost small" type="button" data-act="save" data-i="' + i + '">حفظ</button>' : '';
        return '<div class="row"><span class="n">' + (i + 1) + '</span><div class="meta"><b>' + esc(it.file.name) + '</b>' + (meta.charAt(0) === '<' ? meta : '<span>' + meta + '</span>') + '</div>' + act + (S.busy ? '' : '<button class="tiny" type="button" data-act="del" data-i="' + i + '" aria-label="حذف">' + ico('x') + '</button>') + '</div>';
      }).join('');
      go.disabled = !items.length || S.busy;
      all.hidden = !items.some(function (it) { return it.res && it.res.status === 'ok'; });
    }
    list.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var i = +b.getAttribute('data-i'), it = items[i];
      if (b.getAttribute('data-act') === 'del') { items.splice(i, 1); draw(); }
      else if (it && it.res && it.res.blob) saveBlob(it.res.blob, it.res.name).then(function (r) { if (r === 'saved') toast('تم الحفظ'); else if (r === 'failed') toast('تعذر الحفظ', true); });
    });
    bindPicker(root, 'z-in', true, function () { return true; }, function (fs) { fs.forEach(function (f) { items.push({ file: f }); }); draw(); });
    bindSeg(root, 'z-level', function (v) { S.level = v; $('#z-hint', root).textContent = LEVELS[v].hint; });
    var pm = $('#z-pdf', root);
    pm.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]'); if (!b) return;
      Array.prototype.forEach.call(pm.children, function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
      S.pdfMode = b.getAttribute('data-v');
    });
    $('#z-png', root).addEventListener('change', function (e) { S.pngJpg = e.target.checked; });
    go.addEventListener('click', function () {
      S.busy = true; items.forEach(function (it) { it.res = null; }); draw();
      var cfg = LEVELS[S.level];
      work('جاري الضغط...', function () {
        return items.reduce(function (p, it, k) {
          return p.then(function () {
            var f = it.file;
            $('#busy-t').textContent = 'جاري ضغط ' + f.name + ' (' + (k + 1) + ' من ' + items.length + ')';
            var job;
            if (isPdf(f)) {
              needLib();
              job = readBytes(f).then(function (b) {
                return (S.pdfMode === 'raster' ? compressPdfRaster(b, cfg, function (fr) { return busyProgress((k + fr) / items.length); }) : compressPdfSmart(b, cfg))
                  .then(function (out) { return { blob: pdfBlob(out), name: stem(f.name) + '_مضغوط.pdf' }; });
              });
            } else if (isImg(f)) job = compressImageFile(f, cfg, S.pngJpg).catch(function () { return zipOne(f); });
            else job = zipOne(f);
            return job.then(function (r) {
              it.res = r.blob.size < f.size ? { status: 'ok', blob: r.blob, name: r.name } : { status: 'nogain' };
            }, function (e) { it.res = { status: 'err', err: (e && e.message) || 'تعذر ضغط الملف' }; })
              .then(function () { draw(); return busyProgress((k + 1) / items.length); });
          });
        }, Promise.resolve());
      }).then(function () {
        S.busy = false; draw();
        var ok = items.filter(function (it) { return it.res && it.res.status === 'ok'; });
        if (ok.length) {
          var b0 = ok.reduce(function (a, it) { return a + it.file.size; }, 0), a0 = ok.reduce(function (a, it) { return a + it.res.blob.size; }, 0);
          toast('وفّرت ' + fmtSize(b0 - a0) + ' (' + Math.round((1 - a0 / b0) * 100) + '%)');
        } else toast('لم ينقص حجم أي ملف');
      });
    });
    all.addEventListener('click', function () {
      var ok = items.filter(function (it) { return it.res && it.res.status === 'ok'; });
      if (!ok.length) return;
      work('جاري التجميع...', function () {
        needZip();
        var z = new window.JSZip(), used = {};
        ok.forEach(function (it) { var n = it.res.name; while (used[n]) n = '_' + n; used[n] = 1; z.file(n, it.res.blob); });
        return zipBlob(z, true).then(function (blob) { offerFile({ title: 'ملفات مضغوطة', detail: ok.length + ' ملف · ' + fmtSize(blob.size), blob: blob, filename: 'ملفات_مضغوطة.zip' }); });
      });
    });
    draw();
  }

  /* ===== صور إلى PDF ===== */
  function openImages(root) {
    var items = [], S = { size: 'a4' };
    root.innerHTML =
      '<p class="lead">أضف صورك ورتّبها، ثم حوّلها إلى ملف PDF واحد.</p>' +
      pickerHTML('i-in', { label: 'إضافة صور', hint: 'من المعرض أو من الملفات', accept: 'image/*', multiple: true, icon: 'image' }) +
      '<div class="list" id="i-list"></div>' +
      '<div class="panel"><h3>حجم الصفحة</h3>' + segHTML('i-size', [['a4', 'صفحة A4'], ['orig', 'حجم الصورة']], 'a4') + '</div>' +
      actionbar('<button class="btn" type="button" id="i-go" disabled>تحويل إلى PDF</button>');
    var list = $('#i-list', root), go = $('#i-go', root);
    function draw() {
      list.innerHTML = items.map(function (f, i) {
        return '<div class="row"><span class="n">' + (i + 1) + '</span><img class="thumb" alt="" src="' + f.url + '"><div class="meta"><b>' + esc(f.file.name) + '</b><span>' + fmtSize(f.file.size) + '</span></div>' + rowTools(i, items.length) + '</div>';
      }).join('');
      go.disabled = !items.length;
      go.textContent = items.length ? 'تحويل ' + items.length + ' صورة إلى PDF' : 'أضف صورة واحدة على الأقل';
    }
    bindList(list, function () { return items; }, draw);
    bindPicker(root, 'i-in', true, isImg, function (fs) { fs.forEach(function (f) { items.push({ file: f, url: URL.createObjectURL(f) }); }); draw(); });
    bindSeg(root, 'i-size', function (v) { S.size = v; });
    go.addEventListener('click', function () {
      work('جاري التحويل...', function () {
        needLib();
        return L.PDFDocument.create().then(function (doc) {
          return items.reduce(function (p, it, k) {
            return p.then(function () { return decodeImage(it.file); }).then(function (bmp) {
              var c = drawScaled(bmp, 3500, true), iw = c.width, ih = c.height;
              return toBlob(c, 'image/jpeg', 0.9).then(readBytes).then(function (jb) {
                c.width = 0;
                return doc.embedJpg(jb).then(function (img) {
                  var page;
                  if (S.size === 'orig') {
                    page = doc.addPage([iw * 72 / 150, ih * 72 / 150]);
                    page.drawImage(img, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
                  } else {
                    var land = iw > ih, PW = land ? 841.89 : 595.28, PH = land ? 595.28 : 841.89, m = 28;
                    var s = Math.min((PW - 2 * m) / iw, (PH - 2 * m) / ih), w = iw * s, h = ih * s;
                    page = doc.addPage([PW, PH]);
                    page.drawImage(img, { x: (PW - w) / 2, y: (PH - h) / 2, width: w, height: h });
                  }
                  return busyProgress((k + 1) / items.length);
                });
              });
            });
          }, Promise.resolve()).then(function () { return doc.save(); });
        }).then(function (bytes) {
          offerFile({ title: 'تم إنشاء الملف', detail: items.length + ' صفحة · ' + fmtSize(bytes.length), blob: pdfBlob(bytes), filename: 'صور.pdf' });
        });
      });
    });
    draw();
  }

  /* ===== رسم وتعليق ===== */
  var PEN_W = [1.5, 3, 6], HL_W = [12, 18, 26], TXT_S = [14, 22, 36];
  var PALETTE = ['#1b1b1d', '#d32f2f', '#1565c0', '#2e7d32', '#FFD400', '#ef6c00', '#7b1fa2'];
  var ATOOLS = [['pan', 'تمرير', 'hand'], ['pen', 'قلم', 'pen2'], ['hl', 'تظليل', 'marker'], ['box', 'مربع تحديد', 'box'], ['text', 'نص', 'type'], ['rect', 'مستطيل', 'rect'], ['ellipse', 'دائرة', 'circle'], ['line', 'خط', 'line'], ['arrow', 'سهم', 'arrow'], ['erase', 'ممحاة', 'eraser']];
  var TXT_FAM = '"IBM Plex Sans Arabic","Segoe UI",Tahoma,system-ui,sans-serif';
  function hexRgb(h) { return L.rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255); }
  function distSeg(p, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0;
    t = Math.max(0, Math.min(1, t));
    var x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1];
    return Math.sqrt(x * x + y * y);
  }
  function hitItem(it, p, thr) {
    if (it.t === 'text') return Math.abs(p[0] - it.x) <= it.bw / 2 + thr && Math.abs(p[1] - it.y) <= it.bh / 2 + thr;
    if (it.fill) {
      var xs = it.pts.map(function (q) { return q[0]; }), ys = it.pts.map(function (q) { return q[1]; });
      return p[0] >= Math.min.apply(null, xs) - thr && p[0] <= Math.max.apply(null, xs) + thr && p[1] >= Math.min.apply(null, ys) - thr && p[1] <= Math.max.apply(null, ys) + thr;
    }
    for (var i = 1; i < it.pts.length; i++) if (distSeg(p, it.pts[i - 1], it.pts[i]) <= it.w / 2 + thr) return true;
    return it.pts.length === 1 && Math.hypot(p[0] - it.pts[0][0], p[1] - it.pts[0][1]) <= it.w / 2 + thr;
  }
  function measureText(text, size) {
    var c = document.createElement('canvas').getContext('2d'); c.font = '600 ' + size + 'px ' + TXT_FAM;
    var lines = text.split(/\r?\n/), wm = Math.max.apply(null, lines.map(function (l) { return c.measureText(l).width; }));
    return { w: wm + size * 0.3, h: size * 1.35 * lines.length + size * 0.3 };
  }
  function drawItem(ctx, it, k) {
    ctx.save();
    if (it.t === 'text') {
      var lines = it.text.split(/\r?\n/), lh = it.size * 1.35;
      ctx.font = '600 ' + (it.size * k) + 'px ' + TXT_FAM; ctx.fillStyle = it.color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.direction = /[֐-ࣿ]/.test(it.text) ? 'rtl' : 'ltr';
      lines.forEach(function (l, i) { ctx.fillText(l, it.x * k, (it.y + (i - (lines.length - 1) / 2) * lh) * k); });
    } else {
      ctx.globalAlpha = it.alpha || 1; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
      it.pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0] * k, p[1] * k); else ctx.moveTo(p[0] * k, p[1] * k); });
      if (it.closed) ctx.closePath();
      if (it.fill) { ctx.fillStyle = it.color; ctx.fill(); } else { ctx.strokeStyle = it.color; ctx.lineWidth = it.w * k; ctx.stroke(); }
    }
    ctx.restore();
  }
  function applyAnnotations(doc, page, list, dim) {
    var cb = page.getCropBox(), rot = ((page.getRotation().angle % 360) + 360) % 360, w = cb.width, h = cb.height;
    var VW = rot % 180 ? h : w, VH = rot % 180 ? w : h, sx = VW / dim.VW, sy = VH / dim.VH;
    function nat(x, y) {
      var vx = x * sx, vyb = VH - y * sy, r;
      if (rot === 90) r = [w - vyb, vx]; else if (rot === 180) r = [w - vx, h - vyb]; else if (rot === 270) r = [vyb, h - vx]; else r = [vx, vyb];
      return [cb.x + r[0], cb.y + r[1]];
    }
    var chain = Promise.resolve();
    list.forEach(function (it) {
      if (it.t === 'path') {
        var d = it.pts.map(function (p, i) { var n = nat(p[0], p[1]); return (i ? 'L' : 'M') + n[0].toFixed(2) + ' ' + (-n[1]).toFixed(2); }).join(' ') + (it.closed ? ' Z' : '');
        var c = hexRgb(it.color);
        if (it.fill) page.drawSvgPath(d, { x: 0, y: 0, color: c, opacity: it.alpha });
        else page.drawSvgPath(d, { x: 0, y: 0, borderColor: c, borderWidth: it.w * (sx + sy) / 2, borderOpacity: it.alpha, borderLineCap: L.LineCapStyle.Round });
      } else {
        chain = chain.then(function () { return textToPng(it.text, it.size, it.color); }).then(function (r) {
          return doc.embedPng(r.bytes).then(function (img) {
            var c0 = nat(it.x - r.w / 2, it.y + r.h / 2);
            page.drawImage(img, { x: c0[0], y: c0[1], width: r.w, height: r.h, rotate: L.degrees(rot) });
          });
        });
      }
    });
    return chain;
  }
  function openAnnotate(root) {
    var S = { bytes: null, file: null, pdf: null, n: 0, cur: 1, tool: 'pan', wi: 1, ann: {}, hist: [], dims: {}, view: null, task: null, drag: null, token: 0,
      col: { pen: PALETTE[0], hl: '#FFD400', box: '#FFD400', text: PALETTE[0], rect: PALETTE[1], ellipse: PALETTE[1], line: PALETTE[1], arrow: PALETTE[1] } };
    root.innerHTML =
      '<p class="lead">اكتب وظلّل وارسم بحرية وأضف أشكالاً فوق صفحات الملف.</p>' +
      pickerHTML('a-in', { label: 'اختيار ملف PDF', hint: 'ملف واحد', accept: 'application/pdf,.pdf', icon: 'upload' }) +
      '<div id="a-ed" hidden>' +
      '<div class="atools"><div class="trow" id="a-tools">' + ATOOLS.map(function (t) { return '<button class="tb" type="button" data-t="' + t[0] + '" aria-pressed="' + (t[0] === 'pan') + '">' + ico(t[2]) + '<span>' + t[1] + '</span></button>'; }).join('') + '</div>' +
      '<div class="trow crow" id="a-cols" hidden>' + PALETTE.map(function (c) { return '<button class="sw" type="button" data-c="' + c + '" style="background:' + c + '" aria-label="لون" aria-pressed="false"></button>'; }).join('') +
      '<span class="sep"></span>' + [8, 12, 17].map(function (d, i) { return '<button class="wb" type="button" data-w="' + i + '" aria-label="السماكة أو الحجم ' + (i + 1) + '" aria-pressed="' + (i === 1) + '"><i style="width:' + d + 'px;height:' + d + 'px"></i></button>'; }).join('') + '</div></div>' +
      '<div class="stage" id="a-stage"><canvas id="a-base"></canvas><canvas class="ov" id="a-ov"></canvas></div>' +
      '<div class="pnav"><button class="btn ghost small" type="button" id="a-prev">السابق</button><span id="a-pg"></span><button class="btn ghost small" type="button" id="a-next">التالي</button></div>' +
      '<p class="hint">اختر «تمرير» للتنقل داخل الصفحة. التظليل ومربع التحديد يوضعان فوق النص بحرية ولا يلتصقان به تلقائياً. ما تضيفه يُدمج في الصفحة عند الحفظ.</p></div>' +
      actionbar('<button class="btn ghost" type="button" id="a-undo" disabled style="flex:none;width:104px">تراجع</button><button class="btn" type="button" id="a-go" disabled>حفظ PDF</button>');
    var stage = $('#a-stage', root), base = $('#a-base', root), ov = $('#a-ov', root), bctx = base.getContext('2d'), octx = ov.getContext('2d');
    var go = $('#a-go', root), undoBtn = $('#a-undo', root);
    $('#a-undo', root).insertAdjacentHTML('afterbegin', ico('undo') + ' ');
    undoBtn.style.display = 'flex'; undoBtn.style.alignItems = 'center'; undoBtn.style.justifyContent = 'center'; undoBtn.style.gap = '6px';

    function items() { return S.ann[S.cur] || (S.ann[S.cur] = []); }
    function total() { return Object.keys(S.ann).reduce(function (a, k) { return a + S.ann[k].length; }, 0); }
    function pt(e) { var r = ov.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * S.view.VW, (e.clientY - r.top) / r.height * S.view.VH]; }
    function redraw(extra) {
      if (!S.view) return;
      octx.clearRect(0, 0, ov.width, ov.height);
      items().forEach(function (it) { drawItem(octx, it, S.view.k); });
      if (extra) drawItem(octx, extra, S.view.k);
    }
    function refresh() {
      $('#a-pg', root).textContent = 'صفحة ' + S.cur + ' من ' + S.n;
      $('#a-prev', root).disabled = S.cur <= 1; $('#a-next', root).disabled = S.cur >= S.n;
      undoBtn.disabled = !S.hist.length; go.disabled = !total();
    }
    function showPage(n) {
      S.cur = n; var tk = ++S.token; refresh();
      if (S.task) { try { S.task.cancel(); } catch (e) { /* تجاهل */ } S.task = null; }
      return S.pdf.getPage(n).then(function (pg) {
        if (tk !== S.token) return;
        var v1 = pg.getViewport({ scale: 1 }), cssW = Math.max(200, Math.min(root.clientWidth || 340, 760)), dpr = Math.min(window.devicePixelRatio || 1, 2);
        var vp = pg.getViewport({ scale: cssW * dpr / v1.width });
        base.width = Math.round(vp.width); base.height = Math.round(vp.height); ov.width = base.width; ov.height = base.height;
        stage.style.width = cssW + 'px'; stage.style.height = (cssW * v1.height / v1.width) + 'px';
        S.view = { VW: v1.width, VH: v1.height, k: base.width / v1.width, cssW: cssW }; S.dims[n] = { VW: v1.width, VH: v1.height };
        bctx.fillStyle = '#fff'; bctx.fillRect(0, 0, base.width, base.height);
        redraw();
        S.task = pg.render({ canvasContext: bctx, canvas: base, viewport: vp });
        return S.task.promise.then(function () { S.task = null; }, function () { /* أُلغي العرض */ });
      });
    }
    function setTool(t) {
      S.tool = t;
      Array.prototype.forEach.call($('#a-tools', root).children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-t') === t ? 'true' : 'false'); });
      var showCols = t !== 'pan' && t !== 'erase'; $('#a-cols', root).hidden = !showCols;
      Array.prototype.forEach.call($('#a-cols', root).querySelectorAll('.sw'), function (b) { b.setAttribute('aria-pressed', S.col[t] === b.getAttribute('data-c') ? 'true' : 'false'); });
      ov.style.touchAction = t === 'pan' ? 'pan-y pinch-zoom' : 'none';
      ov.style.cursor = t === 'pan' ? 'default' : 'crosshair';
    }
    $('#a-tools', root).addEventListener('click', function (e) { var b = e.target.closest('[data-t]'); if (b) setTool(b.getAttribute('data-t')); });
    $('#a-cols', root).addEventListener('click', function (e) {
      var c = e.target.closest('[data-c]'), w = e.target.closest('[data-w]');
      if (c) { S.col[S.tool] = c.getAttribute('data-c'); setTool(S.tool); }
      if (w) {
        S.wi = +w.getAttribute('data-w');
        Array.prototype.forEach.call($('#a-cols', root).querySelectorAll('.wb'), function (b) { b.setAttribute('aria-pressed', b === w ? 'true' : 'false'); });
      }
    });
    function rectPts(a, b) { return [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]], [a[0], a[1]]]; }
    function buildItem(d) {
      var t = S.tool, c = S.col[t], a = d.p0, b = d.p1, w = PEN_W[S.wi];
      if (t === 'pen' || t === 'hl') {
        var pts = d.pts.length < 2 ? [a, [a[0] + 0.1, a[1]]] : d.pts;
        return { t: 'path', color: c, w: t === 'pen' ? w : HL_W[S.wi], alpha: t === 'hl' ? 0.35 : 1, pts: pts };
      }
      var dx = b[0] - a[0], dy = b[1] - a[1];
      if (Math.hypot(dx, dy) < 3) return null;
      if (t === 'box') return { t: 'path', color: c, w: 0, alpha: 0.35, fill: true, closed: true, pts: rectPts(a, b) };
      if (t === 'rect') return { t: 'path', color: c, w: w, alpha: 1, closed: true, pts: rectPts(a, b) };
      if (t === 'ellipse') {
        var cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, rx = Math.abs(dx) / 2, ry = Math.abs(dy) / 2, ps = [];
        for (var i = 0; i <= 72; i++) ps.push([cx + rx * Math.cos(i / 72 * 2 * Math.PI), cy + ry * Math.sin(i / 72 * 2 * Math.PI)]);
        return { t: 'path', color: c, w: w, alpha: 1, closed: true, pts: ps };
      }
      if (t === 'line') return { t: 'path', color: c, w: w, alpha: 1, pts: [a, b] };
      if (t === 'arrow') {
        var ang = Math.atan2(dy, dx), len = Math.max(12, w * 4.5);
        return { t: 'path', color: c, w: w, alpha: 1, pts: [a, b, [b[0] - len * Math.cos(ang - 0.45), b[1] - len * Math.sin(ang - 0.45)], b, [b[0] - len * Math.cos(ang + 0.45), b[1] - len * Math.sin(ang + 0.45)]] };
      }
      return null;
    }
    function eraseAt(p) {
      var list = items(), thr = 14 * S.view.VW / S.view.cssW;
      for (var i = list.length - 1; i >= 0; i--) {
        if (hitItem(list[i], p, thr)) { S.hist.push({ t: 'del', page: S.cur, item: list[i], idx: i }); list.splice(i, 1); redraw(); refresh(); return; }
      }
    }
    function askText(p) {
      var sheet = $('#sheet'), card = $('#sheet-c');
      card.innerHTML = '<h2 id="sh-t">إضافة نص</h2><label class="field" style="text-align:start"><span>النص</span><textarea id="a-txt" dir="auto" placeholder="اكتب هنا"></textarea></label>' +
        '<div class="acts"><button class="btn ghost" type="button" id="a-cancel">إلغاء</button><button class="btn" type="button" id="a-add">إضافة</button></div>';
      sheet.hidden = false; setTimeout(function () { var t = $('#a-txt'); if (t) t.focus(); }, 50);
      $('#a-cancel').onclick = function () { sheet.hidden = true; };
      $('#a-add').onclick = function () {
        var text = $('#a-txt').value.replace(/\s+$/, '');
        if (!text.trim()) { sheet.hidden = true; return; }
        var size = TXT_S[S.wi], m = measureText(text, size);
        var it = { t: 'text', text: text, color: S.col.text, size: size, x: p[0], y: p[1], bw: m.w, bh: m.h };
        items().push(it); S.hist.push({ t: 'add', page: S.cur, item: it });
        sheet.hidden = true; redraw(); refresh();
      };
    }
    ov.addEventListener('pointerdown', function (e) {
      if (S.tool === 'pan' || !S.view || e.button > 0) return;
      e.preventDefault();
      var p = pt(e);
      if (S.tool === 'text') { askText(p); return; }
      try { ov.setPointerCapture(e.pointerId); } catch (x) { /* تجاهل */ }
      if (S.tool === 'erase') { S.drag = { erase: true }; eraseAt(p); return; }
      S.drag = { p0: p, p1: p, pts: [p] };
    });
    ov.addEventListener('pointermove', function (e) {
      var d = S.drag; if (!d) return;
      e.preventDefault();
      var p = pt(e);
      if (d.erase) { eraseAt(p); return; }
      d.p1 = p;
      var last = d.pts[d.pts.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 1) d.pts.push(p);
      redraw(buildItem(d));
    });
    function endDrag() {
      var d = S.drag; S.drag = null;
      if (!d || d.erase) return;
      var it = buildItem(d);
      if (it) { items().push(it); S.hist.push({ t: 'add', page: S.cur, item: it }); }
      redraw(); refresh();
    }
    ov.addEventListener('pointerup', endDrag);
    ov.addEventListener('pointercancel', function () { S.drag = null; redraw(); });
    undoBtn.addEventListener('click', function () {
      var h = S.hist.pop(); if (!h) return;
      var list = S.ann[h.page] || (S.ann[h.page] = []);
      if (h.t === 'add') { var i = list.indexOf(h.item); if (i >= 0) list.splice(i, 1); } else list.splice(h.idx, 0, h.item);
      if (h.page !== S.cur) showPage(h.page); else { redraw(); refresh(); }
      refresh();
    });
    $('#a-prev', root).addEventListener('click', function () { if (S.cur > 1) showPage(S.cur - 1); });
    $('#a-next', root).addEventListener('click', function () { if (S.cur < S.n) showPage(S.cur + 1); });
    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { if (document.body.contains(stage) && S.pdf) showPage(S.cur); }, 250);
    });
    bindPicker(root, 'a-in', false, isPdf, function (fs) {
      work('جاري فتح الملف...', function () {
        return readBytes(fs[0]).then(function (b) { return loadDoc(b).then(function (d) {
          return getPdfJs().then(function (lib) { return lib.getDocument({ data: b.slice() }).promise; }).then(function (pdf) {
            S.file = fs[0]; S.bytes = b; S.pdf = pdf; S.n = pdf.numPages; S.ann = {}; S.hist = []; S.dims = {};
            $('#a-ed', root).hidden = false; setTool('pan');
            return showPage(1);
          });
        }); });
      });
    });
    go.addEventListener('click', function () {
      work('جاري الحفظ...', function () {
        needLib();
        return loadDoc(S.bytes).then(function (doc) {
          var pages = doc.getPages(), chain = Promise.resolve();
          Object.keys(S.ann).forEach(function (k) {
            var list = S.ann[k]; if (!list.length) return;
            chain = chain.then(function () { return applyAnnotations(doc, pages[k - 1], list, S.dims[k]); });
          });
          return chain.then(function () { return doc.save(); });
        }).then(function (bytes) {
          offerFile({ title: 'تم حفظ التعليقات', detail: total() + ' عنصر · ' + fmtSize(bytes.length), blob: pdfBlob(bytes), filename: stem(S.file.name) + '_معلّق.pdf' });
        });
      });
    });
    refresh();
  }

  /* ---------- الرئيسية والتنقل ---------- */
  var view = $('#view');
  $('#back').innerHTML = ico('back');
  $('#theme').innerHTML = ico('theme');
  $('#mark').innerHTML = ico('file');

  var CAT = { merge: 'org', split: 'org', organize: 'org', crop: 'edit', stamp: 'edit', annotate: 'edit', compress: 'opt', images: 'conv' };
  var CATS = [['all', 'كل الأدوات'], ['org', 'تنظيم'], ['opt', 'تحسين'], ['edit', 'تحرير'], ['conv', 'تحويل']];
  var homeCat = 'all';
  function home() {
    $('#ttl').textContent = 'أدوات PDF'; $('#back').hidden = true;
    view.className = 'wrap';
    function cards() {
      var list = TOOLS.filter(function (t) { return homeCat === 'all' || CAT[t.id] === homeCat; });
      var html = list.map(function (t) {
        return '<a class="card" data-cat="' + CAT[t.id] + '" href="#' + t.id + '"><span class="ico">' + ico(t.icon) + '</span><span><b>' + t.title + '</b><small>' + t.desc + '</small></span></a>';
      }).join('');
      if (homeCat === 'all' || homeCat === 'conv') html += '<div class="card off" data-cat="conv" aria-disabled="true"><span class="ico">' + ico('word') + '</span><span><b>وورد و PDF</b><small>التحويل بين Word وPDF متاح في نسخة الكمبيوتر فقط.</small></span></div>';
      return html;
    }
    view.innerHTML =
      '<section class="hero"><h1>كل أدوات PDF التي تحتاجها في مكان واحد</h1><p>ادمج وافصل ورتّب وقصّ واكتب وارسم واضغط ملفاتك بسهولة. كل شيء يعمل داخل متصفحك، وملفاتك لا تُرفع إلى أي خادم.</p></section>' +
      '<div class="chips" role="group" aria-label="تصنيف الأدوات">' + CATS.map(function (c) { return '<button class="chip" type="button" data-c="' + c[0] + '" aria-pressed="' + (c[0] === homeCat) + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      '<div class="grid" id="grid">' + cards() + '</div>' +
      '<p class="note">يمكنك إضافة هذه الصفحة إلى الشاشة الرئيسية من قائمة المتصفح لتفتحها كتطبيق.</p>';
    $('.chips', view).addEventListener('click', function (e) {
      var b = e.target.closest('[data-c]'); if (!b) return;
      homeCat = b.getAttribute('data-c');
      Array.prototype.forEach.call(this.children, function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
      $('#grid', view).innerHTML = cards();
    });
  }
  function route() {
    var id = (location.hash || '').replace('#', ''), tool = TOOLS.filter(function (t) { return t.id === id; })[0];
    $('#sheet').hidden = true;
    if (!tool) { home(); return; }
    $('#ttl').textContent = 'أدوات PDF'; $('#back').hidden = false;
    view.className = 'wrap tool';
    view.innerHTML = '';
    tool.open(view);
    view.insertAdjacentHTML('afterbegin', '<header class="thead"><span class="tico" data-cat="' + CAT[tool.id] + '">' + ico(tool.icon) + '</span><div><h1>' + tool.title + '</h1><p>' + tool.desc + '</p></div></header>');
    window.scrollTo(0, 0);
  }
  $('.brand').addEventListener('click', function () { location.hash = ''; if (!location.hash) route(); });
  $('#back').addEventListener('click', function () { location.hash = ''; if (!location.hash) route(); });
  window.addEventListener('hashchange', route);

  /* الثيم: تلقائي ← رمادي ← هادئ ← داكن */
  var MODES = [['auto', 'تلقائي'], ['gray', 'رمادي فاتح'], ['sage', 'هادئ'], ['dark', 'داكن']], mode = 0;
  function applyMode() {
    var r = document.documentElement, m = MODES[mode][0];
    if (m === 'auto') { r.removeAttribute('data-theme'); r.removeAttribute('data-tone'); }
    else if (m === 'gray') { r.setAttribute('data-theme', 'light'); r.removeAttribute('data-tone'); }
    else if (m === 'sage') { r.setAttribute('data-theme', 'light'); r.setAttribute('data-tone', 'sage'); }
    else { r.setAttribute('data-theme', 'dark'); r.removeAttribute('data-tone'); }
  }
  try { var saved = parseInt(localStorage.getItem('pdf-tools-theme'), 10); if (saved >= 0 && saved < MODES.length) mode = saved; } catch (e) { /* التخزين غير متاح */ }
  applyMode();
  $('#theme').addEventListener('click', function () {
    mode = (mode + 1) % MODES.length; applyMode();
    try { localStorage.setItem('pdf-tools-theme', String(mode)); } catch (e) { /* التخزين غير متاح */ }
    toast('الثيم: ' + MODES[mode][1]);
  });

  if (!window.PDFLib) toast('تعذر تحميل مكتبة PDF. تأكد من اتصال الإنترنت.', true);
  route();
})();
