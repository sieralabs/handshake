const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BASE58_INDEX = new Map([...BASE58].map((char, index) => [char, index]));
const TOKEN_PROGRAM_IDS = new Set([
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
]);

function decodeBase58(value) {
  if (typeof value !== 'string' || value.length === 0) return null;
  let number = 0n;
  for (const char of value) {
    const digit = BASE58_INDEX.get(char);
    if (digit === undefined) return null;
    number = number * 58n + BigInt(digit);
  }
  const bytes = [];
  while (number > 0n) {
    bytes.push(Number(number & 255n));
    number >>= 8n;
  }
  let leadingZeroes = 0;
  while (leadingZeroes < value.length && value[leadingZeroes] === '1') leadingZeroes += 1;
  for (let index = 0; index < leadingZeroes; index += 1) bytes.push(0);
  return Uint8Array.from(bytes.reverse());
}

function encodeBase58(bytes) {
  let number = 0n;
  for (const byte of bytes) number = number * 256n + BigInt(byte);
  const digits = [];
  while (number > 0n) {
    digits.push(Number(number % 58n));
    number /= 58n;
  }
  for (const byte of bytes) {
    if (byte !== 0) break;
    digits.push(0);
  }
  return digits.reverse().map((digit) => BASE58[digit]).join('');
}

export function isCanonicalSolanaAddress(address) {
  const decoded = decodeBase58(address);
  return decoded?.length === 32 && encodeBase58(decoded) === address;
}

export function reasonAboutMint({ requestedAddress, expectedMint, account }) {
  if (!isCanonicalSolanaAddress(requestedAddress)) return { status: 'InvalidAddress', reason: 'Address is not a canonical 32-byte base58 public key.' };
  if (requestedAddress !== expectedMint) return { status: 'LookalikeRisk', reason: 'The requested address is not the exact expected mint address.' };
  if (!account || account.address !== expectedMint) return { status: 'Unknown', reason: 'Mint account data is missing or does not match the requested address.' };
  if (account.executable || account.owner !== account.expectedTokenProgram) return { status: 'Unknown', reason: 'Mint account is not owned by the expected token program.' };
  if (!TOKEN_PROGRAM_IDS.has(account.owner)) return { status: 'Unknown', reason: 'Token program is not an allow-listed SPL token program.' };
  if (account.mintAuthorityRevoked !== true) return { status: 'Unknown', reason: 'Mint authority is not explicitly revoked.' };
  return { status: 'Genuine', reason: 'Exact mint and trusted immutable account facts match.' };
}

export function formatCurrency(amount, currency = 'USD', locale = 'en-US') {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
}

export function safeApiError(error) {
  void error;
  return { status: 'ApiFailure', message: 'Verification is temporarily unavailable. Please try again.' };
}

const SECRET_KEY = /(authorization|api[-_]?key|access[-_]?token|private[-_]?key|secret|password|mnemonic|seed)/i;
export function redactSecrets(value) {
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, SECRET_KEY.test(key) ? '[REDACTED]' : redactSecrets(child)]));
  }
  return value;
}
