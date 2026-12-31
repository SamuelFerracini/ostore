// Sales tracker data: what is stored, the checks on stored data and backup
// files, and every change to it. Pure JS with no Nuxt imports so node can test
// it. Reading and writing localStorage is in useSales.
//
// This is the only copy of the owner's sales. So the checks never drop or
// repair a broken record: they refuse the whole text, and the caller keeps it.
import { COST_BASES, COST_TYPES, MAX_AMOUNT, ORDER_STATUSES } from "./salesMath.js";

export const SALES_KEY = "ostore_sales";
export const SALES_DRAFT_KEY = "ostore_sales_draft";
export const SALES_VERSION = 1;
const BACKUP_APP = "ostore-sales";

export const newSalesId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// Both start at 0: the owner types the real numbers.
export const DEFAULT_COSTS = [
  { id: "delivery", name: "Delivery per item", type: "fixed", value: 0, base: "landed" },
  { id: "tax", name: "Tax", type: "percent", value: 0, base: "landed" },
];

const copy = (value) => JSON.parse(JSON.stringify(value));

export const emptySales = () => ({
  version: SALES_VERSION,
  customers: [],
  orders: [],
  costs: copy(DEFAULT_COSTS),
  // Hidden, not shown, columns: a new extra cost then shows by default.
  hiddenColumns: { products: [], orders: [] },
  changedAt: null,
  exportedAt: null,
});

export const emptyDraft = () => ({
  customerId: null,
  date: "", // empty: the day the order is saved
  address: "",
  notes: "",
  lines: [],
  deliveryFee: null,
  discount: null,
  tracking: "",
});

// --- Checks ---

// `at` says where the problem is, such as "orders[3].date". Never the value:
// it can be customer data.
export class SalesDataError extends Error {
  constructor(code, at = "") {
    super(`${code} ${at}`.trim());
    this.code = code; // "json", "other", "newer" or "broken"
    this.at = at;
  }
}
const broken = (at) => {
  throw new SalesDataError("broken", at);
};

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const object = (v, at) => (isObject(v) ? v : broken(at));
const text = (v, at) => (v === undefined ? "" : typeof v === "string" ? v : broken(at));
const filled = (v, at) => (typeof v === "string" && v.trim() ? v : broken(at));
const oneOf = (v, options, at) => (options.includes(v) ? v : broken(at));
const amount = (v, at) =>
  typeof v === "number" && v >= 0 && v <= MAX_AMOUNT ? v : broken(at);
const amountOrNull = (v, at) => (v === undefined || v === null ? null : amount(v, at));
const time = (v, at) =>
  typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : broken(at);
const timeOrNull = (v, at) => (v === undefined || v === null ? null : time(v, at));

const day = (v, at) => {
  const match = typeof v === "string" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!match) return broken(at);
  const [y, m, d] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? v : broken(at);
};

const list = (v, at, check) => {
  if (!Array.isArray(v)) return broken(at);
  return v.map((item, i) => check(item, `${at}[${i}]`));
};
// A list of records with their own id.
const records = (v, at, check) => {
  const seen = new Set();
  return list(v, at, (item, here) => {
    object(item, here);
    filled(item.id, `${here}.id`);
    if (seen.has(item.id)) broken(`${here}.id`);
    seen.add(item.id);
    return { id: item.id, ...check(item, here) };
  });
};

const checkCustomer = (c, at) => ({
  name: filled(c.name, `${at}.name`),
  phone: text(c.phone, `${at}.phone`),
  social: text(c.social, `${at}.social`),
  address: text(c.address, `${at}.address`),
  notes: text(c.notes, `${at}.notes`),
});

const checkCost = (c, at) => ({
  name: filled(c.name, `${at}.name`),
  type: oneOf(c.type, COST_TYPES, `${at}.type`),
  value: amount(c.value, `${at}.value`),
  base: oneOf(c.base, COST_BASES, `${at}.base`),
});

const checkTyped = (v, at) =>
  Object.fromEntries(
    Object.entries(object(v ?? {}, at)).map(([id, n]) => [id, amount(n, `${at}.${id}`)]),
  );

const checkLine = (l, at) => {
  const product = object(l.product, `${at}.product`);
  if (!Number.isInteger(l.quantity) || l.quantity < 1 || l.quantity > MAX_AMOUNT) {
    broken(`${at}.quantity`);
  }
  return {
    product: {
      id: text(product.id, `${at}.product.id`),
      name: text(product.name, `${at}.product.name`),
      image: text(product.image, `${at}.product.image`),
      link: text(product.link, `${at}.product.link`),
      price: amount(product.price, `${at}.product.price`),
    },
    quantity: l.quantity,
    size: text(l.size, `${at}.size`),
    sellPrice: amount(l.sellPrice, `${at}.sellPrice`),
    itemCost: amountOrNull(l.itemCost, `${at}.itemCost`),
    typed: checkTyped(l.typed, `${at}.typed`),
  };
};

