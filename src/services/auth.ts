import { accounts } from './repository'
const bytes = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('')
async function hash(value: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(value), 'PBKDF2', false, ['deriveBits'])
  const result = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256)
  return Array.from(new Uint8Array(result), b => b.toString(16).padStart(2, '0')).join('')
}
const recoveryCode = () => `PAPER-${bytes(16).toUpperCase().match(/.{1,4}/g)!.join('-')}`
export async function registerAccount(username: string, password: string) {
  username = username.trim().toLowerCase()
  if (!/^[a-z0-9_\-\u4e00-\u9fff]{2,24}$/i.test(username)) throw new Error('账号名为 2–24 位中文、字母、数字、下划线或短横线')
  if (!password) throw new Error('请输入密码')
  if (await accounts.get(username)) throw new Error('该账号名已被使用，请更换一个')
  const salt = bytes(16), code = recoveryCode()
  await accounts.save({ username, salt, passwordHash: await hash(password, salt), recoveryHash: await hash(code, salt) })
  return { username, code }
}
export async function loginAccount(username: string, password: string) {
  const account = await accounts.get(username.trim())
  if (!account || account.passwordHash !== await hash(password, account.salt)) throw new Error('账号名或密码不正确')
  return account.username
}
export async function verifyRecovery(username: string, code: string) {
  const account = await accounts.get(username.trim())
  if (!account || account.recoveryHash !== await hash(code.trim().toUpperCase(), account.salt)) throw new Error('账号名或恢复码不正确')
  return account.username
}
export async function resetAccount(username: string, oldCode: string, password: string) {
  await verifyRecovery(username, oldCode)
  const account = (await accounts.get(username))!, code = recoveryCode()
  await accounts.save({ ...account, passwordHash: await hash(password, account.salt), recoveryHash: await hash(code, account.salt) })
  return code
}
