/**
 * FashionStudio — Features（所有 Tab 子选项绑定）
 * 依赖：core.js (window.FS), tabs.js (FS.renderSubPanel)
 */
(function () {
  'use strict';
  const FS = window.FS;
  const S = FS.S;
  const $ = FS.$;
  const $$ = FS.$$;
  const showToast = FS.showToast;

  // ===================== 预设提示词映射 =====================
  const PRESET_PROMPTS = {
    wearables: {
      bag:      { prompt: 'Fashion editorial photography, luxury handbag product shot, model carrying a designer bag, high-end commercial quality, professional studio lighting, 8K ultra detailed' },
      hat:      { prompt: 'Fashion photography, stylish hat on model, editorial quality, professional studio lighting, luxury brand aesthetic' },
      accessory: { prompt: 'Fashion editorial, model wearing luxury jewelry accessories, close-up product detail, professional lighting, 8K quality' },
      glasses:  { prompt: 'Fashion portrait, model wearing designer sunglasses, editorial quality, professional studio lighting, luxury aesthetic' },
      top:      { prompt: 'Fashion editorial, model wearing the garment as a top, professional studio lighting, high-end commercial photography' },
      bottom:   { prompt: 'Fashion editorial, model wearing the garment as pants/bottoms, full body shot, professional studio lighting' },
      shoes:    { prompt: 'Fashion editorial, model wearing the shoes, foot detail + full body, professional studio lighting, luxury brand aesthetic' },
      custom:   { prompt: 'Fashion editorial photography, high-end commercial quality, professional studio lighting' }
    },
    model: {
      face:      { prompt: 'Fashion photography, seamlessly swap the face while keeping the original hairstyle, body, clothing, pose, and lighting exactly the same, professional quality, 8K' },
      model:     { prompt: 'Fashion photography, replace the model with a new person while keeping the same pose, clothing, and scene, professional studio quality' },
      background: { prompt: 'Fashion photography, change the background scene while keeping the subject, clothing, pose, and lighting, professional quality' }
    },
    retouch: {
      refine: { prompt: 'Professional fashion retouching, enhance clothing fabric texture and details, clean and polished look, maintain natural appearance, commercial-grade quality' },
      '3d':   { prompt: 'Transform flat lay product photo into 3D product photography on model, maintain original product details, professional studio lighting, commercial quality' }
    },
    background: {
      indoor:  { prompt: 'Fashion photography, professional studio with clean background, commercial quality, professional lighting' },
      outdoor: { prompt: 'Fashion photography, natural outdoor scene, beautiful landscape background, golden hour lighting, editorial quality' },
      solid:   { prompt: 'Fashion photography, pure color background, focus on product, clean and minimal, professional studio lighting' }
    },
    edit: {
      recolor: { prompt: 'Fashion photography, change the color of the clothing/item while maintaining original texture, material, and quality' },
      expand:  { prompt: 'Fashion photography, expand the image background, maintain original composition and quality, seamless extension' },
      erase:   { prompt: 'Fashion photography, remove unwanted objects from the scene, seamlessly fill the area, maintain natural look' },
      upscale: { prompt: 'Fashion photography, enhance resolution to 4K, sharpen details, maintain natural look, professional quality' }
    }
  };

  const TAB_INFO = {
    creative:   { title: '创意生图' },
    wearables:  { title: '万物穿戴' },
    model:      { title: '模特修整' },
    retouch:    { title: '智能修图' },
    background: { title: '背景生成' },
    edit:       { title: '图片编辑' },
    lighting:   { title: '光影重塑' },
    cutout:     { title: 'AI抠图' },
    'wan-image': { title: '万相生图' },
    'wan-video': { title: '万相视频' },
    grid:       { title: '批量网格' },
    multiangle: { title: '多角度' },
    camera_view: { title: '相机视角' }
  };

  FS.TAB_INFO = TAB_INFO;
  FS.PRESET_PROMPTS = PRESET_PROMPTS;

  // ===================== 通用绑定辅助 =====================
  FS.applyPresetPrompt = function applyPresetPrompt(category, type) {
    const preset = PRESET_PROMPTS[category]?.[type];
    if (!preset) return;
    const prompt = typeof preset === 'string' ? preset : preset.prompt;
    if (!prompt) return;

    const extraMap = { wearables: 'wearableDesc', model: 'modelBgDesc', retouch: 'retouchDesc', background: 'bgDesc', edit: 'editDesc' };
    const extraId = extraMap[category];
    const extra = extraId ? ($(extraId)?.value || '').trim() : '';

    const finalPrompt = extra ? `${prompt}\n\n用户补充：${extra}` : prompt;
    S.prompt = finalPrompt;
    $('promptInput').value = finalPrompt;
    FS.updatePromptCounter?.();
  };

  // ===================== 子选项绑定函数 =====================

  FS.bindWearableTypes = function bindWearableTypes() {
    const container = document.querySelector('#subPanelBody #wearableTypes');
    if (!container) return;
    container.querySelectorAll('.item-btn').forEach(btn => {
      if (btn._bound) return;
      btn._bound = true;
      btn.addEventListener('click', () => {
        container.querySelectorAll('.item-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        S.subType.wearable = btn.dataset.type;
        FS.applyPresetPrompt('wearables', btn.dataset.type);
        FS.updateRefHint(S.tab);
        if (btn.dataset.type === 'custom') {
          S.refImages.main = [];
          FS.renderRefGrid?.();
          FS.updateRefAddBtnVisibility?.();
        }
      });
    });
    if (!S.subType.wearable) S.subType.wearable = 'bag';
  };

  FS.bindModelTypes = function bindModelTypes() {
    const container = document.querySelector('#subPanelBody #modelTypes');
    if (!container) return;
    container.querySelectorAll('.item-btn').forEach(btn => {
      if (btn._bound) return;
      btn._bound = true;
      btn.addEventListener('click', () => {
        container.querySelectorAll('.item-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        S.subType.model = btn.dataset.type;
        FS.applyPresetPrompt('model', btn.dataset.type);
        const faceSection = $('modelFaceRefSection');
        if (faceSection) faceSection.style.display = btn.dataset.type === 'face' ? 'block' : 'none';
      });
    });
    if (!S.subType.model) { S.subType.model = 'face'; FS.bindFaceRefUpload?.(); }
  };

  FS.bindRetouchTypes = function bindRetouchTypes() {
    const container = document.querySelector('#subPanelBody #retouchTypes');
    if (!container) return;
    container.querySelectorAll('.item-btn').forEach(btn => {
      if (btn._bound) return;
      btn._bound = true;
      btn.addEventListener('click', () => {
        container.querySelectorAll('.item-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        S.subType.retouch = btn.dataset.type;
        FS.applyPresetPrompt('retouch', btn.dataset.type);
      });
    });
    if (!S.subType.retouch) S.subType.retouch = 'refine';
  };

  FS.bindCutoutTypes = function bindCutoutTypes() {
    const container = document.querySelector('#subPanelBody #cutoutTypes');
    if (!container) return;
    container.querySelectorAll('.item-btn').forEach(btn => {
      if (btn._bound) return;
      btn._bound = true;
      btn.addEventListener('click', () => {
        container.querySelectorAll('.item-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        S.subType.cutout = btn.dataset.type;
        const brushHint = document.querySelector('#brushHint');
        if (brushHint) brushHint.style.display = S.subType.cutout === 'brush' ? 'block' : 'none';
        FS.toggleBrushOverlay?.(S.subType.cutout === 'brush');
        S.prompt = '';
        if ($('promptInput')) $('promptInput').value = '';
        FS.updatePromptCounter?.();
      });
    });
    const clearBtn = document.querySelector('#btnClearBrush');
    if (clearBtn && !clearBtn._bound) {
      clearBtn._bound = true;
      clearBtn.addEventListener('click', () => FS.clearBrushCanvas?.());
    }
    const brushHint = document.querySelector('#brushHint');
    if (brushHint) brushHint.style.display = (S.subType.cutout === 'brush') ? 'block' : 'none';
    if (!S.subType.cutout) S.subType.cutout = 'white';
  };

  FS.bindBgTypes = function bindBgTypes() {
    const container = document.querySelector('#subPanelBody #bgTypes');
    if (!container) return;
    container.querySelectorAll('.item-btn').forEach(btn => {
      if (btn._bound) return;
      btn._bound = true;
      btn.addEventListener('click', () => {
        container.querySelectorAll('.item-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        S.subType.background = btn.dataset.type;
        FS.applyPresetPrompt('background', btn.dataset.type);
        const colorSection = $('bgColorSection');
        if (colorSection) colorSection.style.display = btn.dataset.type === 'solid' ? 'block' : 'none';
      });
    });
    if (!S.subType.background) S.subType.background = 'indoor';
    $('bgColorInput')?.addEventListener('input', e => { $('bgColorHex').value = e.target.value; });
    $('bgColorHex')?.addEventListener('input', e => {
      if (/^#[0-9a-fA-F]{6}$/.test(e.target.value)) $('bgColorInput').value = e.target.value;
    });
  };

  FS.bindEditTypes = function bindEditTypes() {
    const container = document.querySelector('#subPanelBody #editTypes');
    if (!container) return;
    container.querySelectorAll('.item-btn').forEach(btn => {
      if (btn._bound) return;
      btn._bound = true;
      btn.addEventListener('click', () => {
        container.querySelectorAll('.item-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        S.subType.edit = btn.dataset.type;
        FS.applyPresetPrompt('edit', btn.dataset.type);
      });
    });
    if (!S.subType.edit) S.subType.edit = 'recolor';
  };

  FS.bindWanImageTypes = function bindWanImageTypes() {
    const modelSel = document.querySelector('#wanImageModelSelector');
    if (modelSel) {
      modelSel.querySelectorAll('.seg-btn').forEach(btn => {
        if (btn._bound) return;
        btn._bound = true;
        btn.addEventListener('click', () => {
          modelSel.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          S.wan.imageModel = btn.dataset.model;
          localStorage.setItem('fs_wan_image_model', S.wan.imageModel);
          const proBtn = modelSel.parentElement.querySelector('.wan-size-pro');
          if (proBtn) proBtn.style.opacity = S.wan.imageModel === 'wan2.7-image-pro' ? '1' : '0.4';
        });
      });
    }
    const nSel = document.querySelector('#wanImageNSelector');
    if (nSel) {
      nSel.querySelectorAll('.seg-btn').forEach(btn => {
        if (btn._bound) return;
        btn._bound = true;
        btn.addEventListener('click', () => {
          nSel.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          S.wan.imageN = parseInt(btn.dataset.n);
        });
      });
    }
    const sizeSel = document.querySelector('#wanImageSizeSelector');
    if (sizeSel) {
      sizeSel.querySelectorAll('.seg-btn').forEach(btn => {
        if (btn._bound) return;
        btn._bound = true;
        btn.addEventListener('click', () => {
          if (btn.dataset.size === '2048*2048' && S.wan.imageModel !== 'wan2.7-image-pro') {
            showToast('4K 分辨率仅 Pro 版可用', 'warning');
            return;
          }
          sizeSel.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
        });
      });
      const proBtn = sizeSel.querySelector('.wan-size-pro');
      if (proBtn) proBtn.style.opacity = S.wan.imageModel === 'wan2.7-image-pro' ? '1' : '0.4';
    }
    const thinkCb = $('wanThinkingMode');
    if (thinkCb && !thinkCb._bound) {
      thinkCb._bound = true;
      thinkCb.addEventListener('change', () => { S.wan.thinkingMode = thinkCb.checked; });
    }
  };

  FS.bindWanVideoTypes = function bindWanVideoTypes() {
    const modeContainer = document.querySelector('#wanVideoModes');
    if (modeContainer) {
      modeContainer.querySelectorAll('.item-btn').forEach(btn => {
        if (btn._bound) return;
        btn._bound = true;
        btn.addEventListener('click', () => {
          modeContainer.querySelectorAll('.item-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          S.wan.videoMode = btn.dataset.mode;
          FS.updateRefHint('wan-video');
        });
      });
      if (!S.wan.videoMode) S.wan.videoMode = 't2v';
    }
    const resSel = document.querySelector('#wanVideoResSelector');
    if (resSel) {
      resSel.querySelectorAll('.seg-btn').forEach(btn => {
        if (btn._bound) return;
        btn._bound = true;
        btn.addEventListener('click', () => {
          resSel.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          S.wan.videoResolution = btn.dataset.res;
        });
      });
    }
    const ratioSel = document.querySelector('#wanVideoRatioSelector');
    if (ratioSel) {
      ratioSel.querySelectorAll('.seg-btn').forEach(btn => {
        if (btn._bound) return;
        btn._bound = true;
        btn.addEventListener('click', () => {
          ratioSel.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          S.wan.videoRatio = btn.dataset.ratio;
        });
      });
    }
    const durSel = document.querySelector('#wanVideoDurSelector');
    if (durSel) {
      durSel.querySelectorAll('.seg-btn').forEach(btn => {
        if (btn._bound) return;
        btn._bound = true;
        btn.addEventListener('click', () => {
          durSel.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          S.wan.videoDuration = parseInt(btn.dataset.dur);
        });
      });
    }
  };

  // ===================== 光影工坊 =====================
  // 预设光位映射
  const PRESET_LIGHT_MAP = { front:'front', rembrandt:'tl', butterfly:'top', split:'l', side:'l', bottom:'bottom' };

  // 3D 坐标转换
  function to3D(x2d, y2d, inFront = true) {
    const r = 1;
    const theta = (1 - y2d) * Math.PI * 0.55;
    const phi = (x2d - 0.5) * Math.PI * 1.2;
    const x = r * Math.sin(theta) * Math.sin(phi);
    const y = r * Math.cos(theta);
    const z = inFront ? r * Math.abs(Math.sin(theta) * Math.cos(phi)) : -r * Math.abs(Math.sin(theta) * Math.cos(phi));
    return { x, y, z };
  }

  const LIGHT_POSITIONS_3D = [
    { ...to3D(0.50, 0.35, true),  id: 'front',   label: '正面光',  zPositive: true },
    { ...to3D(0.50, 0.18, true),  id: 'top',     label: '顶光',    zPositive: true },
    { ...to3D(0.27, 0.22, true),  id: 'tl',      label: '左前上方', zPositive: true },
    { ...to3D(0.73, 0.22, true),  id: 'tr',      label: '右前上方', zPositive: true },
    { ...to3D(0.16, 0.35, true),  id: 'l',       label: '左侧光',  zPositive: true },
    { ...to3D(0.84, 0.35, true),  id: 'r',       label: '右侧光',  zPositive: true },
    { ...to3D(0.27, 0.48, true),  id: 'bl',      label: '左前下方', zPositive: true },
    { ...to3D(0.73, 0.48, true),  id: 'br',      label: '右前下方', zPositive: true },
    { ...to3D(0.50, 0.52, true),  id: 'bottom',  label: '底光',    zPositive: false },
    { ...to3D(0.22, 0.14, true),  id: 'tlt',     label: '左上角',  zPositive: true },
    { ...to3D(0.78, 0.14, true),  id: 'rt',      label: '右上角',  zPositive: true },
    { ...to3D(0.28, 0.35, true),  id: 'fl',      label: '左斜前',  zPositive: true },
    { ...to3D(0.72, 0.35, true),  id: 'fr',      label: '右斜前',  zPositive: true },
    { ...to3D(0.50, 0.35, true),  id: 'c',       label: '中心',    zPositive: true },
    { ...to3D(0.50, 0.35, false), id: 'back_c',  label: '背面中',  zPositive: false },
    { ...to3D(0.22, 0.14, false), id: 'back_tl', label: '背左上',  zPositive: false },
    { ...to3D(0.78, 0.14, false), id: 'back_tr', label: '背右上',  zPositive: false },
    { ...to3D(0.16, 0.35, false), id: 'back_l',  label: '背左侧',  zPositive: false },
    { ...to3D(0.84, 0.35, false), id: 'back_r',  label: '背右侧',  zPositive: false },
  ];

  const RIM_POSITIONS_3D = [
    { x: -0.7, y: 0.6, z: -0.4, id: 'rb1', label: '背上左' },
    { x:  0,   y: 0.8, z: -0.6, id: 'rb2', label: '背正中上' },
    { x:  0.7, y: 0.6, z: -0.4, id: 'rb3', label: '背上右' },
    { x: -0.85,y: 0,   z: -0.5, id: 'rm1', label: '背左侧' },
    { x:  0,   y: 0,   z: -1,   id: 'rm2', label: '背正中央' },
    { x:  0.85,y: 0,   z: -0.5, id: 'rm3', label: '背右侧' },
    { x: -0.7, y:-0.6, z: -0.4, id: 'rf1', label: '背下左' },
    { x:  0,  y:-0.8, z: -0.6, id: 'rf2', label: '背正下' },
    { x:  0.7, y:-0.6, z: -0.4, id: 'rf3', label: '背下右' },
  ];

  let mainBall3D = null;
  let rimBall3D = null;

  FS.bindLightingTypes = function bindLightingTypes() {
    if (!S.subType.mainLight) {
      S.subType.mainLight = { x: 0.5, y: 0.3 };
      S.subType.rimLight = { x: 0.5, y: 0.6, enabled: false };
      S.subType.brightness = 50;
      S.subType.lightColor = '';
    }
    FS.initLightingBall();
    FS.initRimBall();
    FS.bindLightingModes();
    FS.bindBrightnessSlider();
    FS.bindColorPickers();
    FS.bindLightingPresets();
    FS.bindLightingRefUpload();
    FS.updateLightingPrompt();
  };

  FS.initLightingBall = function initLightingBall() {
    const container = $('mainLightBall');
    if (!container || typeof THREE === 'undefined') return;
    if (mainBall3D) { mainBall3D.destroy(); mainBall3D = null; }
    const savedId = S.subType.mainLight?.id || 'front';
    const positions = LIGHT_POSITIONS_3D.map(p => ({ ...p, visible: p.zPositive !== false }));
    mainBall3D = window.LightingBallManager.create('mainLightBall', {
      positions, selectedId: savedId, isRim: false,
      onSelect: (id, pos) => {
        if (!pos || pos.zPositive === false) return;
        S.subType.mainLight = { id: pos.id, x: pos.x, y: pos.y, z: pos.z, label: pos.label };
        const mainLightNameEl = $('mainLightName');
        if (mainLightNameEl) mainLightNameEl.textContent = pos.label || '未设置';
        document.querySelectorAll('.lighting-preset-btn').forEach(b => b.classList.remove('active'));
        FS.updateLightingPrompt();
      }
    });
    if (savedId !== 'front') {
      const pos = positions.find(p => p.id === savedId);
      if (pos) { const el = $('mainLightName'); if (el) el.textContent = pos.label || '未设置'; }
    }
  };

  FS.initRimBall = function initRimBall() {
    const container = $('rimLightBall');
    const wrap = $('rimBallWrap');
    if (!container || typeof THREE === 'undefined') return;
    if (rimBall3D) { rimBall3D.destroy(); rimBall3D = null; }
    const enabled = S.subType.rimLight?.enabled || false;
    const savedId = S.subType.rimLight?.id || null;
    if (wrap) wrap.classList.toggle('disabled', !enabled);
    rimBall3D = window.LightingBallManager.create('rimLightBall', {
      positions: RIM_POSITIONS_3D, selectedId: enabled ? savedId : null, isRim: true,
      onSelect: (id, pos) => {
        S.subType.rimLight = { ...S.subType.rimLight, id: pos.id, x: pos.x, y: pos.y, z: pos.z, label: pos.label, enabled: true };
        if ($('rimLightToggle')) $('rimLightToggle').checked = true;
        if (wrap) wrap.classList.remove('disabled');
        FS.updateLightingPrompt();
      }
    });
  };

  FS.bindBrightnessSlider = function bindBrightnessSlider() {
    const track = $('brightnessSlider');
    const thumb = $('brightnessThumb');
    const fill = $('brightnessFill');
    const valDisplay = $('brightnessValue');
    const ticks = track?.querySelectorAll('.brightness-slider__ticks span');
    if (!track || !thumb) return;
    let dragging = false;
    function setBrightness(val) {
      const clamped = Math.max(10, Math.min(100, val));
      S.subType.brightness = clamped;
      const pct = (clamped - 10) / 90 * 100;
      thumb.style.left = pct + '%';
      fill.style.width = pct + '%';
      valDisplay.textContent = clamped + '%';
      ticks?.forEach(t => {
        const tv = parseInt(t.dataset.val);
        t.classList.toggle('active', tv === clamped || (clamped < tv && clamped > parseInt(t.previousElementSibling?.dataset?.val || tv)));
      });
      FS.updateLightingPrompt();
    }
    track.addEventListener('mousedown', e => { dragging = true; updateFromMouse(e); });
    document.addEventListener('mousemove', e => { if (dragging) updateFromMouse(e); });
    document.addEventListener('mouseup', () => dragging = false);
    ticks?.forEach(t => t.addEventListener('click', () => setBrightness(parseInt(t.dataset.val))));
    function updateFromMouse(e) {
      const rect = track.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      setBrightness(Math.round(10 + pct * 90));
    }
    setBrightness(S.subType.brightness || 50);
  };

  FS.bindColorPickers = function bindColorPickers() {
    const presets = document.querySelectorAll('.color-preset');
    const customInput = $('lightColorCustom');
    const valDisplay = $('lightColorValue');
    function setColor(hex) {
      S.subType.lightColor = hex;
      presets.forEach(p => p.classList.toggle('active', p.dataset.color === hex));
      if (customInput) customInput.value = hex || '#ffffff';
      valDisplay.textContent = hex ? hex.toUpperCase() : '无（白色）';
      valDisplay.style.color = hex || '#666';
      FS.updateLightingPrompt();
    }
    presets.forEach(btn => btn.addEventListener('click', () => setColor(btn.dataset.color)));
    customInput?.addEventListener('input', e => setColor(e.target.value));
    setColor(S.subType.lightColor || '');
  };

  FS.bindLightingPresets = function bindLightingPresets() {
    const btns = document.querySelectorAll('.lighting-preset-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        btns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const presetId = btn.dataset.preset;
        const posId = PRESET_LIGHT_MAP[presetId];
        const pos = LIGHT_POSITIONS_3D.find(p => p.id === posId && p.zPositive !== false);
        if (pos) {
          S.subType.mainLight = { id: pos.id, x: pos.x, y: pos.y, z: pos.z, label: pos.label };
          const el = $('mainLightName');
          if (el) el.textContent = pos.label;
          if (mainBall3D) mainBall3D.setSelected(pos.id);
        }
        FS.updateLightingPrompt();
      });
    });
  };

  FS.bindLightingModes = function bindLightingModes() {
    const tabs = document.querySelectorAll('.lighting-tab');
    const manual = $('lightingManual');
    const smart = $('lightingSmart');
    const rimToggle = $('rimLightToggle');
    const rimWrap = $('rimBallWrap');
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const isManual = tab.dataset.ltab === 'manual';
        manual?.classList.toggle('hidden', !isManual);
        smart?.classList.toggle('hidden', isManual);
        S.subType.lightingTab = isManual ? 'manual' : 'smart';
      });
    });
    rimToggle?.addEventListener('change', e => {
      S.subType.rimLight = { ...S.subType.rimLight, enabled: e.target.checked };
      rimWrap?.classList.toggle('disabled', !e.target.checked);
      if (!e.target.checked) { if (rimBall3D) rimBall3D.setSelected(null); }
      else { FS.initRimBall(); }
      FS.updateLightingPrompt();
    });
    if ($('rimLightToggle')) $('rimLightToggle').checked = S.subType.rimLight?.enabled || false;
  };

  FS.bindLightingRefUpload = function bindLightingRefUpload() {
    const upload = $('lightingRefUpload');
    const input = $('lightingRefInput');
    upload?.addEventListener('click', () => input?.click());
    input?.addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        S.subType.lightingRefImg = ev.target.result;
        upload.innerHTML = `<img src="${ev.target.result}" style="width:60px;height:60px;object-fit:cover;border-radius:6px;" />`;
        upload.style.border = '1.5px dashed var(--border-accent)';
        FS.updateLightingPrompt();
      };
      reader.readAsDataURL(file);
    });
  };

  FS.buildLightingPrompt = function buildLightingPrompt() {
    const mode = S.subType.lightingTab || 'manual';
    const main = S.subType.mainLight;
    const rim = S.subType.rimLight;
    const bright = S.subType.brightness;
    const color = S.subType.lightColor;
    if (mode === 'smart') {
      const refImg = S.subType.lightingRefImg;
      return { prompt: 'Professional intelligent relighting: analyze reference image lighting and apply similar dramatic studio lighting to the subject, preserve original composition, commercial-grade quality', refImages: refImg ? [refImg] : [] };
    }
    let brightDesc = '';
    if (bright === 10) brightDesc = 'extremely dark, moody low-key lighting';
    else if (bright <= 30) brightDesc = 'low key, dramatic shadow';
    else if (bright <= 50) brightDesc = 'balanced studio exposure';
    else if (bright <= 75) brightDesc = 'bright, well-lit';
    else brightDesc = 'high key, bright overexposed effect';
    let colorDesc = '';
    if (color === '#FFB347') colorDesc = 'warm orange tungsten light';
    else if (color === '#87CEEB') colorDesc = 'cool blue daylight';
    else if (color === '#98FB98') colorDesc = 'fresh green accent light';
    else if (color === '#FF6B6B') colorDesc = 'warm sunset red accent';
    else if (color === '#DDA0DD') colorDesc = 'purple accent light';
    else if (color === '#F0E68C') colorDesc = 'golden warm light';
    else if (color) colorDesc = `colored light (${color})`;
    let lightDesc = '';
    if (main?.label) {
      const label = main.label;
      if (label.includes('左')) lightDesc = 'key light from the left side';
      else if (label.includes('右')) lightDesc = 'key light from the right side';
      else if (label.includes('顶')) lightDesc = 'overhead key light';
      else if (label.includes('底')) lightDesc = 'underneath uplighting';
      else lightDesc = `key light at ${label}`;
    }
    let rimDesc = '';
    if (rim?.enabled && rim?.id) {
      const rimLabel = RIM_POSITIONS_3D.find(r => r.id === rim.id)?.label || '';
      if (rimLabel.includes('背左') || rimLabel.includes('背侧')) rimDesc = 'strong rim light from back left creating hair light separation';
      else if (rimLabel.includes('背右')) rimDesc = 'strong rim light from back right';
      else rimDesc = 'dramatic rim light from behind creating silhouette separation';
    }
    const parts = ['Fashion photography, professional commercial quality', lightDesc, brightDesc, colorDesc, rimDesc, 'preserve original subject and composition', 'high-end studio lighting setup'].filter(Boolean);
    return { prompt: parts.join(', '), refImages: [] };
  };

  FS.updateLightingPrompt = function updateLightingPrompt() {
    const ta = $('promptInput');
    if (!ta) return;
    const { prompt, refImages } = FS.buildLightingPrompt();
    ta.value = prompt;
    S.prompt = prompt;
    S.promptRefImages = refImages;
    FS.updatePromptCounter?.();
  };

  // ===================== 宫格 Tab =====================
  FS.bindGridTypes = function bindGridTypes() {
    const GRID_MAP = { '9cam': 'nine', '4story': 'story4', '25board': 'storyboard25' };
    function fillGridPrompt() {
      const gridType = S.subType.grid || '9cam';
      const gpKey = GRID_MAP[gridType] || 'nine';
      const gp = window.GRID_PRESETS?.[gpKey];
      const ta = $('promptInput');
      if (!ta || !gp) return;
      const base = 'Professional fashion photography, high-end editorial quality';
      if (gpKey === 'nine' && gp.angles?.[0]) {
        ta.value = `${base}, ${gp.angles[0].prompt} (共${gp.angles.length}个机位，将自动生成全部)`;
      } else if (gpKey === 'story4' && gp.stages?.[0]) {
        ta.value = `${base}, ${gp.stages[0].prompt} (起承转合共${gp.stages.length}帧，将自动生成全部)`;
      } else {
        ta.value = `${base}, storyboard sequence (共25帧，将自动生成全部)`;
      }
      S.prompt = ta.value;
      FS.updatePromptCounter?.();
    }
    const container = document.querySelector('#subPanelBody #gridTypes');
    if (!container) return;
    container.querySelectorAll('.item-btn').forEach(btn => {
      if (btn._bound) return;
      btn._bound = true;
      btn.addEventListener('click', () => {
        container.querySelectorAll('.item-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        S.subType.grid = btn.dataset.type;
        fillGridPrompt();
      });
    });
    if (!S.subType.grid) S.subType.grid = '9cam';
    fillGridPrompt();
  };

  // ===================== 多角度 Tab =====================
  FS.bindMultiangleTypes = function bindMultiangleTypes() {
    const MA_MAP = { '3view': 'triview', '8dir': 'surround8', '15full': 'multi15' };
    function fillMultianglePrompt() {
      const maType = S.subType.multiangle || '3view';
      const maKey = MA_MAP[maType] || 'triview';
      const ma = window.MULTIANGLE_PRESETS?.[maKey];
      const ta = $('promptInput');
      if (!ta || !ma) return;
      const base = 'Character design showcase, professional fashion photography, clean background';
      const sample = ma.angles?.[0]?.prompt || '';
      ta.value = sample ? base + ', ' + sample + ' (共' + ma.angles.length + '个角度，将自动生成全部)' : base + ', multi-angle view';
      S.prompt = ta.value;
      FS.updatePromptCounter?.();
    }
    const container = document.querySelector('#subPanelBody #multiangleTypes');
    if (!container) return;
    container.querySelectorAll('.item-btn').forEach(btn => {
      if (btn._bound) return;
      btn._bound = true;
      btn.addEventListener('click', () => {
        container.querySelectorAll('.item-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        S.subType.multiangle = btn.dataset.type;
        fillMultianglePrompt();
      });
    });
    if (!S.subType.multiangle) S.subType.multiangle = '3view';
    fillMultianglePrompt();
  };

  // ===================== 相机视角 Tab =====================
  let cameraViewBall = null;

  FS.bindCameraViewTypes = function bindCameraViewTypes() {
    FS.initCameraViewBall();
    FS.initCameraSliders();
    FS.initCameraShotTypes();
    FS.initCameraPresets();
    FS.initCameraCustomMode();
    FS.initCameraExtraPrompt();
    FS.updateCameraPreviewText();
    FS.updateCustomModeUI();
    var confirmBtn = $('cameraViewConfirmBtn');
    if (confirmBtn && !confirmBtn._bound) {
      confirmBtn._bound = true;
      confirmBtn.addEventListener('click', FS.applyCameraViewPrompt);
    }
  };

  FS.initCameraViewBall = function initCameraViewBall() {
    const container = $('cameraViewBall');
    if (!container || typeof THREE === 'undefined') return;
    if (cameraViewBall) { cameraViewBall.destroy(); cameraViewBall = null; }
    cameraViewBall = window.CameraViewManager.create('cameraViewBall', {
      pitch: S.subType.cameraPitch || 0,
      yaw: S.subType.cameraYaw || 0,
      fov: S.subType.cameraFov || 50,
      onChange: function(values) {
        if (S.subType.cameraCustomMode) {
          S.subType.cameraPitch = values.pitch;
          S.subType.cameraYaw = values.yaw;
          S.subType.cameraFov = values.fov;
          FS.updateCameraUI(values);
          FS.updateCameraPreviewText();
        }
      }
    });
  };

  FS.initCameraSliders = function initCameraSliders() {
    var pitchSlider = $('pitchSlider');
    if (pitchSlider) FS.setupSlider(pitchSlider, -90, 90, S.subType.cameraPitch || 0, function(val) {
      if (S.subType.cameraCustomMode) {
        S.subType.cameraPitch = val;
        if (cameraViewBall) cameraViewBall.setPitch(val);
        FS.updateCameraUI({ pitch: val, yaw: S.subType.cameraYaw || 0, fov: S.subType.cameraFov || 50 });
        FS.updateCameraPreviewText();
      }
    });
    var yawSlider = $('yawSlider');
    if (yawSlider) FS.setupSlider(yawSlider, -180, 180, S.subType.cameraYaw || 0, function(val) {
      if (S.subType.cameraCustomMode) {
        S.subType.cameraYaw = val;
        if (cameraViewBall) cameraViewBall.setYaw(val);
        FS.updateCameraUI({ pitch: S.subType.cameraPitch || 0, yaw: val, fov: S.subType.cameraFov || 50 });
        FS.updateCameraPreviewText();
      }
    });
    var fovSlider = $('fovSlider');
    if (fovSlider) FS.setupSlider(fovSlider, 20, 120, S.subType.cameraFov || 50, function(val) {
      S.subType.cameraFov = val;
      if (cameraViewBall) cameraViewBall.setFov(val);
      FS.updateCameraUI({ pitch: S.subType.cameraPitch || 0, yaw: S.subType.cameraYaw || 0, fov: val });
      FS.updateCameraPreviewText();
    });
  };

  FS.setupSlider = function setupSlider(sliderEl, min, max, initVal, onChange) {
    var track = sliderEl.querySelector('.camera-slider__track');
    var fill = sliderEl.querySelector('.camera-slider__fill');
    var thumb = sliderEl.querySelector('.camera-slider__thumb');
    if (!track || !fill || !thumb) return;
    function updateUI(val) {
      var pct = ((val - min) / (max - min)) * 100;
      fill.style.width = pct + '%';
      thumb.style.left = pct + '%';
    }
    function setFromEvent(e) {
      var rect = track.getBoundingClientRect();
      var pct = (e.clientX - rect.left) / rect.width;
      pct = Math.max(0, Math.min(1, pct));
      var val = Math.round(min + pct * (max - min));
      updateUI(val); onChange(val);
    }
    var dragging = false;
    track.addEventListener('mousedown', function(e) { dragging = true; setFromEvent(e); });
    document.addEventListener('mousemove', function(e) { if (dragging) setFromEvent(e); });
    document.addEventListener('mouseup', function() { dragging = false; });
    updateUI(initVal);
  };

  FS.updateCameraUI = function updateCameraUI(values) {
    var pv = $('pitchValue'); if (pv) pv.textContent = values.pitch + '\u00B0';
    var yv = $('yawValue'); if (yv) yv.textContent = values.yaw + '\u00B0';
    var fv = $('fovValue'); if (fv) fv.textContent = values.fov + '\u00B0';
  };

  const SHOT_PRESETS = {
    'extreme-wide': { name: '极远景', desc: '', label: '极远景' },
    'full-shot': { name: '全景', desc: '', label: '全景' },
    'medium-shot': { name: '中景', desc: '', label: '中景' },
    'close-up': { name: '近景', desc: '', label: '近景' },
    'extreme-close-up': { name: '特写', desc: '', label: '特写' }
  };

  FS.initCameraPresets = function initCameraPresets() {
    var presets = document.querySelectorAll('.camera-preset-btn');
    presets.forEach(function(btn) {
      if (btn._bound) return;
      btn._bound = true;
      btn.addEventListener('click', function() {
        presets.forEach(function(b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var pitch = parseInt(btn.dataset.pitch);
        var yaw = parseInt(btn.dataset.yaw);
        var shot = btn.dataset.shot || 'medium-shot';
        S.subType.cameraPitch = pitch;
        S.subType.cameraYaw = yaw;
        S.subType.cameraShot = shot;
        S.subType.cameraCustomMode = false;
        if (cameraViewBall) cameraViewBall.setAngles(pitch, yaw);
        FS.updateCameraUI({ pitch: pitch, yaw: yaw, fov: S.subType.cameraFov || 50 });
        document.querySelectorAll('.camera-shot-btn').forEach(function(b) {
          b.classList.toggle('active', b.dataset.shot === shot);
        });
        FS.updateCameraPreviewText();
        FS.updateCustomModeUI();
      });
    });
  };

  FS.initCameraExtraPrompt = function initCameraExtraPrompt() {
    var toggle = $('cameraExtraPromptToggle');
    var input = $('cameraExtraPrompt');
    if (toggle) {
      toggle.checked = S.subType.cameraExtraEnabled || false;
      toggle.addEventListener('change', function() { S.subType.cameraExtraEnabled = toggle.checked; });
    }
    if (input) {
      input.value = S.subType.cameraExtraPrompt || '';
      input.addEventListener('input', function() { S.subType.cameraExtraPrompt = input.value; });
    }
  };

  FS.initCameraShotTypes = function initCameraShotTypes() {
    var btns = document.querySelectorAll('.camera-shot-btn');
    btns.forEach(function(btn) {
      if (btn._bound) return;
      btn._bound = true;
      btn.addEventListener('click', function() {
        btns.forEach(function(b) { b.classList.remove('active'); });
        btn.classList.add('active');
        S.subType.cameraShot = btn.dataset.shot;
        if (S.subType.cameraCustomMode) {
          document.querySelectorAll('.camera-preset-btn').forEach(function(b) { b.classList.remove('active'); });
        }
        FS.updateCameraPreviewText();
      });
    });
  };

  FS.initCameraCustomMode = function initCameraCustomMode() {
    var toggle = $('cameraCustomModeToggle');
    if (!toggle) return;
    toggle.addEventListener('change', function() {
      S.subType.cameraCustomMode = toggle.checked;
      FS.updateCustomModeUI();
    });
  };

  FS.updateCustomModeUI = function updateCustomModeUI() {
    var toggle = $('cameraCustomModeToggle');
    var hint = $('cameraBallHint');
    if (!toggle) return;
    toggle.checked = S.subType.cameraCustomMode;
    if (hint) {
      if (S.subType.cameraCustomMode) {
        hint.textContent = '自定义模式 · 可拖拽调整';
        hint.style.color = '#10b981';
      } else {
        hint.textContent = '拖动旋转 · 点击球面定位';
        hint.style.color = '';
      }
    }
  };

  FS.getCameraViewSnippet = function getCameraViewSnippet() {
    const pitch = S.subType.cameraPitch || 0;
    const yaw = S.subType.cameraYaw || 0;
    const fov = S.subType.cameraFov || 50;
    const shot = S.subType.cameraShot || 'medium-shot';
    let angleDesc;
    if (pitch >= 30) angleDesc = `high angle camera, shooting downward ${pitch}°, bird's eye view, subject appears smaller`;
    else if (pitch >= 15) angleDesc = `slightly high angle, downward ${pitch}° tilt, overhead perspective`;
    else if (pitch >= 5) angleDesc = `slightly high angle, ${pitch}° downward tilt, subtle overhead`;
    else if (pitch <= -30) angleDesc = `low angle camera, shooting upward ${Math.abs(pitch)}°, heroizing perspective, imposing presence`;
    else if (pitch <= -15) angleDesc = `slightly low angle, upward ${Math.abs(pitch)}° tilt, dignified perspective`;
    else if (pitch <= -5) angleDesc = `slightly low angle, ${Math.abs(pitch)}° upward tilt, subtle hero framing`;
    else if (Math.abs(pitch) <= 3) angleDesc = `eye-level camera, horizontal gaze, neutral angle`;
    else angleDesc = `camera tilted ${pitch}°`;
    const absYaw = Math.abs(yaw);
    const yawDir = yaw > 0 ? 'right' : yaw < 0 ? 'left' : '';
    let positionDesc;
    if (absYaw <= 15 || absYaw >= 165) positionDesc = 'frontal view, camera faces subject directly';
    else if (absYaw <= 45) positionDesc = `quarter turn, 3/4 view, ${absYaw}° ${yawDir} rotation`;
    else if (absYaw <= 75) positionDesc = `profile view, ${absYaw}° ${yawDir} side presentation`;
    else if (absYaw <= 105) positionDesc = `three-quarter back view, rear ${yawDir === 'right' ? 'right' : 'left'} quarter, ${absYaw}° from back`;
    else if (absYaw <= 135) positionDesc = `back-three-quarter view, rear side at ${absYaw}°`;
    else positionDesc = `back view, rear presentation, ${absYaw}° from front`;
    let lensDesc;
    if (fov <= 25) lensDesc = `super telephoto ${fov}mm, extreme background compression`;
    else if (fov <= 35) lensDesc = `telephoto ${fov}mm, strong compression, bokeh background`;
    else if (fov <= 50) lensDesc = `standard ${fov}mm lens, natural perspective`;
    else if (fov <= 65) lensDesc = `wide ${fov}mm lens, slight environmental context`;
    else if (fov <= 85) lensDesc = `wide angle ${fov}mm, expanded perspective, immersive`;
    else lensDesc = `ultra wide ${fov}mm, strong perspective distortion`;
    let extra = '';
    if (S.subType.cameraExtraEnabled && S.subType.cameraExtraPrompt) extra = `, ${S.subType.cameraExtraPrompt}`;
    const fixedPrompt = '发挥想象力根据以下的提示词修改画面镜头：';
    const parts = [angleDesc, positionDesc, lensDesc];
    if (extra) parts.push(extra);
    return fixedPrompt + ' ' + parts.filter(p => p).join('; ');
  };

  FS.updateCameraPreviewText = function updateCameraPreviewText() {
    const el = $('cameraPreviewText');
    if (!el) return;
    const shot = S.subType.cameraShot || 'medium-shot';
    const shotPreset = SHOT_PRESETS[shot] || SHOT_PRESETS['medium-shot'];
    const fov = S.subType.cameraFov || 50;
    const pitch = S.subType.cameraPitch || 0;
    const yaw = S.subType.cameraYaw || 0;
    let dir = '正面';
    const absYaw = Math.abs(yaw);
    if (absYaw > 20 && absYaw <= 75) dir = yaw > 0 ? '右侧' : '左侧';
    else if (absYaw > 75 && absYaw <= 115) dir = yaw > 0 ? '后右' : '后左';
    else if (absYaw > 115) dir = '背面';
    let height = '';
    if (pitch >= 25) height = '俯拍';
    else if (pitch >= 10) height = '微俯';
    else if (pitch <= -25) height = '仰拍';
    else if (pitch <= -10) height = '微仰';
    else height = '平视';
    let lens = '';
    if (fov <= 35) lens = '长焦';
    else if (fov <= 65) lens = '标准';
    else if (fov <= 100) lens = '广角';
    el.textContent = `${height}${dir} · ${shotPreset.label} · ${lens}`;
  };

  FS.applyCameraViewPrompt = function applyCameraViewPrompt() {
    const ta = $('promptInput');
    if (!ta) return;
    const mainPrompt = ta.value.trim();
    const cameraSnippet = FS.getCameraViewSnippet();
    const constraintPart = `严格的相机RE定位：这仅仅是相机角度的改变。所有视觉元素必须保持绝对一致，唯一允许的改变是：相机角度、相机高度、相机距离、镜头焦距、透视畸变 —— 其他一概不变。`;
    const negPart = `不同的主体、不同的面部、不同的服装、不同的姿势、不同的背景、颜色偏移、光照变化、额外的物体、缺失的物体、比例改变`;
    const userPart = mainPrompt ? mainPrompt + '\n\n' : '';
    const full = `${userPart}## 相机控制\n:${constraintPart}\n\n## 摄影描述\n:${cameraSnippet}\n\n## 负约束\n:(${negPart})`;
    ta.value = full;
    S.prompt = full;
    FS.updatePromptCounter?.();
    showToast('相机视角约束已加入提示词 ✅', 'success');
  };

})();
