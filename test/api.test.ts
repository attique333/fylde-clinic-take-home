import { beforeEach, describe, expect, it } from "vitest";
import { app, WEBHOOK_SECRET } from "../src/app";
import { db, resetDb } from "../src/db";

beforeEach(() => resetDb());

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

describe("API", () => {
  it("lists products", async () => {
    const res = await app.request("/products");
    expect(res.status).toBe(200);
    const json = (await res.json()) as { data: unknown[] };
    expect(json.data.length).toBe(4);
  });

  it("refuses to place an order without a user", async () => {
    const res = await post("/orders", { lines: [{ productId: 1, quantity: 1 }] });
    expect(res.status).toBe(401);
  });

  it("places an order at the standard price for a first-time customer", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(201);
    const json = (await res.json()) as { data: { total: string; status: string } };
    expect(json.data.status).toBe("pending");
    expect(json.data.total).toBe("153.99");
  });

  it("rejects an unknown product", async () => {
    const res = await post(
      "/orders",
      { lines: [{ productId: 999, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );
    expect(res.status).toBe(400);
  });


  it("does not allow a customer to view another customer's order", async () => {
    const createRes = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );

    const created = await createRes.json() as {
      data: { id: number };
    };

    const res = await app.request(`/orders/${created.data.id}`, {
      headers: { "x-user-id": "u_bob" },
    });

    expect(res.status).toBe(404);
  });

  it.each([0, -1, 1.5])(
    "rejects invalid quantity %s",
    async (quantity) => {
      const res = await post(
        "/orders",
        { lines: [{ productId: 1, quantity }] },
        { "x-user-id": "u_alice" },
      );

      expect(res.status).toBe(400);
    },
  );

  it("rejects a decimal webhook order ID", async () => {
    const res = await post(
      "/webhooks/payment",
      { orderId: 1.5, paymentId: "pay_123", status: "paid" },
      { "x-webhook-secret": WEBHOOK_SECRET },
    );

    expect(res.status).toBe(400);
  });

  it("awards referral credit only once for duplicate paid webhooks", async () => {
    const createRes = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_bob" },
    );

    const created = await createRes.json() as {
      data: { id: number };
    };

    const webhook = {
      orderId: created.data.id,
      paymentId: "pay_123",
      status: "paid",
    };

    await post("/webhooks/payment", webhook, {
      "x-webhook-secret": WEBHOOK_SECRET,
    });

    await post("/webhooks/payment", webhook, {
      "x-webhook-secret": WEBHOOK_SECRET,
    });

    const alice = db.users.find((u) => u.id === "u_alice");
    expect(alice?.credit).toBe("5.00");
  });

  it("does not change a paid order to failed", async () => {
    const createRes = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );

    const created = await createRes.json() as {
      data: { id: number };
    };

    const webhookHeaders = {
      "x-webhook-secret": WEBHOOK_SECRET,
    };

    await post(
      "/webhooks/payment",
      {
        orderId: created.data.id,
        paymentId: "pay_123",
        status: "paid",
      },
      webhookHeaders,
    );

    await post(
      "/webhooks/payment",
      {
        orderId: created.data.id,
        paymentId: "pay_123",
        status: "failed",
      },
      webhookHeaders,
    );

    const order = db.orders.find((o) => o.id === created.data.id);
    expect(order?.status).toBe("paid");
  });

  it("does not award referral credit for a customer's second order", async () => {
    const headers = { "x-user-id": "u_bob" };

    // Create the first order.
    await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      headers,
    );

    // Create the second order.
    const secondRes = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      headers,
    );

    const second = await secondRes.json() as {
      data: { id: number };
    };

    await post(
      "/webhooks/payment",
      {
        orderId: second.data.id,
        paymentId: "pay_456",
        status: "paid",
      },
      { "x-webhook-secret": WEBHOOK_SECRET },
    );

    const alice = db.users.find((u) => u.id === "u_alice");
    expect(alice?.credit).toBe("0.00");
  });

  it("does not change a dispatched order to failed", async () => {
    const createRes = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );

    const created = await createRes.json() as {
      data: { id: number };
    };

    const order = db.orders.find((o) => o.id === created.data.id)!;
    order.status = "dispatched";

    await post(
      "/webhooks/payment",
      {
        orderId: created.data.id,
        paymentId: "pay_123",
        status: "failed",
      },
      { "x-webhook-secret": WEBHOOK_SECRET },
    );

    expect(order.status).toBe("dispatched");
  });

  it("does not change a dispatched order back to paid", async () => {
    const createRes = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );

    const created = await createRes.json() as {
      data: { id: number };
    };

    const order = db.orders.find((o) => o.id === created.data.id)!;
    order.status = "dispatched";

    await post(
      "/webhooks/payment",
      {
        orderId: created.data.id,
        paymentId: "pay_123",
        status: "paid",
      },
      { "x-webhook-secret": WEBHOOK_SECRET },
    );

    expect(order.status).toBe("dispatched");
  });

  it("does not award referral credit again after an order is dispatched", async () => {
    const createRes = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_bob" },
    );

    const created = await createRes.json() as {
      data: { id: number };
    };

    const webhook = {
      orderId: created.data.id,
      paymentId: "pay_123",
      status: "paid",
    };

    const headers = { "x-webhook-secret": WEBHOOK_SECRET };

    await post("/webhooks/payment", webhook, headers);

    const order = db.orders.find((o) => o.id === created.data.id)!;
    order.status = "dispatched";

    await post("/webhooks/payment", webhook, headers);

    const alice = db.users.find((u) => u.id === "u_alice");
    expect(alice?.credit).toBe("5.00");
  });

  it("does not change a failed order to paid", async () => {
    const createRes = await post(
      "/orders",
      { lines: [{ productId: 1, quantity: 1 }] },
      { "x-user-id": "u_alice" },
    );

    const created = await createRes.json() as {
      data: { id: number };
    };

    const headers = { "x-webhook-secret": WEBHOOK_SECRET };

    await post(
      "/webhooks/payment",
      {
        orderId: created.data.id,
        paymentId: "pay_123",
        status: "failed",
      },
      headers,
    );

    await post(
      "/webhooks/payment",
      {
        orderId: created.data.id,
        paymentId: "pay_123",
        status: "paid",
      },
      headers,
    );

    const order = db.orders.find((o) => o.id === created.data.id);
    expect(order?.status).toBe("failed");
  });

  it("rejects an incorrect webhook secret", async () => {
    const res = await post(
      "/webhooks/payment",
      { orderId: 1, paymentId: "pay_123", status: "paid" },
      { "x-webhook-secret": "wrong-secret" },
    );

    expect(res.status).toBe(401);
  });
});
