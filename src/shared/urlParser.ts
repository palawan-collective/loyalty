import type { MenuItem } from './types.ts';

export function slugifyVenueName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || `venue-${Math.floor(1000 + Math.random() * 9000)}`;
}

export function deriveShortMark(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && !['&', 'and', 'the', 'of'].includes(w.toLowerCase()));
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'VIP';
}

export interface ParsedGoogleMapsResult {
  placeId: string;
  mapShareUrl: string;
  reviewUrl: string;
  extractedLabel: string;
  kind: 'place_id' | 'maps_url' | 'search_query';
}

/**
 * Zero-API parser for Google Business Place IDs, Maps share URLs, or business search strings.
 */
export function parseGoogleMapsUrl(rawInput: string, fallbackName = ''): ParsedGoogleMapsResult {
  const input = rawInput.trim();
  if (!input) {
    const query = encodeURIComponent(fallbackName || 'Palawan');
    return {
      placeId: '',
      mapShareUrl: `https://www.google.com/maps/search/?api=1&query=${query}`,
      reviewUrl: `https://www.google.com/maps/search/?api=1&query=${query}`,
      extractedLabel: fallbackName ? `Maps search: ${fallbackName}` : 'No Maps link set',
      kind: 'search_query',
    };
  }

  // Raw ChIJ Place ID directly pasted
  if (/^ChIJ[A-Za-z0-9_-]{10,}$/.test(input)) {
    return {
      placeId: input,
      mapShareUrl: `https://www.google.com/maps/search/?api=1&query=Google&query_place_id=${encodeURIComponent(input)}`,
      reviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(input)}`,
      extractedLabel: `Place ID: ${input}`,
      kind: 'place_id',
    };
  }

  // Try extracting embedded placeid or q= or /place/<Name> from URL
  try {
    const normalizedUrl = input.startsWith('http') ? input : `https://${input}`;
    const parsed = new URL(normalizedUrl);
    const placeIdParam =
      parsed.searchParams.get('placeid') ||
      parsed.searchParams.get('query_place_id') ||
      parsed.searchParams.get('place_id');

    if (placeIdParam) {
      return {
        placeId: placeIdParam,
        mapShareUrl: normalizedUrl,
        reviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeIdParam)}`,
        extractedLabel: `Place ID extracted: ${placeIdParam}`,
        kind: 'place_id',
      };
    }

    const chijMatch = normalizedUrl.match(/(ChIJ[A-Za-z0-9_-]{10,})/);
    if (chijMatch) {
      return {
        placeId: chijMatch[1],
        mapShareUrl: normalizedUrl,
        reviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(chijMatch[1])}`,
        extractedLabel: `Place ID extracted: ${chijMatch[1]}`,
        kind: 'place_id',
      };
    }

    const placePathMatch = parsed.pathname.match(/\/place\/([^/]+)/);
    const placeName = placePathMatch
      ? decodeURIComponent(placePathMatch[1].replace(/\+/g, ' '))
      : parsed.searchParams.get('q') || fallbackName || parsed.hostname;

    return {
      placeId: '',
      mapShareUrl: normalizedUrl,
      reviewUrl: normalizedUrl,
      extractedLabel: `Maps link recognized (${placeName})`,
      kind: 'maps_url',
    };
  } catch {
    const q = encodeURIComponent(input);
    return {
      placeId: '',
      mapShareUrl: `https://www.google.com/maps/search/?api=1&query=${q}`,
      reviewUrl: `https://www.google.com/maps/search/?api=1&query=${q}`,
      extractedLabel: `Search link: ${input}`,
      kind: 'search_query',
    };
  }
}

export interface ParsedSocialResult {
  url: string;
  handle: string;
}

/**
 * Zero-API social link & handle extractor. Strips tracking params (?igsh, ?fbclid, etc.).
 */
