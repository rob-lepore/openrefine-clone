import {gridApi} from "./state.js"
import {TableManager} from "./TableManager.js"
import {DataManager} from "./DataManager.js"

export class UIManager {
  static els = {
    // HEADER
    fileInput: document.getElementById("fileInput"),
    importMenu: document.getElementById("importBtn"),
    importProject: document.getElementById("importProjectBtn"),
    importFilters: document.getElementById("confBtn"),
    confInput: document.getElementById("confInput"),
    exportMenu: document.getElementById("exportBtn"),
    exportProject: document.getElementById("exportProjectBtn"),
    downloadConfBtn: document.getElementById("downloadConfBtn"),
    downloadBtn: document.getElementById("downloadBtn"),
    downloadSelBtn: document.getElementById("downloadSelBtn"),
    // FILE INPUT MODAL
    loadModal: document.getElementById("loadModal"),
    modalLoadBtn: document.getElementById("modalLoadBtn"),
    fileHOM: document.getElementById("fileHOM"),
    fileHET: document.getElementById("fileHET"),
    fileCOMP: document.getElementById("fileCOMP"),
    // TOOLBAR
    // quickFilter: document.getElementById("quickFilter"),
    pageSizeSel: document.getElementById("pageSizeSel"),
    colToggleBtn: document.getElementById("colToggleBtn"),
    colToggleMenu: document.getElementById("colToggleMenu"),
    resetBtn: document.getElementById("resetBtn"),
    status: document.getElementById("status"),
    // GRID
    HOMbtn: document.getElementById("HOMbtn"),
    HETbtn: document.getElementById("HETbtn"),
    COMPbtn: document.getElementById("COMPbtn"),
    IMPRbtn: document.getElementById("IMPRbtn"),
    gridWrap: document.getElementById("gridWrap"),
  };

