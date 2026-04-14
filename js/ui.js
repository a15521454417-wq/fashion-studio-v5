/**
 * FashionStudio — UI（历史记录/设置/上传/Lightbox/键盘/模板/画笔抠图）
 * 依赖：core.js (window.FS), generator.js (FS.showResults, FS.saveToHistory), image_store.js (ImageStore)
 */
(function () {
  'use strict';
  const FS = window.FS;
  const S = FS.S;
  const $ = FS.$;
  const $$ = FS.$$;
  const showToast = FS.showToast;

  // ===================== 历史记录 =====================
  const HISTORY_KEY = 'fs_history';
  const MAX_HISTORY = 50;

  FS.bindHistory = function bindHistory() {
    $('btnHistory')?.addEventListener('click', () => { $('historyPanel')?.classList.add('open'); $('historyOverlay')?.classList.add('open'); FS.renderHistory(); });
    $('closeHistory')?.addEventListener('click', FS.closeHistoryPanel);
    $('historyOverlay')?.addEventListener('click', FS.closeHistoryPanel);
    $('clearHistory')?.addEventListener('click', () => {
      localStorage.removeItem(HISTORY_KEY);
      if (ImageStore.isAvailable()) ImageStore.clearAll().catch(() => {});
      FS.renderHistory();
    });
  };

  FS.closeHistoryPanel = function closeHistoryPanel() { $('historyPanel')?.classList.remove('open'); $('historyOverlay')?.classList.remove('open'); };

  FS.saveToHistory = function saveToHistory(entry) {
    try {
      const cleanResults = (entry.results || []).map(r => {
        if (r._storeId) return { _storeId: r._storeId, revised_prompt: r.revised_prompt };
        if (r.isBase64 && r.b64_json) return { isBase64: true, revised_prompt: r.revised_prompt };
        return { url: r.url, revised_prompt: r.revised_prompt };
      });
      const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
      list.unshift({ ...entry, results: cleanResults, time: Date.now() });
      if (list.length > MAX_HISTORY) list.splice(MAX_HISTORY);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
    } catch {}
  };

  FS.renderHistory = async function renderHistory() {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    const container = $('historyList'); if (!container) return;
    if (list.length === 0) { container.innerHTML = '<div class="history-empty">暂无历史记录</div>'; return; }
    const idbAvailable = ImageStore.isAvailable();
    let idbSessions = [];
    if (idbAvailable) { try { idbSessions = await ImageStore.getAllSessions(); } catch {} }
    const sessionMap = {};
    idbSessions.forEach(s => { sessionMap[s.id] = s; });
    const historyItems = list.map((item, idx) => {
      let matchedSession = null;
      if (idbAvailable) { for (const s of idbSessions) { if (Math.abs(s.createdAt - item.time) < 10000) { matchedSession = s; break; } } }
      return { ...item, idx, matchedSession };
    });
    container.innerHTML = historyItems.map(item => `
      <div class="history-item" data-idx="${item.idx}">
        <div class="history-item__meta">
          <span class="history-item__tab">${FS.TAB_INFO[item.tab]?.title || item.tab}</span>
          <span class="history-item__time">${FS.fmtTime(item.time)}</span>
        </div>
        <p class="history-item__prompt">${item.prompt?.slice(0, 80)}…</p>
        <div class="history-item__thumbs" data-session-id="${item.matchedSession?.id || ''}">
          ${item.matchedSession ? '<span class="history-item__loading">加载中...</span>' : (item.results || []).slice(0, 3).map(r => {
            const src = r._storeId ? '' : FS.getImgSrc(r);
            return src ? `<img class="history-item__thumb" src="${src}" alt="thumb" />` : (r._storeId ? `<div class="history-item__thumb history-item__thumb--placeholder">💾</div>` : `<div class="history-item__thumb history-item__thumb--placeholder">✂️</div>`);
          }).join('')}
        </div>
      </div>`).join('');
    if (idbAvailable) {
      historyItems.forEach(item => {
        if (!item.matchedSession) return;
        const thumbsEl = container.querySelector(`[data-session-id="${item.matchedSession.id}"]`);
        if (!thumbsEl) return;
        Promise.all(item.matchedSession.imageIds.slice(0, 3).map(id => ImageStore.getThumbUrl(id))).then(urls => {
          thumbsEl.innerHTML = urls.filter(Boolean).map(url => `<img class="history-item__thumb" src="${url}" alt="thumb" />`).join('') || '<div class="history-item__thumb history-item__thumb--placeholder">✂️</div>';
        }).catch(() => { thumbsEl.innerHTML = '<div class="history-item__thumb history-item__thumb--placeholder">✂️</div>'; });
      });
    }
    container.querySelectorAll('.history-item').forEach(el => {
      const idx = parseInt(el.dataset.idx);
      el.addEventListener('click', () => {
        const entry = list[idx];
        FS.restoreFromHistory(entry);
        const sessionId = el.querySelector('[data-session-id]')?.dataset.sessionId;
        if (sessionId && ImageStore.isAvailable()) {
          ImageStore.getSessionImages(sessionId).then(sessionData => {
            if (sessionData && sessionData.images.length) {
              FS._currentSessionId = sessionId;
              sessionData.images.forEach(img => { FS._imageStoreMap[img.id] = { blob: img.blob, thumbUrl: img.thumbUrl }; });
              const results = sessionData.images.map(img => ({ _storeId: img.id, _thumbUrl: img.thumbUrl, _blob: img.blob, url: URL.createObjectURL(img.blob), revised_prompt: entry.prompt }));
              S.results = results; FS.showResults(results, entry.prompt);
            }
          }).catch(() => {});
        }
        FS.closeHistoryPanel();
      });
    });
  };

  FS.restoreFromHistory = function restoreFromHistory(entry) {
    $('promptInput').value = entry.prompt || ''; S.prompt = entry.prompt || ''; FS.updatePromptCounter();
    FS.switchTab(entry.tab || 'creative');
    if (entry.results?.length) FS.showResults(entry.results, entry.prompt);
  };

  // ===================== 设置 =====================
  FS.toggleEndpointGroups = function toggleEndpointGroups(endpoint) {
    const grsaiGroup = $('grsaiGroup'); const nanoModelGroup = $('nanoModelGroup'); const blooomGroup = $('blooomGroup');
    const isGrsai = endpoint === 'grsai';
    if (grsaiGroup) grsaiGroup.classList.toggle('hidden', !isGrsai);
    if (nanoModelGroup) nanoModelGroup.classList.toggle('hidden', !isGrsai);
    if (blooomGroup) blooomGroup.classList.toggle('hidden', isGrsai);
    const hint = $('endpointHint');
    if (hint) { if (isGrsai) hint.textContent = 'GRS AI 国内直连，支持 Nano Banana 全系列模型，速度快画质好'; else hint.textContent = '选择要使用的 API 端点。两个 BLOOOOM 端点共用同一个 Key'; }
  };

  FS.bindSettings = function bindSettings() {
    $('btnSettings')?.addEventListener('click', () => { $('settingsModal')?.classList.remove('hidden'); FS.loadSettings(); });
    $('closeSettings')?.addEventListener('click', () => { $('settingsModal')?.classList.add('hidden'); });
    $('cancelSettings')?.addEventListener('click', () => { $('settingsModal')?.classList.add('hidden'); });
    $('saveSettings')?.addEventListener('click', FS.saveSettings);
    $$('#endpointSelector .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        $$('#endpointSelector .seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        FS.toggleEndpointGroups(btn.dataset.endpoint);
      });
    });
    const modelSelect = $('nanoModelSelect');
    if (modelSelect) {
      const models = API_CLIENT.getNanoModels();
      modelSelect.innerHTML = '';
      for (const [id, info] of Object.entries(models)) {
        const opt = document.createElement('option'); opt.value = id;
        opt.textContent = `${info.speed} ${info.label} (${info.quality.join('/')})`;
        modelSelect.appendChild(opt);
      }
      modelSelect.value = API_CLIENT.getNanoModel();
      modelSelect.addEventListener('change', () => { API_CLIENT.setNanoModel(modelSelect.value); });
    }
    $$('#agentSourceSelector .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        $$('#agentSourceSelector .seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const source = btn.dataset.source;
        const hint = $('agentSourceHint');
        if (hint) { hint.textContent = source === 'blooom' ? 'BLOOOOM: 使用 gemini-2.5-flash，免费额度内可用' : '百炼: 使用 qwen-turbo，约 ¥0.0008/千 token'; }
        FS.updateAgentStatusDisplay();
      });
    });
  };

  FS.loadSettings = function loadSettings() {
    const cfg = API_CLIENT.getConfig();
    $$('#endpointSelector .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.endpoint === cfg.endpoint));
    FS.toggleEndpointGroups(cfg.endpoint);
    const keyInput = $('apiKeyInput'); if (keyInput) keyInput.value = '';
    const hint = $('apiKeyHint');
    if (hint) hint.textContent = cfg.apiKey ? '已填写，当前会话有效' : '当前会话有效，关闭后需重新输入';
    const grsaiKeyInput = $('grsaiKeyInput'); if (grsaiKeyInput) grsaiKeyInput.value = '';
    const nanoSelect = $('nanoModelSelect'); if (nanoSelect) nanoSelect.value = API_CLIENT.getNanoModel();
    $('outputDir').value = cfg.outputDir || '~/Documents/FashionStudio_Output';
    FS.updateModelInfoDisplay(cfg.defaultModel || 'flash');
    const agentSource = PROMPT_AGENT.getSource();
    $$('#agentSourceSelector .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.source === agentSource));
    const agentHint = $('agentSourceHint');
    if (agentHint) { agentHint.textContent = agentSource === 'blooom' ? 'BLOOOOM: 使用 gemini-2.5-flash，免费额度内可用' : '百炼: 使用 qwen-turbo，约 ¥0.0008/千 token'; }
    const agentModelInput = $('agentModelInput');
    if (agentModelInput) agentModelInput.value = PROMPT_AGENT.getModel();
    FS.updateAgentStatusDisplay();
    const wanKeyInput = $('wanApiKeyInput'); if (wanKeyInput) wanKeyInput.value = '';
    const wanHint = $('wanApiKeyHint');
    if (wanHint) wanHint.textContent = WAN_API.hasKey() ? '已配置' : '阿里云百炼平台 Key，用于万相生图和视频生成';
    const wanStatus = $('wanStatusInfo');
    if (wanStatus) wanStatus.innerHTML = WAN_API.hasKey() ? '<span class="form-badge form-badge--ok">已配置</span><span class="form-hint">万相生图 + 视频可用</span>' : '<span class="form-badge form-badge--wan">未配置</span>';
    const repStatus = $('replicateStatusInfo');
    if (repStatus) repStatus.innerHTML = '<span class="form-badge form-badge--ok">已就绪</span><span class="form-hint">智能抠图可用（云端代理）</span>';
  };

  FS.saveSettings = function saveSettings() {
    const activeEp = $$('#endpointSelector .seg-btn.active')[0]?.dataset.endpoint || 't8star';
    const key = $('apiKeyInput')?.value.trim() || '';
    const grsaiKey = $('grsaiKeyInput')?.value.trim() || '';
    if (activeEp === 'grsai' && grsaiKey) { API_CLIENT.setConfig({ endpoint: activeEp, apiKey: grsaiKey, outputDir: $('outputDir').value }); }
    else { API_CLIENT.setConfig({ endpoint: activeEp, apiKey: key, outputDir: $('outputDir').value }); }
    const nanoSelect = $('nanoModelSelect');
    if (nanoSelect && nanoSelect.value) API_CLIENT.setNanoModel(nanoSelect.value);
    const hint = $('apiKeyHint');
    if (hint) hint.textContent = key ? '已填写，当前会话有效' : '当前会话有效，关闭后需重新输入';
    const wanKey = $('wanApiKeyInput')?.value.trim() || '';
    if (wanKey) WAN_API.setKey(wanKey);
    const wanHint = $('wanApiKeyHint');
    if (wanHint) wanHint.textContent = WAN_API.hasKey() ? '已配置' : '阿里云百炼平台 Key，用于万相生图和视频生成';
    const wanStatus = $('wanStatusInfo');
    if (wanStatus) wanStatus.innerHTML = WAN_API.hasKey() ? '<span class="form-badge form-badge--ok">已配置</span><span class="form-hint">万相生图 + 视频可用</span>' : '<span class="form-badge form-badge--wan">未配置</span>';
    const activeAgentSource = $$('#agentSourceSelector .seg-btn.active')[0]?.dataset.source || 'blooom';
    PROMPT_AGENT.setSource(activeAgentSource);
    const agentModel = $('agentModelInput')?.value.trim() || '';
    PROMPT_AGENT.setModel(agentModel);
    FS.updateAgentStatusDisplay();
    $('settingsModal')?.classList.add('hidden');
    FS.checkApiStatus();
    showToast(key || wanKey ? '设置已保存' : '端点已保存', 'success');
  };

  FS.checkApiStatus = function checkApiStatus() {
    const ready = API_CLIENT.hasKey();
    const wanReady = WAN_API.hasKey();
    const dot = $('apiStatus'); const text = $('apiStatusText');
    if (!dot || !text) return;
    if (ready && wanReady) { dot.className = 'status-dot status-dot--online'; text.textContent = '就绪'; }
    else if (ready || wanReady) {
      dot.className = 'status-dot status-dot--warning';
      const readyList = []; if (ready) readyList.push('BLOOOOM'); if (wanReady) readyList.push('Wan');
      text.textContent = readyList.join('·') + ' 就绪';
    } else { dot.className = 'status-dot status-dot--offline'; text.textContent = '请配置'; }
  };

  FS.updateAgentStatusDisplay = function updateAgentStatusDisplay() {
    const status = PROMPT_AGENT.getStatus();
    const el = $('agentStatusInfo'); if (!el) return;
    const model = status.model;
    if (PROMPT_AGENT.isReady()) {
      const sourceLabel = status.source === 'blooom' ? 'BLOOOOM' : '百炼';
      el.innerHTML = `<span class="form-badge form-badge--ok">就绪</span><span class="form-hint">${sourceLabel} · ${model}</span>`;
    } else {
      const needKey = status.source === 'blooom' ? 'BLOOOOM API Key' : '万相 Wan API Key';
      el.innerHTML = `<span class="form-badge form-badge--wan">未就绪</span><span class="form-hint">请先配置 ${needKey}</span>`;
    }
  };

  // ===================== 上传区 =====================
  const MAX_REF_IMAGES = 4;

  FS.bindUpload = function bindUpload() {
    const zone = $('mainRefZone'); const input = $('mainRefInput');
    if (!zone || !input) return;
    zone.addEventListener('click', () => input.click());
    zone.addEventListener('dragover', e => { e.preventDefault(); });
    zone.addEventListener('drop', e => { e.preventDefault(); const files = Array.from(e.dataTransfer?.files || []).filter(f => f.type.startsWith('image/')); if (files.length) FS.processFiles(files); });
    input.addEventListener('change', () => { const files = Array.from(input.files || []).filter(f => f.type.startsWith('image/')); if (files.length) FS.processFiles(files); input.value = ''; });
    $('btnClearRef')?.addEventListener('click', FS.clearRefImage);
  };

  FS.processFiles = function processFiles(files) {
    const refs = S.refImages.main || [];
    const isDualMode = S.tab === 'wearables' && S.subType.wearable === 'custom';
    const isWanImage = S.tab === 'wan-image';
    const isWanVideo = S.tab === 'wan-video';
    let maxImages = MAX_REF_IMAGES;
    if (isDualMode) maxImages = 2;
    if (isWanImage) maxImages = 9;
    if (isWanVideo) maxImages = 1;
    const remaining = maxImages - refs.length;
    if (remaining <= 0) { showToast(`最多上传 ${maxImages} 张参考图`, 'warning'); return; }
    files.slice(0, remaining).forEach(file => {
      const reader = new FileReader();
      reader.onload = e => {
        S.refImages.main = S.refImages.main || [];
        S.refImages.main.push(e.target.result);
        FS.renderRefGrid();
        FS.updateRefAddBtnVisibility();
        if (S.refImages.main.length > 0) { $('refSection')?.classList.remove('hidden'); $('btnToggleRef')?.classList.add('active'); $('btnClearRef')?.classList.remove('hidden'); }
      };
      reader.readAsDataURL(file);
    });
  };

  FS.renderRefGrid = function renderRefGrid() {
    const grid = $('refImagesGrid'); if (!grid) return;
    grid.querySelectorAll('.ref-thumb').forEach(el => el.remove());
    const refs = S.refImages.main || [];
    const isDualMode = S.tab === 'wearables' && S.subType.wearable === 'custom';
    const idxLabels = isDualMode ? ['图1人物', '图2服装'] : null;
    refs.forEach((base64, idx) => {
      const thumb = document.createElement('div'); thumb.className = 'ref-thumb';
      const label = idxLabels ? `<div class="ref-thumb__label">${idxLabels[idx] || ''}</div>` : '';
      thumb.innerHTML = `<img src="${base64}" alt="参考图${idx + 1}" />${label}<button class="ref-thumb__remove" data-idx="${idx}" title="移除">×</button>`;
      thumb.querySelector('.ref-thumb__remove').addEventListener('click', e => { e.stopPropagation(); FS.removeRefImage(idx); });
      grid.appendChild(thumb);
    });
    FS.updateRefAddBtnVisibility();
  };

  FS.updateRefAddBtnVisibility = function updateRefAddBtnVisibility() {
    const addBtn = $('mainRefZone'); if (!addBtn) return;
    const isDualMode = S.tab === 'wearables' && S.subType.wearable === 'custom';
    const isWanImage = S.tab === 'wan-image';
    const isWanVideo = S.tab === 'wan-video';
    let maxImages = MAX_REF_IMAGES;
    if (isDualMode) maxImages = 2;
    if (isWanImage) maxImages = 9;
    if (isWanVideo) maxImages = 1;
    addBtn.classList.toggle('hidden', (S.refImages.main?.length || 0) >= maxImages);
  };

  FS.removeRefImage = function removeRefImage(idx) {
    S.refImages.main = (S.refImages.main || []).filter((_, i) => i !== idx);
    FS.renderRefGrid();
    FS.updateRefAddBtnVisibility();
    if ((S.refImages.main || []).length === 0) $('btnClearRef')?.classList.add('hidden');
  };

  FS.clearRefImage = function clearRefImage() {
    S.refImages.main = [];
    FS.renderRefGrid();
    FS.updateRefAddBtnVisibility();
    $('mainRefInput').value = '';
    $('btnClearRef')?.classList.add('hidden');
  };

  FS.bindFaceRefUpload = function bindFaceRefUpload() {
    if (S._faceRefBound) return;
    S._faceRefBound = true;
    const zone = $('faceRefZone'); const input = $('faceRefInput');
    if (!zone || !input) return;
    zone.addEventListener('click', () => input.click());
    zone.addEventListener('dragover', e => { e.preventDefault(); });
    zone.addEventListener('drop', e => { e.preventDefault(); const file = e.dataTransfer?.files?.[0]; if (file?.type.startsWith('image/')) FS.processFaceFile(file); });
    input.addEventListener('change', () => { const file = input.files?.[0]; if (file) FS.processFaceFile(file); input.value = ''; });
  };

  FS.processFaceFile = function processFaceFile(file) {
    const reader = new FileReader();
    reader.onload = e => { S.refImages.face = e.target.result; FS.showRefPreview('faceRefPreview', e.target.result); };
    reader.readAsDataURL(file);
  };

  FS.showRefPreview = function showRefPreview(previewId, base64) {
    const preview = $(previewId); if (!preview) return;
    preview.querySelector('img')?.remove();
    preview.querySelector('.upload-zone__icon')?.classList.add('hidden');
    preview.querySelector('.upload-zone__text')?.classList.add('hidden');
    const img = document.createElement('img'); img.src = base64; img.className = 'upload-preview';
    img.style = 'width:100%;height:100%;object-fit:cover;position:absolute;inset:0;border-radius:inherit;';
    preview.style.position = 'relative'; preview.appendChild(img);
  };

  // ===================== Lightbox（旧版结果） =====================
  FS.bindLightbox = function bindLightbox() {
    $('closeLightbox')?.addEventListener('click', () => { $('lightbox')?.classList.add('hidden'); FS._lightboxStoreId = null; });
    $('lbDownload')?.addEventListener('click', () => {
      const img = $('lightboxImg'); if (!img) return;
      const filename = `fashion_preview_${Date.now()}.png`;
      if (FS._lightboxStoreId) {
        ImageStore.getOriginalBlob(FS._lightboxStoreId).then(blob => { if (blob) FS.downloadBlob(blob, filename); else if (img.src) FS.downloadImage(img.src, filename); }).catch(() => { if (img.src) FS.downloadImage(img.src, filename); });
      } else if (img.src) { FS.downloadImage(img.src, filename); }
    });
    $('lbCopy')?.addEventListener('click', () => {
      const prompt = $('lightboxImg')?.dataset.prompt || '';
      if (prompt) navigator.clipboard.writeText(prompt).then(() => showToast('Prompt 已复制', 'success')).catch(() => showToast('复制失败', 'error'));
    });
  };

  FS.openLightbox = function openLightbox(url, prompt) {
    const lb = $('lightbox'); const img = $('lightboxImg');
    if (!lb || !img) return;
    img.src = url; img.dataset.prompt = prompt || ''; lb.classList.remove('hidden');
    FS._lightboxStoreId = null;
  };

  // ===================== 键盘 =====================
  FS.bindKeyboard = function bindKeyboard() {
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        $('lightbox')?.classList.add('hidden');
        $('settingsModal')?.classList.add('hidden');
        FS.closeHistoryPanel();
        FS.toggleSubPanel(false);
      }
    });
  };

  // ===================== 模板 =====================
  FS.loadTemplates = function loadTemplates() {
    const templates = [
      { name: '法式博主', scene: '法式', style: '法式,写真', prompt: '一位时尚博主，穿着法式碎花连衣裙，坐在巴黎咖啡馆露台，阳光透过树叶洒落，氛围感，电影感色调' },
      { name: '韩系街拍', scene: '街道', style: '韩系,街拍', prompt: '韩系时尚街拍，模特穿着宽松毛衣和直筒牛仔裤，首尔街头，暖色调，自然光线，氛围感' },
      { name: '杂志封面', scene: '室内', style: '杂志,商业', prompt: '时尚杂志封面大片，模特穿着高级定制礼服，专业摄影棚灯光，杂志级别质感，高清8K' },
      { name: '慵懒居家', scene: '居家', style: '清新,氛围感', prompt: '慵懒居家时尚，模特穿着精致睡袍，自然采光，温馨客厅背景，柔和色调，氛围感' },
      { name: '职场穿搭', scene: '室内', style: '商业,写真', prompt: '专业职场时尚穿搭，模特穿着修身西装和大衣，现代写字楼大堂，商务精英风格，自然光' },
      { name: '派对晚宴', scene: '室内', style: '商业,杂志', prompt: '派对晚宴时尚，模特穿着亮片礼服，豪华宴会厅背景，精致妆容，珠宝配饰，明星既视感' }
    ];
    const grid = $('templateBtns'); if (!grid) return;
    grid.innerHTML = '';
    templates.forEach(t => {
      const btn = document.createElement('button'); btn.className = 'template-btn'; btn.textContent = t.name;
      btn.addEventListener('click', () => {
        $('promptInput').value = t.prompt; S.prompt = t.prompt; FS.updatePromptCounter();
        $$('[data-scene]').forEach(b => b.classList.toggle('active', b.dataset.scene === t.scene));
        $$('[data-style]').forEach(b => { const styles = t.style.split(','); b.classList.toggle('active', styles.includes(b.dataset.style)); });
      });
      grid.appendChild(btn);
    });
    $$('[data-scene]').forEach(btn => { btn.addEventListener('click', () => btn.classList.toggle('active')); });
    $$('[data-style]').forEach(btn => { btn.addEventListener('click', () => btn.classList.toggle('active')); });
    $$('#countSelector .count-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        $$('#countSelector .count-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        S.count = parseInt(btn.dataset.count);
      });
    });
  };

  // ===================== 画笔涂抹抠图 =====================
  let brushCanvas = null;
  let brushCtx = null;
  let isDrawing = false;
  FS.paintedPoints = [];
  let brushOverlayRef = null;

  FS.toggleBrushOverlay = function toggleBrushOverlay(show) {
    const refStrip = $('refSection'); if (!refStrip) return;
    if (!show) {
      if (brushCanvas) { brushCanvas.remove(); brushCanvas = null; brushCtx = null; FS.paintedPoints = []; }
      return;
    }
    const refs = S.refImages.main || [];
    if (refs.length === 0) { showToast('请先上传图片', 'warning'); return; }
    const firstThumb = refStrip.querySelector('.ref-thumb img');
    if (!firstThumb) return;
    FS.setupBrushCanvas(firstThumb);
  };

  FS.setupBrushCanvas = function setupBrushCanvas(imgEl) {
    const parent = imgEl.parentElement; if (!parent) return;
    if (brushCanvas) { brushCanvas.remove(); FS.paintedPoints = []; }
    brushCanvas = document.createElement('canvas');
    brushCanvas.id = 'brushCanvas';
    brushCanvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;cursor:crosshair;z-index:10;pointer-events:auto;';
    brushCanvas.width = imgEl.naturalWidth || imgEl.width;
    brushCanvas.height = imgEl.naturalHeight || imgEl.height;
    parent.style.position = 'relative';
    parent.appendChild(brushCanvas);
    brushCtx = brushCanvas.getContext('2d');
    brushCtx.strokeStyle = '#4f46e5'; brushCtx.lineWidth = 12;
    brushCtx.lineCap = 'round'; brushCtx.lineJoin = 'round';
    brushCanvas.addEventListener('mousedown', FS.startBrush);
    brushCanvas.addEventListener('mousemove', FS.drawBrush);
    brushCanvas.addEventListener('mouseup', FS.endBrush);
    brushCanvas.addEventListener('mouseleave', FS.endBrush);
    brushCanvas.addEventListener('touchstart', e => { e.preventDefault(); FS.startBrush(e.touches[0]); });
    brushCanvas.addEventListener('touchmove', e => { e.preventDefault(); FS.drawBrush(e.touches[0]); });
    brushCanvas.addEventListener('touchend', FS.endBrush);
  };

  function getBrushPos(e) {
    const rect = brushCanvas.getBoundingClientRect();
    const scaleX = brushCanvas.width / rect.width;
    const scaleY = brushCanvas.height / rect.height;
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  }

  FS.startBrush = function startBrush(e) {
    isDrawing = true; FS.paintedPoints = [];
    const pos = getBrushPos(e); FS.paintedPoints.push(pos);
    brushCtx.beginPath(); brushCtx.moveTo(pos.x, pos.y);
  };

  FS.drawBrush = function drawBrush(e) {
    if (!isDrawing) return;
    const pos = getBrushPos(e); FS.paintedPoints.push(pos);
    brushCtx.lineTo(pos.x, pos.y); brushCtx.stroke();
  };

  FS.endBrush = function endBrush() {
    if (!isDrawing) return;
    isDrawing = false; brushCtx?.beginPath();
  };

  FS.clearBrushCanvas = function clearBrushCanvas() {
    if (!brushCanvas || !brushCtx) return;
    brushCtx.clearRect(0, 0, brushCanvas.width, brushCanvas.height);
    FS.paintedPoints = [];
  };

  FS.runBrushCutout = async function runBrushCutout(imageBase64, signal, onProgress) {
    const firstThumb = $('refSection')?.querySelector('.ref-thumb img');
    if (!firstThumb) throw new Error('未找到原图');
    await window.__mpInit?.((msg) => onProgress?.({ status: 'processing', message: msg }));
    if (!window.__mpIsReady?.()) throw new Error('MediaPipe 模型加载失败');
    const result = await window.__mpSegment?.(firstThumb, FS.paintedPoints, (msg) => { onProgress?.({ status: 'processing', message: msg }); });
    return result ? [result] : null;
  };

})();
