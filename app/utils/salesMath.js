// Sales tracker numbers: order totals, extra costs, payments, the numbers on
// top and the list filters. Pure JS with no Nuxt imports so node can test it.
// Every amount is in baht. A number that cannot be known yet, because a line
// has no item cost, is null.

export const DEPOSIT_SHARE = 0.3;

export const COST_TYPES = ["fixed", "percent"];
// What a percent is a percent of: the item cost, the item cost plus all fixed
// extra costs, or the sell price.
export const COST_BASES = ["item", "landed", "sell"];

export const ORDER_STATUSES = ["new", "bought", "shipped", "delivered", "cancelled"];

export const SALES_FILTERS = ["all", "owes", "buy", "ship"];

// Whole satang, so sums like 0.1 + 0.2 stay clean.
export const roundBaht = (n) => {
  const cents = Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100;
  return n < 0 && cents > 0 ? -cents : cents;
};

const sum = (list) => roundBaht(list.reduce((total, n) => total + n, 0));
// Null as soon as one part is unknown.
const sumKnown = (list) => (list.includes(null) ? null : sum(list));

// --- One product line ---

// Each extra cost for one item of a line: { [costId]: { value, calculated, typed } }.
// A typed value replaces the calculated one, also for the percents that build
// on the fixed costs. Percents never build on each other.
export const lineExtras = (line, costs) => {
  const extras = {};
  const add = (cost, calculated) => {
    const typed = line.typed?.[cost.id];
    const isTyped = typeof typed === "number";
    extras[cost.id] = { value: isTyped ? typed : calculated, calculated, typed: isTyped };
  };

  const fixed = costs.filter((c) => c.type === "fixed");
  fixed.forEach((c) => add(c, roundBaht(c.value)));

  const item = line.itemCost;
  const bases = {
    item,
    landed: item === null ? null : sum([item, ...fixed.map((c) => extras[c.id].value)]),
    sell: line.sellPrice,
  };
  costs
    .filter((c) => c.type === "percent")
    .forEach((c) => {
      const base = bases[c.base];
      add(c, base === null ? null : roundBaht((base * c.value) / 100));
    });
  return extras;
};

export const lineNumbers = (line, costs) => {
  const extras = lineExtras(line, costs);
  const totalCost =
    line.itemCost === null
      ? null
      : sumKnown([line.itemCost, ...costs.map((c) => extras[c.id].value)]);
  const profit = totalCost === null ? null : roundBaht(line.sellPrice - totalCost);
  return {
    extras,
    totalCost,
    profit,
    sales: roundBaht(line.sellPrice * line.quantity),
    lineProfit: profit === null ? null : roundBaht(profit * line.quantity),
  };
};

// The totals row of the product table: every column multiplied by quantity.
export const linesTotals = (lines, costs) => {
  const numbers = lines.map((line) => lineNumbers(line, costs));
  const times = (value) =>
    sumKnown(lines.map((l, i) => {
      const v = value(l, numbers[i]);
      return v === null ? null : v * l.quantity;
    }));
  return {
    quantity: lines.reduce((n, l) => n + l.quantity, 0),
    sales: times((l) => l.sellPrice),
    itemCost: times((l) => l.itemCost),
    extras: Object.fromEntries(
      costs.map((c) => [c.id, times((l, n) => n.extras[c.id].value)]),
    ),
    totalCost: times((l, n) => n.totalCost),
    lineProfit: times((l, n) => n.profit),
  };
};

// --- One order ---

export const paymentStatus = ({ total, deposit, paid }) => {
  if (paid >= total) return "paid";
  if (paid <= 0) return "unpaid";
  return paid >= deposit ? "deposit" : "part";
};

