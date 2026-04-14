/**
 * FashionStudio — Tabs（Tab 导航 + 子面板模板）
 * 依赖：core.js (window.FS)
 */
(function () {
  'use strict';
  const FS = window.FS;
  const S = FS.S;
  const $ = FS.$;
  const $$ = FS.$$;

  // ===================== Tab 导航绑定 =====================
  FS.bindTabNav = function bindTabNav() {
    $$('.tab-nav__item').forEach(btn => {
      btn.addEventListener('click', () => FS.switchTab(btn.dataset.tab));
    });
  };

  // ===================== Tab 切换 =====================
  FS.switchTab = function switchTab(tab) {
    S.tab = tab;

    // Nav buttons
    $$('.tab-nav__item').forEach(b => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });

    // 只有创意生图显示瀑布流聊天框
    const chatContainer = $('chatContainer');
    const isCreative = tab === 'creative';
    if (chatContainer) {
      chatContainer.style.display = isCreative ? '' : 'none';
    }

    // 非创意生图 Tab 隐藏空状态
    if (!isCreative) {
      const emptyState = $('emptyState');
      if (emptyState) emptyState.classList.add('hidden');
    }

    // 更新参考图提示
    FS.updateRefHint(tab);
    FS.updateGenerateBtnText(tab);

    // 生图数量选择器
    const countSel = $('countSelector');
    if (countSel) countSel.classList.toggle('hidden', tab !== 'creative');

    // 模型选择器
    const modelSel = $('modelSelector');
    const needsModel = ['creative', 'edit', 'retouch', 'model', 'background', 'wearables', 'lighting', 'grid', 'multiangle', 'camera_view'].includes(tab);
    if (modelSel) modelSel.classList.toggle('hidden', !needsModel);

    // 比例/分辨率选择器
    const aspectSel = $('aspectSelector');
    if (aspectSel) aspectSel.classList.toggle('hidden', tab === 'cutout');
    const qualitySel = $('qualitySelector');
    if (qualitySel) qualitySel.classList.toggle('hidden', tab === 'cutout');

    // Wan/批量 Tab 隐藏底部参数栏
    const isWanTab = tab === 'wan-image' || tab === 'wan-video';
    const isBatchTab = tab === 'grid' || tab === 'multiangle';
    const paramsRow = document.querySelector('.dock-params-row__right');
    if (paramsRow) paramsRow.classList.toggle('hidden', isWanTab || isBatchTab);

    // 更新子面板标题
    const title = $('subPanelTitle');
    if (title) {
      const TAB_TITLES = { creative:'创意生图', wearables:'万物穿戴', model:'模特修整', retouch:'智能修图', background:'背景生成', edit:'图片编辑', lighting:'光影重塑', cutout:'AI抠图', 'wan-image':'万相生图', 'wan-video':'万相视频', grid:'批量网格', multiangle:'多角度' };
      title.textContent = TAB_TITLES[tab] || tab;
    }

    // 重新渲染子面板
    FS.renderSubPanel(tab);

    // Tab 专属初始化
    if (tab === 'wearables')    FS.bindWearableTypes?.();
    if (tab === 'model')        FS.bindModelTypes?.();
    if (tab === 'retouch')      FS.bindRetouchTypes?.();
    if (tab === 'cutout')       FS.bindCutoutTypes?.();
    if (tab === 'background')   FS.bindBgTypes?.();
    if (tab === 'edit')         FS.bindEditTypes?.();
    if (tab === 'wan-image')    FS.bindWanImageTypes?.();
    if (tab === 'wan-video')    FS.bindWanVideoTypes?.();
    if (tab === 'lighting')     FS.bindLightingTypes?.();
    if (tab === 'grid')         FS.bindGridTypes?.();
    if (tab === 'multiangle')   FS.bindMultiangleTypes?.();
    if (tab === 'camera_view')  FS.bindCameraViewTypes?.();

    // 清除旧参考图
    FS.clearRefImage?.();

    // Wan 视频轮询清理
    if (tab !== 'wan-video' && S.wan.videoPollTimer) {
      clearInterval(S.wan.videoPollTimer);
      S.wan.videoPollTimer = null;
    }
  };

  FS.updateRefHint = function updateRefHint(tab) {
    const hints = {
      creative:   '添加参考图',
      wearables:  S.subType.wearable === 'custom' ? '图1人物+图2服装' : '添加人物参考图',
      model:      '添加主体参考图',
      retouch:    '添加商品原图',
      cutout:     '添加待抠图片',
      background: '添加商品原图',
      edit:       '添加原图',
      'wan-image': '添加参考图（可选，最多9张）',
      'wan-video': '添加首帧图片（可选，图生视频模式）',
      lighting:   '上传原图进行光影优化（可选）',
      grid:       '上传参考图（可选，保持一致性）',
      multiangle: '上传角色/产品参考图（可选）'
    };
    const hint = $('refHintText');
    if (hint) hint.textContent = hints[tab] || '添加参考图';
  };

  FS.updateGenerateBtnText = function updateGenerateBtnText(tab) {
    const texts = {
      creative:   '生成', wearables:  '穿戴', model: '修整', retouch: '精修',
      cutout: '抠图', background: '换背景', edit: '编辑',
      'wan-image': '万相生图', 'wan-video': '万相视频',
      lighting: '光影生成', grid: '批量生成', multiangle: '批量生成', camera_view: '相机生成'
    };
    const btn = $('btnGenerate');
    if (btn) btn.querySelector('.btn__text').textContent = texts[tab] || '生成';
  };

  // ===================== 子面板模板 =====================
  FS.PANEL_TEMPLATES = {
    creative: () => `
      <div class="panel-section">
        <h3 class="panel-section__title">快速模板</h3>
        <div class="template-grid" id="templateBtns"></div>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">模特场景</h3>
        <div class="tag-grid">
          <button class="tag" data-scene="室内">室内</button>
          <button class="tag" data-scene="室外">室外</button>
          <button class="tag" data-scene="半身">半身</button>
          <button class="tag" data-scene="全身">全身</button>
          <button class="tag" data-scene="特写">特写</button>
          <button class="tag" data-scene="居家">居家</button>
          <button class="tag" data-scene="街道">街道</button>
        </div>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">风格标签</h3>
        <div class="tag-grid">
          <button class="tag" data-style="写真">写真</button>
          <button class="tag" data-style="街拍">街拍</button>
          <button class="tag" data-style="杂志">杂志</button>
          <button class="tag" data-style="商业">商业</button>
          <button class="tag" data-style="氛围感">氛围感</button>
          <button class="tag" data-style="复古">复古</button>
          <button class="tag" data-style="清新">清新</button>
          <button class="tag" data-style="法式">法式</button>
          <button class="tag" data-style="韩系">韩系</button>
          <button class="tag" data-style="日系">日系</button>
        </div>
      </div>
    `,
    wearables: () => `
      <div class="panel-section">
        <h3 class="panel-section__title">穿戴类型</h3>
        <div class="item-grid" id="wearableTypes">
          <button class="item-btn active" data-type="bag"><span class="item-btn__icon">👜</span><span>包包</span></button>
          <button class="item-btn" data-type="hat"><span class="item-btn__icon">🧢</span><span>帽子</span></button>
          <button class="item-btn" data-type="accessory"><span class="item-btn__icon">💍</span><span>配饰</span></button>
          <button class="item-btn" data-type="glasses"><span class="item-btn__icon">🕶️</span><span>眼镜</span></button>
          <button class="item-btn" data-type="top"><span class="item-btn__icon">👕</span><span>上衣</span></button>
          <button class="item-btn" data-type="bottom"><span class="item-btn__icon">👖</span><span>裤子</span></button>
          <button class="item-btn" data-type="shoes"><span class="item-btn__icon">👟</span><span>鞋子</span></button>
          <button class="item-btn" data-type="custom"><span class="item-btn__icon">✏️</span><span>自定义</span></button>
        </div>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">物品描述</h3>
        <textarea class="input-textarea" id="wearableDesc" placeholder="描述要穿戴的物品：材质、颜色、款式..." rows="3"></textarea>
      </div>
    `,
    model: () => `
      <div class="panel-section">
        <h3 class="panel-section__title">修整类型</h3>
        <div class="item-grid" id="modelTypes">
          <button class="item-btn active" data-type="face"><span class="item-btn__icon">🙍</span><span>换脸</span></button>
          <button class="item-btn" data-type="model"><span class="item-btn__icon">👤</span><span>换模特</span></button>
          <button class="item-btn" data-type="background"><span class="item-btn__icon">🌄</span><span>换背景</span></button>
        </div>
      </div>
      <div class="panel-section" id="modelFaceRefSection">
        <h3 class="panel-section__title">面部参考图</h3>
        <div class="upload-zone" id="faceRefZone">
          <input type="file" id="faceRefInput" accept="image/*" hidden />
          <div class="upload-zone__inner" id="faceRefPreview">
            <span class="upload-zone__icon">+</span>
            <span class="upload-zone__text">上传面部参考图</span>
          </div>
        </div>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">换背景描述</h3>
        <textarea class="input-textarea" id="modelBgDesc" placeholder="描述想要的背景..." rows="2"></textarea>
      </div>
    `,
    retouch: () => `
      <div class="panel-section">
        <h3 class="panel-section__title">精修类型</h3>
        <div class="item-grid" id="retouchTypes">
          <button class="item-btn active" data-type="refine"><span class="item-btn__icon">✨</span><span>服装精修</span></button>
          <button class="item-btn" data-type="3d"><span class="item-btn__icon">📦</span><span>平铺转3D</span></button>
        </div>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">精修要求（可选）</h3>
        <textarea class="input-textarea" id="retouchDesc" placeholder="指定精修要求..." rows="3"></textarea>
      </div>
    `,
    cutout: () => `
      <div class="panel-section">
        <h3 class="panel-section__title">抠图类型</h3>
        <div class="item-grid" id="cutoutTypes">
          <button class="item-btn active" data-type="white"><span class="item-btn__icon">◻️</span><span>自动抠图</span></button>
          <button class="item-btn" data-type="scene"><span class="item-btn__icon">✂️</span><span>场景抠图</span></button>
          <button class="item-btn" data-type="brush"><span class="item-btn__icon">🖌️</span><span>涂抹抠图</span></button>
        </div>
      </div>
      <div class="panel-section" id="brushHint" style="display:none;">
        <p class="panel-hint">🖌️ 涂抹模式：在图上画出要保留的主体区域，然后点击"抠图"按钮</p>
        <div class="brush-tools">
          <button class="btn btn--sm btn--accent" id="btnClearBrush">🗑️ 清除笔迹</button>
        </div>
      </div>
      <div class="panel-section">
        <p class="panel-hint">上传商品图或人物图，AI 自动识别主体并精准抠出边缘。</p>
      </div>
    `,
    background: () => `
      <div class="panel-section">
        <h3 class="panel-section__title">背景类型</h3>
        <div class="item-grid" id="bgTypes">
          <button class="item-btn active" data-type="indoor"><span class="item-btn__icon">🏠</span><span>室内场景</span></button>
          <button class="item-btn" data-type="outdoor"><span class="item-btn__icon">🌿</span><span>外景/自然</span></button>
          <button class="item-btn" data-type="solid"><span class="item-btn__icon">◻️</span><span>纯色背景</span></button>
        </div>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">背景描述</h3>
        <textarea class="input-textarea" id="bgDesc" placeholder="描述想要的背景..." rows="2"></textarea>
      </div>
      <div class="panel-section" id="bgColorSection" style="display:none;">
        <h3 class="panel-section__title">纯色颜色</h3>
        <div class="color-picker">
          <input type="color" id="bgColorInput" value="#ffffff" />
          <input type="text" class="input-field" id="bgColorHex" value="#ffffff" placeholder="#ffffff" />
        </div>
      </div>
    `,
    edit: () => `
      <div class="panel-section">
        <h3 class="panel-section__title">编辑类型</h3>
        <div class="item-grid" id="editTypes">
          <button class="item-btn active" data-type="recolor"><span class="item-btn__icon">🎨</span><span>AI换色</span></button>
          <button class="item-btn" data-type="expand"><span class="item-btn__icon">↔️</span><span>AI扩图</span></button>
          <button class="item-btn" data-type="erase"><span class="item-btn__icon">✕</span><span>消除笔</span></button>
          <button class="item-btn" data-type="upscale"><span class="item-btn__icon">🔍</span><span>高清修复</span></button>
        </div>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">编辑描述</h3>
        <textarea class="input-textarea" id="editDesc" placeholder="描述编辑要求..." rows="3"></textarea>
      </div>
    `,
    'wan-image': () => `
      <div class="panel-section">
        <h3 class="panel-section__title">模型选择</h3>
        <div class="seg-control" id="wanImageModelSelector">
          <button class="seg-btn active" data-model="wan2.7-image">标准版 (0.2元/张)</button>
          <button class="seg-btn" data-model="wan2.7-image-pro">Pro版 (0.5元/张)</button>
        </div>
        <p class="panel-hint">Pro 版支持 4K 输出和更强推理能力</p>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">生成数量</h3>
        <div class="seg-control" id="wanImageNSelector">
          <button class="seg-btn" data-n="1">1张</button>
          <button class="seg-btn active" data-n="2">2张</button>
          <button class="seg-btn" data-n="4">4张</button>
        </div>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">分辨率</h3>
        <div class="seg-control" id="wanImageSizeSelector">
          <button class="seg-btn active" data-size="1024*1024">1024×1024</button>
          <button class="seg-btn" data-size="1536*1536">1536×1536</button>
          <button class="seg-btn wan-size-pro" data-size="2048*2048">2048×2048 (Pro)</button>
        </div>
      </div>
      <div class="panel-section">
        <label class="panel-checkbox">
          <input type="checkbox" id="wanThinkingMode" checked />
          <span>思维模式（更精准但稍慢）</span>
        </label>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">反向提示词</h3>
        <textarea class="input-textarea" id="wanNegPrompt" placeholder="不想要的元素，如：模糊, 低质量, 变形..." rows="2"></textarea>
      </div>
    `,
    'wan-video': () => `
      <div class="panel-section">
        <h3 class="panel-section__title">视频模式</h3>
        <div class="item-grid" id="wanVideoModes">
          <button class="item-btn active" data-mode="t2v"><span class="item-btn__icon">📝</span><span>文生视频</span></button>
          <button class="item-btn" data-mode="i2v"><span class="item-btn__icon">🖼️</span><span>图生视频</span></button>
        </div>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">分辨率</h3>
        <div class="seg-control" id="wanVideoResSelector">
          <button class="seg-btn" data-res="720P">720P (0.6元/秒)</button>
          <button class="seg-btn active" data-res="1080P">1080P (1.0元/秒)</button>
        </div>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">画面比例</h3>
        <div class="seg-control seg-control--wrap" id="wanVideoRatioSelector">
          <button class="seg-btn seg-btn--sm active" data-ratio="16:9">16:9</button>
          <button class="seg-btn seg-btn--sm" data-ratio="9:16">9:16</button>
          <button class="seg-btn seg-btn--sm" data-ratio="1:1">1:1</button>
          <button class="seg-btn seg-btn--sm" data-ratio="4:3">4:3</button>
          <button class="seg-btn seg-btn--sm" data-ratio="3:4">3:4</button>
        </div>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">时长（秒）</h3>
        <div class="seg-control" id="wanVideoDurSelector">
          <button class="seg-btn" data-dur="2">2s</button>
          <button class="seg-btn active" data-dur="5">5s</button>
          <button class="seg-btn" data-dur="10">10s</button>
          <button class="seg-btn" data-dur="15">15s</button>
        </div>
      </div>
      <div class="panel-section">
        <h3 class="panel-section__title">反向提示词</h3>
        <textarea class="input-textarea" id="wanVideoNegPrompt" placeholder="不想要的元素..." rows="2"></textarea>
      </div>
      <div class="panel-section panel-hint">
        <p>💡 视频生成需要数分钟，请耐心等待。生成完成后可直接预览和下载。</p>
      </div>
    `,
    lighting: () => `
      <div class="lighting-workspace" id="lightingWorkspace">
        <!-- 顶部：模式切换 -->
        <div class="lighting-mode-tabs" id="lightingModeTabs">
          <button class="lighting-tab active" data-ltab="manual"><span>🎯</span>手动打光</button>
          <button class="lighting-tab" data-ltab="smart"><span>💡</span>智能模式</button>
        </div>

        <!-- 手动打光区域 -->
        <div class="lighting-manual" id="lightingManual">
          <!-- 坐标球区域 -->
          <div class="lighting-coords">
            <!-- 主光坐标球 -->
            <div class="coord-section">
              <div class="coord-section__header">
                <span class="coord-section__label">主光</span>
                <span class="coord-section__name" id="mainLightName">未设置</span>
              </div>
              <div class="coord-ball-wrap coord-ball-wrap--3d">
                <div id="mainLightBall" class="coord-ball-3d"></div>
                <div class="coord-ball-hint">拖动旋转 · 点击选位置</div>
              </div>
            </div>
            <!-- 轮廓光坐标球 -->
            <div class="coord-section">
              <div class="coord-section__header">
                <span class="coord-section__label">轮廓光</span>
                <label class="coord-toggle">
                  <input type="checkbox" id="rimLightToggle" />
                  <span class="coord-toggle__track"></span>
                  <span class="coord-toggle__label">开启</span>
                </label>
              </div>
              <div class="coord-ball-wrap coord-ball-wrap--3d coord-ball-wrap--rim" id="rimBallWrap">
                <div id="rimLightBall" class="coord-ball-3d coord-ball-3d--rim"></div>
                <div class="coord-ball-hint">拖动旋转 · 点击选位置</div>
              </div>
            </div>
          </div>

          <!-- 参数调节区 -->
          <div class="lighting-params">
            <!-- 亮度 -->
            <div class="lighting-param">
              <div class="lighting-param__header">
                <span class="lighting-param__label">亮度</span>
                <span class="lighting-param__value" id="brightnessValue">—</span>
              </div>
              <div class="brightness-slider" id="brightnessSlider">
                <div class="brightness-slider__track">
                  <div class="brightness-slider__fill" id="brightnessFill"></div>
                  <div class="brightness-slider__thumb" id="brightnessThumb"></div>
                </div>
                <div class="brightness-slider__ticks">
                  <span data-val="10">10%</span>
                  <span data-val="30">30%</span>
                  <span data-val="50" class="active">50%</span>
                  <span data-val="75">75%</span>
                  <span data-val="100">100%</span>
                </div>
              </div>
            </div>

            <!-- 颜色 -->
            <div class="lighting-param">
              <div class="lighting-param__header">
                <span class="lighting-param__label">光源颜色</span>
                <span class="lighting-param__value" id="lightColorValue">—</span>
              </div>
              <div class="color-picker-row">
                <div class="color-presets" id="lightColorPresets">
                  <button class="color-preset active" data-color="" style="background:#fff;" title="无（白色）"></button>
                  <button class="color-preset" data-color="#FFB347" style="background:#FFB347;" title="暖黄"></button>
                  <button class="color-preset" data-color="#87CEEB" style="background:#87CEEB;" title="天蓝"></button>
                  <button class="color-preset" data-color="#98FB98" style="background:#98FB98;" title="嫩绿"></button>
                  <button class="color-preset" data-color="#FF6B6B" style="background:#FF6B6B;" title="日落红"></button>
                  <button class="color-preset" data-color="#DDA0DD" style="background:#DDA0DD;" title="紫色"></button>
                  <button class="color-preset" data-color="#F0E68C" style="background:#F0E68C;" title="金黄"></button>
                </div>
                <label class="color-custom-btn" title="自定义颜色">
                  <input type="color" id="lightColorCustom" value="#ffffff" />
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                </label>
              </div>
            </div>

            <!-- 主光预设 -->
            <div class="lighting-param">
              <div class="lighting-param__header">
                <span class="lighting-param__label">主光预设</span>
              </div>
              <div class="lighting-preset-grid" id="lightingPresets">
                <button class="lighting-preset-btn active" data-preset="front"><span>前</span>正面光</button>
                <button class="lighting-preset-btn" data-preset="rembrandt"><span>🦁</span>伦勃朗</button>
                <button class="lighting-preset-btn" data-preset="butterfly"><span>🦋</span>蝴蝶光</button>
                <button class="lighting-preset-btn" data-preset="split"><span>🎭</span>分割光</button>
                <button class="lighting-preset-btn" data-preset="side"><span>⬅️</span>侧光</button>
                <button class="lighting-preset-btn" data-preset="bottom"><span>⬆️</span>底光</button>
              </div>
            </div>
          </div>
        </div>

        <!-- 智能模式区域 -->
        <div class="lighting-smart hidden" id="lightingSmart">
          <div class="smart-mode-desc">
            <p>通过文字描述打光氛围，或上传参考图，AI 将自动分析并应用打光效果。</p>
          </div>
          <div class="smart-mode-inputs">
            <div class="smart-ref-upload" id="lightingRefUpload">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
              <span>上传打光参考图</span>
              <input type="file" accept="image/*" id="lightingRefInput" hidden />
            </div>
            <div class="smart-prompt-hint" id="lightingSmartHint">
              例如：「戏剧性的侧光，营造神秘氛围，橙色调」
            </div>
          </div>
        </div>
      </div>
    `,
    grid: () => `
      <div class="panel-section">
        <h3 class="panel-section__title">宫格类型</h3>
        <div class="item-grid" id="gridTypes">
          <button class="item-btn active" data-type="9cam"><span class="item-btn__icon">📷</span><span>多机位<br/>九宫格</span></button>
          <button class="item-btn" data-type="4story"><span class="item-btn__icon">📖</span><span>剧情<br/>四宫格</span></button>
          <button class="item-btn" data-type="25board"><span class="item-btn__icon">🎬</span><span>25格<br/>分镜</span></button>
        </div>
      </div>
      <div class="panel-section">
        <p class="panel-hint">💡 每个格子独立生成一张图，描述中写主体内容即可。AI 会自动分配不同机位/场景/视角。生成后可组合拼图。</p>
      </div>
    `,
    multiangle: () => `
      <div class="panel-section">
        <h3 class="panel-section__title">视角方案</h3>
        <div class="item-grid" id="multiangleTypes">
          <button class="item-btn active" data-type="3view"><span class="item-btn__icon">🔄</span><span>角色<br/>三视图</span></button>
          <button class="item-btn" data-type="8dir"><span class="item-btn__icon">🌀</span><span>8方向<br/>环绕</span></button>
          <button class="item-btn" data-type="15full"><span class="item-btn__icon">🌐</span><span>15角度<br/>全视角</span></button>
        </div>
      </div>
      <div class="panel-section">
        <p class="panel-hint">💡 每个格子独立生成一张图，描述中写主体内容即可。AI 会自动分配不同机位/场景/视角。生成后可组合拼图。</p>
      </div>
    `,
    camera_view: () => `
      <div class="panel-section">
        <h3 class="panel-section__title">三维相机视角</h3>
        <div class="camera-view-workspace">
          <div class="camera-view-left">
            <div class="camera-ball-container" id="cameraViewBall"></div>
            <p class="camera-ball-hint" id="cameraBallHint">拖动旋转 · 点击球面定位</p>
          </div>
          <div class="camera-view-right">
            <div class="camera-param">
              <div class="camera-param__header">
                <span class="camera-param__label">俯仰角 (Pitch)</span>
                <span class="camera-param__value" id="pitchValue">0°</span>
              </div>
              <div class="camera-slider" id="pitchSlider">
                <div class="camera-slider__track">
                  <div class="camera-slider__fill" id="pitchFill" style="width:50%"></div>
                  <div class="camera-slider__thumb" id="pitchThumb" style="left:50%"></div>
                </div>
              </div>
            </div>
            <div class="camera-param">
              <div class="camera-param__header">
                <span class="camera-param__label">偏航角 (Yaw)</span>
                <span class="camera-param__value" id="yawValue">0°</span>
              </div>
              <div class="camera-slider" id="yawSlider">
                <div class="camera-slider__track">
                  <div class="camera-slider__fill" id="yawFill" style="width:50%"></div>
                  <div class="camera-slider__thumb" id="yawThumb" style="left:50%"></div>
                </div>
              </div>
            </div>
            <div class="camera-param">
              <div class="camera-param__header">
                <span class="camera-param__label">视野角 (FOV)</span>
                <span class="camera-param__value" id="fovValue">50°</span>
              </div>
              <div class="camera-slider" id="fovSlider">
                <div class="camera-slider__track">
                  <div class="camera-slider__fill" id="fovFill" style="width:37.5%"></div>
                  <div class="camera-slider__thumb" id="fovThumb" style="left:37.5%"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="panel-section">
        <h3 class="panel-section__title">景别 Shot Type</h3>
        <div class="camera-shot-grid" id="cameraShotGrid">
          <button class="camera-shot-btn active" data-shot="extreme-wide" title="极远景">
            <span class="shot-icon">🖼</span><span>极远景</span>
          </button>
          <button class="camera-shot-btn" data-shot="full-shot" title="全景">
            <span class="shot-icon">🌄</span><span>全景</span>
          </button>
          <button class="camera-shot-btn" data-shot="medium-shot" title="中景">
            <span class="shot-icon">👤</span><span>中景</span>
          </button>
          <button class="camera-shot-btn" data-shot="close-up" title="近景">
            <span class="shot-icon">🎯</span><span>近景</span>
          </button>
          <button class="camera-shot-btn" data-shot="extreme-close-up" title="特写">
            <span class="shot-icon">👁</span><span>特写</span>
          </button>
        </div>
      </div>

      <div class="panel-section">
        <h3 class="panel-section__title">预设视角</h3>
        <div class="camera-presets" id="cameraPresets">
          <button class="camera-preset-btn active" data-pitch="0" data-yaw="0" data-shot="medium-shot" title="正面中景"><span class="preset-icon">F</span><br><span>正面</span></button>
          <button class="camera-preset-btn" data-pitch="0" data-yaw="45" data-shot="medium-shot" title="前右中景"><span class="preset-icon">FR</span><br><span>前右</span></button>
          <button class="camera-preset-btn" data-pitch="0" data-yaw="90" data-shot="medium-shot" title="侧面中景"><span class="preset-icon">R</span><br><span>侧面</span></button>
          <button class="camera-preset-btn" data-pitch="0" data-yaw="-45" data-shot="medium-shot" title="前左中景"><span class="preset-icon">FL</span><br><span>前左</span></button>
          <button class="camera-preset-btn" data-pitch="0" data-yaw="135" data-shot="medium-shot" title="后右"><span class="preset-icon">BR</span><br><span>后右</span></button>
          <button class="camera-preset-btn" data-pitch="0" data-yaw="-90" data-shot="medium-shot" title="左侧面"><span class="preset-icon">L</span><br><span>左侧面</span></button>
          <button class="camera-preset-btn" data-pitch="25" data-yaw="0" data-shot="close-up" title="前高近景"><span class="preset-icon">FH</span><br><span>前高</span></button>
          <button class="camera-preset-btn" data-pitch="-25" data-yaw="0" data-shot="close-up" title="前低近景"><span class="preset-icon">FL</span><br><span>前低</span></button>
          <button class="camera-preset-btn" data-pitch="0" data-yaw="180" data-shot="medium-shot" title="背面"><span class="preset-icon">B</span><br><span>背面</span></button>
        </div>
      </div>

      <div class="panel-section">
        <div class="camera-custom-toggle">
          <div class="camera-custom-toggle__header">
            <label class="toggle-switch">
              <input type="checkbox" id="cameraCustomModeToggle">
              <span class="toggle-slider"></span>
            </label>
            <span>自定义调整（三维球+滑块控制视角）</span>
          </div>
          <p class="camera-custom-toggle__hint">开启后，可拖拽三维球或调整滑块自由设置视角，关闭预设高亮</p>
        </div>
      </div>

      <div class="panel-section">
        <div class="camera-extra-prompt">
          <div class="camera-extra-prompt__header">
            <label class="toggle-switch">
              <input type="checkbox" id="cameraExtraPromptToggle">
              <span class="toggle-slider"></span>
            </label>
            <span>额外提示词（强化视角效果）</span>
          </div>
          <textarea class="input-textarea camera-extra-prompt__input" id="cameraExtraPrompt" rows="2" placeholder="输入镜头效果，如：鱼眼、移轴、柔焦、光晕..."></textarea>
        </div>
      </div>

      <div class="panel-section">
        <div class="camera-preview-row">
          <span class="camera-preview-label">当前视角：</span>
          <span class="camera-preview-text" id="cameraPreviewText">正面中景 · 50mm · 自然透视</span>
        </div>
      </div>

      <div class="panel-section">
        <button class="btn btn--primary btn--full" id="cameraViewConfirmBtn">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          确定 — 添加镜头效果
        </button>
      </div>

      <div class="panel-section">
        <p class="panel-hint">💡 预设视角一键设置，自定义模式自由调整。推荐配合参考图使用效果更佳。</p>
      </div>
    `,
  };

  // ===================== 渲染子面板 =====================
  FS.renderSubPanel = function renderSubPanel(tab) {
    const body = $('subPanelBody');
    if (!body) return;
    const tpl = FS.PANEL_TEMPLATES[tab];
    if (tpl) body.innerHTML = tpl();

    // 重新绑定面板内的事件
    if (tab === 'creative') FS.loadTemplates?.();
    if (tab === 'wearables') FS.bindWearableTypes?.();
    if (tab === 'model') FS.bindModelTypes?.();
    if (tab === 'retouch') FS.bindRetouchTypes?.();
    if (tab === 'cutout') FS.bindCutoutTypes?.();
    if (tab === 'background') FS.bindBgTypes?.();
    if (tab === 'edit') FS.bindEditTypes?.();
    if (tab === 'wan-image') FS.bindWanImageTypes?.();
    if (tab === 'wan-video') FS.bindWanVideoTypes?.();
    if (tab === 'lighting') FS.bindLightingTypes?.();
    if (tab === 'grid') FS.bindGridTypes?.();
    if (tab === 'multiangle') FS.bindMultiangleTypes?.();
    if (tab === 'camera_view') FS.bindCameraViewTypes?.();
  };

  // ===================== 控制台面板 =====================
  FS.bindControlDock = function bindControlDock() {
    $('btnToggleRef')?.addEventListener('click', () => {
      const refSection = $('refSection');
      const btn = $('btnToggleRef');
      if (refSection) {
        refSection.classList.toggle('hidden');
        btn?.classList.toggle('active', !refSection.classList.contains('hidden'));
      }
    });

    $('btnToggleSubPanel')?.addEventListener('click', () => {
      FS.toggleSubPanel();
    });

    $('closeSubPanel')?.addEventListener('click', () => FS.toggleSubPanel(false));
    $('subPanelOverlay')?.addEventListener('click', () => FS.toggleSubPanel(false));
  };

  FS.toggleSubPanel = function toggleSubPanel(forceState) {
    const panel = $('subPanel');
    const overlay = $('subPanelOverlay');
    const btn = $('btnToggleSubPanel');
    const isOpen = forceState !== undefined ? forceState : !panel?.classList.contains('open');

    panel?.classList.toggle('open', isOpen);
    overlay?.classList.toggle('hidden', !isOpen);
    btn?.classList.toggle('active', isOpen);

    if (isOpen) FS.renderSubPanel(S.tab);
  };

})();
