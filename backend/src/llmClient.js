// Lightweight LLM chat completion client with pluggable provider settings.
// Uses a REST endpoint compatible with OpenAI's chat/completions schema.

const log = require('./lib/logger');

const DEFAULT_MODEL = process.env.LLM_MODEL || 'gpt-3.5-turbo';
const DEFAULT_BASE_URL = process.env.LLM_BASE_URL || 'https://api.openai.com/v1/chat/completions';
const DEFAULT_PROVIDER = process.env.LLM_PROVIDER || 'openai-compatible';
const DEFAULT_TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS || 20000);

// reasoning_effort per call type (env overrides, these are the defaults).
const EFFORT_DEFAULTS = {
  conversation: 'none',
  coach: 'none',
  polish: 'low',
  feedback: 'low',
};

/** Effort for a call type: LLM_EFFORT_<TYPE> from the environment, else the default above. */
function effortFor(kind) {
  const fromEnv = (process.env[`LLM_EFFORT_${String(kind).toUpperCase()}`] || '').trim().toLowerCase();
  return fromEnv || EFFORT_DEFAULTS[kind] || undefined;
}

/**
 * gpt-5 / gpt-6 reasoning models: no custom `temperature`, and `reasoning_effort` is supported.
 * Any other model name keeps the classic parameters so other providers/models stay pluggable.
 */
function isReasoningModel(model) {
  return /^gpt-[56]/i.test(String(model || ''));
}

/**
 * Build a chat/completions request body.
 * @param {object} p
 * @param {string} p.model
 * @param {Array} p.messages
 * @param {number} [p.maxCompletionTokens]
 * @param {string} [p.effort]            reasoning_effort (only sent to gpt-5/gpt-6 models)
 * @param {number} [p.temperature]       only sent to models that are not gpt-5/gpt-6
 * @param {boolean} [p.jsonMode]         response_format: { type: 'json_object' }
 */
function buildChatBody({ model, messages, maxCompletionTokens, effort, temperature, jsonMode }) {
  const body = { model, messages, stream: false }; // TODO: Enable streaming tokens for faster first token.
  if (maxCompletionTokens) body.max_completion_tokens = maxCompletionTokens;
  if (isReasoningModel(model)) {
    if (effort) body.reasoning_effort = effort;
  } else if (temperature !== undefined) {
    body.temperature = temperature;
  }
  if (jsonMode) body.response_format = { type: 'json_object' };
  return body;
}

let modelLogged = false;

/**
 * Log, once, the model id the provider actually answered with (drift is then visible), and warn when it
 * differs from the configured LLM_MODEL.
 */
function noteResponseModel(json, requestedModel) {
  if (modelLogged || !json || typeof json.model !== 'string') return;
  modelLogged = true;
  log.info(`[llm] Model in use (from first response): ${json.model}`);
  if (json.model !== requestedModel) {
    log.warn(`[llm] Model drift: requested "${requestedModel}" but the provider answered with "${json.model}"`);
  }
}

/**
 * Read choices[0].message.content tolerantly. Returns the trimmed text ('' if none). When the text is empty and
 * the finish_reason is "length" the token budget was spent (e.g. on reasoning) — warn clearly.
 */
function readContent(json, label = 'llm') {
  const choice = json && Array.isArray(json.choices) ? json.choices[0] : null;
  const raw = choice && choice.message ? choice.message.content : '';
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text && choice && choice.finish_reason === 'length') {
    log.warn(
      `[${label}] Empty response with finish_reason "length": max_completion_tokens was exhausted before any ` +
        'text was produced (raise the limit or lower reasoning effort)'
    );
  }
  return text;
}

log.info(`[llm] Configured model: ${DEFAULT_MODEL}`);

class LlmClient {
  constructor(options = {}) {
    this.apiKey = options.apiKey || process.env.LLM_API_KEY || '';
    this.model = options.model || DEFAULT_MODEL;
    this.baseUrl = options.baseUrl || DEFAULT_BASE_URL;
    this.provider = options.provider || DEFAULT_PROVIDER;
    this.timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;
  }

  /**
   * @param {Array} messages
   * @param {object} [opts]
   * @param {string} [opts.effort]               reasoning_effort for gpt-5/gpt-6 (see effortFor)
   * @param {number} [opts.maxCompletionTokens]
   * @param {boolean} [opts.jsonMode]            ask for a JSON object (response_format)
   * @param {string} [opts.label]                tag for log lines
   */
  async generate(messages, opts = {}) {
    if (!this.apiKey) {
      throw new Error('LLM_API_KEY not configured');
    }

    if (typeof fetch !== 'function') {
      throw new Error('Global fetch is unavailable. Use Node 18+ or supply a fetch polyfill.');
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          'X-LLM-Provider': this.provider,
        },
        body: JSON.stringify(
          buildChatBody({
            model: this.model,
            messages,
            maxCompletionTokens: opts.maxCompletionTokens,
            effort: opts.effort,
            temperature: 0.7,
            jsonMode: opts.jsonMode,
          })
        ),
        signal: controller.signal,
      });

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`LLM request failed (${response.status}): ${body}`);
      }

      const json = await response.json();
      noteResponseModel(json, this.model);
      const trimmed = readContent(json, opts.label || 'llm');

      if (!trimmed) {
        throw new Error('LLM returned an empty response');
      }

      return trimmed;
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error(`LLM request timed out after ${this.timeoutMs} ms`);
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

module.exports = { LlmClient, buildChatBody, effortFor, isReasoningModel, noteResponseModel, readContent };
