import { describe, expect, test } from '@jest/globals';

const { default: resumeTextExtractionService } = await import(
  '../../../src/services/resumeTextExtraction.service.js'
);

const createPdfWithText = (content) => {
  let pdf = '%PDF-1.4\n';
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream\nendobj\n`,
  ];
  const offsets = [0];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += object;
  }
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += 'xref\n0 6\n0000000000 65535 f \n'
    + offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
    + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf);
};

describe('resume text extraction', () => {
  test('extracts readable text from PDF resumes', async () => {
    const result = await resumeTextExtractionService.extractResumeText({
      buffer: createPdfWithText('BT /F1 12 Tf 72 720 Td (React developer resume) Tj ET'),
      mimeType: 'application/pdf',
      filename: 'resume.pdf',
    });

    expect(result.status).toBe('available');
    expect(result.text).toContain('React developer resume');
  });

  test('extracts and normalizes plain text resumes', async () => {
    const result = await resumeTextExtractionService.extractResumeText({
      buffer: Buffer.from('  React developer\r\nNode.js experience  '),
      mimeType: 'text/plain',
      filename: 'resume.txt',
    });

    expect(result).toEqual({
      text: 'React developer\nNode.js experience',
      status: 'available',
    });
  });

  test('limits stored resume text to the application schema maximum', async () => {
    const result = await resumeTextExtractionService.extractResumeText({
      buffer: Buffer.from('x'.repeat(50010)),
      mimeType: 'text/plain',
      filename: 'resume.txt',
    });

    expect(result.text).toHaveLength(50000);
  });

  test('does not download URLs that are not trusted Cloudinary assets', async () => {
    await expect(
      resumeTextExtractionService.extractResumeTextFromCloudinary({
        url: 'https://example.com/resume.pdf',
        cloudName: 'demo',
        mimeType: 'application/pdf',
        filename: 'resume.pdf',
      }),
    ).rejects.toThrow('Stored resume is not a trusted Cloudinary asset.');
  });
});