export const orderNumbers = (order) => {
  const lines = linesTotals(order.lines, order.costs);
  const beforeDiscount = sum([lines.sales, order.deliveryFee || 0]);
  // The customer cannot be given more than the order is worth.
  const discount = Math.min(order.discount || 0, beforeDiscount);
  const total = roundBaht(beforeDiscount - discount);
  const deposit = Math.round(total * DEPOSIT_SHARE);
  const balance = roundBaht(total - deposit);

  const paid = sum((order.payments || []).map((p) => p.amount));
  const cancelled = order.status === "cancelled";
  const left = Math.max(0, roundBaht(total - paid));

  return {
    lines,
    discount,
    total,
    deposit,
    balance,
    paid,
    owed: cancelled ? 0 : left,
    overpaid: cancelled ? 0 : Math.max(0, roundBaht(paid - total)),
    // What a cancelled order received, to give back.
    refund: cancelled ? paid : 0,
    paymentStatus: paymentStatus({ total, deposit, paid }),
    // What the two payment buttons start with.
    nextDeposit: cancelled ? 0 : Math.max(0, roundBaht(deposit - paid)),
    nextBalance: cancelled ? 0 : Math.min(left, balance),
    totalCost: lines.totalCost,
    // The delivery fee is passed on to the courier, so it is no profit.
    profit: lines.lineProfit === null ? null : roundBaht(lines.lineProfit - discount),
    cancelled,
  };
};

// --- Many orders ---

// "2026-12-31" in the clock of this device.
export const localDay = (date = new Date()) =>
  [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

export const salesNumbers = (orders, today) => {
  const month = today.slice(0, 7);
  const active = orders
    .filter((o) => o.status !== "cancelled")
    .map((o) => ({ order: o, numbers: orderNumbers(o) }));
  const thisMonth = active.filter(({ order }) => order.date.startsWith(month));
  const known = thisMonth.filter(({ numbers }) => numbers.profit !== null);
  return {
    owed: sum(active.map(({ numbers }) => numbers.owed)),
    sales: sum(thisMonth.map(({ numbers }) => numbers.total)),
    profit: sum(known.map(({ numbers }) => numbers.profit)),
    profitOrders: known.length,
    // Orders of this month left out of the profit: an item cost is missing.
    missingCost: thisMonth.length - known.length,
    open: active.filter(({ order }) => order.status !== "delivered").length,
  };
};

export const customerNumbers = (orders, customerId) => {
  const own = orders.filter((o) => o.customerId === customerId);
  const active = own.filter((o) => o.status !== "cancelled").map(orderNumbers);
  return {
    orders: own.length,
    cancelled: own.length - active.length,
    spent: sum(active.map((n) => n.total)),
    owed: sum(active.map((n) => n.owed)),
  };
};

export const newestFirst = (orders) =>
  [...orders].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  );

const FILTER_RULES = {
  all: () => true,
  owes: (order, numbers) => numbers.owed > 0,
  buy: (order, numbers) =>
    order.status === "new" && ["deposit", "paid"].includes(numbers.paymentStatus),
  ship: (order) => order.status === "bought",
};
export const matchesSalesFilter = (order, filter) =>
  FILTER_RULES[filter](order, orderNumbers(order));

// By name, or by phone however it is spaced: "0812" finds "081-234-5678".
export const matchesCustomer = (customer, search) => {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  if (!customer) return false;
  if (customer.name.toLowerCase().includes(text)) return true;
  if (!/^[\d\s()+.-]+$/.test(text)) return false;
  const digits = text.replace(/\D/g, "");
  return !!digits && customer.phone.replace(/\D/g, "").includes(digits);
};

// --- Typing and showing amounts ---

const THAI_ZERO = "๐".charCodeAt(0);

// "1,500", "1500.5", "฿1500" or Thai digits. Empty: null. Not a number: undefined.
export const parseAmount = (text) => {
  const plain = String(text)
    .replace(/[๐-๙]/g, (d) => d.charCodeAt(0) - THAI_ZERO)
    .replace(/[\s฿%]/g, "");
  if (!plain) return null;
  if (!/^(\d{1,3}(,\d{3})+|\d+)?(\.\d*)?$/.test(plain) || !/\d/.test(plain)) return undefined;
  const n = roundBaht(Number(plain.replace(/,/g, "")));
  return n <= MAX_AMOUNT ? n : undefined;
};
export const MAX_AMOUNT = 1e9;

const amountFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
// Null shows as a dash: not known.
export const formatAmount = (n) =>
  n === null || n === undefined ? "–" : amountFormat.format(n).replace("-", "−");
export const formatBaht = (n) =>
  n === null || n === undefined ? "–" : `${formatAmount(n)} ฿`;
