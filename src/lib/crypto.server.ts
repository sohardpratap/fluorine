// AES-GCM encryption for stored provider keys, keyed by the APP_ENCRYPTION_KEY secret.
async function getKey(): Promise<CryptoKey> {
  const secret = process.env["APP_ENCRYPTION_KEY"];
  if (!secret) throw new Error("APP_ENCRYPTION_KEY is not configured");
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt", "decrypt"]);
}
const toB64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function encrypt(plain: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await getKey(), new TextEncoder().encode(plain));
  return { ciphertext: toB64(data), iv: toB64(iv) };
}
export async function decrypt(ciphertext: string, iv: string) {
  const data = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, await getKey(), fromB64(ciphertext));
  return new TextDecoder().decode(data);
}
