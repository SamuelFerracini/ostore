# Admin sales tracker: customers, orders, 30/70 payments, item costs

- Branch: `feature/admin-sales-tracker`
- Target: `main`
- Source: prompt

## Plan

## Problem

The shop owner sells Pandora products from Australia to customers in Thailand on pre-order. Nothing records who bought what, where to deliver it, who still owes money, or what each item really costs after delivery and tax.

## Goal

An admin-only Sales page at `/admin/sales` to record customers, orders, payments and item costs, with key numbers on top. Data lives in `localStorage` only: no server, no database. A backup file can be exported and imported.

## Details

### Existing code to follow

- Admin mode: `app/composables/useAdmin.js`, `app/middleware/admin.js`. Guard the page the same way as `app/pages/admin/poster.vue`.

- Storage pattern: `app/composables/usePosterSelection.js` (read on the client after mount, so SSR markup matches) and `app/utils/posterSaved.js` (pure JS with no Nuxt imports, tested by node).

- Text goes through `useLocale`, in both `app/locales/en.js` and `app/locales/th.js`.

- Confirm deletes with the existing `useConfirm` / `ConfirmDialog.vue`.

- Reuse the store's existing product data loading for product search. Do not load the 3 MB `public/products.json` on store pages because of this feature.

- Another branch, `feature/poster-select-all-pages`, is in progress and may touch the product card or poster code. Keep edits to `ProductCard.vue` small.

### Customer

Name (required), phone, social contact (LINE, Facebook or Instagram), delivery address, notes. Saved once and reused across orders. A new customer can be created while creating an order. Do not allow deleting a customer who has orders.

### Order

- Customer, date, notes, delivery address. The address is copied from the customer and can be changed for this order only.

- One or more product lines: quantity, size (optional), sell price in baht (prefilled from `price_normalised`, editable), item cost in baht (what the shop pays for one item, optional).

- Add products by search on the Sales page, and with an admin-only "Add to order" button on product cards. The button puts the product in a draft order that survives navigation and reload.

- Copy the product's id, name, image, link and price into the order. Products are often removed from the catalogue, and old orders must still show correctly.

- Delivery fee charged to the customer, discount and tracking number, all optional.

- Total = sum of lines + delivery fee - discount. It cannot go below zero.

- Orders can be edited and deleted.

### Extra costs per item, with configurable numbers

These are costs the shop pays. They lower profit and never change what the customer owes.

- A "Costs" settings panel on the Sales page holds a list of extra costs. The owner can add, rename, edit and remove them.

- Each extra cost has a name and one type: a fixed amount in baht per item, or a percent. A percent also says what it is a percent of: the item cost, the item cost plus all fixed extra costs, or the sell price. Percent costs never build on each other.

- Start with two entries, both at 0 so no number is invented: "Delivery per item" (fixed) and "Tax" (percent of item cost plus fixed extra costs).

- Each extra cost is a column in the order's product table. The value is calculated per item, and the owner can type over it on one line. A typed value is visibly marked and can be reset to the calculated one.

- An order keeps its own copy of the extra costs from when it was created. Changing the settings affects new orders only. An open order has an "Use current costs" button that updates it and keeps typed values.

- Computed columns: total cost per item (item cost + extra costs), profit per item (sell price - total cost), line profit (profit per item x quantity). The table has a totals row that multiplies by quantity.

### Show and hide columns

- A "Columns" menu with a checkbox per column, on both the order's product table and the orders list. Each keeps its own choice.

- Product table columns: size, quantity, sell price, item cost, one per extra cost, total cost, profit per item, line profit. The product name always shows.

- Orders list columns: date, products, total, paid, owed, total cost, profit, payment status, order status, tracking number. The customer always shows.

- Choices are saved in `localStorage`. A "Reset" option restores the default columns. A newly added extra cost shows by default.

- Hiding a column changes only the view. Hidden costs still count in every total.

- On a phone, wide tables scroll sideways inside their own box with the name column fixed. The page itself must not scroll sideways.

### Payments: 30% first, then 70%

- Customers pay a 30% deposit, then the 70% balance. Show both amounts on the order. Round the deposit to whole baht; the balance is total minus deposit, so the two always add up to the total.

- Buttons "Deposit received" and "Balance received" log a payment with the amount prefilled and editable, plus date and an optional method. Payments can be removed to fix a mistake.

- Payment status is always computed from the logged payments, never typed: unpaid, part paid (less than the deposit), deposit paid, paid. If more than the total was paid, for example after an order edit, show the overpaid amount.

- Owed = total minus payments, never below zero.

### Order status

Separate from payment, set by hand: new, bought, shipped, delivered, cancelled. Cancelled orders do not count in owed, sales or profit. If a cancelled order has payments, show how much was received so the owner can refund it.

### Numbers on top

- Total owed to the shop

- Sales this month (order totals, by order date)

- Profit this month: sum of line profits minus the discount, using only orders where every line has an item cost. Leave out the delivery fee charged to the customer, since it is passed on to the courier. Say how many orders were left out for missing item cost.

- Open orders (not delivered and not cancelled)

An order's own profit uses the same rule, and shows as unknown when a line has no item cost. Each customer also shows total spent, total owed and number of orders.

### List

Newest first. Filters: owes money, to buy (new with deposit paid), to ship (bought), all. Search by customer name or phone.

### Backup

- Export downloads one JSON file with a version number, the export date, all customers and orders, the extra cost settings and the column choices.

- Import checks the file first. A bad file changes nothing and shows an error. Before replacing existing data, show how many customers and orders will be replaced and by how many, and ask to confirm. Import replaces; it does not merge.

- Show when the last export was. Show a reminder when there are changes since then and it was more than 7 days ago, or when there was never an export.

### Keeping data safe

This is the only copy of the owner's sales.

- If a save fails (storage full or blocked), show a clear error. Do not fail silently as the poster code does.

- If the stored data cannot be read, do not overwrite it. Show an error and offer to download the raw stored text.

- Two open tabs must not overwrite each other's changes: listen for the `storage` event and reload the data.

- Never send customer data to any server, log or URL.

### Out of scope

Charts, best sellers, customer-facing receipts, sync between devices, exchange-rate conversion, any change to customer checkout.

## Skills and tools

- Use the `frontend-design` plugin for the page layout. Keep the store's existing gold and navy style, and support dark mode.

- Use Claude in Chrome to check the page at phone and desktop widths. Admin mode needs a password that is not in the repo, so for local checks temporarily use a hash from `npm run admin:hash` and do not commit it. Use invented customer data.

## Done when

- [x] `/admin/sales` works in admin mode and is blocked outside it, and the admin can reach it from a visible link.

- [x] A customer and an order with several products can be created, edited, and found again after a reload.

- [x] Logging the 30% deposit and then the 70% balance moves the order from unpaid to deposit paid to paid, and the owed amount is right at each step.

- [x] Extra costs can be added, edited and removed. They show as columns and lower profit, and never change what the customer owes.

- [x] Changing a cost setting leaves existing orders as they were until "Use current costs" is pressed.

- [x] Columns can be hidden and shown in both tables, the choice survives a reload, and totals do not change when a column is hidden.

- [x] The four top numbers match the orders, with cancelled orders left out.

- [x] Export, then clearing storage, then import brings everything back, cost settings and column choices included. A bad file changes nothing.

- [x] Money math, extra costs, status, numbers, stored-data checks and import checks live in pure JS with tests in `tests/`, and `npm test` passes.

- [x] `npm run build` passes.

- [x] The page was checked in Chrome at phone and desktop widths, in light and dark mode, in English and Thai.
