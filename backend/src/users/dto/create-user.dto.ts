import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PositionLevel, RoleCode } from '../../generated/prisma/client.js';
import { SearchPaginationQueryDto } from '../../common/utils/pagination.util.js';

export class DepartmentDto {
  @ApiProperty({ example: 'Phát triển phần mềm', maxLength: 120 })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập tên phòng ban.' })
  @MaxLength(120)
  @Matches(/^(?!unassigned$).+$/i, { message: 'Tên phòng ban không hợp lệ.' })
  name: string;
}

export class TransferDepartmentDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  targetDepartmentId: string;

  @ApiProperty({ enum: ['ALL', 'SELECTED'] })
  @IsIn(['ALL', 'SELECTED'])
  scope: 'ALL' | 'SELECTED';

  @ApiProperty({ description: 'Số tài khoản Admin đã xác nhận chuyển' })
  @IsInt()
  @Min(1)
  expectedCount: number;

  @ApiPropertyOptional({ type: [String], description: 'Bắt buộc khi chọn từng nhân viên' })
  @ValidateIf((dto: TransferDepartmentDto) => dto.scope === 'SELECTED' || dto.userIds !== undefined)
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  userIds?: string[];
}

export class CreateUserDto {
  @ApiProperty({
    example: 'fresher.java@novatech.com',
    description: 'Địa chỉ email nhân viên',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    example: 'Nguyễn Văn A',
    description: 'Họ và tên đầy đủ',
  })
  @IsString()
  @IsNotEmpty()
  fullName: string;

  @ApiPropertyOptional({
    example: 'Password123!',
    description:
      'Mật khẩu khởi tạo (tùy chọn – tối thiểu 8 ký tự gồm chữ hoa, chữ thường, số và ký tự đặc biệt; nếu không truyền sẽ tự sinh mật khẩu ngẫu nhiên ≥ 12 ký tự và đặt mustChangePassword=true)',
  })
  @IsOptional()
  @IsString()
  @MinLength(8, { message: 'Mật khẩu phải có ít nhất 8 ký tự.' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/, {
    message:
      'Mật khẩu phải chứa ít nhất 1 chữ hoa, 1 chữ thường, 1 chữ số và 1 ký tự đặc biệt.',
  })
  password?: string;

  @ApiPropertyOptional({
    example: 1,
    description:
      'ID vai trò (1: EMPLOYEE, 2: TRAINER, 3: HR, 4: ADMIN) – tùy chọn nếu đã truyền role',
  })
  @IsOptional()
  @IsInt()
  roleId?: number;

  @ApiPropertyOptional({
    enum: RoleCode,
    example: 'EMPLOYEE',
    description:
      'Mã vai trò (EMPLOYEE | TRAINER | HR | ADMIN) – khuyến nghị dùng thay cho roleId',
  })
  @IsOptional()
  @IsEnum(RoleCode)
  role?: RoleCode;

  @ApiProperty({
    example: 'FRESHER',
    enum: PositionLevel,
    description: 'Cấp bậc nhân sự: INTERN | FRESHER | JUNIOR | SENIOR | LEAD',
  })
  @IsEnum(PositionLevel)
  position: PositionLevel;

  @ApiPropertyOptional({
    example: 'Phòng Phát Triển Phần Mềm',
    description: 'Phòng ban làm việc',
  })
  @IsOptional()
  @IsString()
  department?: string | null;

  @ApiPropertyOptional({
    example: 'NV003',
    description: 'Mã nhân viên HRM',
  })
  @IsOptional()
  @IsString()
  employeeCode?: string;

  @ApiPropertyOptional({
    example: 'Fresher Backend Developer',
    description: 'Chức danh công việc',
  })
  @IsOptional()
  @IsString()
  jobTitle?: string;
}

// Treat wildcard characters in employee codes and emails as literal text.
export function userSearch(search?: string) {
  const keyword = search?.trim();
  if (!keyword) return;
  const match = {
    contains: keyword.replace(/[\\%_]/g, (c) => '\\' + c),
    mode: 'insensitive' as const,
  };
  return {
    match,
    employee: { OR: [{ fullName: match }, { email: match }, { employeeCode: match }] },
  };
}

export class QueryUsersDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({
    enum: RoleCode,
    description: 'Lọc theo mã vai trò (EMPLOYEE | TRAINER | HR | ADMIN)',
  })
  @IsOptional()
  @IsEnum(RoleCode)
  role?: RoleCode;

  @ApiPropertyOptional({
    description: 'Lọc theo tên phòng ban',
  })
  @IsOptional()
  @IsString()
  department?: string;

  @ApiPropertyOptional({
    enum: PositionLevel,
    description: 'Lọc theo vị trí/cấp bậc',
  })
  @IsOptional()
  @IsEnum(PositionLevel)
  position?: PositionLevel;

  @ApiPropertyOptional({
    description: 'Lọc theo trạng thái kích hoạt (true / false)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    value === 'true' || value === true
      ? true
      : value === 'false' || value === false
        ? false
        : value,
  )
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateUserRoleDto {
  @ApiPropertyOptional({
    example: 2,
    description: 'ID vai trò mới (hoặc truyền role)',
  })
  @IsOptional()
  @IsInt()
  roleId?: number;

  @ApiPropertyOptional({
    enum: RoleCode,
    example: 'TRAINER',
    description: 'Mã vai trò mới (EMPLOYEE | TRAINER | HR | ADMIN)',
  })
  @IsOptional()
  @IsEnum(RoleCode)
  role?: RoleCode;
}

export class UpdateUserStatusDto {
  @ApiProperty({
    example: false,
    description: 'Trạng thái kích hoạt tài khoản (true = hoạt động, false = khóa)',
  })
  @IsBoolean()
  isActive: boolean;
}
