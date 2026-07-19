export const DEVELOPER_EMAIL = 'sherifomar20077@gmail.com';

export function isDeveloperEmail(email: string | null | undefined): boolean {
  return email?.toLowerCase() === DEVELOPER_EMAIL;
}