  static setup() {
    document.querySelectorAll(".dropdown-wrap").forEach((wrap) => {
      const trigger = wrap.querySelector(".dropdown-trigger");
      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        const isOpen = wrap.classList.contains("open");
        // close all dropdowns first
        document
          .querySelectorAll(".dropdown-wrap")
          .forEach((w) => w.classList.remove("open"));
        // then reopen this one if it wasn't already open
        if (!isOpen) wrap.classList.add("open");
      });
    });

    // close any open dropdown when clicking outside
    document.addEventListener("click", () => {
      document
        .querySelectorAll(".dropdown-wrap")
        .forEach((w) => w.classList.remove("open"));
    });

    // prevent clicks inside the menu from closing it via the document listener above
    document.querySelectorAll(".dropdown-menu").forEach((menu) => {
      menu.addEventListener("click", (e) => e.stopPropagation());
    });
    this.els.HOMbtn.addEventListener("click", async () => {
      await TableManager.switchDataset(0);
    });
    this.els.HETbtn.addEventListener("click", async () => {
      await TableManager.switchDataset(1);
    });
    this.els.COMPbtn.addEventListener("click", async () => {
      if (this.els.COMPbtn.classList.contains("disabled")) return;
      await TableManager.switchDataset(2);
    });
    this.els.IMPRbtn.addEventListener("click", async () => {
      if (this.els.IMPRbtn.classList.contains("disabled")) return;
      await TableManager.switchDataset(3);
    });

    this.els.confInput.addEventListener("change", DataManager.loadFilters);

    this.els.pageSizeSel.addEventListener("change", () => {
      if (!gridApi) return;
      const val = parseInt(UIManager.els.pageSizeSel.value, 10);
      if (val === 0) {
        gridApi.setGridOption("pagination", false);
      } else {
        gridApi.setGridOption("pagination", true);
        gridApi.setGridOption("paginationPageSize", val);
      }
    });

    this.els.colToggleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (this.els.colToggleMenu.classList.contains("hidden")) {
        this.buildColumnToggleMenu();
        this.els.colToggleMenu.classList.remove("hidden");
      } else {
        this.els.colToggleMenu.classList.add("hidden");
      }
    });

    // close when clicking outside
    document.addEventListener("click", (e) => {
      if (
        !this.els.colToggleMenu.contains(e.target) &&
        e.target !== this.els.colToggleBtn
      ) {
        this.els.colToggleMenu.classList.add("hidden");
      }
    });

    document
      .getElementById("colSelectAll")
      .addEventListener("click", () => this.setAllColumns(true));
    document
      .getElementById("colDeselectAll")
      .addEventListener("click", () => this.setAllColumns(false));

    this.els.downloadBtn.addEventListener("click", DataManager.downloadData);
    this.els.downloadSelBtn.addEventListener("click", DataManager.downloadData);

    this.els.downloadConfBtn.addEventListener(
      "click",
      DataManager.downloadFilters,
    );
  }

  static enableToolbar() {
    [
      this.els.downloadConfBtn,
      this.els.downloadBtn,
      this.els.pageSizeSel,
      this.els.colToggleBtn,
      this.els.importMenu,
      this.els.exportMenu,
    ].forEach((el) => (el.disabled = false));
  }

  static buildColumnToggleMenu() {
    if (!gridApi) return;
    const listEl = document.getElementById("colToggleList");
    listEl.innerHTML = "";

    const filterModel = gridApi.getFilterModel(); // { field: {...filterConfig} } for active filters
    const allColumns = gridApi.getAllGridColumns(); // respects current order

    allColumns.forEach((col) => {
      const colDef = col.getColDef();
      if (!colDef.field) return;

      const locked = colDef.lockVisible === true;
      const isVisible = col.isVisible();
      const hasFilter = Object.prototype.hasOwnProperty.call(
        filterModel,
        colDef.field,
      );

      const item = document.createElement("div");
      item.className = "col-toggle-item" + (locked ? " locked" : "");
      item.draggable = true;
      item.dataset.field = colDef.field;

      const handle = document.createElement("span");
      handle.className = "col-drag-handle";
      handle.textContent = "⠿";

      const label = document.createElement("label");

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = isVisible;
      checkbox.disabled = locked;
      checkbox.addEventListener("change", () => {
        gridApi.setColumnsVisible([colDef.field], checkbox.checked);
      });

      const text = document.createElement("span");
      text.textContent = colDef.headerName || colDef.field;
      if (hasFilter) {
        const span = document.createElement("span");
        span.className = "col-filter-icon";
        span.title = "Filter active on this column";
        span.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="-2 -2 24 24"><title xmlns="">${span.title}</title><path fill="currentColor" d="m2.08 2l6.482 8.101A2 2 0 0 1 9 11.351V18l2-1.5v-5.15a2 2 0 0 1 .438-1.249L17.92 2zm0-2h15.84a2 2 0 0 1 1.561 3.25L13 11.35v5.15a2 2 0 0 1-.8 1.6l-2 1.5A2 2 0 0 1 7 18v-6.65L.519 3.25A2 2 0 0 1 2.08 0"/></svg>`;
        // item.appendChild(span);
        text.appendChild(span);
      }

      label.appendChild(checkbox);
      label.appendChild(text);

      item.appendChild(handle);
      item.appendChild(label);

      listEl.appendChild(item);
    });

    this.wireDragAndDrop(listEl);
  }

  static wireDragAndDrop(listEl) {
    let draggedEl = null;

    listEl.querySelectorAll(".col-toggle-item").forEach((item) => {
      item.addEventListener("dragstart", (e) => {
        draggedEl = item;
        item.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
      });

      item.addEventListener("dragend", () => {
        item.classList.remove("dragging");
        listEl
          .querySelectorAll(".col-toggle-item")
          .forEach((el) => el.classList.remove("drag-over"));
        this.applyColumnOrder(listEl);
      });

      item.addEventListener("dragover", (e) => {
        e.preventDefault();
        if (item === draggedEl) return;
        item.classList.add("drag-over");
      });

      item.addEventListener("dragleave", () => {
        item.classList.remove("drag-over");
      });

      item.addEventListener("drop", (e) => {
        e.preventDefault();
        if (item === draggedEl) return;
        item.classList.remove("drag-over");

        const rect = item.getBoundingClientRect();
        const after = e.clientY - rect.top > rect.height / 2;
        listEl.insertBefore(draggedEl, after ? item.nextSibling : item);
      });
    });
  }

  static applyColumnOrder(listEl) {
    if (!gridApi) return;
    const orderedFields = Array.from(
      listEl.querySelectorAll(".col-toggle-item"),
    ).map((item) => item.dataset.field);

    gridApi.moveColumns(orderedFields, 0); // move all columns into this order, starting at index 0
  }

  static setAllColumns(visible) {
    if (!gridApi) return;
    const allColumns = gridApi.getColumns();
    const fields = allColumns
      .map((col) => col.getColDef())
      .filter((colDef) => colDef.field && colDef.lockVisible !== true) // skip locked columns
      .map((colDef) => colDef.field);

    gridApi.setColumnsVisible(fields, visible);

    // sync checkboxes in the open menu without rebuilding the whole list
    document
      .querySelectorAll("#colToggleList input[type=checkbox]")
      .forEach((cb) => {
        if (!cb.disabled) cb.checked = visible;
      });
  }
}