export function parseSocialUrl(
  platform: 'instagram' | 'facebook' | 'tiktok',
  rawInput: string
): ParsedSocialResult {
  const input = rawInput.trim();
  if (!input) {
    return { url: '', handle: '' };
  }

  const baseHost: Record<typeof platform, string> = {
    instagram: 'https://instagram.com/',
    facebook: 'https://facebook.com/',
    tiktok: 'https://tiktok.com/',
  };

  if (!input.includes('/') && !input.includes('.')) {
    const clean = input.replace(/^@+/, '').replace(/\s+/g, '');
    const handle = `@${clean}`;
    const url =
      platform === 'tiktok' ? `${baseHost.tiktok}@${clean}` : `${baseHost[platform]}${clean}`;
    return { url, handle };
  }

  try {
    const normalized = input.startsWith('http') ? input : `https://${input}`;
    const parsed = new URL(normalized);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const rawSegment = segments[0] || '';
    const cleanHandle = rawSegment.replace(/^@+/, '');

    // Preserve share/group URLs when no clean single slug exists
    if (
      !cleanHandle ||
      ['share', 'sharer.php', 'profile.php', 'p', 'reel', 'groups'].includes(
        cleanHandle.toLowerCase()
      )
    ) {
      return {
        url: `${parsed.origin}${parsed.pathname}`,
        handle: fallbackHandleFromUrl(parsed),
      };
    }

    const handle = `@${cleanHandle}`;
    const canonicalUrl =
      platform === 'tiktok'
        ? `${baseHost.tiktok}@${cleanHandle}`
        : `${baseHost[platform]}${cleanHandle}`;
    return { url: canonicalUrl, handle };
  } catch {
    const clean = input.replace(/^@+/, '').replace(/\s+/g, '');
    return {
      url: platform === 'tiktok' ? `${baseHost.tiktok}@${clean}` : `${baseHost[platform]}${clean}`,
      handle: `@${clean}`,
    };
  }
}

function fallbackHandleFromUrl(url: URL): string {
  const id = url.searchParams.get('id');
  if (id) return `ID ${id}`;
  return url.hostname.replace(/^www\./, '');
}

export interface NormalizedPhoneLinks {
  display: string;
  digits: string;
  telHref: string;
  whatsappUrl: string;
  viberUrl: string;
}

/**
 * Normalizes Philippine (09xx / +639xx) or international phone numbers into tel, WhatsApp, and Viber links.
 */
export function normalizePhoneToLinks(rawPhone: string): NormalizedPhoneLinks {
  const trimmed = rawPhone.trim();
  if (!trimmed) {
    return { display: '', digits: '', telHref: '', whatsappUrl: '', viberUrl: '' };
  }

  // Handle pasted wa.me/ links directly
  if (trimmed.includes('wa.me/')) {
    const m = trimmed.match(/wa\.me\/(\d+)/);
    if (m) {
      const d = m[1];
      return {
        display: `+${d}`,
        digits: d,
        telHref: `tel:+${d}`,
        whatsappUrl: `https://wa.me/${d}`,
        viberUrl: `viber://chat?number=%2B${d}`,
      };
    }
  }

  let digits = trimmed.replace(/[^\d]/g, '');
  if (digits.startsWith('09') && digits.length === 11) {
    digits = `63${digits.slice(1)}`;
  } else if (digits.startsWith('9') && digits.length === 10) {
    digits = `63${digits}`;
  }

  const plusNumber = digits ? `+${digits}` : '';
  return {
    display: trimmed,
    digits,
    telHref: plusNumber ? `tel:${plusNumber}` : '',
    whatsappUrl: digits ? `https://wa.me/${digits}` : '',
    viberUrl: digits ? `viber://chat?number=%2B${digits}` : '',
  };
}

export function normalizeWebsiteUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/**
 * Parses bulk pasted text lines into MenuItem entries:
 * Supports "Name | Category | Price | Description" or "Name, Category, Price, Description"
 */
export function parseQuickCatalogPaste(
  rawText: string,
  defaultIllustration: MenuItem['illustrationKey'] = 'plate',
  pointsPer100Php = 10
): MenuItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items: MenuItem[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const parts = line.includes('|')
      ? line.split('|').map((p) => p.trim())
      : line.split(',').map((p) => p.trim());

    if (parts.length < 2) continue;

    // Find first numeric price column from index 1..parts.length-1
    let priceIndex = parts.findIndex((p, idx) => idx > 0 && /\d/.test(p) && !Number.isNaN(Number(p.replace(/[^\d.]/g, ''))));
    if (priceIndex === -1) priceIndex = parts.length - 1;

    const name = parts[0];
    const rawPrice = Number(parts[priceIndex].replace(/[^\d.]/g, ''));
    const pricePhp = Number.isFinite(rawPrice) && rawPrice > 0 ? Math.round(rawPrice) : 250;
    const category = priceIndex === 2 && parts[1] ? parts[1] : 'Featured Offerings';
    const description =
      parts[priceIndex + 1] ||
      (priceIndex === 1 && parts[2] ? parts[2] : '') ||
      'Available for instant booking or table order.';

    items.push({
      id: `item-${Date.now()}-${i}`,
      name,
      category,
      description,
      pricePhp,
      pointsEarned: Math.max(5, Math.round((pricePhp / 100) * pointsPer100Php)),
      available: true,
      illustrationKey: defaultIllustration,
    });
  }
  return items;
}
