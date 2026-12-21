import { idb } from './idb'

const DEVICE_KEY = 'device-key'

export function offlineSupported() {
  return typeof indexedDB !== 'undefined' && typeof crypto !== 'undefined' && Boolean(crypto.subtle)
}

export function toBase64(bytes: Uint8Array) {
  let text = ''
  for (const b of bytes) text += String.fromCharCode(b)
  return btoa(text)
}

export function fromBase64(text: string) {
  const raw = atob(text)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i)
  return bytes
}

let keyPromise: Promise<CryptoKey> | null = null

function deviceKey(): Promise<CryptoKey> {
  if (!keyPromise) {
    keyPromise = (async () => {
      const existing = await idb.get<CryptoKey>('vault', DEVICE_KEY)
      if (existing) return existing
      const created = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
      await idb.put('vault', DEVICE_KEY, created)
      return created
    })().catch((error) => {
      keyPromise = null
      throw error
    })
  }
  return keyPromise
}

export interface Sealed {
  iv: string
  data: string
}

export async function seal(value: unknown): Promise<Sealed> {
  const key = await deviceKey()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plain = new TextEncoder().encode(JSON.stringify(value))
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain)
  return { iv: toBase64(iv), data: toBase64(new Uint8Array(cipher)) }
}

export async function unseal<T>(sealed: Sealed): Promise<T> {
  const key = await deviceKey()
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(sealed.iv) }, key, fromBase64(sealed.data))
  return JSON.parse(new TextDecoder().decode(plain)) as T
}

export function randomSalt() {
  return toBase64(crypto.getRandomValues(new Uint8Array(16)))
}

export async function derive(password: string, salt: string, iterations: number) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(salt), iterations }, material, 256)
  return toBase64(new Uint8Array(bits))
}

export function sameText(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
