import {gridApi, datasets} from "./state.js"
import { setGridApi } from "./state.js";
import {DataManager} from "./DataManager.js"
import {UIManager} from "./UIManager.js"


export class TableManager {
  static TAGS = {
    P: { label: "P", bg: "#dc3545" }, // rosso
    LP: { label: "LP", bg: "#fd7e14" }, // arancione
    VUS: { label: "VUS", bg: "#ffc107", fg: "#000" }, // giallo
    LB: { label: "LB", bg: "#20c997" }, // verde acqua
    B: { label: "B", bg: "#198754" }, // verde
    IF: { label: "IF", bg: "#1482ff" },
  };

  static initGrid(ds_idx, headers, rows, state) {
    const { scroll, ...stateToRestore } = state;

    const columnDefs = this.buildColumnDefs(headers, rows);

    const gridOptions = {
      initialState: stateToRestore,
      theme: agGrid.themeQuartz.withParams({
        backgroundColor: "#1f2836",
        browserColorScheme: "dark",
        chromeBackgroundColor: {
          ref: "foregroundColor",
          mix: 0.07,
          onto: "backgroundColor",
        },
        foregroundColor: "#FFF",
      }),
      columnDefs,
      rowData: rows,
      getRowId: (params) => String(params.data.__id),
      defaultColDef: {
        editable: false,
        sortable: true,
        resizable: true,
        filter: "agTextColumnFilter",
        floatingFilter: true,
      },
      rowSelection: {
        mode: "singleRow",
        checkboxes: false,
        enableClickSelection: false, // il click non seleziona né deseleziona
      },
      rowHeight: 50,
      suppressRowClickSelection: true,
      animateRows: true,
      undoRedoCellEditing: true,
      undoRedoCellEditingLimit: 50,
      pagination: UIManager.els.pageSizeSel.value != 0,
      paginationPageSize: UIManager.els.pageSizeSel.value,
      paginationPageSizeSelector: false,
      onSelectionChanged: (e) => {
        this.updateDatasetsState(ds_idx, e.api);
      },
      onModelUpdated: (e) => {
        this.updateDatasetsState(ds_idx, e.api);
      },
      onRowDataUpdated: (e) => {
        this.updateDatasetsState(ds_idx, e.api);
      },
      onFilterChanged: (e) => {
        this.updateDatasetsState(ds_idx, e.api);
      },
      onColumnVisible: (e) => {
        this.updateDatasetsState(ds_idx, e.api);
      },
      onColumnMoved: (e) => {
        this.updateDatasetsState(ds_idx, e.api);
      },
      onColumnResized: (e) => {
        if (e.finished) this.updateDatasetsState(ds_idx, e.api);
      },
      onColumnPinned: this.updateDatasetsState,
      onCellValueChanged: (e) => {
        const rowID = e.data["__id"];
        datasets.getActive().rows[rowID][e.column.colId] = e.newValue;
        this.updateDatasetsState(ds_idx, e.api);
      },
      onRowSelected: (e) => {
        console.log(e.node.id, e.node.isSelected(), e.source);
        console.trace();
      }
    };

    columnDefs[0].checkboxSelection = true;

    const eGridDiv = document.getElementById("myGrid");
    eGridDiv.innerHTML = "";
    setGridApi(agGrid.createGrid(eGridDiv, gridOptions));

    UIManager.enableToolbar();
    this.updateStatus();
  }

