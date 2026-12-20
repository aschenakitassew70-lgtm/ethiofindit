import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { db, hashToken, initDatabase } from '../src/server/db.ts';
import { motorExchangeDb } from '../src/server/motorExchangeEngine.ts';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  initDatabase();

  const ts = Date.now();
  const sellerEmail = `e2e_motor_seller_${ts}@test.local`;
  const sellerPhone = `+251911${String(ts).slice(-6)}`;
  const createdSessionTokens: string[] = [];
  const createdOrderIds: number[] = [];
  let createdAdminId: number | null = null;
  let createdSellerId: number | null = null;
  let createdProductId: number | null = null;
  let createdProductSlug: string | null = null;

  try {
    console.log('0. Preparing Admin session token and verifying persistent AI workers...');
    let adminRow = db.prepare("SELECT id, email FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1").get() as
      | { id: number; email: string }
      | undefined;
    if (!adminRow) {
      const adminEmail = `e2e_admin_${ts}@test.local`;
      const ins = db
        .prepare(
          `INSERT INTO users (name, email, password_hash, role, phone, city, country)
           VALUES ('E2E Admin', ?, ?, 'admin', '0900094852', 'Addis Ababa', 'Ethiopia')`
        )
        .run(adminEmail, hashToken('ephemeral-only'));
      createdAdminId = Number(ins.lastInsertRowid);
      adminRow = { id: createdAdminId, email: adminEmail };
    }

    const adminRawToken = crypto.randomBytes(24).toString('hex');
    const adminTokenHash = hashToken(adminRawToken);
    db.prepare(
      `INSERT INTO sessions (token_hash, user_id, expires_at)
       VALUES (?, ?, datetime('now', '+1 day'))`
    ).run(adminTokenHash, adminRow.id);
    createdSessionTokens.push(adminTokenHash);

    await sleep(2200);
    const workersRes = await fetch(`${BASE_URL}/api/admin/motor-exchange/workers`, {
      headers: { Authorization: `Bearer ${adminRawToken}` },
    });
    assert.equal(workersRes.status, 200, 'Admin workers endpoint should return 200');
    const workersJson = (await workersRes.json()) as {
      workers: Array<{ worker_key: string; enabled: number; runs_total: number; last_run_at: string | null }>;
    };
    assert.ok(workersJson.workers.length >= 4, 'Persistent AI workers must be registered');
    assert.ok(
      workersJson.workers.some((w) => w.runs_total > 0 || Boolean(w.last_run_at)),
      'At least one persistent background worker must have executed automatically after startup'
    );
    console.log('   OK: Persistent AI workers running:', workersJson.workers.map((w) => `${w.worker_key}(runs=${w.runs_total})`).join(', '));

    console.log('1. Step 1: Register supplier...');
    const regSellerRes = await fetch(`${BASE_URL}/api/sellers/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'E2E Test Moto Supplier',
        businessName: `Merkato E2E Moto Spares ${ts}`,
        phone: sellerPhone,
        email: sellerEmail,
        password: 'StrongPassword123!',
        city: 'Addis Ababa',
        address: 'Merkato Cinema Ras Building #44',
        businessCategory: 'automotive-motorcycle',
        sellerDescription: 'Test genuine Bajaj and TVS motorcycle parts supplier',
      }),
    });
    assert.equal(regSellerRes.status, 201, 'Supplier registration should succeed');
    const regSellerJson = (await regSellerRes.json()) as {
      token: string;
      user: { id: number; email: string; role: string };
    };
    createdSellerId = regSellerJson.user.id;
    const sellerToken = regSellerJson.token;
    createdSessionTokens.push(hashToken(sellerToken));

    console.log('2. Step 2: Admin approves supplier...');
    const approveSellerRes = await fetch(`${BASE_URL}/api/admin/sellers/${createdSellerId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminRawToken}`,
      },
      body: JSON.stringify({
        application_status: 'approved',
        seller_verified: true,
        phone_verified: true,
        admin_notes: 'Verified E2E test supplier',
      }),
    });
    assert.equal(approveSellerRes.status, 200, 'Admin seller approval must succeed');

    console.log('3. Step 3: Approved supplier uploads spare part (stock = 5)...');
    const oemCode = `BJ-CLUTCH-E2E-${ts}`;
    const createProdRes = await fetch(`${BASE_URL}/api/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sellerToken}`,
      },
      body: JSON.stringify({
        title: `Bajaj Boxer BM150 Genuine Clutch Plate Set E2E ${ts}`,
        title_am: `ባጃጅ ቦክሰር BM150 ኦሪጅናል ክላች ፕሌት ${ts}`,
        category_slug: 'automotive-motorcycle',
        subdepartment: 'Spare Parts',
        price_etb: 2400,
        currency: 'ETB',
        stock: 5,
        city_origin: 'Addis Ababa',
        description: 'Genuine OEM 5-plate clutch kit for Bajaj Boxer BM150 and CT125 commuter bikes.',
        description_am: 'ለባጃጅ ቦክሰር BM150 ኦሪጅናል ባለ 5 ፕሌት ክላች ኪት።',
        image_url: `https://images.unsplash.com/photo-1558981806-ec527fa84c39?e2e=${ts}`,
        attributes_json: {
          brand: 'Bajaj Genuine',
          model: 'Boxer BM150',
          oemPartNumber: oemCode,
          compatibleModels: 'Bajaj Boxer BM150, Bajaj CT125, Boxer X150',
          condition: 'Brand New',
          mx_category_slug: 'motorcycle-spare-parts',
        },
      }),
    });
    assert.equal(createProdRes.status, 201, 'Supplier product upload should succeed');
    const createProdJson = (await createProdRes.json()) as {
      product: { id: number; slug: string; approval_status: string; stock: number };
    };
    createdProductId = createProdJson.product.id;
    createdProductSlug = createProdJson.product.slug;
    assert.equal(createProdJson.product.approval_status, 'pending', 'New seller product must start as pending');
    assert.equal(createProdJson.product.stock, 5);

    console.log('4. Step 4: Verify pending product is NOT visible publicly or in sitemap...');
    const publicSearchPendingRes = await fetch(`${BASE_URL}/api/products?q=${encodeURIComponent(oemCode)}`);
    const publicSearchPendingJson = (await publicSearchPendingRes.json()) as { products: unknown[] };
    assert.equal(publicSearchPendingJson.products.length, 0, 'Pending product must NOT appear in /api/products');

    const mxSearchPendingRes = await fetch(`${BASE_URL}/api/motor-exchange/listings?q=${encodeURIComponent(oemCode)}`);
    const mxSearchPendingJson = (await mxSearchPendingRes.json()) as { listings: unknown[] };
    assert.equal(mxSearchPendingJson.listings.length, 0, 'Pending product must NOT appear in /api/motor-exchange/listings');

    const sitemapPendingRes = await fetch(`${BASE_URL}/sitemap.xml`);
    const sitemapPendingXml = await sitemapPendingRes.text();
    assert.ok(!sitemapPendingXml.includes(createdProductSlug), 'Pending product must NOT appear in /sitemap.xml');

    console.log('5. Step 5: Admin approves product...');
    const approveProdRes = await fetch(`${BASE_URL}/api/products/${createdProductId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminRawToken}`,
      },
      body: JSON.stringify({ approval_status: 'approved' }),
    });
    assert.equal(approveProdRes.status, 200, 'Admin product approval must succeed');

    console.log('6. Step 6: Verify approved product in public APIs, SSR JSON-LD pages, and sitemap...');
    const publicSearchRes = await fetch(`${BASE_URL}/api/products?q=${encodeURIComponent(oemCode)}`);
    const publicSearchJson = (await publicSearchRes.json()) as { products: Array<{ id: number; stock: number }> };
    assert.equal(publicSearchJson.products.length, 1, 'Approved product must appear in guest /api/products search');
    assert.equal(publicSearchJson.products[0].stock, 5);

    const mxSearchRes = await fetch(`${BASE_URL}/api/motor-exchange/listings?q=${encodeURIComponent(oemCode)}`);
    const mxSearchJson = (await mxSearchRes.json()) as {
      listings: Array<{ slug: string; linked_product_id: number; stock: number }>;
    };
    assert.ok(mxSearchJson.listings.length >= 1, 'Approved product must sync to /api/motor-exchange/listings');
    const syncedMxListing = mxSearchJson.listings[0];
    assert.equal(syncedMxListing.linked_product_id, createdProductId);
    assert.equal(syncedMxListing.stock, 5);

    const mxSsrRes = await fetch(`${BASE_URL}/motor-exchange/${encodeURIComponent(syncedMxListing.slug)}`);
    assert.equal(mxSsrRes.status, 200, 'Motor Exchange product SSR route must return 200');
    const mxSsrHtml = await mxSsrRes.text();
    assert.ok(mxSsrHtml.includes('"@type":"Product"'), 'Motor Exchange SSR page must embed Product JSON-LD');
    assert.ok(mxSsrHtml.includes('InStock'), 'Motor Exchange SSR page must show InStock availability');

    const prodSsrRes = await fetch(`${BASE_URL}/product/${encodeURIComponent(createdProductSlug)}`);
    assert.equal(prodSsrRes.status, 200, 'Marketplace product SSR route must return 200');
    const prodSsrHtml = await prodSsrRes.text();
    assert.ok(prodSsrHtml.includes('"@type":"Product"'), 'Marketplace SSR page must embed Product JSON-LD');

    const sitemapApprovedRes = await fetch(`${BASE_URL}/sitemap.xml`);
    const sitemapApprovedXml = await sitemapApprovedRes.text();
    assert.ok(sitemapApprovedXml.includes(syncedMxListing.slug), 'Approved motor listing must appear in /sitemap.xml');

    console.log('7. Step 7-8: Guest checkout with Pickup (0 ETB fee) & Telebirr manual ref...');
    const orderIdemKey = `e2e-order-${ts}-1`;
    const orderPayload = {
      buyerName: 'Abebe Bikila Guest',
      buyerPhone: '+251911778899',
      deliveryCity: 'Addis Ababa',
      deliveryAddress: 'Hub Pickup at Bole Medhanialem',
      shippingMethod: 'Addis Ababa Hub Pickup',
      currency: 'ETB',
      paymentMethod: 'telebirr_manual',
      paymentReference: `TB${ts}E2E1`,
      paymentEvidence: 'Telebirr SMS confirmation ref attached by guest',
      idempotencyKey: orderIdemKey,
      items: [{ productId: createdProductId, quantity: 2 }],
    };
    const orderRes = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload),
    });
    assert.equal(orderRes.status, 201, 'Guest checkout must succeed');
    const orderJson = (await orderRes.json()) as {
      order: {
        id: number;
        order_number: string;
        shipping_fee_etb: number;
        payment_status: string;
        seller_orders: Array<{ id: number; fulfillment_status: string }>;
      };
    };
    createdOrderIds.push(orderJson.order.id);
    assert.equal(orderJson.order.shipping_fee_etb, 0, 'Pickup shipping method must charge 0 ETB');
    assert.equal(orderJson.order.payment_status, 'pending_verification', 'Manual Telebirr order must not auto-mark as paid');
    assert.ok(orderJson.order.seller_orders.length === 1, 'Seller fulfillment order must be created');

    console.log('8. Step 8b: Idempotency replay test (same idempotencyKey must not deduct stock twice)...');
    const replayRes = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderPayload),
    });
    assert.equal(replayRes.status, 200, 'Replayed idempotent order must return 200 deduplicated');
    const replayJson = (await replayRes.json()) as { deduplicated?: boolean; order: { id: number } };
    assert.equal(replayJson.deduplicated, true);
    assert.equal(replayJson.order.id, orderJson.order.id);

    console.log('9. Step 9: Assert stock 5 -> 3 in DB + inventory_history logged...');
    const prodAfterOrder = db.prepare('SELECT stock FROM products WHERE id = ?').get(createdProductId) as { stock: number };
    assert.equal(prodAfterOrder.stock, 3, 'Product stock must decrease strictly once from 5 to 3');

    const mxAfterOrder = motorExchangeDb
      .prepare('SELECT stock FROM mx_listings WHERE linked_product_id = ?')
      .get(createdProductId) as { stock: number } | undefined;
    assert.equal(mxAfterOrder?.stock, 3, 'Motor Exchange listing stock must sync to 3');

    const histRes = await fetch(`${BASE_URL}/api/products/${createdProductId}/inventory-history`, {
      headers: { Authorization: `Bearer ${sellerToken}` },
    });
    assert.equal(histRes.status, 200, 'Seller inventory history endpoint must return 200');
    const histJson = (await histRes.json()) as { history: Array<{ delta: number; new_stock: number }> };
    assert.ok(
      histJson.history.some((h) => h.delta === -2 && h.new_stock === 3),
      'Inventory history must log the -2 deduction to stock=3'
    );

    console.log('10. Step 10: Seller advances fulfillment accepted -> shipped -> delivered...');
    const sellerOrderId = orderJson.order.seller_orders[0].id;
    for (const st of ['accepted', 'shipped', 'delivered']) {
      const fRes = await fetch(`${BASE_URL}/api/seller-orders/${sellerOrderId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sellerToken}`,
        },
        body: JSON.stringify({ fulfillment_status: st, tracking_note: `E2E stage ${st}` }),
      });
      assert.equal(fRes.status, 200, `Fulfillment update to ${st} must succeed`);
    }

    console.log('11. Step 11 (Negative test): Reject marking manual payment paid without evidence...');
    const badOrderRes = await fetch(`${BASE_URL}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerName: 'Negative Evidence Buyer',
        buyerPhone: '+251911009988',
        deliveryCity: 'Addis Ababa',
        deliveryAddress: 'Showroom Direct Pickup',
        shippingMethod: 'Showroom Direct Pickup',
        currency: 'ETB',
        paymentMethod: 'telebirr_manual',
        paymentReference: `TB${ts}BAD1`,
        idempotencyKey: `e2e-order-neg-${ts}`,
        items: [{ productId: createdProductId, quantity: 1 }],
      }),
    });
    assert.equal(badOrderRes.status, 201);
    const badOrderJson = (await badOrderRes.json()) as { order: { id: number } };
    createdOrderIds.push(badOrderJson.order.id);

    const rejectPaidRes = await fetch(`${BASE_URL}/api/orders/${badOrderJson.order.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminRawToken}`,
      },
      body: JSON.stringify({ payment_status: 'paid', verification_note: '' }),
    });
    assert.equal(rejectPaidRes.status, 400, 'Marking manual payment paid without verification note MUST fail with 400');

    console.log('12. Step 12: Admin verifies payment WITH evidence -> paid + commission + revenue ledger...');
    const verifyPaidRes = await fetch(`${BASE_URL}/api/orders/${orderJson.order.id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminRawToken}`,
      },
      body: JSON.stringify({
        order_status: 'delivered',
        payment_status: 'paid',
        verification_note: 'Verified Telebirr SMS receipt E2E #8899',
      }),
    });
    assert.equal(verifyPaidRes.status, 200, 'Marking paid with evidence must succeed');

    const commRow = db
      .prepare('SELECT status, commission_amount_etb FROM commissions WHERE seller_order_id = ?')
      .get(sellerOrderId) as { status: string; commission_amount_etb: number } | undefined;
    assert.equal(commRow?.status, 'earned', 'Commission status must be earned after paid delivery');
    assert.ok(Number(commRow?.commission_amount_etb || 0) > 0, 'Commission amount must be > 0');

    const soRow = db
      .prepare('SELECT seller_order_number FROM seller_orders WHERE id = ?')
      .get(sellerOrderId) as { seller_order_number: string };
    const revRow = db
      .prepare('SELECT id, amount_etb FROM revenue_ledger WHERE reference_id = ?')
      .get(soRow.seller_order_number) as { id: number; amount_etb: number } | undefined;
    assert.ok(revRow && revRow.amount_etb > 0, 'Revenue ledger entry must be created upon verified paid delivery');

    console.log('13. Concurrency oversell test: Reset stock to 2, fire 5 parallel orders of qty=1...');
    const resetStockRes = await fetch(`${BASE_URL}/api/products/${createdProductId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sellerToken}`,
      },
      body: JSON.stringify({ stock: 2 }),
    });
    assert.equal(resetStockRes.status, 200, 'Resetting stock to 2 must succeed');

    const parallelResults = await Promise.all(
      Array.from({ length: 5 }, (_, idx) =>
        fetch(`${BASE_URL}/api/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            buyerName: `Race Buyer ${idx}`,
            buyerPhone: `+25191155000${idx}`,
            deliveryCity: 'Addis Ababa',
            deliveryAddress: `Bole Race St ${idx}`,
            shippingMethod: 'Addis Ababa Hub Pickup',
            currency: 'ETB',
            paymentMethod: 'cod',
            idempotencyKey: `e2e-race-${ts}-${idx}`,
            items: [{ productId: createdProductId, quantity: 1 }],
          }),
        }).then(async (r) => ({ status: r.status, body: (await r.json()) as { order?: { id: number }; error?: string } }))
      )
    );

    const successes = parallelResults.filter((r) => r.status === 201);
    const failures = parallelResults.filter((r) => r.status === 400);
    for (const s of successes) {
      if (s.body.order?.id) createdOrderIds.push(s.body.order.id);
    }
    assert.equal(successes.length, 2, `Expected strictly 2 succeeded orders for stock=2, got ${successes.length}`);
    assert.equal(failures.length, 3, `Expected strictly 3 rejected oversell attempts, got ${failures.length}`);

    const finalProdStock = db.prepare('SELECT stock FROM products WHERE id = ?').get(createdProductId) as { stock: number };
    assert.equal(finalProdStock.stock, 0, 'Final stock after 2 concurrent purchases from stock=2 must be 0');

    console.log('14. Guest tracking, homepage, Motor Exchange route, and CSS/JS HTTP 200 check...');
    const trackRes = await fetch(
      `${BASE_URL}/api/motor-exchange/orders/track?orderNumber=${encodeURIComponent(orderJson.order.order_number)}&phone=${encodeURIComponent('+251911778899')}`
    );
    assert.equal(trackRes.status, 200, 'Guest order tracking endpoint must succeed');
    const trackJson = (await trackRes.json()) as { order: { order_number: string } };
    assert.equal(trackJson.order?.order_number, orderJson.order.order_number);

    const homeRes = await fetch(`${BASE_URL}/`);
    assert.equal(homeRes.status, 200, 'Homepage HTML must return 200');
    const homeHtml = await homeRes.text();
    assert.ok(homeHtml.includes('<div id="root">'), 'Homepage must render React root mount');

    const mxCatRes = await fetch(`${BASE_URL}/motor-exchange/category/motorcycle-spare-parts`);
    assert.equal(mxCatRes.status, 200, 'Motor Exchange category SSR page must return 200');

    // Check extracted JS/CSS asset URLs if built index.html is served
    const assetMatches = Array.from(homeHtml.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)).map((m) => m[1]);
    for (const assetPath of assetMatches) {
      const aRes = await fetch(`${BASE_URL}${assetPath}`);
      assert.equal(aRes.status, 200, `Asset ${assetPath} must return HTTP 200`);
    }

    console.log('ALL LIVE E2E, CONCURRENCY, IDEMPOTENCY, SEO, AND PERSISTENCE TESTS PASSED!');
  } finally {
    console.log('Cleaning up synthetic E2E test records...');
    try {
      for (const oid of createdOrderIds) {
        const sellerOrders = db
          .prepare('SELECT id, seller_order_number FROM seller_orders WHERE master_order_id = ?')
          .all(oid) as Array<{ id: number; seller_order_number: string }>;
        for (const so of sellerOrders) {
          db.prepare('DELETE FROM revenue_ledger WHERE reference_id LIKE ?').run(`${so.seller_order_number}%`);
          db.prepare('DELETE FROM commissions WHERE seller_order_id = ?').run(so.id);
          db.prepare('DELETE FROM escrow_holds WHERE seller_order_id = ?').run(so.id);
        }
        db.prepare('DELETE FROM seller_orders WHERE master_order_id = ?').run(oid);
        db.prepare('DELETE FROM order_items WHERE order_id = ?').run(oid);
        db.prepare('DELETE FROM payments WHERE order_id = ?').run(oid);
        db.prepare('DELETE FROM deliveries WHERE order_id = ?').run(oid);
        db.prepare('DELETE FROM orders WHERE id = ?').run(oid);
      }
      if (createdProductId) {
        motorExchangeDb.prepare('DELETE FROM mx_listings WHERE linked_product_id = ?').run(createdProductId);
        db.prepare('DELETE FROM inventory_history WHERE product_id = ?').run(createdProductId);
        db.prepare('DELETE FROM product_images WHERE product_id = ?').run(createdProductId);
        db.prepare('DELETE FROM price_history WHERE product_id = ?').run(createdProductId);
        db.prepare('DELETE FROM buyer_alerts WHERE product_id = ?').run(createdProductId);
        db.prepare('DELETE FROM audit_logs WHERE target_type = ? AND target_id = ?').run('product', createdProductId);
        db.prepare('DELETE FROM products WHERE id = ?').run(createdProductId);
      }
      if (createdSellerId) {
        db.prepare('DELETE FROM wallet_transactions WHERE seller_id = ?').run(createdSellerId);
        db.prepare('DELETE FROM seller_wallets WHERE seller_id = ?').run(createdSellerId);
        db.prepare('DELETE FROM notifications WHERE user_id = ?').run(createdSellerId);
        db.prepare('DELETE FROM seller_profiles WHERE user_id = ?').run(createdSellerId);
        db.prepare('DELETE FROM audit_logs WHERE target_type = ? AND target_id = ?').run('seller', createdSellerId);
        db.prepare('DELETE FROM users WHERE id = ?').run(createdSellerId);
      }
      for (const tokHash of createdSessionTokens) {
        db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokHash);
      }
      if (createdAdminId) {
        db.prepare('DELETE FROM users WHERE id = ?').run(createdAdminId);
      }
    } catch (cleanupErr) {
      console.error('Cleanup warning:', cleanupErr);
    }
    console.log('Cleanup completed cleanly.');
  }
}

main().catch((err) => {
  console.error('E2E Verification Failed:', err);
  process.exit(1);
});
