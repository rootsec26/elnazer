const MAX_UINT32 = 0x100000000;
const LIMIT = 4294000000; // largest multiple-of-900000-friendly bound < 2^32

function randomUint32(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0];
}

export function generateVerificationCode(): string {
  let value = randomUint32();
  let attempts = 0;
  while (value >= LIMIT && attempts < 16) {
    value = randomUint32();
    attempts += 1;
  }
  return String(100000 + (value % 900000));
}

export async function generateUniqueVerificationCode(
  exists: (code: string) => Promise<boolean> | boolean
): Promise<string> {
  for (let i = 0; i < 20; i += 1) {
    const code = generateVerificationCode();
    if (!(await exists(code))) return code;
  }
  throw new Error("could not allocate unique verification code");
}

export const VERIFICATION_CODE_MAX = MAX_UINT32;
