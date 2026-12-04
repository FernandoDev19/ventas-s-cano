import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        url: config.getOrThrow<string>('DATABASE_URL'),
        autoLoadEntities: true,
        // Las tablas ya existen en Supabase con datos. Nunca sincronizar aquí.
        synchronize: false,
        logging: config.get<string>('DB_LOGGING') === 'true',
        ssl: { rejectUnauthorized: false },
        extra: {
          max: Number(config.get<string>('DB_POOL_MAX') ?? 10),
          statement_timeout: Number(
            config.get<string>('DB_STATEMENT_TIMEOUT_MS') ?? 15_000,
          ),
        },
      }),
    }),
  ],
})
export class DatabaseModule {}