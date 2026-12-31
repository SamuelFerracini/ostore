// Sales tracker storage. All of it stays in this browser: nothing here may send
// customer data anywhere, log it or put it in a URL.
//
// Every change starts from what is stored now, so a change made in another tab
// is kept. When a save fails, nothing changes on screen either: what is shown is
// what is stored.

// The stored text that is on screen now. Client only.
const shown = {};
let listening = false;

export const useSales = () => {
  const data = useState("sales-data", emptySales);
  const draft = useState("sales-draft", emptyDraft);
  const loaded = useState("sales-loaded", () => false);
  // Why the stored text cannot be used: { code, at } or null. Until the owner
  // decides, that text is never written over.
  const problem = useState("sales-problem", () => null);
  const draftProblem = useState("sales-draft-problem", () => null);
  // Why the last change was not saved: "storage", "gone", "invalid" or "".
  const saveError = useState("sales-save-error", () => "");

  const slots = {
    [SALES_KEY]: { state: data, problem, read: readSales, check: checkSales },
    [SALES_DRAFT_KEY]: { state: draft, problem: draftProblem, read: readDraft, check: checkDraft },
  };

  // --- Reading ---
  // The value stored now, or null with the problem set.
  const readStored = (key) => {
    const slot = slots[key];
    try {
      const text = localStorage.getItem(key);
      const value = slot.read(text);
      shown[key] = text;
      slot.problem.value = null;
      return value;
    } catch (e) {
      slot.problem.value =
        e instanceof SalesDataError ? { code: e.code, at: e.at } : { code: "blocked", at: "" };
      return null;
    }
  };
  const load = (key) => {
    const value = readStored(key);
    if (value) slots[key].state.value = value;
  };

  // Another tab changed something. A tab that slept can miss the event, so also
  // look when it is shown again.
  const reloadChanged = () => {
    for (const key of Object.keys(slots)) {
      let text;
      try {
        text = localStorage.getItem(key);
      } catch (e) {
        continue; // storage blocked: the next save shows it
      }
      if (text !== shown[key]) load(key);
    }
  };

  onMounted(() => {
    if (!listening) {
      listening = true;
      window.addEventListener("storage", reloadChanged);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") reloadChanged();
      });
    }
    if (loaded.value) return;
    Object.keys(slots).forEach(load);
    loaded.value = true;
  });

  // --- Writing ---
  // Returns whether it was saved.
  const write = (key, value) => {
    let clean;
    try {
      // Never store what could not be read back.
      clean = slots[key].check(value);
    } catch (e) {
      saveError.value = "invalid";
      return false;
    }
    const text = JSON.stringify(clean);
    try {
      localStorage.setItem(key, text);
    } catch (e) {
      saveError.value = "storage";
      return false;
    }
    shown[key] = text;
    slots[key].state.value = clean;
    slots[key].problem.value = null;
    saveError.value = "";
    return true;
  };

  const now = () => new Date().toISOString();

  // `change` is one of the changes in salesData.js.
  const apply = (change, args, stamp) => {
    const stored = readStored(SALES_KEY);
    if (!stored) return false; // the page shows the problem
    const next = change(stored, ...args);
    if (!next) {
      load(SALES_KEY);
      saveError.value = "gone";
      return false;
    }
    return write(SALES_KEY, { ...next, ...stamp });
  };
  const save = (change, ...args) => apply(change, args, { changedAt: now() });
  // The view and the export date are no reason for a new export.
  const saveQuietly = (change, ...args) => apply(change, args, {});

  // The order stored now, which can be newer than the one on screen.
  const storedOrder = (id) => readStored(SALES_KEY)?.orders.find((o) => o.id === id);
  const storedCustomer = (id) => readStored(SALES_KEY)?.customers.find((c) => c.id === id);

  // --- The draft order ---
  // Called on every edit of the form. Leaves the object the form edits alone.
  const saveDraft = () => {
    if (!loaded.value || draftProblem.value) return;
    try {
      const text = JSON.stringify(checkDraft(draft.value));
      if (text === shown[SALES_DRAFT_KEY]) return;
      localStorage.setItem(SALES_DRAFT_KEY, text);
      shown[SALES_DRAFT_KEY] = text;
      saveError.value = "";
    } catch (e) {
      saveError.value = e instanceof SalesDataError ? "invalid" : "storage";
    }
  };
  const addToDraft = (product) => {
    const stored = readStored(SALES_DRAFT_KEY);
    if (!stored) return false;
    addProductLine(stored.lines, product);
    return write(SALES_DRAFT_KEY, stored);
  };
  const clearDraft = () => write(SALES_DRAFT_KEY, emptyDraft());
  // Returns the id of the new order, or null.
  const saveDraftAsOrder = () => {
    const id = newSalesId();
    if (!save(addOrder, id, draft.value, now(), localDay())) return null;
    clearDraft();
    return id;
  };

  // --- Backup ---
  const exportBackup = () => {
    // From storage, so the file also has what another tab just saved.
    const stored = readStored(SALES_KEY);
    if (!stored) return;
    const at = now();
    downloadText(`nonlapan-sales-${localDay()}.json`, makeBackup(stored, at));
    saveQuietly((d) => ({ ...d, exportedAt: at }));
  };
  const replaceAll = (backup) => write(SALES_KEY, backup);

  // The stored text as it is, for when it cannot be read.
  const downloadRaw = (key) => {
    try {
      downloadText(`${key}-${localDay()}.txt`, localStorage.getItem(key) ?? "");
      return true;
    } catch (e) {
      return false;
    }
  };
  const startEmpty = (key) =>
    write(key, key === SALES_KEY ? emptySales() : emptyDraft());

  return {
    data,
    draft,
    loaded,
    problem,
    draftProblem,
    saveError,
    save,
    saveQuietly,
    storedOrder,
    storedCustomer,
    saveDraft,
    addToDraft,
    clearDraft,
    saveDraftAsOrder,
    exportBackup,
    replaceAll,
    downloadRaw,
    startEmpty,
  };
};

const downloadText = (name, text) => {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Safari still reads the file after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

// Asks before leaving a form with changes that are not saved.
export const useUnsavedGuard = (isDirty) => {
  const { t } = useLocale();
  const { isAdmin } = useAdmin();
  const { confirm } = useConfirm();

  const mayLeave = () =>
    !isAdmin.value ||
    !isDirty() ||
    confirm({
      title: t("sales.leaveTitle"),
      message: t("sales.leaveMessage"),
      confirmLabel: t("sales.leave"),
      cancelLabel: t("sales.stay"),
    });
  onBeforeRouteLeave(mayLeave);
  onBeforeRouteUpdate(mayLeave);

  const onUnload = (event) => {
    if (isDirty()) event.preventDefault();
  };
  onMounted(() => window.addEventListener("beforeunload", onUnload));
  onBeforeUnmount(() => window.removeEventListener("beforeunload", onUnload));
};
