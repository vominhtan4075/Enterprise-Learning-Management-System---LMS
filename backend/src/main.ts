import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import compression from 'compression';
import { json, urlencoded } from 'express';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { ResponseInterceptor } from './common/interceptors/response.interceptor.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Bảo mật HTTP headers & nén Gzip
  app.use(helmet());
  app.use(compression());

  // Giới hạn kích thước body JSON 1 MB theo chuẩn WP1
  app.use(json({ limit: '1mb' }));
  app.use(urlencoded({ extended: true, limit: '1mb' }));

  // Cấu hình CORS theo biến môi trường CORS_ORIGINS
  const corsOrigins = (
    process.env.CORS_ORIGINS ??
    'http://localhost:3000,http://localhost:3001,http://localhost:3002,http://127.0.0.1:3000,http://127.0.0.1:3001'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  // Thiết lập tiền tố toàn cục /api/v1 chuẩn theo [W2] và v4 plan
  app.setGlobalPrefix('api/v1');

  // Kích hoạt ValidationPipe, AllExceptionsFilter và ResponseInterceptor toàn cục
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  // Cấu hình Swagger OpenAPI Documentation
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Corporate LMS API')
    .setDescription(
      'Tài liệu RESTful API hệ thống Quản lý Đào tạo Nội bộ & Đánh giá Năng lực (NovaTech Solutions)',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addApiKey({ type: 'apiKey', name: 'x-api-key', in: 'header' }, 'x-api-key')
    .addTag('Health', 'Kiểm tra trạng thái hệ thống, kết nối CSDL & Redis')
    .addTag('Auth', 'Xác thực JWT và quản lý phiên đăng nhập')
    .addTag('Users', 'Quản lý tài khoản và người dùng')
    .addTag('Courses', 'Quản lý danh mục khóa học và trạng thái xuất bản')
    .addTag('Modules', 'Quản lý học phần trong khóa học')
    .addTag('Lessons', 'Quản lý bài giảng (VIDEO, PDF, MARKDOWN)')
    .addTag('Files', 'Tải lên và truyền phát tài liệu học tập PDF')
    .addTag('Learning Paths', 'Quản lý lộ trình học tập theo vị trí')
    .addTag('Enrollments', 'Ghi danh và phân công lộ trình đào tạo')
    .addTag('Progress', 'Theo dõi tiến độ học tập và mở khóa tuần tự (BR-02)')
    .addTag('Quizzes', 'Ngân hàng câu hỏi và kiểm tra đánh giá (BR-01, BR-03)')
    .addTag('Competency Matrix', 'Đồng bộ và tính toán lại Ma trận năng lực nhân sự')
    .addTag('Reports', 'Báo cáo thống kê và Ma trận năng lực (Competency Matrix)')
    .addTag('Notifications', 'Thông báo hệ thống và nhắc hạn tự động')
    .addTag('HRM Integration', 'Tích hợp đồng bộ nhân sự với hệ thống HRM')
    .addTag(
      'AI Tutor (RAG)',
      'Trợ lý hỏi đáp học liệu thông minh sử dụng Google Gemini & pgvector (tuân thủ BR-02)',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`📑 Swagger Documentation:       http://localhost:${port}/api/docs`);
  console.log(`🩺 Healthcheck API (Public):    http://localhost:${port}/api/v1/health`);
}
bootstrap();