const checkForm = (o, at) => ({
  address: text(o.address, `${at}.address`),
  notes: text(o.notes, `${at}.notes`),
  lines: records(o.lines, `${at}.lines`, checkLine),
  deliveryFee: amountOrNull(o.deliveryFee, `${at}.deliveryFee`),
  discount: amountOrNull(o.discount, `${at}.discount`),
  tracking: text(o.tracking, `${at}.tracking`),
});

const checkPayment = (p, at) => ({
  kind: oneOf(p.kind, ["deposit", "balance"], `${at}.kind`),
  amount: amount(p.amount, `${at}.amount`) || broken(`${at}.amount`),
  date: day(p.date, `${at}.date`),
  method: text(p.method, `${at}.method`),
});

const checkOrder = (customerIds) => (o, at) => {
  const form = checkForm(o, at);
  if (!form.lines.length) broken(`${at}.lines`);
  return {
    customerId: customerIds.has(o.customerId) ? o.customerId : broken(`${at}.customerId`),
    date: day(o.date, `${at}.date`),
    ...form,
    status: oneOf(o.status, ORDER_STATUSES, `${at}.status`),
    costs: records(o.costs, `${at}.costs`, checkCost),
    payments: records(o.payments, `${at}.payments`, checkPayment),
    createdAt: time(o.createdAt, `${at}.createdAt`),
  };
};

// A clean copy of the data, or a SalesDataError.
export const checkSales = (saved) => {
  object(saved, "data");
  if (saved.version > SALES_VERSION) throw new SalesDataError("newer");
  if (saved.version !== SALES_VERSION) broken("version");
  const customers = records(saved.customers, "customers", checkCustomer);
  const ids = new Set(customers.map((c) => c.id));
  const hidden = object(saved.hiddenColumns, "hiddenColumns");
  return {
    version: SALES_VERSION,
    customers,
    orders: records(saved.orders, "orders", checkOrder(ids)),
    costs: records(saved.costs, "costs", checkCost),
    hiddenColumns: {
      products: list(hidden.products, "hiddenColumns.products", filled),
      orders: list(hidden.orders, "hiddenColumns.orders", filled),
    },
    changedAt: timeOrNull(saved.changedAt, "changedAt"),
    exportedAt: timeOrNull(saved.exportedAt, "exportedAt"),
  };
};

export const checkDraft = (saved) => {
  object(saved, "draft");
  return {
    customerId: saved.customerId == null ? null : filled(saved.customerId, "draft.customerId"),
    date: saved.date ? day(saved.date, "draft.date") : "",
    ...checkForm(saved, "draft"),
  };
};

const parse = (json) => {
  try {
    return JSON.parse(json);
  } catch {
    // The parser's own message can quote customer data.
    throw new SalesDataError("json");
  }
};

// From the stored text. Null, nothing stored yet, is a fresh start. Any text
// that does not hold good data is a SalesDataError, also an empty one.
export const readSales = (json) => (json === null ? emptySales() : checkSales(parse(json)));
export const readDraft = (json) => (json === null ? emptyDraft() : checkDraft(parse(json)));

// --- Changes ---
// Each changes `data`, a copy nobody else holds, and returns it. It returns
// null when what it should change is gone, for example deleted in another tab.

const CUSTOMER_FIELDS = ["name", "phone", "social", "address", "notes"];
export const customerForm = (customer) =>
  Object.fromEntries(CUSTOMER_FIELDS.map((key) => [key, customer?.[key] ?? ""]));

const FORM_FIELDS = Object.keys(emptyDraft());
// What the order form edits. Status and payments are changed on their own.
export const orderForm = (order) =>
  copy(Object.fromEntries([...FORM_FIELDS, "costs"].map((key) => [key, order[key]])));

const byId = (records, id) => records.find((r) => r.id === id);

export const addCustomer = (data, id, form) => {
  data.customers.push({ id, ...customerForm(form), name: form.name.trim() });
  return data;
};
export const updateCustomer = (data, id, form) => {
  const customer = byId(data.customers, id);
  if (!customer) return null;
  Object.assign(customer, customerForm(form), { name: form.name.trim() });
  return data;
};
export const hasOrders = (data, customerId) =>
  data.orders.some((o) => o.customerId === customerId);
export const removeCustomer = (data, id) => {
  if (hasOrders(data, id)) return null;
  data.customers = data.customers.filter((c) => c.id !== id);
  return data;
};

// What stops this order from being saved: "customer", "lines", or "" for nothing.
export const orderFormProblem = (form, customers) => {
  if (!byId(customers, form.customerId)) return "customer";
  return form.lines.length ? "" : "lines";
};

export const addOrder = (data, id, draft, now, today) => {
  if (orderFormProblem(draft, data.customers)) return null;
  data.orders.push({
    id,
    ...copy(draft),
    date: draft.date || today,
    status: "new",
    costs: copy(data.costs),
    payments: [],
    createdAt: now,
  });
  return data;
};

