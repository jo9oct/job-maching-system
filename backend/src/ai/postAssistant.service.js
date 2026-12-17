import openaiService from './openai.service.js';
import { SYSTEM_PROMPTS } from './aiPrompt.js';
import aiFeaturesService from '../services/aiFeatures.service.js';
import featureAccessService from '../services/featureAccess.service.js';

const generateSuggestion = async ({ content = '', userId } = {}) => {
  await featureAccessService.requireProFeature(userId, 'aiPostWriting');
  await aiFeaturesService.requireFeature('postAssistant');
  const notes = String(content).trim();

  if (notes.length < 3) {
    const error = new Error('Add a few notes before generating a post draft.');
    error.statusCode = 400;
    error.code = 'POST_NOTES_REQUIRED';
    throw error;
  }

  const suggestion = await openaiService.generateText({
    systemPrompt: SYSTEM_PROMPTS.POST_ASSISTANT,
    instructions: `
Write a concise professional-network post draft based on the user's notes.
Preserve the user's facts and intent. Do not invent achievements, employers,
credentials, or personal details. Return only the draft text.
    `.trim(),
    data: {
      notes: notes.slice(0, 3000),
    },
    temperature: 0.6,
    maxTokens: 500,
  });

  if (!suggestion.trim()) {
    const error = new Error('The AI provider returned an empty post draft.');
    error.statusCode = 502;
    error.code = 'EMPTY_AI_RESPONSE';
    throw error;
  }

  return suggestion.trim();
};

export default {
  generateSuggestion,
};
