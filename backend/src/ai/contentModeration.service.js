import openaiService from './openai.service.js';
import { SYSTEM_PROMPTS } from './aiPrompt.js';
import aiFeaturesService from '../services/aiFeatures.service.js';

const moderatePostText = async (content = '') => {
  if (!String(content).trim()) return null;

  const settings = await aiFeaturesService.getSettings();
  if (!settings.autoModeration) return null;
  await aiFeaturesService.requireFeature('autoModeration', settings);

  const result = await openaiService.generateJson({
    systemPrompt: SYSTEM_PROMPTS.CONTENT_MODERATION,
    instructions: `
Assess the post text for targeted harassment, threats, hateful abuse, or spam.
Do not flag ordinary disagreement, criticism, job seeking, or promotional
content that is not deceptive or repetitive. Return exactly:
{"flagged": boolean, "reason": string}
When not flagged, reason must be an empty string. When flagged, give a short,
neutral explanation of the content concern. Do not make assumptions about the
author.
    `.trim(),
    data: {
      postText: String(content).slice(0, 5000),
    },
    temperature: 0,
    maxTokens: 200,
  });

  if (typeof result.flagged !== 'boolean' || typeof result.reason !== 'string') {
    const error = new Error('The AI provider returned an invalid moderation result.');
    error.statusCode = 502;
    error.code = 'INVALID_MODERATION_RESULT';
    throw error;
  }

  return {
    flagged: result.flagged,
    reason: result.flagged
      ? result.reason.trim().slice(0, 1000) || 'Content requires moderator review.'
      : '',
  };
};

export default {
  moderatePostText,
};
