import { MongoMemoryReplSet } from 'mongodb-memory-server';
import path from 'node:path';
import fs from 'node:fs';

// Use a project-local temp dir (the system temp drive may be full).
const tmpDir = path.join(process.cwd(), '.tmp');
if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
process.env.TEMP = tmpDir;
process.env.TMP = tmpDir;

// Boot an in-memory MongoDB (replica set, so transactions work), point the
// server at it, then exercise the API end-to-end.
async function main() {
  const mongod = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = mongod.getUri();
  process.env.JWT_SECRET = 'smoke-test-secret';
  process.env.PORT = '4999';
  process.env.NODE_ENV = 'test';

  await import('./index.js');

  const base = 'http://127.0.0.1:4999';
  const results: { name: string; ok: boolean; detail?: string }[] = [];
  const check = (name: string, ok: boolean, detail?: string) => {
    results.push({ name, ok, detail });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  };

  // Wait for the server to be ready.
  let ready = false;
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) { ready = true; break; }
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  check('server health', ready);
  if (!ready) throw new Error('server did not start');

  const json = async (r: Response) => {
    const text = await r.text();
    try { return JSON.parse(text); } catch { return text; }
  };

  // Signup (provisions business + restaurant + owner + starter menu)
  const email = `owner-${Date.now()}@kai.test`;
  const signupRes = await fetch(`${base}/api/auth/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Smoke Owner', businessName: 'Smoke Cafe', email, password: 'Password123', plan: 'professional',
    }),
  });
  const signup = await json(signupRes);
  check('signup', signupRes.status === 201 && !!signup.token, `status ${signupRes.status}`);
  const token = signup.token as string;
  const auth = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };

  // /me returns the provisioned restaurant
  const meRes = await fetch(`${base}/api/auth/me`, { headers: auth });
  const me = await json(meRes);
  check('auth/me has restaurant', meRes.ok && me.restaurants?.length === 1);
  const restaurantId = me.restaurants?.[0]?.restaurant?.id;
  const rid = { ...auth, 'x-restaurant-id': restaurantId };

  // Starter menu was provisioned
  const catsRes = await fetch(`${base}/api/categories`, { headers: rid });
  const cats = await json(catsRes);
  check('starter categories provisioned', catsRes.ok && cats.length >= 4, `${cats.length} categories`);

  // Create a category
  const catRes = await fetch(`${base}/api/categories`, {
    method: 'POST', headers: rid, body: JSON.stringify({ name: 'Specials', sortOrder: 9 }),
  });
  const cat = await json(catRes);
  check('create category', catRes.status === 201 && !!cat.id);

  // Create a product
  const prodRes = await fetch(`${base}/api/products`, {
    method: 'POST', headers: rid,
    body: JSON.stringify({ name: 'Test Burger', price: 18.5, categoryId: cat.id }),
  });
  const prod = await json(prodRes);
  check('create product', prodRes.status === 201 && !!prod.id);

  // Create an order (POS, paid)
  const orderRes = await fetch(`${base}/api/orders`, {
    method: 'POST', headers: rid,
    body: JSON.stringify({ items: [{ productId: prod.id, quantity: 2 }], method: 'cash', orderType: 'takeaway' }),
  });
  const order = await json(orderRes);
  check('create order', orderRes.status === 201 && order.orderNumber >= 1, `order #${order.orderNumber}`);
  check('order total correct', order.total === 37, `total ${order.total}`);

  // Dashboard reflects the sale
  const dashRes = await fetch(`${base}/api/dashboard`, { headers: rid });
  const dash = await json(dashRes);
  check('dashboard todaySales', dashRes.ok && dash.todaySales === 37, `todaySales ${dash.todaySales}`);

  // Kitchen board lists the open order
  const kitchenRes = await fetch(`${base}/api/kitchen`, { headers: rid });
  const kitchen = await json(kitchenRes);
  check('kitchen lists order', kitchenRes.ok && kitchen.some((o: { id: string }) => o.id === order.id));

  // Login with same credentials
  const loginRes = await fetch(`${base}/api/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'Password123' }),
  });
  const login = await json(loginRes);
  check('login', loginRes.ok && !!login.token);

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  await mongod.stop();
  process.exit(failed.length === 0 ? 0 : 1);
}

main().catch(async (err) => {
  console.error('SMOKE ERROR', err);
  process.exit(1);
});