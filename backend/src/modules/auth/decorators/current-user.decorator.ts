import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthUser } from '../auth-user.type.js';

export const CurrentUser = createParamDecorator(
  (data: keyof AuthUser | undefined, context: ExecutionContext) => {
    const user = context.switchToHttp().getRequest().user as AuthUser;
    return data ? user[data] : user;
  },
);