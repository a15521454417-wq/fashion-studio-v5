/**
 * FashionStudio — Generator（生成逻辑 + 参数选择 + 加载/结果/下载 + IndexedDB）
 * 依赖：core.js (window.FS), api_client.js (API_CLIENT), image_store.js (ImageStore)
 */
(function () {
  'use strict';
  const FS = window.FS;
  const S = FS.S;
  const $ = FS.$;
  const $$ = FS.$$;
  const showToast = FS.showToast;

  // ===================== Prompt 绑定 =====================
  FS.bindPrompt = function bindPrompt() {
    const ta = $('promptInput');
    ta.addEventListener('input', () => { S.prompt = ta.value; FS.updatePromptCounter(); });
    $('btnClearPrompt')?.addEventListener('click', () => { ta.value = ''; S.prompt = ''; FS.updatePromptCounter(); });
    $('btnEnhance')?.addEventListener('click', FS.enhancePrompt);
    FS.updatePromptCounter();
  };

  FS.updatePromptCounter = function updatePromptCounter() {
    const len = $('promptInput')?.value.length || 0;
    const el = $('promptCounter');
    const max = (S.tab === 'wan-image' || S.tab === 'wan-video') ? 5000 : 500;
    if (el) el.textContent = `${len} / ${max}`;
  };

  const ENHANCE_TEMPLATES = [
    '，专业摄影棚灯光，高清质感，8K分辨率',
    '，法式氛围，电影感色调，暖色调',
    '，杂志封面级别，商业大片质感',
    '，自然采光，柔和阴影，精准色彩还原',
    '，韩系清新风格，奶油色调，轻柔光线'
  ];

  FS.enhancePrompt = async function enhancePrompt() {
    if (S.enhancing) return;
    const ta = $('promptInput');
    const base = ta.value.trim();
    if (!base) { showToast('请先输入一些描述', 'warning'); return; }
    if (!PROMPT_AGENT.isReady()) {
      showToast('Agent 未配置，使用快速优化模式', 'info');
      S.enhancing = true;
      const btn = $('btnEnhance');
      if (btn) { btn.disabled = true; btn.textContent = '✨ 优化中…'; }
      try {
        const extra = ENHANCE_TEMPLATES[Math.floor(Math.random() * ENHANCE_TEMPLATES.length)];
        const enhanced = base + extra;
        ta.value = enhanced; S.prompt = enhanced; FS.updatePromptCounter();
        showToast('Prompt 优化完成 ✨', 'success');
      } catch (e) { showToast('优化失败：' + e.message, 'error'); }
      finally { S.enhancing = false; if (btn) { btn.disabled = false; btn.textContent = '🤖 AI优化'; } }
      return;
    }
    S.enhancing = true;
    const btn = $('btnEnhance');
    const panel = $('agentPanel');
    const thinkingEl = $('agentThinking');
    const enhancedEl = $('agentEnhanced');
    const labelEl = $('agentPanelLabel');
    const sourceEl = $('agentSource');
    if (btn) { btn.disabled = true; btn.textContent = '🤖 思考中…'; }
    if (panel) panel.classList.remove('hidden');
    if (thinkingEl) thinkingEl.innerHTML = '<span class="agent-panel__loading">正在分析你的描述...</span>';
    if (enhancedEl) enhancedEl.innerHTML = '';
    if (labelEl) labelEl.textContent = 'Agent 分析中...';
    const status = PROMPT_AGENT.getStatus();
    if (sourceEl) {
      sourceEl.textContent = status.source === 'blooom' ? `BLOOOOM · ${status.model}` : `百炼 · ${status.model}`;
    }
    try {
      const result = await PROMPT_AGENT.optimize(base, { signal: (new AbortController()).signal });
      FS._lastAgentResult = result;
      if (thinkingEl) thinkingEl.innerHTML = `<p>${FS.escapeHtml(result.thinking)}</p>`;
      if (enhancedEl) enhancedEl.textContent = result.enhanced;
      if (labelEl) labelEl.textContent = 'Agent 分析完成';
      FS.highlightDiff(base, result.enhanced);
    } catch (e) {
      if (e.name !== 'AbortError') {
        if (thinkingEl) thinkingEl.innerHTML = `<p class="agent-panel__error">优化失败：${FS.escapeHtml(e.message)}</p>`;
        if (labelEl) labelEl.textContent = '优化失败';
        showToast('Agent 优化失败：' + e.message, 'error');
      }
    } finally {
      S.enhancing = false;
      if (btn) { btn.disabled = false; btn.textContent = '🤖 AI优化'; }
    }
  };

  FS.applyAgentResult = function applyAgentResult() {
    if (!FS._lastAgentResult) { showToast('没有可采纳的优化结果', 'warning'); return; }
    const ta = $('promptInput');
    if (ta) { ta.value = FS._lastAgentResult.enhanced; S.prompt = FS._lastAgentResult.enhanced; FS.updatePromptCounter(); showToast('已采纳 Agent 优化结果 ✅', 'success'); }
  };

  FS.closeAgentPanel = function closeAgentPanel() { $('agentPanel')?.classList.add('hidden'); };

  FS.highlightDiff = function highlightDiff(original, enhanced) {
    const enhancedEl = $('agentEnhanced');
    if (!enhancedEl) return;
    if (enhanced.startsWith(original.trim()) || enhanced.includes(original.trim())) {
      const idx = enhanced.indexOf(original.trim());
      if (idx >= 0) {
        const before = enhanced.slice(0, idx);
        const match = enhanced.slice(idx, idx + original.trim().length);
        const after = enhanced.slice(idx + original.trim().length);
        enhancedEl.innerHTML = `${FS.escapeHtml(before)}<span class="agent-diff__original">${FS.escapeHtml(match)}</span><span class="agent-diff__added">${FS.escapeHtml(after)}</span>`;
      } else { enhancedEl.textContent = enhanced; }
    } else { enhancedEl.innerHTML = `<span class="agent-diff__added">${FS.escapeHtml(enhanced)}</span>`; }
  };

  FS.bindAgentPanel = function bindAgentPanel() {
    $('btnAgentApply')?.addEventListener('click', FS.applyAgentResult);
    $('btnAgentRetry')?.addEventListener('click', () => { FS._lastAgentResult = null; FS.enhancePrompt(); });
    $('btnAgentClose')?.addEventListener('click', FS.closeAgentPanel);
  };

  // ===================== 模型/比例/分辨率选择 =====================
  FS.bindModelSelector = function bindModelSelector() {
    const saved = localStorage.getItem('fs_default_model') || 'flash';
    $$('#modelSelector .seg-btn').forEach(btn => {
      if (btn.dataset.model === saved) btn.classList.add('active');
      else btn.classList.remove('active');
      btn.addEventListener('click', () => {
        $$('#modelSelector .seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        S.model = btn.dataset.model;
        localStorage.setItem('fs_default_model', S.model);
        FS.updateModelInfoDisplay(S.model);
      });
    });
  };

  FS.updateModelInfoDisplay = function updateModelInfoDisplay(modelId) {
    const labels = { flash: 'BLOOOOM Flash', pro: 'BLOOOOM Pro' };
    const models = { flash: 'gemini-3.1-flash-image-preview', pro: 'gemini-3-pro-image-preview' };
    const infoEl = $('currentModelInfo');
    if (infoEl) infoEl.innerHTML = `<span class="form-badge">${labels[modelId] || 'BLOOOOM'}</span><span class="form-hint">${models[modelId] || ''}</span>`;
  };

  FS.bindAspectSelector = function bindAspectSelector() {
    $$('#aspectSelector .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        $$('#aspectSelector .seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        S.aspect = btn.dataset.aspect;
      });
    });
  };

  FS.bindQualitySelector = function bindQualitySelector() {
    $$('#qualitySelector .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        $$('#qualitySelector .seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        S.quality = btn.dataset.quality;
      });
    });
  };

  // ===================== 生成逻辑 =====================
  FS.bindGenerate = function bindGenerate() {
    const btn = $('btnGenerate');
    btn?.addEventListener('click', (e) => {
      e.preventDefault();
      const chatTabs = ['creative','wearables','model','retouch','background','edit','lighting'];
      if (chatTabs.includes(S.tab)) { window.chatSend(); }
      else { FS.generate(); }
    });
    $('promptInput')?.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); window.chatSend(); }
    });
  };

  FS.bindResults = function bindResults() {
    $('btnDownloadAll')?.addEventListener('click', FS.downloadAll);
    $('btnNewGenerate')?.addEventListener('click', FS.generate);
  };

  async function generate() {
    const prompt = $('promptInput')?.value.trim();
    if (S.tab !== 'cutout' && S.tab !== 'wan-video' && !prompt) { showToast('请输入描述', 'warning'); return; }
    const isWanTab = S.tab === 'wan-image' || S.tab === 'wan-video';
    if (isWanTab) {
      if (!WAN_API.hasKey()) { showToast('请先在设置中填写万相 Wan API Key', 'error'); $('settingsModal').classList.remove('hidden'); return; }
    } else {
      if (!API_CLIENT.hasKey()) { showToast('请先在设置中填写 API Key', 'error'); $('settingsModal').classList.remove('hidden'); return; }
    }
    FS.showLoading(true);
    const signal = (new AbortController()).signal;
    let results = [];
    try {
      const refs = S.refImages.main || [];
      const faceRef = S.refImages.face || null;
      const isAuto = S.aspect === 'auto';

      if (S.tab === 'wan-image') {
        const negPrompt = $('wanNegPrompt')?.value.trim() || '';
        const sizeBtn = document.querySelector('#wanImageSizeSelector .seg-btn.active');
        const size = sizeBtn?.dataset.size || '1024*1024';
        results = await WAN_API.textToImage({ prompt, negativePrompt: negPrompt, model: S.wan.imageModel, size, n: S.wan.imageN, thinkingMode: S.wan.thinkingMode, refImages: refs, refPrompt: prompt, signal });
        S.results = results; FS.showResults(results, prompt);
        FS.saveToHistory({ tab: S.tab, prompt, results, model: S.wan.imageModel });
        FS.persistResults(results, prompt, S.tab);
        showToast('万相生图完成 🎉', 'success'); FS.showLoading(false); return;
      }

      if (S.tab === 'wan-video') {
        const negPrompt = $('wanVideoNegPrompt')?.value.trim() || '';
        const mode = S.wan.videoMode || 't2v';
        const loadingTextEl = $('loadingText'); const loadingSubEl = $('loadingSub');
        if (loadingTextEl) loadingTextEl.textContent = '视频生成中，请耐心等待...';
        if (loadingSubEl) loadingSubEl.textContent = '预计 1-5 分钟';
        let videoResult;
        if (mode === 'i2v' && refs.length > 0) {
          videoResult = await WAN_API.imageToVideo({ prompt: prompt || '根据首帧图片生成自然流畅的视频', imageBase64: refs[0], resolution: S.wan.videoResolution, ratio: S.wan.videoRatio, duration: S.wan.videoDuration, signal, onProgress: (status, elapsed) => { const mins = Math.floor(elapsed / 60); const secs = elapsed % 60; if (loadingSubEl) loadingSubEl.textContent = status === 'RUNNING' ? `已等待 ${mins}:${secs.toString().padStart(2, '0')}，视频渲染中...` : `已等待 ${mins}:${secs.toString().padStart(2, '0')}，排队中...`; } });
        } else {
          videoResult = await WAN_API.textToVideo({ prompt, negativePrompt: negPrompt, resolution: S.wan.videoResolution, ratio: S.wan.videoRatio, duration: S.wan.videoDuration, signal, onProgress: (status, elapsed) => { const mins = Math.floor(elapsed / 60); const secs = elapsed % 60; if (loadingSubEl) loadingSubEl.textContent = status === 'RUNNING' ? `已等待 ${mins}:${secs.toString().padStart(2, '0')}，视频渲染中...` : `已等待 ${mins}:${secs.toString().padStart(2, '0')}，排队中...`; } });
        }
        if (loadingTextEl) loadingTextEl.textContent = '正在生成，请稍候...';
        if (loadingSubEl) loadingSubEl.textContent = '预计 10-30 秒';
        S.results = [{ url: videoResult.url, isVideo: true, duration: videoResult.duration }];
        FS.showVideoResult(videoResult, prompt);
        FS.saveToHistory({ tab: S.tab, prompt, results: S.results, model: 'wan2.7-t2v' });
        showToast('万相视频生成完成 🎬', 'success'); FS.showLoading(false); return;
      }

      const { dataUrl: compositeMain, width: compositeW, height: compositeH } = refs.length > 0 ? await FS.compositeImages(refs, isAuto) : { dataUrl: null, width: 0, height: 0 };
      const editAspect = isAuto ? FS._dimsToAspect(compositeW, compositeH) : S.aspect;

      switch (S.tab) {
        case 'creative': {
          if (refs.length > 0) results = await API_CLIENT.imageEdit({ prompt, imageBase64: compositeMain, provider: S.model, aspect: editAspect, quality: S.quality, signal });
          else results = await API_CLIENT.textToImage({ prompt, provider: S.model, count: S.count, aspect: S.aspect, quality: S.quality, signal });
          break;
        }
        case 'wearables': {
          const isDualMode = S.subType.wearable === 'custom' && refs.length === 2;
          if (isDualMode) {
            if (!prompt.trim()) { showToast('请填写提示词描述要做什么', 'warning'); FS.showLoading(false); return; }
            results = await API_CLIENT.imageEdit({ prompt, imageBase64: refs, provider: S.model, aspect: 'auto', quality: S.quality, signal });
          } else {
            if (!compositeMain) { showToast('请上传参考图', 'warning'); FS.showLoading(false); return; }
            results = await API_CLIENT.imageEdit({ prompt, imageBase64: compositeMain, provider: S.model, aspect: editAspect, quality: S.quality, signal });
          }
          break;
        }
        case 'model':
          if (S.subType.model === 'face' && faceRef) results = await API_CLIENT.imageEdit({ prompt: '将原图中人物面部替换为参考图中的面部，保持原图的发型、身体、服装、姿势、光影完全不变。', imageBase64: compositeMain, provider: S.model, aspect: editAspect, quality: S.quality, signal });
          else results = await API_CLIENT.imageEdit({ prompt, imageBase64: compositeMain, provider: S.model, aspect: editAspect, quality: S.quality, signal });
          break;
        case 'retouch': results = await API_CLIENT.imageEdit({ prompt, imageBase64: compositeMain, provider: S.model, aspect: editAspect, quality: S.quality, signal }); break;
        case 'cutout': {
          if (!compositeMain) { showToast('请先上传待抠图片', 'warning'); FS.showLoading(false); return; }
          const cutoutLoadingTextEl = $('loadingText'); const cutoutLoadingSubEl = $('loadingSub');
          if (cutoutLoadingTextEl) cutoutLoadingTextEl.textContent = '智能抠图中，请稍候...';
          if (cutoutLoadingSubEl) cutoutLoadingSubEl.textContent = '正在识别主体并移除背景';
          const imageBase64 = compositeMain;
          if (S.subType.cutout === 'brush') {
            if (FS.paintedPoints?.length === 0) { showToast('请先在图上涂抹要抠出的区域', 'warning'); FS.showLoading(false); if (cutoutLoadingTextEl) cutoutLoadingTextEl.textContent = '正在生成，请稍候...'; if (cutoutLoadingSubEl) cutoutLoadingSubEl.textContent = '预计 10-30 秒'; return; }
            try { results = await FS.runBrushCutout?.(imageBase64, signal, (task) => { if (cutoutLoadingSubEl) cutoutLoadingSubEl.textContent = task.message || '涂抹分割中...'; }); }
            catch (e) { console.error('[涂抹抠图] 失败，切换自动抠图:', e.message); showToast('涂抹抠图失败，自动切换到自动抠图', 'warning'); results = await API_CLIENT.removeBackground({ imageBase64, signal, onProgress: (task) => { if (cutoutLoadingSubEl) cutoutLoadingSubEl.textContent = task.message || '自动抠图中...'; } }); }
          } else { results = await API_CLIENT.removeBackground({ imageBase64, signal, onProgress: (task) => { const statusMap = { 'processing': '正在抠图处理...', 'succeeded': '处理完成', 'failed': '处理失败' }; if (cutoutLoadingSubEl) cutoutLoadingSubEl.textContent = statusMap[task.status] || `状态: ${task.status}`; } }); }
          if (cutoutLoadingTextEl) cutoutLoadingTextEl.textContent = '正在生成，请稍候...';
          if (cutoutLoadingSubEl) cutoutLoadingSubEl.textContent = '预计 10-30 秒';
          break;
        }
        case 'background': {
          let bgPrompt = prompt;
          if (S.subType.background === 'solid') { const color = $('bgColorHex')?.value || '#ffffff'; bgPrompt = `将商品置于纯色背景，背景颜色：${color}，保持商品原有质感、光影、颜色不变。`; }
          results = await API_CLIENT.imageEdit({ prompt: bgPrompt, imageBase64: compositeMain, provider: S.model, aspect: editAspect, quality: S.quality, signal });
          break;
        }
        case 'edit': results = await API_CLIENT.imageEdit({ prompt, imageBase64: compositeMain, provider: S.model, aspect: editAspect, quality: S.quality, signal }); break;
        case 'lighting': {
          const lightTab = S.subType.lightingTab || 'manual';
          if (lightTab === 'smart') {
            const refImg = S.promptRefImages?.[0]; const imgToUse = refImg || compositeMain;
            if (!imgToUse) { showToast('智能打光请上传原图或打光参考图', 'warning'); FS.showLoading(false); return; }
            const lp = prompt || 'Professional intelligent relighting: analyze reference image lighting and apply similar dramatic studio lighting to the subject, preserve original composition, commercial-grade quality';
            results = await API_CLIENT.imageEdit({ prompt: lp, imageBase64: imgToUse, provider: S.model, aspect: editAspect, quality: S.quality, signal });
          } else {
            const { prompt: lightPrompt } = FS.buildLightingPrompt();
            const fullPrompt = lightPrompt || prompt || 'Fashion photography, professional studio lighting';
            if (compositeMain) results = await API_CLIENT.imageEdit({ prompt: fullPrompt, imageBase64: compositeMain, provider: S.model, aspect: editAspect, quality: S.quality, signal });
            else results = await API_CLIENT.textToImage({ prompt: fullPrompt, provider: S.model, count: S.count, aspect: S.aspect, quality: S.quality, signal });
          }
          break;
        }
        case 'grid': {
          const gridType = S.subType.grid || '9cam';
          const GRID_MAP = { '9cam': 'nine', '4story': 'story4', '25board': 'storyboard25' };
          const gpKey = GRID_MAP[gridType] || 'nine';
          const gridPreset = window.GRID_PRESETS?.[gpKey];
          const desc = gridPreset?.desc || `${gridPreset?.name || '宫格生成'}`;
          let shots;
          if (gpKey === 'nine' && gridPreset?.angles) shots = gridPreset.angles.map(a => a.prompt);
          else if (gpKey === 'story4' && gridPreset?.stages) shots = gridPreset.stages.map(s => s.prompt);
          else if (gpKey === 'storyboard25') shots = Array.from({length: 25}, (_, i) => `storyboard frame ${i+1}, sequential action, continuous narrative flow`);
          else shots = ['professional fashion photography, commercial quality'];
          const basePrompt = prompt ? prompt.replace(/\s*\(共.*?\)\s*$/, '').trim() : 'Professional fashion photography, high-end editorial quality';
          showToast(`${desc}：将依次生成 ${shots.length} 张图，请耐心等待...`, 'info');
          results = [];
          for (let i = 0; i < shots.length; i++) {
            const fullPrompt = `${basePrompt}, ${shots[i]}`;
            try {
              const res = refs.length > 0 ? await API_CLIENT.imageEdit({ prompt: fullPrompt, imageBase64: compositeMain, provider: S.model, aspect: 'auto', quality: S.quality, signal }) : await API_CLIENT.textToImage({ prompt: fullPrompt, provider: S.model, count: 1, aspect: 'auto', quality: S.quality, signal });
              if (res?.length) results.push(...res);
              const loadingSub = $('loadingSub'); if (loadingSub) loadingSub.textContent = `${desc}：${i + 1} / ${shots.length} 完成`;
            } catch (e) { console.warn(`宫格第${i+1}张生成失败:`, e); }
          }
          if (results.length === 0) { showToast('所有宫格图生成失败', 'error'); FS.showLoading(false); return; }
          showToast(`${desc}完成，共 ${results.length} 张 ✅`, 'success');
          break;
        }
        case 'multiangle': {
          const maType = S.subType.multiangle || '3view';
          const MA_MAP = { '3view': 'triview', '8dir': 'surround8', '15full': 'multi15' };
          const maKey = MA_MAP[maType] || 'triview';
          const maPreset = window.MULTIANGLE_PRESETS?.[maKey];
          const desc = maPreset?.desc || maPreset?.name || '多角度生成';
          const shots = maPreset?.angles ? maPreset.angles.map(a => a.prompt) : ['front view, professional photography'];
          const basePrompt = prompt ? prompt.replace(/\s*\(共.*?\)\s*$/, '').trim() : 'Character design showcase, professional fashion photography, clean white or light gray background';
          showToast(`${desc}：将依次生成 ${shots.length} 张图，请耐心等待...`, 'info');
          results = [];
          for (let i = 0; i < shots.length; i++) {
            const fullPrompt = `${basePrompt}, ${shots[i]}`;
            try {
              const res = refs.length > 0 ? await API_CLIENT.imageEdit({ prompt: fullPrompt, imageBase64: compositeMain, provider: S.model, aspect: 'auto', quality: S.quality, signal }) : await API_CLIENT.textToImage({ prompt: fullPrompt, provider: S.model, count: 1, aspect: 'auto', quality: S.quality, signal });
              if (res?.length) results.push(...res);
              const loadingSub = $('loadingSub'); if (loadingSub) loadingSub.textContent = `${desc}：${i + 1} / ${shots.length} 完成`;
            } catch (e) { console.warn(`多角度第${i+1}张生成失败:`, e); }
          }
          if (results.length === 0) { showToast('所有角度图生成失败', 'error'); FS.showLoading(false); return; }
          showToast(`${desc}完成，共 ${results.length} 张 ✅`, 'success');
          break;
        }
        case 'camera_view': {
          const camPrompt = prompt || 'Professional fashion photography, high-end editorial quality';
          const loadingSub = $('loadingSub'); if (loadingSub) loadingSub.textContent = '相机视角生成中...';
          try { results = refs.length > 0 ? await API_CLIENT.imageEdit({ prompt: camPrompt, imageBase64: compositeMain, provider: S.model, aspect: editAspect, quality: S.quality, signal }) : await API_CLIENT.textToImage({ prompt: camPrompt, provider: S.model, count: S.count, aspect: S.aspect, quality: S.quality, signal }); }
          catch (e) { console.warn('相机视角生成失败:', e); results = []; }
          if (results.length === 0) { showToast('相机视角图生成失败', 'error'); FS.showLoading(false); return; }
          showToast('相机视角完成 ✅', 'success');
          break;
        }
        default: results = await API_CLIENT.textToImage({ prompt, provider: S.model, count: S.count, aspect: S.aspect, quality: S.quality, signal });
      }
      S.results = results; FS.showResults(results, prompt);
      FS.saveToHistory({ tab: S.tab, prompt, results, aspect: S.aspect, quality: S.quality, model: S.model });
      FS.persistResults(results, prompt, S.tab);
      showToast('生成完成 🎉', 'success');
    } catch (e) {
      if (e.name !== 'AbortError') { const msg = e.message || (typeof e === 'object' ? JSON.stringify(e) : String(e)); showToast('生成失败：' + msg, 'error'); }
    } finally { FS.showLoading(false); }
  }
  FS.generate = generate;

  // ===================== 加载/结果 =====================
  FS.showLoading = function showLoading(on) {
    const loadingState = $('loadingState'); const resultsEl = $('results'); const emptyState = $('emptyState'); const infoPanel = $('infoPanel');
    if (loadingState) loadingState.classList.toggle('hidden', !on);
    if (resultsEl) resultsEl.classList.toggle('hidden', on);
    if (emptyState) emptyState.classList.toggle('hidden', !on);
    if (infoPanel) infoPanel.classList.toggle('hidden', on);
    const btn = $('btnGenerate'); if (btn) btn.disabled = on;
    const loadingText = $('loadingText'); const loadingSub = $('loadingSub');
    if (loadingText && on) loadingText.textContent = '正在生成，请稍候...';
    if (loadingSub && on) loadingSub.textContent = S.tab === 'wan-video' ? '预计 1-5 分钟' : '预计 10-30 秒';
  };

  FS.showResults = function showResults(results, prompt) {
    const emptyState = $('emptyState'); const infoPanel = $('infoPanel'); const resultsEl = $('results');
    if (emptyState) emptyState.classList.add('hidden');
    if (infoPanel) infoPanel.classList.add('hidden');
    let resultsContainer = resultsEl;
    if (!resultsContainer) {
      resultsContainer = document.createElement('div'); resultsContainer.id = 'results'; resultsContainer.className = 'results';
      resultsContainer.innerHTML = '<div class="results__grid" id="resultsGrid"></div>';
      const canvasArea = $('canvasArea'); if (canvasArea) canvasArea.appendChild(resultsContainer);
    }
    resultsContainer.classList.remove('hidden');
    const grid = $('resultsGrid'); if (!grid) return;
    grid.innerHTML = '';
    results.forEach((item, i) => {
      const imgSrc = item._thumbUrl || FS.getImgSrc(item);
      const hasStoreId = !!item._storeId;
      const card = document.createElement('div'); card.className = 'result-card';
      card.innerHTML = `
        <img class="result-card__img" src="${imgSrc}" alt="结果${i + 1}" loading="lazy" />
        <div class="result-card__footer">
          <p class="result-card__prompt">${(item.revised_prompt || prompt).slice(0, 120)}…</p>
          <div class="result-card__actions">
            <button class="btn btn--ghost btn--sm" data-action="copy" title="复制Prompt">📋</button>
            <button class="btn btn--ghost btn--sm" data-action="download" title="下载">⬇</button>
          </div>
        </div>`;
      card.querySelector('.result-card__img').addEventListener('click', () => {
        FS._lightboxStoreId = hasStoreId ? item._storeId : null;
        if (item._blob) FS.openLightbox(URL.createObjectURL(item._blob), item.revised_prompt || prompt);
        else FS.openLightbox(FS.getImgSrc(item), item.revised_prompt || prompt);
      });
      card.querySelector('[data-action="copy"]').addEventListener('click', e => {
        e.stopPropagation();
        navigator.clipboard.writeText(item.revised_prompt || prompt).then(() => showToast('Prompt 已复制', 'success')).catch(() => showToast('复制失败', 'error'));
      });
      card.querySelector('[data-action="download"]').addEventListener('click', e => {
        e.stopPropagation();
        const filename = `fashion_${Date.now()}.png`;
        if (hasStoreId && item._storeId) {
          ImageStore.getOriginalBlob(item._storeId).then(blob => { if (blob) FS.downloadBlob(blob, filename); else FS.downloadImage(FS.getImgSrc(item), filename); }).catch(() => FS.downloadImage(FS.getImgSrc(item), filename));
        } else { FS.downloadImage(FS.getImgSrc(item), filename); }
      });
      grid.appendChild(card);
    });
  };

  FS.showVideoResult = function showVideoResult(videoResult, prompt) {
    const emptyState = $('emptyState'); const infoPanel = $('infoPanel'); const resultsEl = $('results');
    if (emptyState) emptyState.classList.add('hidden');
    if (infoPanel) infoPanel.classList.add('hidden');
    let resultsContainer = resultsEl;
    if (!resultsContainer) {
      resultsContainer = document.createElement('div'); resultsContainer.id = 'results'; resultsContainer.className = 'results';
      resultsContainer.innerHTML = '<div class="results__grid" id="resultsGrid"></div>';
      const canvasArea = $('canvasArea'); if (canvasArea) canvasArea.appendChild(resultsContainer);
    }
    resultsContainer.classList.remove('hidden');
    const grid = $('resultsGrid'); if (!grid) return;
    grid.innerHTML = '';
    const card = document.createElement('div'); card.className = 'result-card result-card--video';
    card.innerHTML = `
      <div class="result-card__video-wrap"><video class="result-card__video" src="${videoResult.url}" controls loop playsinline preload="auto"></video></div>
      <div class="result-card__footer">
        <p class="result-card__prompt">${prompt.slice(0, 120)}…</p>
        <div class="result-card__actions">
          <span class="result-card__meta">${videoResult.duration}s · ${S.wan.videoResolution} · ${S.wan.videoRatio}</span>
          <button class="btn btn--ghost btn--sm" data-action="copy" title="复制Prompt">📋</button>
          <button class="btn btn--ghost btn--sm" data-action="download" title="下载视频">⬇</button>
        </div>
      </div>`;
    card.querySelector('[data-action="copy"]').addEventListener('click', e => { e.stopPropagation(); navigator.clipboard.writeText(prompt).then(() => showToast('Prompt 已复制', 'success')).catch(() => showToast('复制失败', 'error')); });
    card.querySelector('[data-action="download"]').addEventListener('click', e => { e.stopPropagation(); FS.downloadImage(videoResult.url, `wan_video_${Date.now()}.mp4`); });
    grid.appendChild(card);
    card.querySelector('video').play().catch(() => {});
  };

  FS.downloadAll = function downloadAll() {
    S.results.forEach((item, i) => {
      const filename = `fashion_${Date.now()}_${i + 1}.png`;
      if (item._storeId) { ImageStore.getOriginalBlob(item._storeId).then(blob => { if (blob) FS.downloadBlob(blob, filename); else FS.downloadImage(item.url, filename); }).catch(() => FS.downloadImage(item.url, filename)); }
      else { FS.downloadImage(item.url, filename); }
    });
  };

  FS.downloadBlob = function downloadBlob(blob, filename) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  FS.downloadImage = function downloadImage(src, filename) {
    if (src.startsWith('data:')) {
      const parts = src.split(','); const mime = (parts[0].match(/:([^;]+);/) || [])[1] || 'image/png';
      const binary = atob(parts[1]); const arr = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i);
      const blob = new Blob([arr], { type: mime }); const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = filename; a.click(); return;
    }
    fetch(src).then(r => r.blob()).then(blob => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); }).catch(() => showToast('下载失败', 'error'));
  };

  // ===================== IndexedDB 集成 =====================
  FS.persistResults = async function persistResults(results, prompt, tab) {
    if (!ImageStore.isAvailable()) return false;
    try {
      const imgSrcs = results.filter(r => !r.isVideo && (r.url || (r.isBase64 && r.b64_json))).map(r => r.isBase64 && r.b64_json ? ('data:image/png;base64,' + r.b64_json) : r.url);
      if (imgSrcs.length === 0) return false;
      const sessionData = await ImageStore.saveSession(imgSrcs, prompt, tab);
      FS._currentSessionId = sessionData.sessionId;
      for (let i = 0; i < sessionData.images.length; i++) {
        const imgInfo = sessionData.images[i];
        const result = results.filter(r => !r.isVideo)[i];
        if (result) { result._storeId = imgInfo.id; result._thumbUrl = imgInfo.thumbUrl; }
        const blob = await ImageStore.getOriginalBlob(imgInfo.id);
        FS._imageStoreMap[imgInfo.id] = { blob, thumbUrl: imgInfo.thumbUrl };
      }
      return true;
    } catch (e) { console.warn('IndexedDB 存储失败:', e); return false; }
  };

  FS.restoreLastSession = async function restoreLastSession() {
    try {
      const session = await ImageStore.getLatestSession();
      if (!session) return;
      const sessionData = await ImageStore.getSessionImages(session.id);
      if (!sessionData || !sessionData.images.length) return;
      FS._currentSessionId = session.id;
      sessionData.images.forEach(img => { FS._imageStoreMap[img.id] = { blob: img.blob, thumbUrl: img.thumbUrl }; });
      const results = sessionData.images.map(img => ({ _storeId: img.id, _thumbUrl: img.thumbUrl, _blob: img.blob, url: URL.createObjectURL(img.blob), revised_prompt: session.prompt }));
      S.results = results; FS.switchTab(session.tab || 'creative'); FS.showResults(results, session.prompt);
    } catch (e) { /* 静默失败 */ }
  };

})();
