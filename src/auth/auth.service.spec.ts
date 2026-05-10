import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { hash } from 'bcrypt';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const prismaMock = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };
  const jwtMock = {
    sign: jest.fn(),
    verify: jest.fn(),
  };
  const configMock = {
    get: jest.fn((key: string) => {
      const values: Record<string, string> = {
        JWT_ACCESS_SECRET: 'access_secret',
        JWT_REFRESH_SECRET: 'refresh_secret',
        JWT_ACCESS_EXPIRES_IN: '15m',
        JWT_REFRESH_EXPIRES_IN: '7d',
      };
      return values[key];
    }),
  };

  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(prismaMock as never, jwtMock as never, configMock as never);
  });

  it('should throw conflict when signup email already exists', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 'u1' });
    await expect(
      service.signup({ email: 'user1@example.com', password: 'Password123' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('should issue tokens on login with valid credentials', async () => {
    const passwordHash = await hash('Password123', 10);
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'user1@example.com',
      passwordHash,
    });
    jwtMock.sign.mockReturnValueOnce('access').mockReturnValueOnce('refresh');

    const result = await service.login({
      email: 'user1@example.com',
      password: 'Password123',
    });

    expect(result).toEqual({ accessToken: 'access', refreshToken: 'refresh' });
  });

  it('should throw unauthorized when refresh token is invalid', () => {
    jwtMock.verify.mockImplementation(() => {
      throw new Error('invalid');
    });

    expect(() => service.refresh('bad')).toThrow(UnauthorizedException);
  });
});
