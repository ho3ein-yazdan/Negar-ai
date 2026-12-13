/**
 * Shared URL, SSRF, and identifier validation helpers used by both the Express backend
 * and React UI components to prevent unsafe redirects, SSRF, and XSS link injection.
 */

function isPrivateIpv4Tuple(octets: number[]): boolean {
  if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8 ("this network")
  if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 0 && octets[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmarking)
  if (a >= 224) return true; // 224.0.0.0/4 multicast & 240.0.0.0/4 reserved
  return false;
}

function isBlockedIpv6(host: string): boolean {
  const clean = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (!clean.includes(':')) return false;

  if (clean === '::' || clean === '::1' || clean === '0:0:0:0:0:0:0:1' || clean === '0:0:0:0:0:0:0:0') {
    return true;
  }
  if (clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('ff')) {
    return true;
  }
  // IPv4-mapped IPv6 addresses: ::ffff:127.0.0.1 or ::ffff:7f00:0001
  if (clean.startsWith('::ffff:')) {
    const tail = clean.slice('::ffff:'.length);
    if (/^\d+\.\d+\.\d+\.\d+$/.test(tail)) {
      return isPrivateIpv4Tuple(tail.split('.').map(Number));
    }
    // Normalized hex pair e.g. ::ffff:7f00:1
    const hexParts = tail.split(':');
    if (hexParts.length === 2 && hexParts.every((p) => /^[0-9a-f]{1,4}$/.test(p))) {
      const hi = parseInt(hexParts[0], 16);
      const lo = parseInt(hexParts[1], 16);
      return isPrivateIpv4Tuple([(hi >> 8) & 0xff, hi & 0xff, (lo >> 8) & 0xff, lo & 0xff]);
    }
    return true;
  }
  return false;
}

export function isSafeExternalUrl(rawUrl: unknown): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return false;

  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    if (u.username || u.password) return false;

    const rawHost = u.hostname.toLowerCase().replace(/\.$/, '');
    if (!rawHost) return false;

    if (
      rawHost === 'localhost' ||
      rawHost.endsWith('.localhost') ||
      rawHost.endsWith('.local') ||
      rawHost.endsWith('.internal') ||
      rawHost === 'metadata' ||
      rawHost === 'metadata.google.internal'
    ) {
      return false;
    }

    // Block bracketed or bare IPv6 private/loopback literals
    if (rawHost.startsWith('[') || rawHost.includes(':')) {
      if (isBlockedIpv6(rawHost)) return false;
    }

    // Block integer/hex/octal obfuscated IPv4 hostnames (e.g. 2130706433, 0x7f000001, 0177.0.0.1)
    if (/^(0x[0-9a-f]+|0[0-7]+|\d+)$/i.test(rawHost)) {
      return false;
    }
    const parts = rawHost.split('.');
    if (parts.length === 4 && parts.every((p) => /^(0x[0-9a-f]+|\d+)$/i.test(p))) {
      const octets = parts.map((p) => (p.startsWith('0x') ? parseInt(p, 16) : /^0\d+$/.test(p) ? parseInt(p, 8) : Number(p)));
      if (isPrivateIpv4Tuple(octets)) return false;
    }

    return true;
  } catch {
    return false;
  }
}

export function isGoogleMediaHost(rawUrl: unknown): boolean {
  if (!isSafeExternalUrl(rawUrl)) return false;
  try {
    const u = new URL(String(rawUrl));
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return host === 'generativelanguage.googleapis.com' || host.endsWith('.googleapis.com');
  } catch {
    return false;
  }
}

export function isSafeInteractionId(id: unknown): id is string {
  if (typeof id !== 'string') return false;
  const trimmed = id.trim();
  if (!trimmed || trimmed === '.' || trimmed === '..') return false;
  return /^[A-Za-z0-9_.-]{1,128}$/.test(trimmed);
}

export function sanitizeHref(rawUrl: unknown): string | undefined {
  if (typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}
