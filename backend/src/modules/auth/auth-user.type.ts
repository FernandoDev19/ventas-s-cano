export type UserRole = 'admin' | 'cashier' | 'kitchen';

export type AuthUser = {
  id: string;
  role: UserRole;
  email?: string;
};