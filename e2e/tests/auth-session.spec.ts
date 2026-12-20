import { expect, test, type APIResponse } from '@playwright/test';

const root = '/api/v1/auth';
const credentials = {
  email: 'fresher.java@novatech.com',
  password: process.env.SEED_DEMO_PASSWORD ?? 'Password123!',
};

async function readTokens(response: APIResponse) {
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect('refreshToken' in body).toBe(false);
  const cookie = response.headers()['set-cookie'] ?? '';
  for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api/v1/auth']) {
    expect(cookie.includes(attribute)).toBe(true);
  }
  return {
    session: body.session,
    authorization: 'Bearer ' + body.accessToken,
    cookie: cookie.split(';')[0],
  };
}

test('Refresh rotates once, keeps the 8-hour deadline and isolates browser sessions', async ({
  request,
}) => {
  const login = async () => readTokens(await request.post(root + '/login', { data: credentials }));
  const first = await login();
  const second = await login();
  const headers = { 'X-LMS-Session': first.session.id, Cookie: first.cookie };
  const getMe = (authorization: string) =>
    request.get(root + '/me', { headers: { authorization } });
  const logout = (authorization: string) =>
    request.post(root + '/logout', { headers: { authorization } });
  try {
    const { exp, iat } = JSON.parse(
      Buffer.from(first.authorization.split('.')[1], 'base64url').toString(),
    );
    expect(exp - iat).toBe(45 * 60);
    expect(Math.abs(first.session.expiresAt - iat * 1000 - 8 * 3600_000)).toBeLessThan(2000);
    expect(first.session).not.toHaveProperty('idleExpiresAt');
    expect(
      (await request.post(root + '/activity', { headers: { authorization: first.authorization } }))
        .status(),
    ).toBe(404);
    const responses = await Promise.all(
      [1, 2].map(() => request.post(root + '/refresh', { headers })),
    );
    expect(responses.map((r) => r.status()).sort()).toEqual([200, 401]);
    const next = await readTokens(responses.find((r) => r.ok())!);
    expect(next.cookie !== first.cookie).toBe(true);
    expect(next.session).toEqual(first.session);
    expect((await request.post(root + '/refresh', { headers })).status()).toBe(401);
    expect((await getMe(next.authorization)).status()).toBe(200);
    const other = { headers: { authorization: second.authorization } };
    expect((await request.get(root + '/sessions', other)).status()).toBe(404);
    expect((await request.delete(root + '/sessions/' + first.session.id, other)).status()).toBe(404);
    expect((await getMe(next.authorization)).status()).toBe(200);
    expect((await logout(next.authorization)).status()).toBe(200);
    expect((await getMe(first.authorization)).status()).toBe(401);
    expect((await getMe(next.authorization)).status()).toBe(401);
    expect((await getMe(second.authorization)).status()).toBe(200);
  } finally {
    await logout(first.authorization);
    await logout(second.authorization);
  }
});
