const PREFIX = 'enc:v1:'

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

async function getKey(): Promise<CryptoKey> {
  const secret =
    (import.meta.env.VITE_PHONE_ENCRYPTION_KEY as string | undefined) ||
    'ems-dev-phone-secret-key'
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(secret)
  )
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ])
}

export function isEncryptedPhone(value: string): boolean {
  return value.startsWith(PREFIX)
}

export async function encryptPhone(phone: string): Promise<string> {
  const trimmed = phone.trim()
  if (!trimmed || isEncryptedPhone(trimmed)) return trimmed

  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await getKey()
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(trimmed)
  )

  return `${PREFIX}${toBase64(iv)}.${toBase64(new Uint8Array(cipherBuffer))}`
}

export async function decryptPhone(value: string): Promise<string> {
  if (!isEncryptedPhone(value)) return value

  const payload = value.slice(PREFIX.length)
  const [ivB64, dataB64] = payload.split('.')
  if (!ivB64 || !dataB64) return value

  try {
    const key = await getKey()
    const plainBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(ivB64) },
      key,
      fromBase64(dataB64)
    )
    return new TextDecoder().decode(plainBuffer)
  } catch {
    return value
  }
}
