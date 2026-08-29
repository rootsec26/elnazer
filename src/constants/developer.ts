export const DEVELOPER_EMAIL = 'rootsec68@gmail.com';

export function isDeveloperEmail(email: string | null | undefined): boolean {
  return email?.toLowerCase() === DEVELOPER_EMAIL;
}
