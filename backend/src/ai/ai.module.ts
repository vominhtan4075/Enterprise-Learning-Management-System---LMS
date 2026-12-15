import { Module } from '@nestjs/common';
import { CoursesModule } from '../courses/courses.module.js';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { GeminiProvider } from './gemini.provider.js';
import { RagIngestionService } from './rag-ingestion.service.js';
import { RagRetrievalService } from './rag-retrieval.service.js';

@Module({
  imports: [CoursesModule],
  controllers: [AiController],
  providers: [
    GeminiProvider,
    RagIngestionService,
    RagRetrievalService,
    AiService,
  ],
  exports: [AiService, RagIngestionService],
})
export class AiModule {}
