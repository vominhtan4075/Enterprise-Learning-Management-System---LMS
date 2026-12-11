import { createHash } from 'node:crypto';

export interface TextChunk {
  chunkIndex: number;
  heading: string | null;
  content: string;
  contentHash: string;
  tokenCount: number;
}

export interface ChunkerOptions {
  maxChars?: number;
  overlapChars?: number;
}

const DEFAULT_MAX_CHARS = 750;
const DEFAULT_OVERLAP_CHARS = 120;

/**
 * Ước lượng nhanh số lượng token cho văn bản tiếng Việt / Anh (~3.8 ký tự / token).
 */
export function estimateTokenCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.max(1, Math.ceil(trimmed.length / 3.8));
}

export function computeChunkHash(heading: string | null, content: string): string {
  return createHash('sha256')
    .update(`${heading ?? ''}\n${content}`)
    .digest('hex');
}

function normalizeWhitespace(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Cắt một đoạn văn bản dài thành các đoạn con <= maxChars,
 * ưu tiên điểm ngắt tự nhiên (\n\n, \n, dấu chấm câu, khoảng trắng) và giữ overlapChars.
 */
function splitLongSection(
  text: string,
  maxChars: number,
  overlapChars: number,
): string[] {
  const cleaned = normalizeWhitespace(text);
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const safeOverlap = Math.max(0, Math.min(overlapChars, Math.floor(maxChars / 3)));
  const pieces: string[] = [];
  let cursor = 0;

  while (cursor < cleaned.length) {
    let end = Math.min(cursor + maxChars, cleaned.length);

    if (end < cleaned.length) {
      const windowStart = cursor + Math.floor(maxChars * 0.5);
      const slice = cleaned.slice(windowStart, end);

      const doubleNewline = slice.lastIndexOf('\n\n');
      const singleNewline = slice.lastIndexOf('\n');
      const sentenceEnd = Math.max(
        slice.lastIndexOf('. '),
        slice.lastIndexOf('! '),
        slice.lastIndexOf('? '),
        slice.lastIndexOf('.\n'),
      );
      const lastSpace = slice.lastIndexOf(' ');

      if (doubleNewline !== -1) {
        end = windowStart + doubleNewline;
      } else if (sentenceEnd !== -1) {
        end = windowStart + sentenceEnd + 1;
      } else if (singleNewline !== -1) {
        end = windowStart + singleNewline;
      } else if (lastSpace !== -1) {
        end = windowStart + lastSpace;
      }
    }

    const piece = cleaned.slice(cursor, end).trim();
    if (piece.length > 0) {
      pieces.push(piece);
    }

    if (end >= cleaned.length) {
      break;
    }

    const nextCursor = Math.max(cursor + 1, end - safeOverlap);
    // Dịch tới đầu từ gần nhất để không cắt ngang giữa một từ tiếng Việt
    const spaceAfterOverlap = cleaned.indexOf(' ', nextCursor);
    cursor =
      spaceAfterOverlap !== -1 && spaceAfterOverlap < end
        ? spaceAfterOverlap + 1
        : nextCursor;
  }

  return pieces;
}

/**
 * Chia văn bản Markdown thành các TextChunk có giữ đường dẫn tiêu đề mục (# > ## > ###).
 * Hàm thuần 100%, không phụ thuộc I/O hay DB.
 */
export function chunkMarkdownText(
  markdown: string,
  options: ChunkerOptions = {},
): TextChunk[] {
  const maxChars = options.maxChars ?? DEFAULT_MAX_CHARS;
  const overlapChars = options.overlapChars ?? DEFAULT_OVERLAP_CHARS;
  const normalized = normalizeWhitespace(markdown ?? '');

  if (!normalized) {
    return [];
  }

  const lines = normalized.split('\n');
  const headingStack: Array<{ level: number; title: string }> = [];
  const sections: Array<{ heading: string | null; bodyLines: string[] }> = [];

  let currentHeading: string | null = null;
  let currentLines: string[] = [];

  const flushSection = () => {
    const body = currentLines.join('\n').trim();
    if (body.length > 0) {
      sections.push({ heading: currentHeading, bodyLines: [body] });
    }
    currentLines = [];
  };

  for (const line of lines) {
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line.trim());
    if (headingMatch) {
      flushSection();
      const level = headingMatch[1].length;
      const title = headingMatch[2].replace(/#+$/, '').trim();

      while (
        headingStack.length > 0 &&
        headingStack[headingStack.length - 1].level >= level
      ) {
        headingStack.pop();
      }
      headingStack.push({ level, title });
      currentHeading = headingStack.map((h) => h.title).join(' > ');
    } else {
      currentLines.push(line);
    }
  }
  flushSection();

  // Trường hợp bài học chỉ có tiêu đề mà không có thân văn bản
  if (sections.length === 0 && currentHeading) {
    sections.push({ heading: currentHeading, bodyLines: [currentHeading] });
  }

  const result: TextChunk[] = [];
  for (const sec of sections) {
    const subPieces = splitLongSection(
      sec.bodyLines.join('\n'),
      maxChars,
      overlapChars,
    );
    for (const content of subPieces) {
      const chunkIndex = result.length;
      result.push({
        chunkIndex,
        heading: sec.heading,
        content,
        contentHash: computeChunkHash(sec.heading, content),
        tokenCount: estimateTokenCount(content),
      });
    }
  }

  return result;
}

/**
 * Chia danh sách trang PDF (mỗi phần tử là văn bản 1 trang) thành các TextChunk gắn nhãn "Trang X".
 */
export function chunkPdfPages(
  pages: string[],
  options: ChunkerOptions = {},
): TextChunk[] {
  const maxChars = options.maxChars ?? DEFAULT_MAX_CHARS;
  const overlapChars = options.overlapChars ?? DEFAULT_OVERLAP_CHARS;

  if (!Array.isArray(pages) || pages.length === 0) {
    return [];
  }

  const result: TextChunk[] = [];
  for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
    const rawPage = pages[pageIdx] ?? '';
    const cleanedPage = normalizeWhitespace(rawPage);
    if (!cleanedPage) continue;

    const heading = `Trang ${pageIdx + 1}`;
    const subPieces = splitLongSection(cleanedPage, maxChars, overlapChars);

    for (const content of subPieces) {
      const chunkIndex = result.length;
      result.push({
        chunkIndex,
        heading,
        content,
        contentHash: computeChunkHash(heading, content),
        tokenCount: estimateTokenCount(content),
      });
    }
  }

  return result;
}
