import test from "node:test";
import assert from "node:assert/strict";
import {
  customerNumbers,
  formatBaht,
  lineExtras,
  lineNumbers,
  linesTotals,
  localDay,
  matchesCustomer,
  matchesSalesFilter,
  newestFirst,
  orderNumbers,
  parseAmount,
  salesNumbers,
} from "../app/utils/salesMath.js";

const delivery = { id: "delivery", name: "Delivery", type: "fixed", value: 100, base: "landed" };
const tax = { id: "tax", name: "Tax", type: "percent", value: 10, base: "landed" };
const line = (values) => ({
  id: "l1",
  quantity: 1,
  sellPrice: 1000,
  itemCost: 500,
  typed: {},
  ...values,
});
const order = (values) => ({
  id: "o1",
  customerId: "c1",
  date: "2026-12-10",
  status: "new",
  lines: [line()],
  costs: [],
  deliveryFee: null,
  discount: null,
  payments: [],
  createdAt: "2026-12-10T00:00:00.000Z",
  ...values,
});
const paid = (...amounts) => amounts.map((amount, i) => ({ id: `p${i}`, amount }));

test("a percent is of the item cost, of the cost with fixed extras, or of the sell price", () => {
  const percent = (base) => ({ ...tax, id: base, base });
  const extras = lineExtras(line(), [percent("item"), percent("landed"), percent("sell"), delivery]);
  assert.equal(extras.delivery.value, 100);
  assert.equal(extras.item.value, 50);
  assert.equal(extras.landed.value, 60); // all fixed costs, no percents
  assert.equal(extras.sell.value, 100);
});

test("a typed value replaces the calculated one, zero included", () => {
  const extras = lineExtras(line({ typed: { delivery: 200, tax: 0 } }), [delivery, tax]);
  assert.deepEqual(extras.delivery, { value: 200, calculated: 100, typed: true });
  assert.deepEqual(extras.tax, { value: 0, calculated: 70, typed: true });
});

test("costs lower the profit of a line and the totals row multiplies by quantity", () => {
  const l = line({ quantity: 3 });
  const n = lineNumbers(l, [delivery, tax]);
  assert.equal(n.totalCost, 660);
  assert.equal(n.profit, 340);
  assert.equal(n.lineProfit, 1020);
  assert.deepEqual(linesTotals([l, line()], [delivery, tax]), {
    quantity: 4,
    sales: 4000,
    itemCost: 2000,
    extras: { delivery: 400, tax: 240 },
    totalCost: 2640,
    lineProfit: 1360,
  });
});

test("without an item cost the cost and profit are unknown", () => {
  const l = line({ itemCost: null });
  const n = lineNumbers(l, [delivery, tax, { ...tax, id: "fee", base: "sell" }]);
  assert.equal(n.extras.delivery.value, 100);
  assert.equal(n.extras.tax.value, null);
  assert.equal(n.extras.fee.value, 100);
  assert.equal(n.totalCost, null);
  assert.equal(n.profit, null);
  assert.equal(orderNumbers(order({ lines: [line(), l] })).profit, null);
  assert.equal(lineNumbers(line({ itemCost: 0 }), []).profit, 1000);
});

test("total is lines plus delivery fee minus discount, never below zero", () => {
  assert.equal(orderNumbers(order({ deliveryFee: 50, discount: 200 })).total, 850);
  const free = orderNumbers(order({ deliveryFee: 50, discount: 5000 }));
  assert.equal(free.total, 0);
  assert.equal(free.owed, 0);
  assert.equal(free.discount, 1050);
});

test("extra costs never change what the customer owes", () => {
  const without = orderNumbers(order());
  const withCosts = orderNumbers(order({ costs: [delivery, tax] }));
  for (const key of ["total", "deposit", "balance", "owed"]) {
    assert.equal(withCosts[key], without[key]);
  }
  assert.equal(without.profit, 500);
  assert.equal(withCosts.profit, 340);
});

test("profit takes off the discount and leaves out the delivery fee", () => {
  assert.equal(orderNumbers(order({ deliveryFee: 80, discount: 100 })).profit, 400);
});

test("the deposit is whole baht and both parts add up to the total", () => {
  for (const sellPrice of [1, 999, 1001, 3288, 1234.56]) {
    const n = orderNumbers(order({ lines: [line({ sellPrice })] }));
    assert.ok(Number.isInteger(n.deposit));
    assert.equal(Math.round((n.deposit + n.balance) * 100) / 100, n.total);
  }
  const n = orderNumbers(order({ lines: [line({ sellPrice: 3288 })] }));
  assert.deepEqual([n.deposit, n.balance], [986, 2302]);
});

