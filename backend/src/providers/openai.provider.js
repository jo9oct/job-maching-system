import OpenAI from 'openai';
import aiConfig from '../config/openai.js';

let client = null;

const getClient = () => {
  if (!aiConfig.enabled) {
    throw new Error('AI functionality is disabled.');
  }

  if (!aiConfig.apiKey) {
    const error = new Error('The AI provider API key is not configured.');
    error.statusCode = 503;
    error.code = 'AI_PROVIDER_NOT_CONFIGURED';
    throw error;
  }

  if (!client) {
    client = new OpenAI({
      apiKey: aiConfig.apiKey,
      baseURL: aiConfig.baseURL,
    });
  }

  return client;
};

const createChatCompletion = async ({
  messages,
  model,
  temperature,
  maxTokens,
  responseFormat,
}) => {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new TypeError(
      'AI messages must be a non-empty array.',
    );
  }

  const openai = getClient();

  const request = {
    model: model || aiConfig.model,
    messages,
    temperature:
      temperature ?? aiConfig.temperature,
    max_tokens:
      maxTokens || aiConfig.maxTokens,
  };

  if (responseFormat) {
    request.response_format = responseFormat;
  }

  try {
    return await openai.chat.completions.create(
      request,
    );
  } catch (error) {
    const providerError = new Error(
      error?.message ||
        'The xAI provider request failed.',
    );

    providerError.code =
      error?.code || 'XAI_PROVIDER_ERROR';

    providerError.statusCode =
      error?.status ||
      error?.statusCode ||
      502;

    providerError.cause = error;

    throw providerError;
  }
};

const generateText = async ({
  systemPrompt,
  userPrompt,
  model,
  temperature,
  maxTokens,
}) => {
  const response = await createChatCompletion({
    messages: [
      {
        role: 'system',
        content: systemPrompt,
      },
      {
        role: 'user',
        content: userPrompt,
      },
    ],
    model,
    temperature,
    maxTokens,
  });

  return (
    response?.choices?.[0]?.message?.content ||
    ''
  );
};

export default {
  createChatCompletion,
  generateText,
};