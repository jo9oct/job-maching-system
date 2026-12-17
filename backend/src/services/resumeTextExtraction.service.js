import axios from 'axios';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import WordExtractor from 'word-extractor';

const MAX_EXTRACTED_TEXT_LENGTH = 50000;
const MAX_RESUME_DOWNLOAD_BYTES = 10 * 1024 * 1024;
const supportedMimeTypes = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

const getExtension = (filename = '') =>
  filename.toLowerCase().split('.').pop();

const normalizeText = (text = '') =>
  String(text)
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, MAX_EXTRACTED_TEXT_LENGTH);

const extractLegacyWordText = async (buffer) => {
  const directory = await mkdtemp(join(tmpdir(), 'resume-text-'));
  const filePath = join(directory, 'resume.doc');

  try {
    await writeFile(filePath, buffer);
    const document = await new WordExtractor().extract(filePath);
    return document.getBody();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
};

const extractResumeText = async ({
  buffer,
  mimeType = '',
  filename = '',
} = {}) => {
  if (!Buffer.isBuffer(buffer)) {
    throw new TypeError('Resume content must be provided as a buffer.');
  }

  const normalizedMimeType = mimeType.toLowerCase().split(';')[0].trim();
  const extension = getExtension(filename);
  if (
    !supportedMimeTypes.has(normalizedMimeType) &&
    !['pdf', 'doc', 'docx', 'txt'].includes(extension)
  ) {
    return { text: '', status: 'unsupported' };
  }

  let text;
  if (normalizedMimeType === 'application/pdf' || extension === 'pdf') {
    const parser = new PDFParse({ data: buffer });
    try {
      const parsed = await parser.getText();
      text = parsed.text;
    } finally {
      await parser.destroy();
    }
  } else if (
    normalizedMimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    extension === 'docx'
  ) {
    const parsed = await mammoth.extractRawText({ buffer });
    text = parsed.value;
  } else if (
    normalizedMimeType === 'application/msword' ||
    extension === 'doc'
  ) {
    text = await extractLegacyWordText(buffer);
  } else {
    text = buffer.toString('utf8');
  }

  const extractedText = normalizeText(text);
  return {
    text: extractedText,
    status: extractedText ? 'available' : 'empty',
  };
};

const extractResumeTextFromCloudinary = async ({
  url,
  cloudName,
  mimeType,
  filename,
} = {}) => {
  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error('Stored resume URL is invalid.');
  }

  if (
    !cloudName ||
    parsedUrl.protocol !== 'https:' ||
    parsedUrl.hostname !== 'res.cloudinary.com' ||
    parsedUrl.pathname.split('/')[1] !== cloudName
  ) {
    throw new Error('Stored resume is not a trusted Cloudinary asset.');
  }

  const response = await axios.get(parsedUrl.toString(), {
    responseType: 'arraybuffer',
    timeout: 15000,
    maxContentLength: MAX_RESUME_DOWNLOAD_BYTES,
    maxBodyLength: MAX_RESUME_DOWNLOAD_BYTES,
    maxRedirects: 0,
  });

  return extractResumeText({
    buffer: Buffer.from(response.data),
    mimeType,
    filename,
  });
};

export default {
  extractResumeText,
  extractResumeTextFromCloudinary,
};
