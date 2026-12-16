import type { BusinessConfig, Erc721Metadata } from '../shared/types.ts';

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function deriveMemberIdentity(businessId: string, email: string): Promise<{
  memberId: string;
  walletAddress: string;
  tokenId: string;
}> {
  const normalizedEmail = email.trim().toLowerCase();
  const hash = await sha256Hex(`merqato-pass::${businessId}::${normalizedEmail}`);
  const walletAddress = `0x${hash.slice(0, 40)}`;
  const numericToken = parseInt(hash.slice(40, 48), 16) % 900000 + 100000;
  const tokenId = `MQ-${numericToken}`;
  const memberId = `mem_${hash.slice(0, 12)}`;
  return { memberId, walletAddress, tokenId };
}

export function buildErc721Metadata(params: {
  config: BusinessConfig;
  fullName: string;
  tokenId: string;
  pointsBalance: number;
}): Erc721Metadata {
  const { config, fullName, tokenId, pointsBalance } = params;
  return {
    name: `${config.name} — VIP Pass #${tokenId}`,
    description: `Open-source table-side loyalty membership pass issued by ${config.name} (${config.location}).`,
    external_url: 'https://loyalty.merqato.digital',
    image: config.logoUrl || 'svg:vip-pass',
    chainStandard: 'ERC-721 Compatible (Base / Polygon Ready)',
    issuer: config.name,
    attributes: [
      { trait_type: 'Member Name', value: fullName },
      { trait_type: 'Token ID', value: tokenId },
      { trait_type: 'Venue', value: config.name },
      { trait_type: 'Location', value: config.location },
      { trait_type: 'Points Balance', value: pointsBalance },
    ],
  };
}

export function createVoucherCode(prefix = 'MQ'): string {
  const bytes = new Uint8Array(4);
  globalThis.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `${prefix}-${hex}`;
}

export function isBirthdayMonth(birthdayIso: string, now = new Date()): boolean {
  const parts = birthdayIso.split('-');
  if (parts.length !== 3) return false;
  const month = Number(parts[1]);
  return Number.isFinite(month) && month === now.getMonth() + 1;
}
