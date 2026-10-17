/**
 * Offline cryptographic helper using native Web Crypto API
 * Zero dependencies, high performance, tamper-proof hashing
 */
export async function hashPin(pin) {
  if (!pin) return '';
  const encoder = new TextEncoder();
  const data = encoder.encode(String(pin).trim() + '_surveypulse_salt_v1');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyPin(enteredPin, hashedPin) {
  if (!enteredPin || !hashedPin) return false;
  const hash = await hashPin(enteredPin);
  return hash === hashedPin;
}
