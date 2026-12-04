export class TableNotFoundException extends Error {
  constructor(public readonly number: number) {
    super(`Table ${number} not found`);
    this.name = 'TableNotFoundException';
  }
}

export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;

  for (let i = 0; i < 10 && current; i += 1) {
    const candidate = current as {
      code?: string;
      driverError?: { code?: string };
      cause?: unknown;
    };

    if (candidate.code === '23505' || candidate.driverError?.code === '23505') {
      return true;
    }

    current = candidate.cause;
  }

  return false;
}
