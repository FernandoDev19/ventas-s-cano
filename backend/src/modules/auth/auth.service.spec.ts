import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SignJWT } from 'jose';
import { AuthService } from './auth.service.js';

const SECRET = 'test-secret';
const USER_ID = '11111111-1111-4111-8111-111111111111';
const ISSUER = 'https://example.supabase.co/auth/v1';

function createService(role: string | null) {
  const dataSource = {
    query: vi.fn().mockResolvedValue(role ? [{ role }] : []),
  } as any;

  const values: Record<string, string> = {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_JWT_SECRET: SECRET,
    SUPABASE_JWT_ISSUER: ISSUER,
    SUPABASE_JWT_AUDIENCE: 'authenticated',
  };
  const config = {
    get: (key: string) => values[key],
  } as ConfigService;

  return new AuthService(config, dataSource);
}

function signToken() {
  return new SignJWT({ email: 'test@example.com' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(USER_ID)
    .setIssuer(ISSUER)
    .setAudience('authenticated')
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(SECRET));
}

describe('AuthService.verifyToken', () => {
  it('returns the user and role from the profile', async () => {
    const service = createService('admin');

    await expect(service.verifyToken(await signToken())).resolves.toEqual({
      id: USER_ID,
      role: 'admin',
      email: 'test@example.com',
    });
  });

  it('rejects when the profile does not exist', async () => {
    const service = createService(null);

    await expect(service.verifyToken(await signToken())).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects an invalid role', async () => {
    const service = createService('superadmin');

    await expect(service.verifyToken(await signToken())).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects an invalid token', async () => {
    const service = createService('admin');

    await expect(service.verifyToken('not-a-token')).rejects.toThrow(
      UnauthorizedException,
    );
  });
});