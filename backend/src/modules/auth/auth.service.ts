import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import type { AuthUser, UserRole } from './auth-user.type.js';

const ROLES: UserRole[] = ['admin', 'cashier', 'kitchen'];

@Injectable()
export class AuthService {
  private readonly baseUrl?: string;
  private readonly jwks?: ReturnType<typeof createRemoteJWKSet>;
  private readonly jwtSecret?: Uint8Array;

  constructor(
    private readonly config: ConfigService,
    private readonly dataSource: DataSource,
  ) {
    const url = this.config.get<string>('SUPABASE_URL')?.replace(/\/+$/, '');
    const secret = this.config.get<string>('SUPABASE_JWT_SECRET');

    this.baseUrl = url;

    if (secret) {
      this.jwtSecret = new TextEncoder().encode(secret);
    } else if (url) {
      this.jwks = createRemoteJWKSet(
        new URL(`${url}/auth/v1/.well-known/jwks.json`),
      );
    } else {
      throw new Error(
        'Falta SUPABASE_URL o SUPABASE_JWT_SECRET para verificar los JWT de Supabase.',
      );
    }
  }

  async verifyToken(token: string): Promise<AuthUser> {
    const issuer =
      this.config.get<string>('SUPABASE_JWT_ISSUER') ??
      (this.baseUrl ? `${this.baseUrl}/auth/v1` : undefined);
    const audience =
      this.config.get<string>('SUPABASE_JWT_AUDIENCE') ?? 'authenticated';

    let payload: JWTPayload;

    try {
      const result = this.jwtSecret
        ? await jwtVerify(token, this.jwtSecret, { issuer, audience })
        : await jwtVerify(token, this.jwks!, { issuer, audience });
      payload = result.payload;
    } catch {
      throw new UnauthorizedException('Token inválido o expirado.');
    }

    const id = payload.sub;
    if (!id) {
      throw new UnauthorizedException('El token no contiene un usuario.');
    }

    const rows = await this.dataSource.query<Array<{ role: string }>>(
      `SELECT role::text AS role
       FROM public.profiles
       WHERE id = $1`,
      [id],
    );

    const role = rows[0]?.role as UserRole | undefined;
    if (!role || !ROLES.includes(role)) {
      throw new UnauthorizedException('El usuario no tiene un perfil válido.');
    }

    return {
      id,
      role,
      email: payload.email as string | undefined,
    };
  }
}