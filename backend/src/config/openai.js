import env from './env.js';

const aiConfig = Object.freeze({
  enabled: env.ai.enabled,

  provider: 'groq-openai',

  apiKey: env.ai.apiKey,

  baseURL: env.ai.baseUrl,

  model: env.ai.model,

  temperature: env.ai.temperature,
  maxTokens: env.ai.maxTokens,
  maxInputCharacters: env.ai.maxInputCharacters,
  timeout: env.ai.timeoutMs,
});

export default aiConfig;
