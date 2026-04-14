/**
 * FashionStudio — App Entry（初始化编排器）
 * v5: 瀑布流对话 × 专业生图工作站
 *
 * 模块依赖链：
 *   core.js → task-manager.js → chat.js → tabs.js → features.js → generator.js → ui.js → app.js
 */
(function () {
  'use strict';
  const FS = window.FS;

  // ===================== 初始化 =====================
  function init() {
    try {
      FS.bindTabNav();
      FS.bindPrompt();
      FS.bindModelSelector();
      FS.bindAspectSelector();
      FS.bindQualitySelector();
      FS.bindGenerate();
      FS.bindResults();
      FS.bindHistory();
      FS.bindSettings();
      FS.bindUpload();
      FS.bindLightbox();
      FS.bindKeyboard();
      FS.bindControlDock();
      FS.bindTaskPanel();
      FS.bindAgentPanel();
      FS.bindSetupWizard();
      FS.loadTemplates();
      FS.loadSettings();
      FS.checkApiStatus();
      FS.switchTab('creative');

      // IndexedDB 初始化：刷新后恢复上次生成结果
      if (ImageStore.isAvailable()) {
        ImageStore.openDB().then(() => FS.restoreLastSession()).catch(() => {});
      }

      // 对话流初始化
      FS.initChatFlow();
    } catch(e) {
      console.error('[FS-Init] ❌ 初始化崩溃！', e);
      alert('FashionStudio 初始化失败：' + e.message);
    }
  }

  // ===================== 启动 =====================
  document.addEventListener('DOMContentLoaded', init);
})();
