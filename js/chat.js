/**
 * FashionStudio — Chat（对话流系统）
 * 依赖：core.js (window.FS), db.js (FSDB), prompt_agent.js (PromptAgent)
 */
(function () {
  'use strict';
  const FS = window.FS;
  const S = FS.S;
  const $ = FS.$;
  const showToast = FS.showToast;

  // ===================== DOM 引用 =====================
  const chatContainer = $('chatContainer');
  const scrollBtn     = $('scrollBottomBtn');
  const btnNewSession = $('btnNewSession');
  const agentToggle   = $('agentToggle');
  const agentSwitch   = $('agentSwitch');
  const lightboxClose = $('lightboxClose');
  const lightboxPrev  = $('lightboxPrev');
  const lightboxNext  = $('lightboxNext');
  const lightboxImg   = $('lightboxImg');
  const lightboxInfo  = $('lightboxInfo');
  const imgInfoPanel  = $('imgInfoPanel');
  const imgInfoBody   = $('imgInfoBody');

  // ===================== 初始化对话流 =====================
  FS.initChatFlow = function initChatFlow() {
    // Agent 开关
    agentToggle.onchange = () => {
      FS.agentOn = agentToggle.checked;
      agentSwitch.classList.toggle('active', FS.agentOn);
      showToast(FS.agentOn ? '🤖 Agent 已开启' : 'Agent 已关闭', 'success');
    };

    // 新建会话
    btnNewSession.onclick = FS.newSession;

    // 滚动监听
    $('canvasArea').addEventListener('scroll', FS.onScroll, { passive: true });
    scrollBtn.onclick = () => { $('canvasArea').scrollTo({ top: $('canvasArea').scrollHeight, behavior: 'smooth' }); };

    // Lightbox 增强事件绑定
    FS.bindEnhancedLightbox();

    // 信息面板绑定
    $('closeImgInfo')?.addEventListener('click', () => imgInfoPanel.classList.remove('open'));

    // 风格预设渲染
    FS.renderStylePresets();

    // 恢复会话（异步）
    FSDB.ready.then(() => FS.restoreSession());
  };

  // ===================== 滚动管理 =====================
  FS.onScroll = function onScroll() {
    const el = $('canvasArea');
    const threshold = 120;
    FS.isNearBottom = (el.scrollHeight - el.scrollTop - el.clientHeight) < threshold;
    scrollBtn.classList.toggle('visible', !FS.isNearBottom && el.scrollHeight > el.clientHeight + 200);
    if (FS.isNearBottom) scrollBtn.classList.remove('visible');
  };

  FS.scrollToBottom = function scrollToBottom(behavior = 'smooth') {
    $('canvasArea').scrollTo({ top: $('canvasArea').scrollHeight, behavior });
  };

  // ===================== 会话管理 =====================
  FS.restoreSession = async function restoreSession() {
    const sessions = await FSDB.getSessions();
    if (sessions.length) {
      FS.session = sessions[0];
      const messages = await FSDB.getMessages(FS.session.id);
      FS.renderAllMessages(messages);
    } else {
      FS.session = await FSDB.createSession('新会话');
    }
  };

  FS.newSession = async function newSession() {
    FS.session = await FSDB.createSession('新会话');
    chatContainer.innerHTML = '';
    FS.appendEmptyState();
    S.results = [];
    showToast('新建会话', 'success');
  };

  FS.renderAllMessages = function renderAllMessages(messages) {
    chatContainer.innerHTML = '';
    if (!messages || messages.length === 0) { FS.appendEmptyState(); return; }
    messages.forEach(m => FS.appendMsgEl(m));
  };

  FS.toggleEmpty = function toggleEmpty() {
    const hasMsgs = !!chatContainer.querySelector('.msg');
    const emptyEl = chatContainer.querySelector('#emptyState');
    if (emptyEl) emptyEl.style.display = hasMsgs ? 'none' : '';
  };

  // ===================== 消息渲染 =====================
  FS.appendMsgEl = async function appendMsgEl(msg) {
    const emptyEl = chatContainer.querySelector('#emptyState');
    if (emptyEl) emptyEl.style.display = 'none';

    const el = document.createElement('div');

    if (msg.role === 'user') {
      el.className = 'msg msg--user';
      el.dataset.msgId = msg.id;
      el.innerHTML = `
        <div class="user-bubble">${FS.escHtml(msg.content)}</div>
        <div class="msg-meta">${FS.formatTime(msg.timestamp)}</div>`;
    } else {
      const imgCount = (msg.images || []).length;
      let gridClass = 'img-grid cols-2';
      if (imgCount === 1) gridClass = 'img-grid cols-1';
      else if (imgCount === 3) gridClass = 'img-grid cols-3';
      else if (imgCount >= 4) gridClass = 'img-grid cols-4';

      el.className = 'msg msg--ai';
      el.dataset.msgId = msg.id;

      let cardsHtml = '';
      if (msg.images && msg.images.length > 0) {
        cardsHtml = `<div class="${gridClass}">`;
        msg.images.forEach((img, i) => {
          const src = img._thumbUrl || img.url || '';
          cardsHtml += FS.buildImgCardHtml(img, i, msg.content || '', msg.id);
        });
        cardsHtml += `</div>`;
      }

      el.innerHTML = `
        <div class="ai-header">
          <div class="ai-avatar">AI</div>
          <span>FashionStudio</span>
          ${msg.agentOptimized ? '<span class="ai-thinking"><span class="dot-pulse"></span> Agent 优化</span>' : ''}
        </div>
        ${cardsHtml}
        ${!cardsHtml ? `<div class="ai-thinking"><span class="dot-pulse"></span> 处理中...</div>` : ''}
        <div class="msg-meta">${FS.formatTime(msg.timestamp)} · ${S.tabLabel || '创意生图'}</div>`;

      FS.bindCardEvents(el);
    }

    chatContainer.appendChild(el);
    requestAnimationFrame(() => { FS.scrollToBottom(); });
  };

  FS.buildImgCardHtml = function buildImgCardHtml(img, index, prompt, msgId) {
    return `
      <div class="img-card" data-img="${img.id}" data-msg-id="${msgId}" data-index="${index}">
        <img src="${img.url || ''}" alt="生成结果${index + 1}" loading="lazy" data-aspect="${img.aspectRatio || ''}"
             onerror="this.style.background='var(--bg-secondary)'" />
        <div class="img-card-footer">
          <p class="img-card-prompt">${FS.escHtml(img.revised_prompt || prompt).slice(0, 80)}…</p>
          <div class="img-card-actions">
            <button class="img-action img-action--copy" title="复制提示词" data-act="copy">📋</button>
            <button class="img-action img-action--regen" title="重新生成" data-act="regen">🔄</button>
            <button class="img-action img-action--info" title="详细信息" data-act="info">ℹ️</button>
            <button class="img-action" title="下载" data-act="download">⬇</button>
          </div>
        </div>
      </div>`;
  };

  FS.bindCardEvents = function bindCardEvents(msgEl) {
    msgEl.querySelectorAll('.img-card').forEach(card => {
      card.querySelector('.img-card img')?.addEventListener('click', () => FS.openLightboxFromCard(card));
      card.querySelectorAll('[data-act]').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          FS.handleCardAction(btn.dataset.act, card);
        });
      });
    });
  };

  FS.handleCardAction = function handleCardAction(action, card) {
    switch (action) {
      case 'copy': FS.copyPromptFromCard(card); break;
      case 'regen': FS.regenerateFromCard(card); break;
      case 'info': FS.showInfoFromCard(card); break;
      case 'download': FS.downloadFromCard(card); break;
    }
  };

  // ===================== 发送（核心） =====================
  window.chatSend = async function chatSend() {
    try {
      const text = $('promptInput')?.value.trim();

      const isWanTab = S.tab === 'wan-image' || S.tab === 'wan-video';
      if (isWanTab) {
        if (!WAN_API.hasKey()) { showToast('请先填写万相 API Key', 'error'); $('settingsModal').classList.remove('hidden'); return; }
      }

      FS.busy = true;

      // Session 守卫
      if (!FS.session) {
        console.log('[FS-Chat] session 为空，立即创建新会话');
        FS.session = await FSDB.createSession('新会话');
      }

      // 1. 插入用户消息
      const userMsg = await FSDB.addMessage({
        role: 'user',
        content: text,
        sessionId: FS.session.id,
        refImages: S.refImages.main || []
      });
      FS.appendMsgEl(userMsg);

      $('promptInput').value = '';

      // 2. Agent 优化提示词
      let finalPrompt = text;
      let agentOptimized = false;
      if (FS.agentOn && !isWanTab) {
        try {
          FS.showThinkingBubble();
          finalPrompt = await PromptAgent.optimize(text);
          agentOptimized = (finalPrompt !== text);
        } catch(e) { console.warn('[Agent] 优化失败:', e); }
        FS.removeThinkingBubble();
      }

      // 3. 应用风格预设
      if (FS.selectedStyle && STYLE_PRESETS[FS.selectedStyle]) {
        finalPrompt = finalPrompt + ' ' + STYLE_PRESETS[FS.selectedStyle].suffix;
      }

      // 4. 插入 AI 加载消息
      const aiLoadingId = 'loading_' + Date.now();
      const loadingEl = document.createElement('div');
      loadingEl.className = 'msg msg--ai';
      loadingEl.id = aiLoadingId;
      loadingEl.innerHTML = `
        <div class="ai-header"><div class="ai-avatar">AI</div><span>FashionStudio</span></div>
        <div style="padding:10px;"><div class="loading-skeleton"><span class="skeleton-text">正在生成，请稍候...</span></div></div>`;
      chatContainer.appendChild(loadingEl);
      FS.scrollToBottom();

      // 5. 调用生成逻辑
      const results = await FS.doGenerateForChat(finalPrompt, isWanTab);

      // 6. 替换为真实结果
      const aiMsgImages = results.map(r => ({
        id: r.id || FS.generateImgId(),
        url: r.url || (r.isBase64 && r.b64_json ? ('data:image/png;base64,' + r.b64_json) : ''),
        revised_prompt: r.revised_prompt || finalPrompt,
        aspectRatio: S.aspect !== 'auto' ? S.aspect : ''
      }));

      const aiMsg = await FSDB.addMessage({
        role: 'assistant',
        content: finalPrompt,
        images: aiMsgImages,
        sessionId: FS.session.id,
        tab: S.tab,
        agentOptimized,
        originalPrompt: text
      });

      loadingEl.remove();
      FS.appendMsgEl(aiMsg);

      // 7. 存储
      S.results = results;
      if (typeof FS.saveToHistory === 'function') FS.saveToHistory({ tab: S.tab, prompt: finalPrompt, results, aspect: S.aspect, quality: S.quality, model: S.model });
      if (typeof FS.persistResults === 'function') FS.persistResults(results, finalPrompt, S.tab);

      showToast('生成完成 🎉', 'success');
    } catch(e) {
      console.error('[FS-Chat] ❌ 崩溃！', e);
      alert('⛔ chatSend 崩溃：\n' + e.message + '\n\n位置：' + (e.stack||'').split('\n')[1]?.trim());
    } finally { FS.busy = false; }
  };

  // ===================== 对话流生成函数 =====================
  FS.doGenerateForChat = async function doGenerateForChat(prompt, isWanTab) {
    const refs = S.refImages.main || [];
    const isAuto = S.aspect === 'auto';
    let results = [];

    // Wan 图像 Tab
    if (S.tab === 'wan-image') {
      const negPrompt = $('wanNegPrompt')?.value.trim() || '';
      const sizeBtn = document.querySelector('#wanImageSizeSelector .seg-btn.active');
      const size = sizeBtn?.dataset.size || '1024*1024';
      results = await WAN_API.textToImage({
        prompt, negativePrompt: negPrompt, model: S.wan.imageModel,
        size, n: S.wan.imageN, thinkingMode: S.wan.thinkingMode,
        refImages: refs, refPrompt: prompt
      });
      return Array.isArray(results) ? results : [results];
    }

    // Wan 视频 Tab
    if (S.tab === 'wan-video') { return []; }

    // BLOOOOM 系列
    const { dataUrl: compositeMain, width: compositeW, height: compositeH } =
      refs.length > 0 ? await FS.compositeImages(refs, isAuto) : { dataUrl: null, width: 0, height: 0 };
    const editAspect = isAuto ? FS._dimsToAspect(compositeW, compositeH) : S.aspect;

    switch (S.tab) {
      case 'creative':
        if (refs.length > 0)
          results = await API_CLIENT.imageEdit({ prompt, imageBase64: compositeMain, provider: S.model, aspect: editAspect, quality: S.quality });
        else
          results = await API_CLIENT.textToImage({ prompt, provider: S.model, count: S.count, aspect: S.aspect, quality: S.quality });
        break;
      case 'wearables':
      case 'model':
      case 'retouch':
      case 'background':
      case 'edit':
        if (!compositeMain) throw new Error('请上传参考图');
        results = await API_CLIENT.imageEdit({ prompt, imageBase64: compositeMain, provider: S.model, aspect: editAspect, quality: S.quality });
        break;
      default:
        results = await API_CLIENT.textToImage({ prompt, provider: S.model, count: S.count, aspect: S.aspect, quality: S.quality });
    }

    return Array.isArray(results) ? results : [results];
  };

  // ===================== 思考气泡 =====================
  FS.showThinkingBubble = function showThinkingBubble() {
    FS.removeThinkingBubble();
    const el = document.createElement('div');
    el.id = 'thinkingBubble';
    el.className = 'msg msg--ai';
    el.innerHTML = `<div class="ai-header"><div class="ai-avatar">AI</div><span>Agent 思考中...</span></div>
      <div class="ai-thinking"><span class="dot-pulse"></span> 正在优化你的提示词...</div>`;
    chatContainer.appendChild(el);
    FS.scrollToBottom();
  };

  FS.removeThinkingBubble = function removeThinkingBubble() { $('thinkingBubble')?.remove(); };

  // ===================== 增强版 Lightbox =====================
  FS.bindEnhancedLightbox = function bindEnhancedLightbox() {
    lightboxClose.onclick = FS.closeLightbox;
    lightboxPrev.onclick = () => FS.navigateLightbox(-1);
    lightboxNext.onclick = () => FS.navigateLightbox(1);
    $('lightbox').onclick = e => { if (e.target === $('lightbox')) FS.closeLightbox(); };
    $('lbDownload').onclick   = FS.downloadLightboxImage;
    $('lbCopyPrompt').onclick = FS.copyLightboxPrompt;
    $('lbRegen').onclick     = FS.regenerateFromLightbox;
    document.addEventListener('keydown', FS.onKeydownChat);
  };

  FS.openLightboxFromCard = function openLightboxFromCard(card) {
    const parentMsg = card.closest('.msg--ai');
    if (!parentMsg) return;
    const allCards = parentMsg.querySelectorAll('.img-card');
    FS.lbImages = [];
    allCards.forEach((c, i) => {
      const imgEl = c.querySelector('.img-card img');
      FS.lbImages.push({
        url: imgEl?.src || '',
        id: c.dataset.img,
        msgId: c.dataset.msgId,
        index: parseInt(c.dataset.index) || 0,
        prompt: c.querySelector('.img-card-prompt')?.textContent || ''
      });
    });
    FS.lbIndex = parseInt(card.dataset.index) || 0;
    FS.updateLightboxImage();
    $('lightbox').classList.add('open');
    document.body.style.overflow = 'hidden';
  };

  FS.closeLightbox = function closeLightbox() {
    $('lightbox').classList.remove('open');
    document.body.style.overflow = '';
    FS.lbImages = [];
  };

  FS.navigateLightbox = function navigateLightbox(dir) {
    FS.lbIndex += dir;
    if (FS.lbIndex < 0) FS.lbIndex = FS.lbImages.length - 1;
    if (FS.lbIndex >= FS.lbImages.length) FS.lbIndex = 0;
    FS.updateLightboxImage();
  };

  FS.updateLightboxImage = function updateLightboxImage() {
    const img = FS.lbImages[FS.lbIndex];
    if (!img) return;
    lightboxImg.src = img.url;
    lightboxInfo.textContent = `${FS.lbIndex + 1} / ${FS.lbImages.length} · ${img.prompt.slice(0, 60)}`;
  };

  FS.onKeydownChat = function onKeydownChat(e) {
    if (!$('lightbox').classList.contains('open')) return;
    if (e.key === 'Escape') FS.closeLightbox();
    if (e.key === 'ArrowLeft') FS.navigateLightbox(-1);
    if (e.key === 'ArrowRight') FS.navigateLightbox(1);
  };

  FS.downloadLightboxImage = function downloadLightboxImage() {
    const img = FS.lbImages[FS.lbIndex]; if (!img) return;
    FS.downloadImage(img.url, `fashion_${Date.now()}.png`);
  };

  FS.copyLightboxPrompt = function copyLightboxPrompt() {
    const img = FS.lbImages[FS.lbIndex]; if (!img) return;
    navigator.clipboard.writeText(img.prompt).then(() => showToast('✅ 提示词已复制', 'success'));
  };

  FS.regenerateFromLightbox = async function regenerateFromLightbox() {
    const img = FS.lbImages[FS.lbIndex]; if (!img || FS.busy) return;
    FS.closeLightbox();
    const card = document.querySelector(`[data-img="${img.id}"]`);
    if (card) FS.regenerateFromCard(card);
  };

  // ===================== 卡片操作函数 =====================
  FS.copyPromptFromCard = function copyPromptFromCard(card) {
    const txt = card.querySelector('.img-card-prompt')?.textContent || '';
    navigator.clipboard.writeText(txt).then(() => showToast('✅ 已复制', 'success'));
  };

  FS.downloadFromCard = function downloadFromCard(card) {
    const imgEl = card.querySelector('.img-card img');
    if (imgEl) FS.downloadImage(imgEl.src, `fashion_${Date.now()}.png`);
  };

  FS.regenerateFromCard = function regenerateFromCard(card) {
    if (FS.busy) return;
    const prompt = card.querySelector('.img-card-prompt')?.textContent || '';
    const oldImgId = card.dataset.img;
    const msgId = card.dataset.msgId;
    FS.busy = true;
    card.innerHTML = '<div class="loading-skeleton"><span class="skeleton-text">重新生成中...</span></div>';
    FS.doGenerateForChat(prompt, false).then(results => {
      if (results.length > 0) {
        FS.buildAndReplaceCard(card, results[0], prompt);
      }
      FS.busy = false;
    }).catch(e => {
      showToast('重新生成失败：' + e.message, 'error'); FS.busy = false;
    });
  };

  FS.buildAndReplaceCard = function buildAndReplaceCard(card, newData, prompt) {
    const newImg = { id: FS.generateImgId(), url: newData.url || '', revised_prompt: prompt, aspectRatio: '' };
    card.outerHTML = FS.buildImgCardHtml(newImg, 0, prompt, card.dataset.msgId || '');
    FS.bindCardEvents(card.parentElement?.closest('.msg--ai') || card.parentElement);
  };

  FS.showInfoFromCard = function showInfoFromCard(card) {
    const prompt = card.querySelector('.img-card-prompt')?.textContent || '';
    imgInfoBody.innerHTML = `
      <div class="img-info-row"><div class="img-info-label">完整提示词</div><div class="img-info-prompt">${FS.escHtml(prompt)}</div></div>
      <div class="img-info-row"><div class="img-info-label">模式</div><div class="img-info-value">${S.tabLabel || '创意生图'}</div></div>
      <div class="img-info-row"><div class="img-info-label">模型</div><div class="img-info-value">${S.model === 'flash' ? 'BLOOOOM Flash' : 'BLOOOOM Pro'}</div></div>
      <div class="img-info-row"><div class="img-info-label">质量</div><div class="img-info-value">${S.quality}</div></div>
      <div class="img-info-row"><div class="img-info-label">Agent优化</div><div class="img-info-value">${FS.agentOn ? '✅ 是' : '❌ 否'}</div></div>
      ${FS.selectedStyle ? `<div class="img-info-row"><div class="img-info-label">风格预设</div><div class="img-info-value">${STYLE_PRESETS[FS.selectedStyle]?.icon} ${STYLE_PRESETS[FS.selectedStyle]?.name}</div></div>` : ''}`;
    imgInfoPanel.classList.add('open');
  };

  // ===================== 空状态 =====================
  FS.appendEmptyState = function appendEmptyState() {
    chatContainer.innerHTML = `
      <div class="empty-state" id="emptyState">
        <div class="empty-state__icon">
          <svg viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        </div>
        <h3 class="empty-state__title">准备就绪</h3>
        <p class="empty-state__text">在底部输入描述，选择参数后点击生成</p>
        <div class="empty-state__tips">
          <p>💡 <strong>小技巧：</strong>描述越具体效果越好 · 点击顶栏功能Tab可切换模式 · Agent 开关可自动优化提示词</p>
        </div>
      </div>`;
  };

  // ===================== 风格预设 =====================
  FS.renderStylePresets = function renderStylePresets() {
    const container = $('stylePresets');
    if (!container || !window.STYLE_PRESETS) return;
    container.innerHTML = '';
    Object.entries(STYLE_PRESETS).forEach(([key, preset]) => {
      const btn = document.createElement('button');
      btn.className = 'style-preset';
      btn.dataset.style = key;
      btn.innerHTML = `<span>${preset.icon}</span><span>${preset.name}</span>`;
      btn.onclick = () => FS.toggleStyle(key);
      container.appendChild(btn);
    });
  };

  FS.toggleStyle = function toggleStyle(key) {
    if (FS.selectedStyle === key) {
      FS.selectedStyle = null;
      $('stylePresets')?.querySelectorAll('.style-preset').forEach(b => b.classList.remove('active'));
    } else {
      FS.selectedStyle = key;
      $('stylePresets')?.querySelectorAll('.style-preset').forEach(b => {
        b.classList.toggle('active', b.dataset.style === key);
      });
    }
    showToast(FS.selectedStyle ? `风格：${STYLE_PRESETS[FS.selectedStyle]?.name}` : '风格已取消', 'success');
  };

  // ===================== Setup Wizard =====================
  FS.bindSetupWizard = function bindSetupWizard() {
    const overlay = $('setupOverlay');
    const saveBtn = $('setupSaveBtn');
    const skipBtn = $('setupSkipBtn');
    if (!overlay) return;

    const hasBlooomKey = API_CLIENT.hasKey();
    const hasWanKey = WAN_API.hasKey();
    if (hasBlooomKey) return;

    overlay.classList.remove('hidden');

    saveBtn.addEventListener('click', () => {
      const blooomKey = $('setupBlooomKey').value.trim();
      const wanKey = $('setupWanKey').value.trim();

      if (!blooomKey) {
        showToast('请填写 BLOOOOM API Key', 'error');
        $('setupBlooomKey').focus();
        return;
      }

      API_CLIENT.setConfig({ apiKey: blooomKey });
      if (wanKey) WAN_API.setKey(wanKey);

      overlay.classList.add('hidden');
      FS.checkApiStatus();
      showToast('API Key 已保存', 'success');
    });

    skipBtn.addEventListener('click', (e) => {
      e.preventDefault();
      overlay.classList.add('hidden');
    });

    $('setupBlooomKey').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveBtn.click();
    });
    $('setupWanKey').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveBtn.click();
    });
  };

  // ===================== 全局暴露（供 HTML 内联调用） =====================
  window.regenerateSingleFromMsg = function(id, oldImgId) {
    const card = document.querySelector(`[data-img="${oldImgId}"]`);
    if (card) FS.regenerateFromCard(card);
  };
  window.copyImgPrompt = function(text) {
    navigator.clipboard.writeText(text).then(() => showToast('✅ 已复制', 'success'));
  };

})();
