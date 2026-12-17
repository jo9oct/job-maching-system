import openaiProvider from '../providers/openai.provider.js';
import aiConfig from '../config/openai.js';

import {
  SYSTEM_PROMPTS,
  buildPrompt,
} from './aiPrompt.js';

import {
  extractJson,
  normalizeText,
  truncateText,
} from './ai.utils.js';

const ensureEnabled = () => {
  if (!aiConfig.enabled) {
    const error = new Error(
      'AI functionality is disabled.',
    );

    error.statusCode = 503;
    error.code = 'AI_DISABLED';

    throw error;
  }
};

const generateText = async ({
  systemPrompt = SYSTEM_PROMPTS.GENERAL,
  instructions,
  data,
  model,
  temperature,
  maxTokens,
}) => {
  ensureEnabled();

  const prompt = buildPrompt(
    systemPrompt,
    instructions,
    data,
  );

  return openaiProvider.generateText({
    systemPrompt: prompt.systemPrompt,
    userPrompt: truncateText(
      prompt.userPrompt,
      aiConfig.maxInputCharacters,
    ),
    model,
    temperature,
    maxTokens,
  });
};

const generateJson = async ({
  systemPrompt = SYSTEM_PROMPTS.GENERAL,
  instructions,
  data,
  model,
  temperature,
  maxTokens,
}) => {
  ensureEnabled();

  const prompt = buildPrompt(
    systemPrompt,
    instructions,
    data,
  );

  const response =
    await openaiProvider.createChatCompletion({
      messages: [
        {
          role: 'system',
          content: prompt.systemPrompt,
        },
        {
          role: 'user',
          content: truncateText(
            prompt.userPrompt,
            aiConfig.maxInputCharacters,
          ),
        },
      ],
      model,
      temperature,
      maxTokens,
      responseFormat: {
        type: 'json_object',
      },
    });

  const content =
    response?.choices?.[0]?.message?.content ||
    '';

  const parsed = extractJson(content);

  if (parsed === null) {
    const error = new Error(
      'The AI provider returned an invalid structured response.',
    );

    error.statusCode = 502;
    error.code = 'INVALID_AI_RESPONSE';

    throw error;
  }

  return parsed;
};

const generateChat = async ({
  messages,
  model,
  temperature,
  maxTokens,
}) => {
  ensureEnabled();

  const sanitizedMessages = (Array.isArray(messages) ? messages : [])
    .filter((m) => m && typeof m.content === 'string' && m.content.trim().length > 0)
    .map((m) => ({
      role: m.role === 'assistant' || m.role === 'system' ? m.role : 'user',
      content: truncateText(m.content, aiConfig.maxInputCharacters),
    }));

  const response = await openaiProvider.createChatCompletion({
    messages: sanitizedMessages,
    model,
    temperature,
    maxTokens,
  });

  return (response?.choices?.[0]?.message?.content || '').trim();
};

const getProviderInfo = () => ({
  provider: aiConfig.provider,
  model: aiConfig.model,
  enabled: aiConfig.enabled,
  configured: Boolean(aiConfig.apiKey),
});

export default {
  generateText,
  generateJson,
  generateChat,
  getProviderInfo,
};