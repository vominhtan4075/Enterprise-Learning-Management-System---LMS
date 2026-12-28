import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { UsersService } from './users.service.js';
import { PasswordService } from '../auth/password.service.js';
import { PrismaService } from '../prisma.service.js';
import { RedisService } from '../common/redis/redis.service.js';
import { PositionLevel, RoleCode } from '../generated/prisma/client.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';

describe('UsersService (WP4)', () => {
  let service: UsersService;
  let prismaMock: {
    department: {
      findUniqueOrThrow: ReturnType<typeof jest.fn>;
      delete: ReturnType<typeof jest.fn>;
      update: ReturnType<typeof jest.fn>;
      findMany: ReturnType<typeof jest.fn>;
    };
    $transaction: (write: (client: unknown) => unknown) => unknown;
    userAuditLog: { create: ReturnType<typeof jest.fn>; createMany: ReturnType<typeof jest.fn> };
    role: { findUnique: ReturnType<typeof jest.fn> };
    user: {
      findFirst: ReturnType<typeof jest.fn>;
      findMany: ReturnType<typeof jest.fn>;
      count: ReturnType<typeof jest.fn>;
      create: ReturnType<typeof jest.fn>;
      update: ReturnType<typeof jest.fn>;
      updateManyAndReturn: ReturnType<typeof jest.fn>;
    };
  };
  let redisMock: {
    del: ReturnType<typeof jest.fn>;
    get: ReturnType<typeof jest.fn>;
    set: ReturnType<typeof jest.fn>;
  };
  let passwordService: PasswordService;

  const mockAdminActor: AuthenticatedUser = {
    id: 'admin-1',
    email: 'admin@novatech.com',
    fullName: 'Admin User',
    role: RoleCode.ADMIN,
    position: PositionLevel.LEAD,
    department: 'IT Administration',
    mustChangePassword: false,
    tokenVersion: 1,
  };

  const mockTrainerActor: AuthenticatedUser = {
    id: 'trainer-1',
    email: 'trainer@novatech.com',
    fullName: 'Trainer User',
    role: RoleCode.TRAINER,
    position: PositionLevel.SENIOR,
    department: 'Training',
    mustChangePassword: false,
    tokenVersion: 1,
  };

  beforeEach(() => {
    passwordService = new PasswordService();
    prismaMock = {
      $transaction: (write) => write(prismaMock),
      userAuditLog: { create: jest.fn(), createMany: jest.fn() },
      department: {
        findUniqueOrThrow: jest.fn(),
        delete: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
      role: { findUnique: jest.fn() },
      user: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateManyAndReturn: jest.fn(),
      },
    };
    redisMock = {
      del: jest.fn().mockResolvedValue(undefined as never),
      get: jest.fn().mockResolvedValue(null as never),
      set: jest.fn().mockResolvedValue(undefined as never),
    };

    service = new UsersService(
      prismaMock as unknown as PrismaService,
      redisMock as unknown as RedisService,
      passwordService,
    );
  });

  describe('department catalog', () => {
    function mockTransferDepartments() {
      prismaMock.department.findUniqueOrThrow
        .mockResolvedValueOnce({ name: 'QA' } as never)
        .mockResolvedValueOnce({ name: 'IT' } as never);
    }

    it('chuyển cả phòng, kể cả tài khoản khóa, và ghi nhật ký từng người', async () => {
      mockTransferDepartments();
      prismaMock.user.updateManyAndReturn.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }] as never);
      const result = await service.transferDepartment('qa', {
        scope: 'ALL', expectedCount: 2, targetDepartmentId: 'it',
      }, mockAdminActor);
      expect(result).toEqual({ movedCount: 2, source: 'QA', target: 'IT' });
      expect(prismaMock.user.updateManyAndReturn).toHaveBeenCalledWith(expect.objectContaining({
        where: { department: 'QA', deletedAt: null },
        data: { department: 'IT' },
      }));
      expect(prismaMock.userAuditLog.createMany).toHaveBeenCalledWith({
        data: ['u1', 'u2'].map((targetId) => expect.objectContaining({
          actorId: mockAdminActor.id, targetId, action: 'PROFILE_UPDATE',
          previousValue: 'QA', newValue: 'IT', changedFields: ['department'],
        })),
      });
      expect(prismaMock.department.delete).not.toHaveBeenCalled();
    });

    it('hủy giao dịch nếu một trong các nhân viên được chọn không còn ở phòng gốc', async () => {
      mockTransferDepartments();
      prismaMock.user.updateManyAndReturn.mockResolvedValue([{ id: 'u1' }] as never);
      const userIds = ['u1', 'u2'];
      await expect(service.transferDepartment('qa', {
        scope: 'SELECTED', expectedCount: 2, targetDepartmentId: 'it', userIds,
      }, mockAdminActor)).rejects.toMatchObject({ status: 409 });
      expect(prismaMock.user.updateManyAndReturn).toHaveBeenCalledWith(expect.objectContaining({
        where: { department: 'QA', deletedAt: null, id: { in: userIds } },
      }));
      expect(prismaMock.userAuditLog.createMany).not.toHaveBeenCalled();
    });

    it('không cho chọn lại phòng gốc hoặc gửi danh sách rỗng', async () => {
      await expect(service.transferDepartment('qa', {
        scope: 'ALL', expectedCount: 1, targetDepartmentId: 'qa',
      }, mockAdminActor)).rejects.toMatchObject({ status: 400 });
      await expect(service.transferDepartment('qa', {
        scope: 'SELECTED', expectedCount: 1, targetDepartmentId: 'it', userIds: [],
      }, mockAdminActor)).rejects.toMatchObject({ status: 400 });
      expect(prismaMock.user.updateManyAndReturn).not.toHaveBeenCalled();
    });

    it('chặn xóa kể cả khi phòng chỉ còn tài khoản đã khóa', async () => {
      prismaMock.department.findUniqueOrThrow.mockResolvedValue({ name: 'QA' } as never);
      prismaMock.user.count.mockResolvedValue(1 as never);
      await expect(service.deleteDepartment('qa', mockAdminActor)).rejects.toMatchObject({ status: 409 });
      expect(prismaMock.user.count).toHaveBeenCalledWith({
        where: { department: 'QA', deletedAt: null },
      });
      expect(prismaMock.department.delete).not.toHaveBeenCalled();
    });

    it('Admin nhìn thấy cả phòng chưa có người, Trainer chỉ nhận danh mục', async () => {
      prismaMock.department.findMany.mockResolvedValueOnce([
        { id: 'qa', name: 'QA', _count: { users: 0 } },
      ] as never);
      expect(await service.listDepartments(mockAdminActor)).toEqual([
        { id: 'qa', name: 'QA', userCount: 0 },
      ]);
      await service.listDepartments(mockTrainerActor);
      expect(prismaMock.department.findMany).toHaveBeenLastCalledWith({
        orderBy: { name: 'asc' },
      });
    });

    it('đổi tên cập nhật đúng phòng và làm mới cache báo cáo', async () => {
      const delByPattern = jest.fn();
      Object.assign(redisMock, { delByPattern });
      prismaMock.department.findUniqueOrThrow.mockResolvedValue({ id: 'qa', name: 'Quality' } as never);
      prismaMock.department.update.mockResolvedValue({ id: 'qa', name: 'QA' } as never);
      await service.saveDepartment('QA', mockAdminActor, 'qa');
      expect(prismaMock.userAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'DEPARTMENT_RENAME', actorId: mockAdminActor.id, targetId: 'qa',
          previousValue: 'Quality', newValue: 'QA',
        }),
      });
      expect(prismaMock.department.update).toHaveBeenCalledWith({
        where: { id: 'qa', name: 'Quality' }, data: { name: 'QA' },
      });
      expect(delByPattern).toHaveBeenCalledWith('lms:dash:*');
    });
  });

  describe('create()', () => {
    it('báo lỗi 400 BAD_REQUEST khi roleId không tồn tại', async () => {
      prismaMock.role.findUnique.mockResolvedValue(null as never);

      await expect(
        service.create(
          {
            email: 'new@novatech.com',
            fullName: 'New User',
            roleId: 999,
            position: PositionLevel.FRESHER,
          },
          mockAdminActor,
        ),
      ).rejects.toMatchObject({
        errorCode: 'BAD_REQUEST',
        status: 400,
      });
    });

    it('tạo người dùng kèm mật khẩu chỉ định (mustChangePassword=false)', async () => {
      prismaMock.role.findUnique.mockResolvedValue({
        id: 1,
        code: RoleCode.EMPLOYEE,
      } as never);
      prismaMock.user.create.mockImplementation((args: any) =>
        Promise.resolve({
          id: 'u-created',
          email: args.data.email,
          fullName: args.data.fullName,
          role: {
            code: args.data.roleId === 2 ? RoleCode.TRAINER : RoleCode.EMPLOYEE,
          },
          mustChangePassword: args.data.mustChangePassword,
        }),
      );

      const result = await service.create(
        {
          email: '  test@novatech.com  ',
          fullName: 'Test Employee',
          roleId: 1,
          position: PositionLevel.FRESHER,
          password: 'CustomPassword123!',
        },
        mockAdminActor,
      );

      expect(result.email).toBe('test@novatech.com');
      expect(result.mustChangePassword).toBe(false);
      expect('temporaryPassword' in result).toBe(false);
    });

    it('tự sinh mật khẩu ngẫu nhiên khi không truyền và trả về temporaryPassword', async () => {
      prismaMock.role.findUnique.mockResolvedValue({
        id: 1,
        code: RoleCode.EMPLOYEE,
      } as never);
      prismaMock.user.create.mockImplementation((args: any) =>
        Promise.resolve({
          id: 'u-created-auto',
          email: args.data.email,
          fullName: args.data.fullName,
          role: {
            code: args.data.roleId === 2 ? RoleCode.TRAINER : RoleCode.EMPLOYEE,
          },
          mustChangePassword: args.data.mustChangePassword,
        }),
      );

      const result = await service.create(
        {
          email: 'auto@novatech.com',
          fullName: 'Auto Password Employee',
          roleId: 1,
          position: PositionLevel.INTERN,
        },
        mockAdminActor,
      );

      expect(result.mustChangePassword).toBe(true);
      const log = prismaMock.userAuditLog.create.mock.calls[0][0];
      expect(log).toMatchObject({
        data: {
          action: 'CREATE',
          actorId: mockAdminActor.id,
          newValue: 'EMPLOYEE',
        },
      });
      expect(JSON.stringify(log)).not.toContain(result.temporaryPassword);
      expect(result).toHaveProperty('temporaryPassword');
      expect((result as any).temporaryPassword.length).toBeGreaterThanOrEqual(
        12,
      );
    });

    it('hỗ trợ tạo người dùng bằng mã role dạng chữ (role: TRAINER) thay cho roleId', async () => {
      prismaMock.role.findUnique.mockResolvedValue({
        id: 2,
        code: RoleCode.TRAINER,
      } as never);
      prismaMock.user.create.mockImplementation((args: any) =>
        Promise.resolve({
          id: 'u-trainer-new',
          email: args.data.email,
          fullName: args.data.fullName,
          role: {
            code: args.data.roleId === 2 ? RoleCode.TRAINER : RoleCode.EMPLOYEE,
          },
          roleId: args.data.roleId,
          mustChangePassword: args.data.mustChangePassword,
        }),
      );

      const result = await service.create(
        {
          email: 'trainer.new@novatech.com',
          fullName: 'Giảng Viên Mới',
          role: RoleCode.TRAINER,
          position: PositionLevel.SENIOR,
          password: 'CustomPassword123!',
        },
        mockAdminActor,
      );

      expect(prismaMock.role.findUnique).toHaveBeenCalledWith({
        where: { code: RoleCode.TRAINER },
      });
      expect((result as any).roleId).toBe(2);
    });
  });

  describe('Nhật ký quản trị', () => {
    const account = {
      id: 'emp',
      fullName: 'Demo',
      email: 'user@example.test',
      employeeCode: 'NV001',
      role: { code: RoleCode.EMPLOYEE },
      isActive: true,
    };
    beforeEach(() => {
      prismaMock.user.findFirst.mockResolvedValue(account as never);
      prismaMock.user.update.mockResolvedValue(account as never);
    });
    it('ghi tên trường thay đổi, không lưu mật khẩu hoặc bản băm', async () => {
      await service.update(
        'emp',
        { fullName: 'Tên mới', password: 'NewPassword123!' },
        mockAdminActor,
      );
      const log = prismaMock.userAuditLog.create.mock.calls[0][0];
      expect(log).toMatchObject({
        data: {
          targetId: 'emp',
          action: 'PROFILE_UPDATE',
          changedFields: ['fullName', 'password'],
        },
      });
      expect(JSON.stringify(log)).not.toContain('NewPassword123!');
      expect(JSON.stringify(log)).not.toContain('$2b$');
    });
    it.each([true, false])(
      'ghi trạng thái trước và sau khi isActive = %s',
      async (isActive) => {
        prismaMock.user.findFirst.mockResolvedValue({
          ...account,
          isActive: !isActive,
        } as never);
        await service.updateStatus('emp', { isActive }, mockAdminActor);
        expect(prismaMock.userAuditLog.create).toHaveBeenCalledWith({
          data: expect.objectContaining({
            action: isActive ? 'UNLOCK' : 'LOCK',
            previousValue: isActive ? 'LOCKED' : 'ACTIVE',
            newValue: isActive ? 'ACTIVE' : 'LOCKED',
          }),
        });
      },
    );
    it('bỏ qua thao tác không thay đổi hoặc không được phép', async () => {
      await service.updateStatus('emp', { isActive: true }, mockAdminActor);
      await service.update('emp', { fullName: 'Demo' }, mockAdminActor);
      await expect(
        service.remove(mockAdminActor.id, mockAdminActor),
      ).rejects.toMatchObject({ status: 422 });
      expect(prismaMock.userAuditLog.create).not.toHaveBeenCalled();
    });
    it('không báo thành công khi ghi nhật ký lỗi', async () => {
      prismaMock.userAuditLog.create.mockRejectedValue(
        new Error('audit failed') as never,
      );
      await expect(service.remove('emp', mockAdminActor)).rejects.toThrow(
        'audit failed',
      );
      expect(redisMock.del).not.toHaveBeenCalled();
    });
    it('lưu định danh sau khi xóa mềm', async () => {
      await service.remove('emp', mockAdminActor);
      expect(prismaMock.userAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          targetName: 'Demo',
          employeeCode: 'NV001',
          targetEmail: account.email,
          action: 'DELETE',
          newValue: 'DELETED',
        }),
      });
    });
    it('lọc theo ngày Việt Nam, có phân trang và sắp xếp ổn định', async () => {
      const findMany = jest.fn(async (_query: unknown) => []);
      const db = {
        $transaction: (items: Promise<unknown>[]) => Promise.all(items),
        userAuditLog: { findMany, count: async () => 26 },
      };
      const svc = new UsersService(
        db as unknown as PrismaService,
        redisMock as unknown as RedisService,
        passwordService,
      );
      const page = await svc.auditLogs({
        from: '2026-12-05',
        to: '2026-12-05',
        action: 'LOCK',
        page: 2,
      });
      expect(page.totalPages).toBe(2);
      expect(findMany).toHaveBeenCalledWith({
        where: {
          action: 'LOCK',
          createdAt: {
            gte: new Date('2026-12-04T17:00:00Z'),
            lt: new Date('2026-12-05T17:00:00Z'),
          },
        },
        skip: 25,
        take: 25,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
      await expect(
        svc.auditLogs({ from: '2026-12-07', to: '2026-12-05' }),
      ).rejects.toMatchObject({ status: 400 });
    });
  });

  describe('findAll()', () => {
    it('TRAINER gọi: chỉ lọc EMPLOYEE active và trả trường rút gọn (không lộ ADMIN/HR)', async () => {
      const mockEmployees = [
        {
          id: 'emp-1',
          email: 'emp1@novatech.com',
          fullName: 'Emp 1',
          position: PositionLevel.FRESHER,
          department: 'Engineering',
        },
      ];
      prismaMock.user.findMany.mockResolvedValue(mockEmployees as never);
      prismaMock.user.count.mockResolvedValue(1 as never);

      const result = (await service.findAll(mockTrainerActor, {
        page: 1,
        limit: 20,
      })) as { data: unknown[] };

      expect(result.data).toEqual(mockEmployees);
      expect(prismaMock.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
            role: { code: RoleCode.EMPLOYEE },
          }),
        }),
      );
    });

    it('phân trang đúng (150 user, limit 20 -> totalPages = 8)', async () => {
      prismaMock.user.findMany.mockResolvedValue([] as never);
      prismaMock.user.count.mockResolvedValue(150 as never);

      const result = (await service.findAll(mockAdminActor, {
        page: 1,
        limit: 20,
      })) as { total: number; page: number; limit: number; totalPages: number };

      expect(result.total).toBe(150);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.totalPages).toBe(8);
    });
  });

  describe('updateRole()', () => {
    it('chặn tự thay đổi vai trò của chính mình -> 422 UNPROCESSABLE_ENTITY', async () => {
      await expect(
        service.updateRole(
          'admin-1',
          { role: RoleCode.EMPLOYEE },
          mockAdminActor,
        ),
      ).rejects.toMatchObject({
        errorCode: 'UNPROCESSABLE_ENTITY',
      });
    });

    it('chặn hạ quyền ADMIN cuối cùng của hệ thống -> 422 UNPROCESSABLE_ENTITY', async () => {
      prismaMock.user.findFirst.mockResolvedValue({
        id: 'admin-2',
        role: { code: RoleCode.ADMIN },
      } as never);
      prismaMock.role.findUnique.mockResolvedValue({
        id: 1,
        code: RoleCode.EMPLOYEE,
      } as never);
      // Chỉ còn 1 admin duy nhất
      prismaMock.user.count.mockResolvedValue(1 as never);

      await expect(
        service.updateRole(
          'admin-2',
          { role: RoleCode.EMPLOYEE },
          mockAdminActor,
        ),
      ).rejects.toMatchObject({
        errorCode: 'UNPROCESSABLE_ENTITY',
      });
    });

    it('cho phép đổi vai trò khi còn nhiều ADMIN và hủy phiên cache', async () => {
      prismaMock.user.findFirst.mockResolvedValue({
        id: 'admin-2',
        role: { code: RoleCode.ADMIN },
      } as never);
      prismaMock.role.findUnique.mockResolvedValue({
        id: 1,
        code: RoleCode.EMPLOYEE,
      } as never);
      prismaMock.user.count.mockResolvedValue(2 as never); // Có 2 admin
      prismaMock.user.update.mockResolvedValue({
        id: 'admin-2',
        roleId: 1,
      } as never);

      await service.updateRole(
        'admin-2',
        { role: RoleCode.EMPLOYEE },
        mockAdminActor,
      );

      expect(prismaMock.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'admin-2' },
          data: expect.objectContaining({
            roleId: 1,
            tokenVersion: { increment: 1 },
          }),
        }),
      );
      expect(redisMock.del).toHaveBeenCalledWith('lms:user:admin-2');
    });
  });

  describe('updateStatus() & remove()', () => {
    it('chặn tự khóa tài khoản của chính mình -> 422 UNPROCESSABLE_ENTITY', async () => {
      await expect(
        service.updateStatus('admin-1', { isActive: false }, mockAdminActor),
      ).rejects.toMatchObject({
        errorCode: 'UNPROCESSABLE_ENTITY',
      });
    });

    it('chặn tự xóa tài khoản của chính mình -> 422 UNPROCESSABLE_ENTITY', async () => {
      await expect(
        service.remove('admin-1', mockAdminActor),
      ).rejects.toMatchObject({
        errorCode: 'UNPROCESSABLE_ENTITY',
      });
    });

    it('chặn xóa mềm ADMIN cuối cùng -> 422 UNPROCESSABLE_ENTITY', async () => {
      prismaMock.user.findFirst.mockResolvedValue({
        id: 'admin-2',
        role: { code: RoleCode.ADMIN },
      } as never);
      prismaMock.user.count.mockResolvedValue(1 as never);

      await expect(
        service.remove('admin-2', mockAdminActor),
      ).rejects.toMatchObject({
        errorCode: 'UNPROCESSABLE_ENTITY',
      });
    });

    it('xóa mềm hợp lệ: đặt deletedAt, isActive=false, tăng tokenVersion và xóa cache', async () => {
      prismaMock.user.findFirst.mockResolvedValue({
        id: 'emp-2',
        role: { code: RoleCode.EMPLOYEE },
      } as never);
      prismaMock.user.update.mockResolvedValue({ id: 'emp-2' } as never);

      await service.remove('emp-2', mockAdminActor);

      expect(prismaMock.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'emp-2' },
          data: expect.objectContaining({
            isActive: false,
            tokenVersion: { increment: 1 },
          }),
        }),
      );
      expect(redisMock.del).toHaveBeenCalledWith('lms:user:emp-2');
    });
  });
});
