/**
 * FashionStudio — Core（共享状态 + 工具函数）
 * 所有模块通过 window.FS 共享状态
 */
(function () {
  'use strict';

  // ===================== 共享命名空间 =====================
  const FS = window.FS = window.FS || {};

  // ===================== 全局状态 =====================
  FS.S = {
    tab:          'creative',
    subType:      {},
    count:        2,
    aspect:       'auto',
    quality:      '1K',
    model:        localStorage.getItem('fs_default_model') || 'flash',
    prompt:       '',
    promptRefImages: [],
    refImages:    { main: [] },
    results:      [],
    enhancing:    false,
    tabLabel:     '创意生图',
    // Wan 专属状态
    wan: {
      imageModel: localStorage.getItem('fs_wan_image_model') || 'wan2.7-image',
      videoResolution: '1080P',
      videoRatio: '16:9',
      videoDuration: 5,
      imageN: 1,
      thinkingMode: true,
      videoPollTimer: null,
      videoMode: 't2v'
    }
  };

  // ===================== DOM 工具 =====================
  FS.$ = id => document.getElementById(id);
  FS.$$ = sel => document.querySelectorAll(sel);

  // ===================== 对话流状态 =====================
  FS.session = null;
  FS.agentOn = false;
  FS.busy = false;
  FS.isNearBottom = true;
  FS.selectedStyle = null;

  // Lightbox 状态
  FS.lbImages = [];
  FS.lbIndex = 0;

  // Lightbox (旧版结果) 状态
  FS._lightboxStoreId = null;

  // IndexedDB 会话存储
  FS._imageStoreMap = {};
  FS._currentSessionId = null;

  // Agent 优化结果暂存
  FS._lastAgentResult = null;

  // ===================== 工具函数 =====================

  /** 文件转 Base64 */
  FS.fileToBase64 = function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => resolve(e.target.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  /** HTML 转义 */
  FS.escHtml = function escHtml(s) {
    if (!s) return '';
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };

  /** 另一种 HTML 转义（基于 DOM，防 XSS） */
  FS.escapeHtml = function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  };

  /** 格式化时间（对话消息时间戳） */
  FS.formatTime = function formatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  /** 格式化时间（历史记录） */
  FS.fmtTime = function fmtTime(ts) {
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  };

  /** 生成唯一图片 ID */
  FS.generateImgId = function generateImgId() {
    return 'img_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 8);
  };

  /** 获取图片源（兼容 base64 和 URL） */
  FS.getImgSrc = function getImgSrc(item) {
    if (item.isBase64 && item.b64_json) return 'data:image/png;base64,' + item.b64_json;
    return item.url || '';
  };

  /** 宽高 → 宽高比字符串 */
  FS._dimsToAspect = function _dimsToAspect(w, h) {
    if (!w || !h) return 'auto';
    const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
    return `${w / gcd(w, h)}:${h / gcd(w, h)}`;
  };

  /** 多图合成为单张 canvas dataURL */
  FS.compositeImages = function compositeImages(base64Array, autoAspect = false) {
    return new Promise((resolve, reject) => {
      const count = base64Array.length;
      const fail = () => reject(new Error('参考图加载失败'));
      if (count === 0) { resolve({ dataUrl: null, width: 1024, height: 1024 }); return; }

      let firstW = 1024, firstH = 1024;
      const loadedCount = { v: 0 };

      const tryResolve = () => {
        if (loadedCount.v < count) return;
        if (autoAspect) {
          const canvas = document.createElement('canvas'); canvas.width = firstW; canvas.height = firstH;
          const ctx = canvas.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, firstW, firstH);
          const img0 = new Image();
          img0.onload = () => {
            const scale = Math.min(firstW / img0.width, firstH / img0.height);
            const dw = img0.width * scale, dh = img0.height * scale;
            ctx.drawImage(img0, (firstW - dw) / 2, (firstH - dh) / 2, dw, dh);
            resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.92), width: firstW, height: firstH });
          };
          img0.onerror = fail; img0.src = base64Array[0];
        } else {
          const cols = count <= 1 ? 1 : count <= 4 ? 2 : 3;
          const rows = Math.ceil(count / cols); const cell = 512; const gap = 8;
          const canvas = document.createElement('canvas'); canvas.width = cols * cell; canvas.height = rows * cell;
          const ctx = canvas.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
          base64Array.forEach((src, i) => {
            const img = new Image();
            img.onload = () => {
              const col = i % cols, row = Math.floor(i / cols), x = col * cell + gap, y = row * cell + gap, sz = cell - gap * 2;
              const minDim = Math.min(img.width, img.height);
              ctx.drawImage(img, (img.width - minDim) / 2, (img.height - minDim) / 2, minDim, minDim, x, y, sz, sz);
              if (i === count - 1) resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.92), width: canvas.width, height: canvas.height });
            };
            img.onerror = fail; img.src = src;
          });
        }
      };

      const img0 = new Image();
      img0.onload = () => { firstW = img0.width; firstH = img0.height; loadedCount.v++; if (loadedCount.v === count) tryResolve(); };
      img0.onerror = fail; img0.src = base64Array[0];
      for (let i = 1; i < count; i++) {
        const img = new Image();
        img.onload = () => { loadedCount.v++; if (loadedCount.v === count) tryResolve(); };
        img.onerror = fail; img.src = base64Array[i];
      }
    });
  };

  // ===================== Toast =====================
  FS.showToast = function showToast(msg, type = 'default') {
    const container = FS.$('toastContainer'); if (!container) return;
    const el = document.createElement('div'); el.className = `toast toast--${type}`; el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => { el.style.animation = 'toastOut .3s ease forwards'; setTimeout(() => el.remove(), 300); }, 3000);
  };

})();
