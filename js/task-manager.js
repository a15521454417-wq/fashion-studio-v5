/**
 * FashionStudio — Task Manager（多任务并行管理器）
 * 依赖：core.js (window.FS), api_client.js (API_CLIENT), generator.js (FS.persistResults)
 */
(function () {
  'use strict';
  const FS = window.FS;
  const S = FS.S;
  const $ = FS.$;
  const showToast = FS.showToast;

  // ===================== 内部状态 =====================
  let taskCounter = 1;
  const taskStore = {}; // id -> Task

  // ===================== Task 类 =====================
  class Task {
    constructor(id) {
      this.id = id;
      this.prompt = '';
      this.refs = [];     // [{thumb, b64}]
      this.model = S.model;
      this.aspect = S.aspect;
      this.quality = S.quality;
      this.status = 'idle'; // idle | running | done | error
      this.results = [];
      this.signal = null;
    }
  }

  // ===================== TaskManager =====================
  FS.TaskManager = {
    add() {
      const id = ++taskCounter;
      taskStore[id] = new Task(id);
      this.render();
      this.updateBadge();
      return id;
    },

    remove(id) {
      if (!taskStore[id]) return;
      delete taskStore[id];
      this.render();
      this.updateBadge();
    },

    get(id) { return taskStore[id]; },

    updateBadge() {
      const running = Object.values(taskStore).filter(t => t.status === 'running' || t.status === 'idle').length;
      const badge = $('taskBadge');
      if (badge) {
        badge.textContent = running;
        badge.classList.toggle('hidden', running === 0);
      }
    },

    render() {
      const list = $('taskList');
      if (!list) return;
      list.innerHTML = '';

      Object.values(taskStore).forEach(task => {
        const card = document.createElement('div');
        card.className = `task-card task-card--${task.status === 'running' ? 'running' : task.status === 'done' ? 'done' : ''}`;
        card.id = `task-card-${task.id}`;

        const thumbHtml = task.refs.length > 0
          ? `<img class="task-card__ref-thumb" src="${task.refs[0].thumb}" alt="参考图" title="${task.refs[0].b64.slice(0, 20)}..." />`
          : '';

        card.innerHTML = `
          <div class="task-card__header">
            <span class="task-card__id">任务 #${task.id}</span>
            <div class="task-card__status task-card__status--${task.status === 'running' ? 'running' : task.status === 'done' ? 'done' : 'error'}">
              ${task.status === 'running' ? '<span class="task-card__dot"></span>生成中…' : ''}
              ${task.status === 'done' ? '<span class="task-card__dot"></span>已完成' : ''}
              ${task.status === 'idle' ? '等待生成' : ''}
              ${task.status === 'error' ? '生成失败' : ''}
            </div>
            <button class="task-card__remove" data-task-remove="${task.id}" title="删除任务">×</button>
          </div>
          <textarea class="task-card__prompt" id="task-prompt-${task.id}" placeholder="描述你想要的画面…">${task.prompt || ''}</textarea>
          <div class="task-card__ref-row" id="task-ref-row-${task.id}">
            ${thumbHtml}
            <label class="task-card__ref-add" title="添加参考图">
              <input type="file" accept="image/*" data-task-ref="${task.id}" hidden />
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            </label>
          </div>
          <div class="task-card__footer">
            <button class="task-card__gen-btn" id="task-gen-btn-${task.id}" data-task-gen="${task.id}">
              ${task.status === 'running'
                ? '<span class="task-card__spinner"></span>生成中…'
                : '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>生成'}
            </button>
          </div>
          <div class="task-card__results" id="task-results-${task.id}">
            ${task.results.map(r => `<img src="${r._thumbUrl || 'data:image/png;base64,' + (r.b64_json || '')}" alt="结果" loading="lazy" />`).join('')}
          </div>
        `;

        // 事件绑定
        card.querySelector(`[data-task-remove]`).addEventListener('click', () => {
          if (task.status === 'running') { showToast('任务进行中，无法删除', 'warning'); return; }
          this.remove(task.id);
        });

        card.querySelector(`#task-prompt-${task.id}`).addEventListener('input', e => {
          task.prompt = e.target.value;
        });

        card.querySelector(`[data-task-ref]`).addEventListener('change', async e => {
          const file = e.target.files[0];
          if (!file) return;
          const b64 = await FS.fileToBase64(file);
          const thumb = b64;
          task.refs = [{ b64, thumb }];
          this.render();
        });

        card.querySelector(`[data-task-gen]`).addEventListener('click', () => {
          if (task.status === 'running') return;
          task.prompt = $(`task-prompt-${task.id}`)?.value?.trim() || '';
          if (!task.prompt) { showToast('请输入描述', 'warning'); return; }
          if (!API_CLIENT.hasKey()) { showToast('请先在设置中填写 API Key', 'error'); $('settingsModal')?.classList.remove('hidden'); return; }
          FS.runTaskGen(task.id);
        });

        // 结果图片点击放大
        card.querySelectorAll('.task-card__results img').forEach((img, i) => {
          img.addEventListener('click', () => {
            FS.openLightbox(img.src, task.results[i]?.revised_prompt || task.prompt);
          });
        });

        list.appendChild(card);
      });

      // 空状态
      if (Object.keys(taskStore).length === 0) {
        list.innerHTML = '<div style="text-align:center;color:var(--text-muted);font-size:.75rem;padding:20px 0;">暂无并行任务<br>点击「新建任务」添加</div>';
      }
    }
  };

  // ===================== 并行任务生成 =====================
  FS.runTaskGen = async function runTaskGen(taskId) {
    const task = FS.TaskManager.get(taskId);
    if (!task) return;

    task.status = 'running';
    task.signal = new AbortController();
    task.results = [];
    FS.TaskManager.render();
    FS.TaskManager.updateBadge();

    try {
      const refs = task.refs.map(r => r.b64);
      let results = [];

      if (refs.length > 0) {
        const { dataUrl } = await FS.compositeImages(refs, task.aspect === 'auto');
        const editAspect = task.aspect === 'auto' ? FS._dimsToAspect(
          refs.length > 0 ? 1024 : 0,
          refs.length > 0 ? 1024 : 0
        ) : task.aspect;
        results = await API_CLIENT.imageEdit({
          prompt: task.prompt,
          imageBase64: dataUrl,
          provider: task.model,
          aspect: editAspect,
          quality: task.quality,
          signal: task.signal.signal
        });
      } else {
        results = await API_CLIENT.textToImage({
          prompt: task.prompt,
          provider: task.model,
          count: 1,
          aspect: task.aspect,
          quality: task.quality,
          signal: task.signal.signal
        });
      }

      task.results = Array.isArray(results) ? results : [results];
      task.status = 'done';

      // 存入 IndexedDB（persistResults 由 generator.js 注册）
      if (task.results.length > 0 && typeof FS.persistResults === 'function') {
        FS.persistResults(task.results, task.prompt, S.tab);
      }

      FS.TaskManager.render();
      FS.TaskManager.updateBadge();
      showToast(`任务 #${taskId} 生成完成 🎉`, 'success');
    } catch (e) {
      if (e.name !== 'AbortError') {
        task.status = 'error';
        showToast(`任务 #${taskId} 失败：${e.message}`, 'error');
      }
      FS.TaskManager.render();
      FS.TaskManager.updateBadge();
    }
  };

  // ===================== 任务面板绑定 =====================
  FS.bindTaskPanel = function bindTaskPanel() {
    $('btnToggleTaskPanel')?.addEventListener('click', () => {
      const panel = $('taskPanel');
      panel?.classList.toggle('hidden');
    });

    $('btnNewTask')?.addEventListener('click', () => {
      FS.TaskManager.add();
      $('taskPanel')?.classList.remove('hidden');
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') $('taskPanel')?.classList.add('hidden');
    });
  };

})();
