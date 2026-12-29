export type UserRole = 'admin' | 'editor' | 'viewer';

export interface AuthUser {
  role: UserRole;
  email: string;
  /** Only for people without a role yet. */
  access_status?: 'confirm_email' | 'not_registered' | 'waiting_approval' | 'access_rejected';
}
