import test from "node:test";
import assert from "node:assert/strict";
import {
  SalesDataError,
  addCost,
  addCustomer,
  addOrder,
  addPayment,
  addProductLine,
  emptyDraft,
  emptySales,
  exportReminder,
  makeBackup,
  orderForm,
  orderFormProblem,
  productColumns,
  quantityOf,
  readBackup,
  readDraft,
  readSales,
  refreshOrderCosts,
  removeCost,
  removeCustomer,
  removeOrder,
  removePayment,
  resetColumns,
  setColumnShown,
  setOrderStatus,
  updateCost,
  updateCustomer,
  updateOrder,
} from "../app/utils/salesData.js";
import { orderNumbers } from "../app/utils/salesMath.js";

const NOW = "2026-12-31T03:00:00.000Z";
const ring = {
  id: "R1",
  name: "Test ring",
  primaryImage: "https://example.com/r.jpg",
  link: "https://example.com/r",
  price_normalised: 1000,
  sizes: [{ value: "52", available: true }],
};
const charm = { id: "C1", name: "Test charm", price_normalised: 500.4 };

const withOrder = () => {
  const data = addCustomer(emptySales(), "c1", {
    name: " Somchai Test ",
    phone: "0810000000",
    address: "1 Test Road",
  });
  const draft = { ...emptyDraft(), customerId: "c1", address: "1 Test Road" };
  addProductLine(draft.lines, ring);
  addProductLine(draft.lines, charm);
  return addOrder(data, "o1", draft, NOW, "2026-12-31");
};
const reload = (data) => readSales(JSON.stringify(data));
const code = (run) => {
  try {
    run();
  } catch (e) {
    assert.ok(e instanceof SalesDataError, String(e));
    return e.code + (e.at ? ` ${e.at}` : "");
  }
  return "";
};

test("nothing stored starts with two extra costs at 0", () => {
  const data = readSales(null);
  assert.deepEqual(data.orders, []);
  assert.deepEqual(
    data.costs.map((c) => [c.name, c.type, c.value, c.base]),
    [
      ["Delivery per item", "fixed", 0, "landed"],
      ["Tax", "percent", 0, "landed"],
    ],
  );
});

test("a customer and an order are read back unchanged", () => {
  const data = withOrder();
  assert.deepEqual(reload(data), data);
  assert.equal(data.customers[0].name, "Somchai Test");
  const [order] = data.orders;
  assert.equal(order.date, "2026-12-31");
  assert.equal(order.status, "new");
  assert.deepEqual(order.lines[0].product, {
    id: "R1",
    name: "Test ring",
    image: "https://example.com/r.jpg",
    link: "https://example.com/r",
    price: 1000,
  });
  assert.equal(order.lines[1].sellPrice, 500);
});

test("text that is not good data is refused, not repaired", () => {
  assert.equal(code(() => readSales("")), "json");
  assert.equal(code(() => readSales("{oops")), "json");
  assert.equal(code(() => readSales("null")), "broken data");
  assert.equal(code(() => readSales('{"version":2}')), "newer");

  const after = (change) => {
    const data = withOrder();
    change(data);
    return code(() => reload(data));
  };
  assert.equal(after((d) => delete d.orders), "broken orders");
  assert.equal(after((d) => (d.customers[0].name = " ")), "broken customers[0].name");
  assert.equal(after((d) => (d.customers[0].phone = 81)), "broken customers[0].phone");
  assert.equal(after((d) => d.customers.push({ ...d.customers[0] })), "broken customers[1].id");
  assert.equal(after((d) => (d.orders[0].customerId = "x")), "broken orders[0].customerId");
  assert.equal(after((d) => (d.orders[0].date = "2026-02-30")), "broken orders[0].date");
  assert.equal(after((d) => (d.orders[0].status = "lost")), "broken orders[0].status");
  assert.equal(after((d) => (d.orders[0].lines = [])), "broken orders[0].lines");
  assert.equal(
    after((d) => (d.orders[0].lines[1].sellPrice = "500")),
    "broken orders[0].lines[1].sellPrice",
  );
  assert.equal(
    after((d) => (d.orders[0].lines[0].typed = { tax: -1 })),
    "broken orders[0].lines[0].typed.tax",
  );
  assert.equal(after((d) => (d.costs[0].type = "other")), "broken costs[0].type");
});

test("a bad line in the error never quotes customer data", () => {
  try {
    readSales('{"customers":[{"name":"Secret Person" oops');
    assert.fail("should not read");
  } catch (e) {
    assert.ok(!e.message.includes("Secret"));
  }
});

test("optional fields can be missing", () => {
  const data = withOrder();
  delete data.customers[0].notes;
  delete data.orders[0].tracking;
  delete data.orders[0].lines[0].itemCost;
  const read = reload(data);
  assert.equal(read.customers[0].notes, "");
  assert.equal(read.orders[0].tracking, "");
  assert.equal(read.orders[0].lines[0].itemCost, null);
});

test("the draft can be unfinished, but not broken", () => {
  const draft = emptyDraft();
  assert.deepEqual(readDraft(null), draft);
  addProductLine(draft.lines, ring);
  assert.deepEqual(readDraft(JSON.stringify(draft)), draft);
  assert.equal(code(() => readDraft('{"lines":5}')), "broken draft.lines");
});

