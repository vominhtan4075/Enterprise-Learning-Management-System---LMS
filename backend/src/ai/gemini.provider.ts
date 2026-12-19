import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI, type Content } from '@google/genai';
import { BusinessException } from '../common/exceptions/business.exception.js';
import { ErrorCode } from '../common/constants/error-codes.js';

export type GeminiEmbeddingTaskType = 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY';

export const EMBEDDING_DIMENSION = 768;
const EMBEDDING_BATCH_SIZE = 20;

/**
 * Chuẩn hóa vector L2 về độ dài đơn vị (||v|| = 1),
 * giúp phép toán Cosine Distance (<=>) của pgvector trên vector rút gọn 768 chiều đạt độ chính xác tối đa.
 */
export function normalizeL2Vector(values: number[]): number[] {
  let sumSq = 0;
  for (let i = 0; i < values.length; i++) {
    sumSq += values[i] * values[i];
  }
  const norm = Math.sqrt(sumSq);
  if (norm === 0 || !Number.isFinite(norm)) {
    return values;
  }
  return values.map((v) => Number((v / norm).toFixed(7)));
}

/**
 * Định dạng mảng số sang chuỗi vector literal của pgvector: "[0.012,-0.345,...]"
 */
export function toPgVectorLiteral(values: number[]): string {
  for (let i = 0; i < values.length; i++) {
    if (!Number.isFinite(values[i])) {
      throw new Error(`Invalid vector coordinate at index ${i}`);
    }
  }
  return `[${values.join(',')}]`;
}

@Injectable()
export class GeminiProvider {
  private readonly logger = new Logger(GeminiProvider.name);
  private readonly apiKey: string;
  private readonly chatModel: string;
  private readonly embeddingModel: string;
  private client: GoogleGenAI | null = null;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = (this.configService.get<string>('GEMINI_API_KEY') ?? '').trim();
    this.chatModel =
      this.configService.get<string>('GEMINI_CHAT_MODEL') ??
      'gemini-3.5-flash-lite';
    this.embeddingModel =
      this.configService.get<string>('GEMINI_EMBEDDING_MODEL') ??
      'gemini-embedding-001';
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  getModelInfo() {
    return {
      configured: this.isConfigured(),
      chatModel: this.chatModel,
      embeddingModel: this.embeddingModel,
      dimensions: EMBEDDING_DIMENSION,
    };
  }

  private getClientOrThrow(): GoogleGenAI {
    if (!this.isConfigured()) {
      throw new BusinessException(
        ErrorCode.AI_SERVICE_UNAVAILABLE,
        'Trợ lý học tập chưa được kích hoạt. Vui lòng liên hệ quản trị viên.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: this.apiKey });
    }
    return this.client;
  }

  /**
   * Nhúng danh sách đoạn văn bản thành các vector 768 chiều đã chuẩn hóa L2.
   */
  async embedTexts(
    texts: string[],
    taskType: GeminiEmbeddingTaskType,
  ): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }

    const ai = this.getClientOrThrow();
    const results: number[][] = [];

    try {
      for (let offset = 0; offset < texts.length; offset += EMBEDDING_BATCH_SIZE) {
        const batch = texts.slice(offset, offset + EMBEDDING_BATCH_SIZE);
        const response = await ai.models.embedContent({
          model: this.embeddingModel,
          contents: batch,
          config: {
            taskType,
            outputDimensionality: EMBEDDING_DIMENSION,
          },
        });

        const embeddings = response.embeddings ?? [];
        if (embeddings.length !== batch.length) {
          throw new Error(
            `Gemini returned ${embeddings.length} embeddings for batch of ${batch.length}`,
          );
        }

        for (const emb of embeddings) {
          if (!emb.values || emb.values.length !== EMBEDDING_DIMENSION) {
            throw new Error(
              `Unexpected embedding dimension ${emb.values?.length ?? 0}, expected ${EMBEDDING_DIMENSION}`,
            );
          }
          results.push(normalizeL2Vector(emb.values));
        }
      }

      return results;
    } catch (err) {
      if (err instanceof BusinessException) {
        throw err;
      }
      const safeMsg = this.sanitizeErrorMessage(err);
      this.logger.error(`Gemini embedContent failed: ${safeMsg}`);
      throw new BusinessException(
        ErrorCode.AI_SERVICE_UNAVAILABLE,
        'Dịch vụ nhúng vector AI tạm thời gián đoạn. Vui lòng thử lại sau ít phút.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  async embedQuery(question: string): Promise<number[]> {
    const [vec] = await this.embedTexts([question], 'RETRIEVAL_QUERY');
    return vec;
  }

  /**
   * Gọi LLM sinh câu trả lời có căn cứ từ ngữ cảnh học liệu và lịch sử hội thoại ngắn.
   */
  async generateGroundedAnswer(params: {
    systemInstruction: string;
    contents: Content[];
  }): Promise<string> {
    const ai = this.getClientOrThrow();

    try {
      const response = await ai.models.generateContent({
        model: this.chatModel,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          temperature: 0.2,
          maxOutputTokens: 1400,
        },
      });

      const answer = response.text?.trim();
      if (!answer) {
        throw new Error('Empty text returned from Gemini generateContent');
      }
      return answer;
    } catch (err) {
      if (err instanceof BusinessException) {
        throw err;
      }
      const safeMsg = this.sanitizeErrorMessage(err);
      this.logger.error(`Gemini generateContent failed: ${safeMsg}`);
      throw new BusinessException(
        ErrorCode.AI_SERVICE_UNAVAILABLE,
        'Trợ lý AI Tutor đang bận hoặc vượt giới hạn yêu cầu. Vui lòng thử lại sau giây lát.',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  private sanitizeErrorMessage(err: unknown): string {
    const raw = err instanceof Error ? err.message : String(err);
    if (!this.apiKey) return raw;
    return raw.split(this.apiKey).join('[REDACTED_KEY]');
  }
}