const changeOrder = (change) => (data, id, ...values) => {
  const order = byId(data.orders, id);
  if (!order) return null;
  change(order, ...values);
  return data;
};
export const updateOrder = (data, id, form) => {
  if (orderFormProblem(form, data.customers)) return null;
  return changeOrder((order) => Object.assign(order, orderForm(form)))(data, id);
};
export const setOrderStatus = changeOrder((order, status) => {
  order.status = status;
});
export const addPayment = changeOrder((order, payment) => {
  order.payments.push({ ...payment });
});
export const removePayment = changeOrder((order, paymentId) => {
  order.payments = order.payments.filter((p) => p.id !== paymentId);
});
export const removeOrder = (data, id) => {
  data.orders = data.orders.filter((o) => o.id !== id);
  return data;
};

// Gives an order, or its form, the extra costs of now. Typed values stay, as
// long as their cost still exists.
export const applyCosts = (order, costs) => {
  order.costs = copy(costs);
  const ids = new Set(costs.map((c) => c.id));
  order.lines.forEach((line) => {
    line.typed = Object.fromEntries(Object.entries(line.typed).filter(([id]) => ids.has(id)));
  });
};
export const refreshOrderCosts = (data, id) =>
  changeOrder((order) => applyCosts(order, data.costs))(data, id);
export const sameCosts = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const addCost = (data, id, name) => {
  data.costs.push({ id, name: name.trim(), type: "fixed", value: 0, base: "landed" });
  return data;
};
export const updateCost = (data, id, values) => {
  const cost = byId(data.costs, id);
  if (!cost) return null;
  Object.assign(cost, values);
  return data;
};
export const removeCost = (data, id) => {
  data.costs = data.costs.filter((c) => c.id !== id);
  return data;
};

// --- Lines ---

const productOf = (p) => ({
  id: String(p.id),
  name: p.name || "",
  image: p.primaryImage || "",
  link: p.link || "",
  // The price the store shows: whole baht.
  price: Math.round(Number(p.price_normalised) || 0),
});

// A copy of the product goes into the order, so it still shows after the
// catalogue drops it. Adding it again raises the quantity, unless the line
// already has a size: the next one can be another size.
export const addProductLine = (lines, product) => {
  const line = lines.find((l) => l.product.id === String(product.id) && !l.size);
  if (line) {
    line.quantity += 1;
    return;
  }
  const kept = productOf(product);
  lines.push({
    id: newSalesId(),
    product: kept,
    quantity: 1,
    size: "",
    sellPrice: kept.price,
    itemCost: null,
    typed: {},
  });
};

export const quantityOf = (lines, productId) =>
  lines
    .filter((l) => l.product.id === String(productId))
    .reduce((n, l) => n + l.quantity, 0);

// --- Columns ---

export const ORDER_COLUMNS = [
  "date",
  "products",
  "total",
  "paid",
  "owed",
  "totalCost",
  "profit",
  "paymentStatus",
  "status",
  "tracking",
];
export const costColumn = (cost) => `cost:${cost.id}`;
export const productColumns = (costs) => [
  "size",
  "quantity",
  "sellPrice",
  "itemCost",
  ...costs.map(costColumn),
  "totalCost",
  "profit",
  "lineProfit",
];

// `table` is "products" or "orders".
export const setColumnShown = (data, table, column, shown) => {
  const others = data.hiddenColumns[table].filter((c) => c !== column);
  data.hiddenColumns[table] = shown ? others : [...others, column];
  return data;
};
export const resetColumns = (data, table) => {
  data.hiddenColumns[table] = [];
  return data;
};

// --- Backup ---

export const makeBackup = ({ customers, orders, costs, hiddenColumns }, now) =>
  JSON.stringify(
    {
      app: BACKUP_APP,
      version: SALES_VERSION,
      exportedAt: now,
      customers,
      orders,
      costs,
      hiddenColumns,
    },
    null,
    2,
  );

// The data in a backup file, ready to replace the stored data, or a
// SalesDataError.
export const readBackup = (json) => {
  const file = parse(json);
  if (!isObject(file) || file.app !== BACKUP_APP) throw new SalesDataError("other");
  time(file.exportedAt, "exportedAt");
  // Nothing has changed since this file was made.
  return checkSales({ ...file, changedAt: file.exportedAt });
};

const WEEK = 7 * 24 * 60 * 60 * 1000;
// "never", "old" or "" for no reminder.
export const exportReminder = ({ customers, orders, changedAt, exportedAt }, now) => {
  if (!exportedAt) return customers.length || orders.length ? "never" : "";
  const changed = !!changedAt && Date.parse(changedAt) > Date.parse(exportedAt);
  return changed && now - Date.parse(exportedAt) > WEEK ? "old" : "";
};

// --- Names ---

// The two costs the list starts with follow the language until renamed.
export const costName = ({ id, name }, t) =>
  DEFAULT_COSTS.some((c) => c.id === id && c.name === name) ? t(`sales.cost.${id}`) : name;

// "31 Dec 2026", or the Thai form with the Buddhist year.
export const showDay = (day, locale) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale === "th" ? "th-TH" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};
