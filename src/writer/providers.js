// AI providers for the writer. The visitor brings their own key; requests go
// straight from their browser to the provider they chose (this site never sees
// the key or the text). Claude uses the official Anthropic SDK; Gemini and
// OpenAI-compatible APIs use their documented REST endpoints.
import Anthropic from '@anthropic-ai/sdk';

// Models the server-side refusal fallback ("default" form) is documented for.
const FALLBACK_MODELS = new Set([
  'claude-fable-5-2',
  'claude-fable-5-1',
  'claude-opus-5-5',
  'claude-opus-5',
  'claude-sonnet-5-5',
]);

export const PROVIDERS = {
  anthropic: {
    label: 'Anthropic (Claude)',
    keyHint: 'Starts with sk-ant-. Create one at platform.claude.com.',
    keyUrl: 'https://platform.claude.com/settings/keys',
    defaultModel: 'claude-opus-5-5',
  },
  gemini: {
    label: 'Google Gemini',
    keyHint: 'Create one in Google AI Studio.',
    keyUrl: 'https://aistudio.google.com/apikey',
    defaultModel: '',
  },
  openai: {
    label: 'OpenAI',
    keyHint: 'Starts with sk-. Create one at platform.openai.com.',
    keyUrl: 'https://platform.openai.com/api-keys',
    defaultModel: '',
  },
  custom: {
    label: 'Other (OpenAI-compatible)',
    keyHint:
      'Any provider with an OpenAI-compatible API: OpenRouter, Groq, Mistral, DeepSeek, a local Ollama…',
    keyUrl: '',
    defaultModel: '',
    needsBaseUrl: true,
  },
};

export class ProviderError extends Error {
  constructor(message, { status, kind } = {}) {
    super(message);
    this.status = status;
    this.kind = kind; // 'auth' | 'rate' | 'refusal' | 'network' | 'other'
  }
}

const anthropicClient = (key) =>
  new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 2 });

function explainStatus(status, text) {
  if (status === 401 || status === 403)
    return new ProviderError('The provider rejected the key. Check it and try again.', {
      status,
      kind: 'auth',
    });
  if (status === 429)
    return new ProviderError(
      'The provider’s rate limit or quota was reached. Wait a minute, or check your plan.',
      { status, kind: 'rate' },
    );
  return new ProviderError(
    `The provider returned an error (${status}): ${String(text).slice(0, 200)}`,
    { status, kind: 'other' },
  );
}

async function postJson(url, headers, body) {
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ProviderError(
      'Couldn’t reach the provider (offline, blocked, or the address is wrong).',
      { kind: 'network' },
    );
  }
  if (!res.ok) throw explainStatus(res.status, await res.text().catch(() => ''));
  return res.json();
}

async function getJson(url, headers) {
  let res;
  try {
    res = await fetch(url, { headers });
  } catch {
    throw new ProviderError(
      'Couldn’t reach the provider (offline, blocked, or the address is wrong).',
      { kind: 'network' },
    );
  }
  if (!res.ok) throw explainStatus(res.status, await res.text().catch(() => ''));
  return res.json();
}

const openaiBase = (cfg) =>
  (cfg.provider === 'openai' ? 'https://api.openai.com/v1' : cfg.baseUrl || '').replace(/\/+$/, '');

/**
 * Models the key can use, newest-looking first.
 * @param {{provider: string, key: string, baseUrl?: string}} cfg
 * @returns {Promise<string[]>}
 */
export async function listModels(cfg) {
  if (cfg.provider === 'anthropic') {
    try {
      const ids = [];
      for await (const m of anthropicClient(cfg.key).models.list()) ids.push(m.id);
      return ids;
    } catch (error) {
      throw fromAnthropic(error);
    }
  }
  if (cfg.provider === 'gemini') {
    const data = await getJson(
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',
      {
        'x-goog-api-key': cfg.key,
      },
    );
    return (data.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
      .filter((id) => /gemini/i.test(id) && !/embed|vision|tts|image|audio|live/i.test(id))
      .sort(byNewest);
  }
  const data = await getJson(`${openaiBase(cfg)}/models`, { authorization: `Bearer ${cfg.key}` });
  return (data.data || []).map((m) => m.id).sort(byNewest);
}

// Higher version numbers first; "pro" before "flash" before "lite" at the same version.
function byNewest(a, b) {
  const v = (s) => parseFloat((s.match(/(\d+(?:\.\d+)?)/) || [0, 0])[1]);
  const tier = (s) => (/pro/.test(s) ? 0 : /flash/.test(s) && !/lite/.test(s) ? 1 : 2);
  return v(b) - v(a) || tier(a) - tier(b) || a.localeCompare(b);
}

function fromAnthropic(error) {
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  )
    return new ProviderError('Anthropic rejected the key. Check it and try again.', {
      status: error.status,
      kind: 'auth',
    });
  if (error instanceof Anthropic.RateLimitError)
    return new ProviderError('Anthropic’s rate limit was reached. Wait a minute and try again.', {
      status: 429,
      kind: 'rate',
    });
  if (error instanceof Anthropic.NotFoundError)
    return new ProviderError('That model isn’t available for this key. Pick another model.', {
      status: 404,
      kind: 'other',
    });
  if (error instanceof Anthropic.APIConnectionError)
    return new ProviderError('Couldn’t reach Anthropic (offline or blocked).', { kind: 'network' });
  if (error instanceof Anthropic.APIError)
    return new ProviderError(`Anthropic returned an error (${error.status}): ${error.message}`, {
      status: error.status,
      kind: 'other',
    });
  return error;
}

/**
 * One prompt in, text out.
 * @param {{provider: string, key: string, model: string, baseUrl?: string}} cfg
 * @param {{system: string, prompt: string, json?: boolean, maxTokens?: number}} req
 * @returns {Promise<string>}
 */
export async function generate(cfg, { system, prompt, json = false, maxTokens = 32000 }) {
  if (cfg.provider === 'anthropic') {
    const client = anthropicClient(cfg.key);
    const params = {
      model: cfg.model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: prompt }],
    };
    try {
      const message = FALLBACK_MODELS.has(cfg.model)
        ? await client.beta.messages
            .stream({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
            .finalMessage()
        : await client.messages.stream(params).finalMessage();
      if (message.stop_reason === 'refusal')
        throw new ProviderError('Claude declined to write this. Try rewording the brief.', {
          kind: 'refusal',
        });
      return message.content
        .filter((b) => b.type === 'text')
        .map((b) => b.text)
        .join('');
    } catch (error) {
      throw fromAnthropic(error);
    }
  }
  if (cfg.provider === 'gemini') {
    const data = await postJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent`,
      { 'x-goog-api-key': cfg.key },
      {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: maxTokens,
          ...(json && { responseMimeType: 'application/json' }),
        },
      },
    );
    const cand = data.candidates?.[0];
    if (!cand)
      throw new ProviderError('Gemini returned no text (the request may have been blocked).', {
        kind: 'refusal',
      });
    return (cand.content?.parts || []).map((p) => p.text || '').join('');
  }
  const data = await postJson(
    `${openaiBase(cfg)}/chat/completions`,
    { authorization: `Bearer ${cfg.key}` },
    {
      model: cfg.model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
      ...(json && { response_format: { type: 'json_object' } }),
    },
  );
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new ProviderError('The provider returned no text.', { kind: 'other' });
  return text;
}
