/**
 * FashionStudio — API 工具库
 * 统一错误格式 + 指数退避重试 + 超时控制
 *
 * 用法：
 *   const { ApiError, fetchWithRetry } = window.API_UTILS;
 *   const res = await fetchWithRetry(url, opts, { retries: 3, timeout: 120000 });
 */

const API_UTILS = (() => {
  'use strict';

  // ===================== ApiError 类 =====================
  /**
   * 统一 API 错误，区分错误类型
   * @property {'network'|'timeout'|'business'|'cancel'|'unknown'} type
   * @property {number} [status]  HTTP 状态码
   * @property {string} [code]    服务端错误码
   */
  class ApiError extends Error {
    /**
     * @param {string} message - 人类可读的错误描述
     * @param {'network'|'timeout'|'business'|'cancel'|'unknown'} type
     * @param {Object} [meta] - 额外信息
     */
    constructor(message, type = 'unknown', meta = {}) {
      super(message);
      this.name = 'ApiError';
      this.type = type;
      this.status = meta.status || 0;
      this.code = meta.code || '';
      this.retryable = meta.retryable || false;
    }

    /** 是否可重试 */
    get canRetry() {
      return this.retryable || this.type === 'network' || this.type === 'timeout';
    }

    /** 格式化显示 */
    toString() {
      const prefix = {
        network: '🌐 网络错误',
        timeout: '⏱️ 请求超时',
        business: '⚠️ 服务错误',
        cancel: '🚫 已取消',
        unknown: '❌ 未知错误'
      }[this.type] || '❌';
      return `${prefix}: ${this.message}`;
    }
  }

  // ===================== 请求重试 + 超时 =====================
  /**
   * 带指数退避重试和超时的 fetch
   *
   * @param {string} url - 请求 URL
   * @param {RequestInit} [options] - fetch 选项
   * @param {Object} [retryOpts]
   * @param {number} [retryOpts.retries=3]       - 最大重试次数
   * @param {number} [retryOpts.baseDelay=1000]  - 基础退避延迟(ms)
   * @param {number} [retryOpts.timeout=0]       - 请求超时(ms)，0=不超时
   * @param {number[]} [retryOpts.retryOnStatus] - 触发重试的 HTTP 状态码，默认 [429, 500, 502, 503, 504]
   * @returns {Promise<Response>}
   */
  async function fetchWithRetry(url, options = {}, retryOpts = {}) {
    const {
      retries = 3,
      baseDelay = 1000,
      timeout = 0,
      retryOnStatus = [429, 500, 502, 503, 504]
    } = retryOpts;

    let lastError;

    for (let attempt = 0; attempt <= retries; attempt++) {
      // 检查是否已被取消
      if (options.signal?.aborted) {
        throw new ApiError('请求已取消', 'cancel');
      }

      // 构建超时 signal
      let timeoutId;
      let combinedSignal = options.signal;
      if (timeout > 0) {
        const ctrl = new AbortController();
        // 如果已有 signal，联动取消
        if (options.signal) {
          options.signal.addEventListener('abort', () => ctrl.abort(), { once: true });
        }
        timeoutId = setTimeout(() => ctrl.abort(), timeout);
        combinedSignal = ctrl.signal;
      }

      try {
        const res = await fetch(url, { ...options, signal: combinedSignal });

        // 清理超时计时器
        if (timeoutId) clearTimeout(timeoutId);

        // 检查是否可重试的 HTTP 错误
        if (!res.ok && retryOnStatus.includes(res.status) && attempt < retries) {
          const delay = baseDelay * Math.pow(2, attempt);
          console.warn(
            `[API] 请求失败 (${res.status})，${delay}ms 后重试 (${attempt + 1}/${retries})...`
          );
          await sleep(delay);
          lastError = new ApiError(
            `请求失败 (${res.status})`,
            'business',
            { status: res.status, retryable: true }
          );
          continue;
        }

        return res;
      } catch (err) {
        // 清理超时计时器
        if (timeoutId) clearTimeout(timeoutId);

        // AbortError 区分超时 vs 取消
        if (err.name === 'AbortError') {
          if (timeout > 0 && !options.signal?.aborted) {
            throw new ApiError(
              `请求超时 (${timeout / 1000}秒)`,
              'timeout',
              { retryable: true }
            );
          }
          throw new ApiError('请求已取消', 'cancel');
        }

        // 网络错误（TypeError: Failed to fetch）
        if (err instanceof TypeError && attempt < retries) {
          const delay = baseDelay * Math.pow(2, attempt);
          console.warn(
            `[API] 网络错误，${delay}ms 后重试 (${attempt + 1}/${retries})...`,
            err.message
          );
          await sleep(delay);
          lastError = new ApiError(err.message, 'network', { retryable: true });
          continue;
        }

        // 非可重试错误或已耗尽重试次数
        if (err instanceof ApiError) throw err;
        throw new ApiError(err.message, 'network', { retryable: attempt < retries });
      }
    }

    // 重试耗尽
    throw lastError || new ApiError('请求失败，已耗尽重试次数', 'network');
  }

  // ===================== 响应解析辅助 =====================
  /**
   * 解析 API 响应 JSON，统一错误处理
   * @param {Response} res
   * @returns {Promise<Object>}
   */
  async function parseJsonResponse(res) {
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      let errMsg = `请求失败 (${res.status})`;
      let code = '';
      try {
        const json = JSON.parse(text);
        errMsg = json.error?.message || json.message || json.msg || errMsg;
        code = json.error?.code || json.code || '';
      } catch {}
      throw new ApiError(errMsg, 'business', { status: res.status, code });
    }
    return res.json();
  }

  // ===================== 工具函数 =====================
  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ===================== 公开 API =====================
  return {
    ApiError,
    fetchWithRetry,
    parseJsonResponse,
    sleep
  };
})();

window.API_UTILS = API_UTILS;