test("adding a product again raises the quantity, or starts a line for the next size", () => {
  const lines = [];
  addProductLine(lines, ring);
  addProductLine(lines, ring);
  assert.equal(lines.length, 1);
  lines[0].size = "52";
  addProductLine(lines, ring);
  assert.equal(lines.length, 2);
  assert.equal(quantityOf(lines, "R1"), 3);
});

test("an order needs a customer and a product", () => {
  const data = withOrder();
  const form = orderForm(data.orders[0]);
  assert.equal(orderFormProblem(form, data.customers), "");
  assert.equal(orderFormProblem({ ...form, customerId: "gone" }, data.customers), "customer");
  assert.equal(orderFormProblem({ ...form, lines: [] }, data.customers), "lines");
  assert.equal(addOrder(data, "o2", emptyDraft(), NOW, "2026-12-31"), null);
});

test("saving the order form keeps status and payments logged meanwhile", () => {
  const data = withOrder();
  const form = orderForm(data.orders[0]);
  addPayment(data, "o1", {
    id: "p1",
    kind: "deposit",
    amount: 450,
    date: "2026-12-31",
    method: "",
  });
  setOrderStatus(data, "o1", "bought");
  form.address = "2 Other Road";
  form.lines[0].quantity = 2;
  updateOrder(data, "o1", form);
  const [order] = reload(data).orders;
  assert.equal(order.address, "2 Other Road");
  assert.equal(data.customers[0].address, "1 Test Road");
  assert.equal(order.status, "bought");
  assert.equal(orderNumbers(order).total, 2500);
  assert.equal(orderNumbers(order).owed, 2050);
  removePayment(data, "o1", "p1");
  assert.equal(data.orders[0].payments.length, 0);
});

test("a change to something deleted meanwhile is refused", () => {
  const data = removeOrder(withOrder(), "o1");
  assert.equal(data.orders.length, 0);
  assert.equal(setOrderStatus(data, "o1", "bought"), null);
  assert.equal(updateCustomer(data, "gone", { name: "A" }), null);
  assert.equal(updateCost(data, "gone", { value: 1 }), null);
});

test("a customer with orders cannot be deleted", () => {
  const data = withOrder();
  assert.equal(removeCustomer(data, "c1"), null);
  assert.equal(removeCustomer(removeOrder(data, "o1"), "c1").customers.length, 0);
});

test("cost settings reach an order only on request, and typed values stay", () => {
  const data = withOrder();
  data.orders[0].lines[0].typed = { delivery: 75, tax: 5 };
  updateCost(data, "delivery", { value: 120 });
  removeCost(data, "tax");
  addCost(data, "box", " Gift box ");
  assert.deepEqual(data.orders[0].costs.map((c) => [c.id, c.value]), [["delivery", 0], ["tax", 0]]);

  refreshOrderCosts(data, "o1");
  assert.deepEqual(data.orders[0].costs, data.costs);
  assert.deepEqual(data.costs.map((c) => c.name), ["Delivery per item", "Gift box"]);
  assert.deepEqual(data.orders[0].lines[0].typed, { delivery: 75 });
  updateCost(data, "box", { value: 9 });
  assert.equal(data.orders[0].costs[1].value, 0);
});

test("hidden columns: a new extra cost shows, reset shows all", () => {
  const data = emptySales();
  setColumnShown(data, "products", "cost:tax", false);
  setColumnShown(data, "products", "cost:tax", false);
  setColumnShown(data, "orders", "date", false);
  addCost(data, "box", "Box");
  const shown = productColumns(data.costs).filter((c) => !data.hiddenColumns.products.includes(c));
  assert.ok(shown.includes("cost:box") && !shown.includes("cost:tax"));
  resetColumns(data, "products");
  assert.deepEqual(data.hiddenColumns, { products: [], orders: ["date"] });
  setColumnShown(data, "orders", "date", true);
  assert.deepEqual(data.hiddenColumns.orders, []);
});

test("a backup brings back everything, cost settings and columns included", () => {
  const data = withOrder();
  updateCost(data, "tax", { value: 7 });
  setColumnShown(data, "orders", "profit", false);
  const file = makeBackup(data, NOW);
  assert.equal(JSON.parse(file).version, 1);
  assert.equal(JSON.parse(file).exportedAt, NOW);
  assert.deepEqual(readBackup(file), { ...data, changedAt: NOW, exportedAt: NOW });
});

test("a bad backup file is refused", () => {
  assert.equal(code(() => readBackup("not json")), "json");
  assert.equal(code(() => readBackup("[]")), "other");
  assert.equal(code(() => readBackup(JSON.stringify(withOrder()))), "other");
  const file = JSON.parse(makeBackup(withOrder(), NOW));
  assert.equal(code(() => readBackup(JSON.stringify({ ...file, version: 9 }))), "newer");
  assert.equal(code(() => readBackup(JSON.stringify({ ...file, customers: [] }))), "broken orders[0].customerId");
  assert.equal(code(() => readBackup(JSON.stringify({ ...file, exportedAt: null }))), "broken exportedAt");
});

test("export reminder", () => {
  const now = Date.parse(NOW);
  const daysAgo = (n) => new Date(now - n * 86400000).toISOString();
  const at = (exportedAt, changedAt) => exportReminder({ ...withOrder(), exportedAt, changedAt }, now);
  assert.equal(exportReminder(emptySales(), now), "");
  assert.equal(at(null, daysAgo(0)), "never");
  assert.equal(at(daysAgo(8), daysAgo(1)), "old");
  assert.equal(at(daysAgo(6), daysAgo(1)), "");
  assert.equal(at(daysAgo(30), daysAgo(31)), "");
});
