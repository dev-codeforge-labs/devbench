import { decodeBase64 } from './compact';

function readDer(bytes: Uint8Array, offset: number, limit: number, expectedTag: number) {
  const start = offset;
  if (offset + 2 > limit || bytes[offset++] !== expectedTag) {
    throw new TypeError('Invalid DER tag');
  }
  let length = bytes[offset++];
  if (length >= 128) {
    const octets = length - 128;
    if (octets === 0 || octets > 4 || offset + octets > limit || bytes[offset] === 0) {
      throw new TypeError('Invalid DER length');
    }
    length = 0;
    for (let i = 0; i < octets; i++) length = length * 256 + bytes[offset++];
    if (length < 128) throw new TypeError('Invalid DER length');
  }
  const end = offset + length;
  if (end > limit) throw new TypeError('Truncated DER value');
  return { start, content: offset, end };
}

/** Extracts the leaf public key. Certificate trust is outside signature verification. */
function certificateSpki(der: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  const certificate = readDer(der, 0, der.length, 0x30);
  const tbs = readDer(der, certificate.content, certificate.end, 0x30);
  const signatureAlgorithm = readDer(der, tbs.end, certificate.end, 0x30);
  const signature = readDer(der, signatureAlgorithm.end, certificate.end, 0x03);
  if (certificate.end !== der.length || signature.end !== certificate.end) {
    throw new TypeError('Unexpected certificate data');
  }

  let next = tbs.content;
  if (der[next] === 0xa0) next = readDer(der, next, tbs.end, 0xa0).end;
  // Skip serial number, signature algorithm, issuer, validity and subject.
  for (const tag of [0x02, 0x30, 0x30, 0x30, 0x30]) {
    next = readDer(der, next, tbs.end, tag).end;
  }
  const spki = readDer(der, next, tbs.end, 0x30);
  return der.subarray(spki.start, spki.end);
}

export function readPublicKeyPem(pem: string): Uint8Array<ArrayBuffer> {
  const block =
    /^-----BEGIN (PUBLIC KEY|CERTIFICATE)-----\s+([A-Za-z0-9+/][A-Za-z0-9+/=\s]*)-----END \1-----$/.exec(
      pem.trim(),
    );
  if (!block) throw new TypeError('Expected an SPKI public key or certificate');
  const der = decodeBase64(block[2].replace(/\s/g, ''));
  return block[1] === 'CERTIFICATE' ? certificateSpki(der) : der;
}
