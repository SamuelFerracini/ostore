// The poster being made (texts, size, look, pictures and badges), the named
// styles, and the stored pictures both use. All of it is kept in this browser
// and saved on every change. Use it once, on the poster page.
export const usePosterWork = () => {
  const { savePicture, loadPicture, removePicture } = usePosterPictures();

  const fields = reactive({ ...DEFAULT_POSTER_FIELDS });
  const look = reactive(defaultPosterStyle());
  // Bottom layer first.
  const elements = ref([]);
  const styles = ref({ active: null, list: [] });

  const current = () => ({ fields, look, elements: elements.value });

  // --- Saving ---
  const loaded = ref(false);
  const failedKeys = ref(new Set());
  const saveFailed = computed(() => failedKeys.value.size > 0);

  const readSaved = (key) => {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null; // storage blocked
    }
  };
  // Returns whether it worked.
  const save = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false; // storage blocked or full
    }
  };

  const readWork = () => ({
    fields: readPosterFields(readSaved(POSTER_FIELDS_KEY)),
    look: readPosterStyle(readSaved(POSTER_STYLE_KEY)),
    elements: readPosterElements(readSaved(POSTER_ELEMENTS_KEY)),
  });
  const readStyles = () => readPosterStyles(readSaved(POSTER_STYLES_KEY));

  // Shows a copy, so later changes never reach the style it came from.
  const show = (work) => {
    const copy = checkPosterWork(work);
    Object.assign(fields, copy.fields);
    Object.assign(look, copy.look);
    elements.value = copy.elements;
  };

  onMounted(() => {
    show(readWork());
    styles.value = readStyles();
    loaded.value = true;
  });

  const autosave = (source, key) =>
    watch(
      source,
      (value) => {
        if (!loaded.value) return;
        const failed = new Set(failedKeys.value);
        if (save(key, value)) failed.delete(key);
        else failed.add(key);
        failedKeys.value = failed;
      },
      { deep: true },
    );
  autosave(fields, POSTER_FIELDS_KEY);
  autosave(look, POSTER_STYLE_KEY);
  autosave(elements, POSTER_ELEMENTS_KEY);

  // --- Pictures: settings keep the id, the browser database the file. ---
  const pictureUrls = ref({}); // id: object URL
  const pictureSaving = ref(""); // "background", "elements" or ""
  const pictureErrors = reactive({ background: "", elements: "" });
  const loading = new Map(); // id: promise
  let closed = false;

  const shownPictures = () => (closed ? [] : picturesIn(current()));
  const forgetUrl = (id) => {
    URL.revokeObjectURL(pictureUrls.value[id]);
    delete pictureUrls.value[id];
  };

  const showPicture = async (id) => {
    let blob;
    try {
      blob = await loadPicture(id);
    } catch (e) {
      if (look.background.picture === id) pictureErrors.background = "failed";
      if (elements.value.some((el) => el.picture === id)) pictureErrors.elements = "failed";
      return;
    }
    // The choice can change while the picture loads.
    if (!shownPictures().includes(id)) return;
    if (blob) {
      pictureUrls.value[id] = URL.createObjectURL(blob);
      return;
    }
    // The browser cleared it.
    if (look.background.picture === id) look.background.picture = null;
    elements.value = elements.value.filter((el) => el.picture !== id);
  };

  const syncPictures = () => {
    const ids = shownPictures();
    Object.keys(pictureUrls.value)
      .filter((id) => !ids.includes(id))
      .forEach(forgetUrl);
    ids
      .filter((id) => !pictureUrls.value[id] && !loading.has(id))
      .forEach((id) => loading.set(id, showPicture(id).finally(() => loading.delete(id))));
  };
  watch(() => shownPictures().join(), syncPictures);
  onBeforeUnmount(() => {
    closed = true;
    syncPictures();
  });

  // For the export: resolves to whether every picture is there to be drawn.
  const picturesReady = async () => {
    await Promise.all(loading.values());
    await nextTick();
    return shownPictures().every((id) => pictureUrls.value[id]);
  };

  // Deletes the files that nothing uses any more. Call it after the change that
  // dropped them. What is saved counts too: when a save failed, or another tab
  // saved a style, the next visit still needs those files.
  const cleanUp = async (ids) => {
    await nextTick(); // the change is saved first
    const works = [current(), readWork(), ...styles.value.list, ...readStyles().list];
    // A failed delete only leaves an unused file behind.
    unusedPictures(ids, works).forEach((id) => removePicture(id).catch(() => {}));
  };

  const dropBackground = () => {
    const id = look.background.picture;
    look.background.picture = null;
    pictureErrors.background = "";
    return cleanUp([id]);
  };

  const upload = async (place, files, use) => {
    pictureSaving.value = place;
    pictureErrors[place] = "";
    for (const file of files) {
      try {
        await use(await savePicture(file), file);
      } catch (e) {
        pictureErrors[place] = e.code || "failed";
      }
    }
    pictureSaving.value = "";
  };

  const setBackground = (file) =>
    upload("background", [file], (id) => {
      const old = look.background.picture;
      look.background.picture = id;
      cleanUp([old]);
    });

  // --- Pictures and badges ---
  const selected = ref(null);
  const add = (el) => {
    elements.value = [...elements.value, el];
    selected.value = el.id;
  };

  const addBadge = () => add(newPosterElement("badge"));

  const addPictures = (files) => {
    let n = 0;
    return upload("elements", files, async (id, file) => {
      const bitmap = await createImageBitmap(file);
      const ratio = bitmap.width / bitmap.height;
      bitmap.close();
      // Several at once: each a little lower, so all can be seen.
      const offset = 0.5 + 0.05 * (n++ % 8);
      const name = file.name.replace(/\.\w+$/, "");
      add(newPosterElement("picture", { picture: id, name, ratio, x: offset, y: offset }));
    });
  };

  const removeElement = (id) => {
    const el = elements.value.find((e) => e.id === id);
    elements.value = elements.value.filter((e) => e.id !== id);
    if (selected.value === id) selected.value = null;
    return cleanUp([el?.picture]);
  };
  const shiftLayer = (id, delta) => {
    elements.value = shiftElement(elements.value, id, delta);
  };
  const duplicate = (id) => {
    const next = duplicateElement(elements.value, id);
    selected.value = next[next.findIndex((el) => el.id === id) + 1].id;
    elements.value = next;
  };

  // --- Look ---
  const resetLook = () => {
    const old = look.background.picture;
    Object.assign(look, defaultPosterStyle());
    pictureErrors.background = "";
    return cleanUp([old]);
  };

  // --- Named styles ---
  const activeStyle = computed(() =>
    styles.value.list.find((s) => s.id === styles.value.active),
  );
  const activeChanged = computed(
    () => !!activeStyle.value && !samePosterWork(current(), activeStyle.value),
  );
  const isUnsaved = () => isPosterWorkUnsaved(current(), styles.value);

  // Starts from what is saved now, so a style saved in another tab is kept.
  // Returns whether it was saved. When it was not, nothing changes.
  const changeStyles = (change) => {
    const next = change(readStyles());
    if (!save(POSTER_STYLES_KEY, next)) return false;
    styles.value = next;
    return true;
  };

  const saveStyle = (name) =>
    changeStyles((s) => addPosterStyle(s, newPosterId(), name, current()));
  const updateStyle = (id) => {
    const old = styles.value.list.find((s) => s.id === id);
    const ok = changeStyles((s) => updatePosterStyle(s, id, current()));
    if (ok) cleanUp(picturesIn(old));
    return ok;
  };
  const renameStyle = (id, name) => changeStyles((s) => renamePosterStyle(s, id, name));
  const removeStyle = (id) => {
    const old = styles.value.list.find((s) => s.id === id);
    const ok = changeStyles((s) => removePosterStyle(s, id));
    if (ok) cleanUp(picturesIn(old));
    return ok;
  };
  const applyStyle = (id) => {
    const old = picturesIn(current());
    selected.value = null;
    pictureErrors.background = "";
    pictureErrors.elements = "";
    show(styles.value.list.find((s) => s.id === id));
    changeStyles((s) => ({ ...s, active: id }));
    return cleanUp(old);
  };

  return {
    fields,
    look,
    elements,
    saveFailed,
    pictureUrls,
    pictureSaving,
    pictureErrors,
    picturesReady,
    dropBackground,
    setBackground,
    selected,
    addBadge,
    addPictures,
    removeElement,
    shiftLayer,
    duplicate,
    resetLook,
    styles,
    activeStyle,
    activeChanged,
    isUnsaved,
    saveStyle,
    updateStyle,
    renameStyle,
    removeStyle,
    applyStyle,
  };
};
