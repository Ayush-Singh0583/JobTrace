import { after, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { render, mockStorage, startVite } from '../componentTest.js'

const vite = await startVite()
after(() => vite.close())
beforeEach(mockStorage)
const auth = await vite.ssrLoadModule('/src/api/auth.js')
const { AuthProvider, useAuth } = await vite.ssrLoadModule('/src/context/AuthContext.jsx')
const { AdminAuthProvider, useAdminAuth } = await vite.ssrLoadModule('/src/context/AdminAuthContext.jsx')
const tokens = await vite.ssrLoadModule('/src/utils/token.js')

test('each password change replaces only the matching token before the next request', async (t) => {
  tokens.saveToken('old-student')
  tokens.saveAdminToken('old-admin')
  let student, admin
  function ReadLogins() {
    student = useAuth()
    admin = useAdminAuth()
    return null
  }
  render(AuthProvider, { children: createElement(AdminAuthProvider, null, createElement(ReadLogins)) })

  const calls = []
  const passwords = { currentPassword: 'old-password', newPassword: 'new-password' }
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const path = new URL(url).pathname
    calls.push([path, options.headers.Authorization, JSON.parse(options.body)])
    return Response.json({ token: path.startsWith('/api/admin/') ? 'new-admin' : 'new-student' })
  })

  await student.changePassword(passwords)
  assert.equal(tokens.getToken(), 'new-student')
  assert.equal(tokens.getAdminToken(), 'old-admin')
  await admin.changePassword(passwords)
  await auth.renewBackupCodes('/auth', 'new-password')
  await auth.renewBackupCodes('/admin/auth', 'new-password')
  assert.deepEqual(calls, [
    ['/api/auth/change-password', 'Bearer old-student', passwords],
    ['/api/admin/auth/change-password', 'Bearer old-admin', passwords],
    ['/api/auth/otp/backup-codes', 'Bearer new-student', { password: 'new-password' }],
    ['/api/admin/auth/otp/backup-codes', 'Bearer new-admin', { password: 'new-password' }],
  ])
})

test('account errors keep field details and rate-limit messages', async (t) => {
  const details = { email: 'An account with this email already exists' }
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ error: { message: details.email, details } }, { status: 409 }),
  )
  await assert.rejects(auth.changeEmail({ email: ' other@example.com ', password: 'pw' }), { status: 409, details })
  const [url, options] = request.mock.calls[0].arguments
  assert.equal(new URL(url).pathname, '/api/auth/email')
  assert.equal(options.method, 'PUT')
  assert.deepEqual(JSON.parse(options.body), { email: 'other@example.com', password: 'pw' })

  request.mock.mockImplementation(async () =>
    Response.json({ error: { message: 'Wait before trying again', details: null } }, { status: 429 }),
  )
  await assert.rejects(auth.deleteAccount({ password: 'pw' }), { status: 429, message: 'Wait before trying again' })
})