test("status and owed follow the payments", () => {
  const at = (...amounts) => {
    const n = orderNumbers(order({ payments: paid(...amounts) }));
    return [n.paymentStatus, n.owed, n.overpaid];
  };
  assert.deepEqual(at(), ["unpaid", 1000, 0]);
  assert.deepEqual(at(299), ["part", 701, 0]);
  assert.deepEqual(at(300), ["deposit", 700, 0]);
  assert.deepEqual(at(300, 700), ["paid", 0, 0]);
  assert.deepEqual(at(300, 800), ["paid", 0, 100]);
});

test("the payment buttons start with what is left of each part", () => {
  const at = (...amounts) => {
    const n = orderNumbers(order({ payments: paid(...amounts) }));
    return [n.nextDeposit, n.nextBalance];
  };
  assert.deepEqual(at(), [300, 700]);
  assert.deepEqual(at(100), [200, 700]);
  assert.deepEqual(at(300), [0, 700]);
  assert.deepEqual(at(500), [0, 500]);
  assert.deepEqual(at(1000), [0, 0]);
});

test("a cancelled order owes nothing and shows what to give back", () => {
  const n = orderNumbers(order({ status: "cancelled", payments: paid(300) }));
  assert.equal(n.owed, 0);
  assert.equal(n.refund, 300);
  assert.equal(n.nextBalance, 0);
});

test("the numbers on top", () => {
  const orders = [
    order({ payments: paid(300) }),
    order({ status: "delivered", deliveryFee: 50, discount: 100 }),
    order({ status: "shipped", lines: [line({ itemCost: null })] }),
    order({ date: "2026-11-30" }),
    order({ date: "2025-12-10", status: "delivered", payments: paid(1000) }),
    order({ status: "cancelled", payments: paid(300) }),
  ];
  assert.deepEqual(salesNumbers(orders, "2026-12-31"), {
    owed: 700 + 950 + 1000 + 1000,
    sales: 1000 + 950 + 1000,
    profit: 500 + 400,
    profitOrders: 2,
    missingCost: 1,
    open: 3,
  });
});

test("customer numbers leave out cancelled orders", () => {
  const orders = [
    order({ payments: paid(300) }),
    order({ status: "cancelled" }),
    order({ customerId: "c2" }),
  ];
  assert.deepEqual(customerNumbers(orders, "c1"), {
    orders: 2,
    cancelled: 1,
    spent: 1000,
    owed: 700,
  });
});

test("list order and filters", () => {
  const ids = newestFirst([
    order({ id: "a", date: "2026-12-01" }),
    order({ id: "b", createdAt: "2026-12-10T01:00:00.000Z" }),
    order({ id: "c", createdAt: "2026-12-10T02:00:00.000Z" }),
  ]).map((o) => o.id);
  assert.deepEqual(ids, ["c", "b", "a"]);

  const matches = (filter, values) => matchesSalesFilter(order(values), filter);
  assert.equal(matches("owes"), true);
  assert.equal(matches("owes", { payments: paid(1000) }), false);
  assert.equal(matches("owes", { status: "cancelled" }), false);
  assert.equal(matches("buy"), false);
  assert.equal(matches("buy", { payments: paid(300) }), true);
  assert.equal(matches("buy", { payments: paid(1000) }), true);
  assert.equal(matches("buy", { payments: paid(300), status: "bought" }), false);
  assert.equal(matches("ship", { status: "bought" }), true);
  assert.equal(matches("ship", { status: "shipped" }), false);
});

test("customers are found by name or by phone however it is spaced", () => {
  const customer = { name: "Somchai Test", phone: "081-234 5678" };
  for (const search of ["", "somCHAI", "0812345", "081 234"]) {
    assert.equal(matchesCustomer(customer, search), true, search);
  }
  for (const search of ["099", "Test 081", "-"]) {
    assert.equal(matchesCustomer(customer, search), false, search);
  }
});

test("typed amounts", () => {
  assert.equal(parseAmount("1,500.25"), 1500.25);
  assert.equal(parseAmount("฿ 1500"), 1500);
  assert.equal(parseAmount("๑๒๓"), 123);
  assert.equal(parseAmount(".5"), 0.5);
  assert.equal(parseAmount(" "), null);
  for (const bad of ["abc", "-5", "1,50", "1.2.3", ".", "9999999999"]) {
    assert.equal(parseAmount(bad), undefined, bad);
  }
});

test("shown amounts and the local day", () => {
  assert.equal(formatBaht(1234.5), "1,234.5 ฿");
  assert.equal(formatBaht(-20), "−20 ฿");
  assert.equal(formatBaht(null), "–");
  assert.equal(localDay(new Date(2026, 0, 5, 0, 30)), "2026-01-05");
});