  static buildColumnDefs(headers, rows) {
    const invalidValues = ["", undefined, null, ".", "NA", "NaN", " "];
    const isNumericColumn = (field) => {
      const sample = rows
        .slice(0, 50)
        .map((r) => r[field])
        .filter((v) => !invalidValues.includes(v));
      if (sample.length === 0) return false;
      return sample.every(
        (v) => v !== "" && !isNaN(v) && !isNaN(parseFloat(v)),
      );
    };
    const isLinkColumn = (field) => {
      const sample = rows
        .slice(0, 50)
        .map((r) => r[field])
        .filter((v) => !invalidValues.includes(v));
      if (sample.length === 0) return false;
      return sample.every((v) => /^https?:\/\//i.test(String(v)));
    };

    const numericFields = headers.filter(isNumericColumn);

    rows.forEach((row) => {
      numericFields.forEach((f) => {
        row[f] = parseFloat(row[f]);
        if (isNaN(row[f])) row[f] = "";
      });
      if (row["Tags"] == undefined) row["Tags"] = "";
      if (row["Notes"] == undefined) row["Notes"] = "";
    });

    return headers.map((h) => {
      const isNotes = h == "Notes";
      const isTags = h == "Tags";
      const numeric = !isNotes && isNumericColumn(h);
      const isLink = !isNotes && !numeric && isLinkColumn(h);

      const renderer = isLink
        ? this.cellRenderers.linkCellRenderer
        : isTags
          ? this.cellRenderers.tagsCellRenderer
          : !numeric
            ? this.cellRenderers.textAreaCellRenderer
            : undefined;

      return {
        field: h,
        headerName: h,
        editable: isNotes || isTags,
        pinned: isNotes || isTags ? "left" : "",
        sortable: true,
        resizable: true,
        lockVisible: isNotes || isTags,
        cellDataType: false,
        filter: numeric ? "agNumberColumnFilter" : this.CheckboxListFilter,
        filterParams: numeric
          ? {
              filterOptions: [
                "equals",
                "notEqual",
                "greaterThan",
                "greaterThanOrEqual",
                "lessThan",
                "lessThanOrEqual",
                "inRange",
                "blank",
                "notBlank",
              ],
              defaultOption: "equals",
              maxNumConditions: 10,
            }
          : {
              undefined,
            },
        floatingFilter: true,
        floatingFilterComponent: numeric ? "" : this.CheckboxListFloatingFilter,
        minWidth: 120,
        cellRenderer: renderer,
        cellEditor: isTags ? this.cellEditors.tagsCellEditor : undefined,
        cellEditorPopup: isTags,
        ...(isTags && {
          width: 130,
          valueFormatter: (p) =>
            (Array.isArray(p.value) ? p.value : [])
              .map((k) => TableManager.TAGS[k]?.label ?? k)
              .join(", "),
          equals: (a, b) => JSON.stringify(a ?? []) === JSON.stringify(b ?? []),
          comparator: (a, b) => {
            const f = (v) =>
              (v ?? []).map((k) => TableManager.TAGS[k]?.label ?? k).join(", ");
            return f(a).localeCompare(f(b));
          },
        }),
      };
    });
  }

  static addDataset(ds, name) {
    ds.headers.unshift("Notes");
    ds.headers.unshift("Tags");
    ds.filterModel = {};
    ds.selectedIds = new Set();
    ds.name = name;
    datasets._list.push(ds);
  }

  static async switchDataset(which) {
    if (datasets._activeidx === which) return;

    if (datasets._activeidx != -1) {
      datasets.getActive().selectedIds = new Set(
        gridApi.getSelectedRows().map((r) => r.__id),
      );
    }

    let ds = datasets.get(which);
    let savedState = await DataManager.getState(which);

    for (const k of Object.keys(savedState.notes)) {
      ds.rows[k].Notes = savedState.notes[k];
    }
    for (const k of Object.keys(savedState.tags)) {
      ds.rows[k].Tags = savedState.tags[k];
    }

    if (!Object.keys(savedState.state).includes("filter")) {
      savedState.state.filter = {
        filterModel: ds.filterModel,
      };
    } else {
      ds.filterModel = savedState.state.filter.filterModel;
    }
    this.initGrid(which, ds.headers, ds.rows, savedState.state);
    datasets._activeidx = which;
    document.getElementById("folder-filename").textContent = ds.name;

    if (ds.selectedIds && ds.selectedIds.size > 0) {
      gridApi.forEachNode((node) => {
        if (ds.selectedIds.has(node.data.__id)) {
          node.setSelected(true, false); // false = don't clear other selections while looping
        }
      });
    }
    gridApi.applyColumnState({ state: datasets.columnState, applyOrder: true });
  }

  static updateStatus() {
    if (!gridApi) {
      UIManager.els.status.textContent = "No file loaded";
      return;
    }
    let total = 0;
    let selected = 0;
    let selectedHidden = 0;

    gridApi.forEachNode((node) => {
      total++;
      if (node.isSelected()) {
        selected++;
        if (!node.displayed) selectedHidden++;
      }
    });

    const displayed = gridApi.getDisplayedRowCount();

    let text = `${displayed} shown / ${total} total rows`;
    if (selected > 0) {
      text += ` — ${selected} selected`;
      if (selectedHidden > 0) text += ` (${selectedHidden} hidden by filters)`;
    }
    UIManager.els.status.textContent = text;
  }

  static async updateDatasetsState(ds_idx, api) {
    datasets.columnState = api.getColumnState();
    datasets.get(ds_idx).filterModel = api.getFilterModel();
    TableManager.updateStatus();
    await DataManager.saveState(datasets._activeidx, api.getState());
  }

  static cellRenderers = {
    textAreaCellRenderer: (params) => {
      const wrapper = document.createElement("div");
      wrapper.className = "cell-textarea-wrapper";

      const textarea = document.createElement("textarea");
      textarea.readOnly = true;
      textarea.value = params.value ?? "";
      textarea.className = "cell-textarea";
      textarea.rows = 1;

      wrapper.appendChild(textarea);

      requestAnimationFrame(() => {
        textarea.style.height = "auto";
        const naturalHeight = textarea.scrollHeight;
        const maxHeight = wrapper.clientHeight || naturalHeight;
        textarea.style.height = Math.min(naturalHeight, maxHeight) + "px";
      });

      return wrapper;
    },

    linkCellRenderer: (params) => {
      if (!params.value || params.value === "NA") return "";
      const url = params.value;
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = url;
      a.style.color = "var(--accent)";
      a.addEventListener("click", (e) => e.stopPropagation()); // prevent row selection toggling on click
      return a;
    },

    tagsCellRenderer: (params) => {
      const keys = Array.isArray(params.value) ? params.value : [];
      const wrap = document.createElement("div");
      wrap.style.cssText =
        "display:flex;gap:4px;align-items:center;height:100%;overflow:hidden";

      for (const key of keys) {
        const t = TableManager.TAGS[key];
        if (!t) continue; // ignora chiavi sconosciute
        const chip = document.createElement("span");
        chip.textContent = t.label;
        chip.classList.add("tagChip");
        chip.style.cssText = `background:${t.bg};color:${t.fg};`;
        wrap.appendChild(chip);
      }
      return wrap;
    },
  };

  static cellEditors = {
    tagsCellEditor: class {
      init(params) {
        this.params = params;
        this.selected = new Set(
          Array.isArray(params.value) ? params.value : [],
        );

        this.el = document.createElement("div");
        this.el.style.cssText =
          "padding:8px;background:var(--bg, #fff);border:1px solid #ccc;border-radius:6px;" +
          "display:flex;flex-direction:column;gap:6px;";

        for (const [key, t] of Object.entries(TableManager.TAGS)) {
          const label = document.createElement("label");
          label.style.cssText =
            "display:flex;gap:6px;align-items:center;cursor:pointer";

          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = this.selected.has(key);
          cb.addEventListener("change", () => {
            cb.checked ? this.selected.add(key) : this.selected.delete(key);
          });

          const chip = document.createElement("span");
          chip.textContent = t.label;
          chip.classList.add("tagChip");
          chip.style.cssText = `background:${t.bg};color:${t.fg};`;

          label.append(cb, chip);
          this.el.appendChild(label);
        }

        this.el.addEventListener("keydown", (e) => {
          if (e.key === "Enter") this.params.stopEditing();
        });
      }

      getGui() {
        return this.el;
      }
      getValue() {
        return [...this.selected];
      }
      isPopup() {
        return true;
      }
      afterGuiAttached() {
        this.el.querySelector("input")?.focus();
      }
    },
  };

  static CheckboxListFilter = class {
    init(params) {
      this.params = params;
      this.mode = "values"; // "values" | "contains"
      this.selected = null; // values mode: null = everything selected
      this.terms = [""]; // contains mode: clauses combined in OR
      this.allValues = [];
      this.built = false;
      this.eGui = document.createElement("div");
      this.eGui.className = "checkbox-filter-panel";
    }

    computeValues() {
      const field = this.params.colDef.field;
      const values = new Set();
      this.params.api.forEachNode((n) => values.add(String(n.data[field])));
      this.allValues = Array.from(values).sort();
    }

    afterGuiAttached() {
      this.computeValues();
      this.buildUI();
    }

    /* ---------- UI ---------- */

    buildUI() {
      this.eGui.innerHTML = "";

      const tabs = document.createElement("div");
      tabs.className = "checkbox-filter-tabs";
      [
        ["values", "Values"],
        ["contains", "Contains"],
      ].forEach(([mode, label]) => {
        const btn = document.createElement("button");
        btn.textContent = label;
        btn.className =
          "checkbox-filter-tab" + (this.mode === mode ? " active" : "");
        btn.addEventListener("click", () => {
          if (this.mode === mode) return;
          this.mode = mode; // the other mode's state is kept but ignored
          this.buildUI();
          this.params.filterChangedCallback();
        });
        tabs.appendChild(btn);
      });
      this.eGui.appendChild(tabs);

      this.bodyEl = document.createElement("div");
      this.eGui.appendChild(this.bodyEl);
      this.built = true;

      if (this.mode === "values") this.buildValuesUI();
      else this.buildContainsUI();
    }

    /* ----- values mode ----- */

    buildValuesUI() {
      const searchBox = document.createElement("input");
      searchBox.type = "text";
      searchBox.placeholder = "Search values...";
      searchBox.className = "checkbox-filter-search";
      searchBox.addEventListener("input", () =>
        this.renderList(searchBox.value),
      );
      this.bodyEl.appendChild(searchBox);

      const toggle = document.createElement("label");
      toggle.className = "checkbox-filter-onlyvisible";
      const tcb = document.createElement("input");
      tcb.type = "checkbox";
      tcb.checked = this.onlyVisible;
      tcb.addEventListener("change", () => {
        this.onlyVisible = tcb.checked;
        this.renderList(searchBox.value); // il tuo input di ricerca
      });
      toggle.append(tcb, document.createTextNode(" Only visible values"));
      this.bodyEl.appendChild(toggle);

      const actions = document.createElement("div");
      actions.className = "checkbox-filter-actions";
      const selectAllBtn = document.createElement("button");
      selectAllBtn.textContent = "Select all";
      selectAllBtn.addEventListener("click", () => {
        this.selected = null;
        this.renderList(searchBox.value);
        this.params.filterChangedCallback();
      });
      const clearBtn = document.createElement("button");
      clearBtn.textContent = "Exclude all";
      clearBtn.addEventListener("click", () => {
        this.selected = new Set();
        this.renderList(searchBox.value);
        this.params.filterChangedCallback();
      });
      actions.append(selectAllBtn, clearBtn);
      this.bodyEl.appendChild(actions);

      this.listEl = document.createElement("div");
      this.listEl.className = "checkbox-filter-list";
      this.bodyEl.appendChild(this.listEl);
      this.hiddenEl = null;

      this.renderList("");
    }

    isChecked(v) {
      return this.selected === null || this.selected.has(v);
    }

    setChecked(v, checked) {
      if (this.selected === null) this.selected = new Set(this.allValues);
      if (checked) this.selected.add(v);
      else this.selected.delete(v);
      if (this.allValues.every((x) => this.selected.has(x)))
        this.selected = null;
    }

    getVisibleValues() {
      const set = new Set();
      this.params.api.forEachNodeAfterFilterAndSort((node) => {
        set.add(String(this.params.getValue(node) ?? ""));
      });
      return set;
    }

    renderList(searchTerm) {
      const visible = this.onlyVisible ? this.getVisibleValues() : null;

      this.listEl.innerHTML = "";

      const missing = this.selected
        ? [...this.selected].filter((v) => !this.allValues.includes(v)).length
        : 0;
      if (missing > 0) {
        const warn = document.createElement("div");
        warn.className = "checkbox-filter-warning";
        warn.textContent =
          this.selected.size === missing
            ? "None of the selected values are present"
            : `${missing} selected value${missing > 1 ? "s are" : " is"} not present`;
        this.listEl.appendChild(warn);
      }

      const term = searchTerm.toLowerCase();
      this.allValues
        .filter((v) => v.toLowerCase().includes(term))
        .filter((v) => !visible || visible.has(v) )
        .forEach((v) => {
          const row = document.createElement("label");
          row.className = "checkbox-filter-row";

          const cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = this.isChecked(v);
          cb.addEventListener("change", () => {
            this.setChecked(v, cb.checked);
            this.updateHiddenSelectedInfo();
            this.params.filterChangedCallback();
          });

          const text = document.createElement("span");
          text.textContent = v;
          row.append(cb, text);
          this.listEl.appendChild(row);
        });

      this.updateHiddenSelectedInfo(this.listEl);
    }

    /* Rows that are selected in the grid but do not pass THIS filter */
    updateHiddenSelectedInfo(element) {
      if (!this.hiddenEl) {
        this.hiddenEl = document.createElement("div");
        this.hiddenEl.className = "checkbox-filter-warning";
        element.before(this.hiddenEl);
      }

      const field = this.params.colDef.field;
      const nodes = this.params.api.getSelectedNodes();
      let hidden;

      if (this.mode === "values") {
        hidden = nodes.filter(
          (n) => !this.isChecked(String(n.data[field])),
        ).length;
      } else {
        const terms = this.activeTerms();
        hidden =
          terms.length === 0
            ? 0
            : nodes.filter((n) => {
                const v = String(n.data[field]).toLowerCase();
                return !terms.some((t) => v.includes(t));
              }).length;
      }

      this.hiddenEl.hidden = hidden === 0;
      this.hiddenEl.textContent = `${hidden} selected row${hidden > 1 ? "s are" : " is"} hidden by this filter`;
    }

    /* ----- contains mode ----- */

    buildContainsUI() {
      this.termsEl = document.createElement("div");
      this.termsEl.className = "checkbox-filter-terms";
      this.bodyEl.appendChild(this.termsEl);

      const addBtn = document.createElement("button");
      addBtn.textContent = "+ Add condition (OR)";
      addBtn.addEventListener("click", () => {
        this.terms.push("");
        this.renderTerms();
      });
      this.bodyEl.appendChild(addBtn);
      this.hiddenEl = null;

      this.renderTerms();
    }

    renderTerms() {
      this.termsEl.innerHTML = "";
      this.terms.forEach((t, i) => {
        const row = document.createElement("div");
        row.className = "checkbox-filter-term-row";

        const input = document.createElement("input");
        input.type = "text";
        input.placeholder = "Contains...";
        input.value = t;
        // no re-render while typing, otherwise the input loses focus
        input.addEventListener("input", () => {
          this.terms[i] = input.value;
          this.params.filterChangedCallback();
          this.updateHiddenSelectedInfo(this.termsEl);
        });

        const rm = document.createElement("button");
        rm.textContent = "×";
        rm.addEventListener("click", () => {
          this.terms.splice(i, 1);
          if (this.terms.length === 0) this.terms.push("");
          this.renderTerms();
          this.params.filterChangedCallback();
        });

        row.append(input, rm);
        this.termsEl.appendChild(row);
      });
      this.updateHiddenSelectedInfo(this.termsEl);
    }

    activeTerms() {
      return this.terms
        .map((t) => t.trim().toLowerCase())
        .filter((t) => t !== "");
    }

    /* ---------- AG Grid filter interface ---------- */

    getGui() {
      return this.eGui;
    }

    isFilterActive() {
      return this.mode === "values"
        ? this.selected !== null
        : this.activeTerms().length > 0;
    }

    doesFilterPass(p) {
      const value = String(p.data[this.params.colDef.field]);
      if (this.mode === "values") {
        return this.selected === null || this.selected.has(value);
      }
      const v = value.toLowerCase();
      return this.activeTerms().some((t) => v.includes(t));
    }

    getModel() {
      if (!this.isFilterActive()) return null;
      return {
        mode: this.mode,
        values: Array.from(this.selected ?? []),
        terms: this.terms.filter((t) => t.trim() !== ""),
      };
    }

    setModel(model) {
      this.mode = model?.mode ?? "values";
      this.selected = new Set(model?.values ?? []);
      this.terms = model?.terms ?? [];
      if (this.built) this.buildUI();
    }
  };

  static CheckboxListFloatingFilter = class {
    init() {
      this.eGui = document.createElement("div");
      this.eGui.style.cssText =
        "margin:auto 0;opacity:.8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
    }
    getGui() {
      return this.eGui;
    }
    onParentModelChanged(model) {
      if (!model) this.eGui.textContent = "";
      else if (model.mode === "values")
        this.eGui.textContent = `${model.values.length} selected`;
      else this.eGui.textContent = `${model.terms.join(" | ")}`;
    }
  };
}
