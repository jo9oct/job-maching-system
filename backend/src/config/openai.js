import env from './env.js';

const aiConfig = Object.freeze({
  enabled:
    process.env.AI_ENABLED === 'true' ||
    env.AI_ENABLED === true ||
    env.AI_ENABLED === 'true',

  provider: 'groq-openai',

  apiKey:
    env.xai?.apiKey ||
    process.env.XAI_API_KEY ||
    process.env.GROK_API_KEY ||
    '',

  baseURL:
    env.xai?.baseUrl ||
    process.env.XAI_BASE_URL ||
    'https://api.groq.com/openai/v1',

  model:
    env.xai?.model ||
    process.env.XAI_MODEL ||
    process.env.GROK_MODEL ||
    'openai/gpt-oss-120b',

  temperature:
    Number.isFinite(Number(process.env.AI_TEMPERATURE))
      ? Number(process.env.AI_TEMPERATURE)
      : 0.2,

  maxTokens:
    Number.isFinite(Number(process.env.AI_MAX_TOKENS))
      ? Number(process.env.AI_MAX_TOKENS)
      : 4096,

  maxInputCharacters:
    Number.isFinite(Number(process.env.AI_MAX_INPUT_CHARACTERS))
      ? Number(process.env.AI_MAX_INPUT_CHARACTERS)
      : 60000,

  timeout:
    Number.isFinite(Number(process.env.AI_TIMEOUT_MS))
      ? Number(process.env.AI_TIMEOUT_MS)
      : 60000,
});

export default aiConfig;
