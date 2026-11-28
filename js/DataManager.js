import {gridApi, datasets} from "./state.js"
import {TableManager} from "./TableManager.js"
import {UIManager} from "./UIManager.js"


export class DataManager {
  static stateURI = {
    0: "hom_state.json",
    1: "het_state.json",
    2: "comp_state.json",
    3: "impr_state.json",
  };
  static filterURI = {
    0: "hom_filters.json",
    1: "het_filters.json",
    2: "comp_filters.json",
    3: "impr_filters.json",
  };
  static outFilterURI = {
    0: "out_hom_filters.json",
    1: "out_het_filters.json",
    2: "out_comp_filters.json",
    3: "out_impr_filters.json",
  };

  static downloadFilters() {
    const configs = gridApi.getFilterModel();

    const json = JSON.stringify(configs, null, 2); // pretty-printed
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "configs.json";
    a.click();

    URL.revokeObjectURL(url);
  }

  /* Apply filter configuration to the specified dataset */
  static async loadFilters(event) {
    const file = event.target.files?.[0];
    try {
      const obj = JSON.parse(await file.text());
      gridApi.setFilterModel(obj);
      datasets.getActive().filterModel = obj.filterModel;
    } catch (err) {
      console.error("Invalid JSON:", err);
    }
  }

  static loadFile(file) {
    function parseTSV(text) {
      // Normalize line endings, drop trailing empty lines
      const lines = text
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .split("\n");
      while (lines.length && lines[lines.length - 1] === "") lines.pop();
      if (lines.length === 0) return { headers: [], rows: [] };

      const splitLine = (line) => line.split("\t");
      const headers = splitLine(lines[0]);
      const rows = [];
      let rowIdCounter = 0;
      for (let i = 1; i < lines.length; i++) {
        const cells = splitLine(lines[i]);
        const row = { __id: rowIdCounter++ };
        headers.forEach((h, idx) => {
          row[h] = cells[idx] !== undefined ? cells[idx] : "";
        });
        rows.push(row);
      }
      return { headers, rows };
    }

    const originalFileName = file.name;

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target.result;
        const { headers, rows } = parseTSV(text);
        if (headers.length === 0) {
          alert(
            `Could not parse any columns from file ${originalFileName}. Make sure it is tab-separated.`,
          );
          return;
        }
        TableManager.addDataset({ headers, rows }, originalFileName);
        resolve({ headers, rows });
      };
      reader.onerror = reject;
      reader.readAsText(file);
    });
  }

  static async downloadData(e) {
    function tsvEscape(val) {
      if (val === null || val === undefined) return "";
      let s = String(val);
      // TSV has no standard quoting; safest is to strip/replace tabs & newlines
      s = s.replace(/\t/g, " ").replace(/\r?\n/g, " ");
      return s;
    }

    const selected = e.srcElement === UIManager.els.downloadSelBtn;
    if (!gridApi) return;

    const gtypeLabels = { 0: "HOM", 1: "HET", 2: "COMP", 3: "IMPR" };
    const lines = []; // declared OUTSIDE the loop now
    let headerWritten = false;
    const originalDataset = datasets._activeidx; // save so we can restore after export

    const filters = [];
    for (let i = 0; i < 4; i++) {
      if (!datasets.get(i).rows) {
        filters.push({});
        continue;
      }
      await TableManager.switchDataset(i);

      filters.push(gridApi.getFilterModel());

      // 1. Determine visible columns in current display order
      const allColumns = gridApi.getAllDisplayedColumns();
      const fields = allColumns
        .map((c) => c.getColDef().field)
        .filter((f) => f && f !== undefined);

      if (fields.length === 0) {
        alert("No visible columns to export.");
        return;
      }

      // write header once, with GTYPE appended
      if (!headerWritten) {
        lines.push([...fields, "GR_SHEET"].map(tsvEscape).join("\t"));
        headerWritten = true;
      }

      // 2. Collect rows respecting current sort/filter (or selection)
      const rows = [];

      if (selected) {
        gridApi.getSelectedNodes().forEach((node) => rows.push(node.data));
      } else {
        gridApi.forEachNodeAfterFilterAndSort((node) => {
          if (node.data) rows.push(node.data);
        });
      }

      // 3. Build TSV lines for this dataset, with GR_SHEET value appended
      rows.forEach((r) => {
        const values = fields.map((f) => tsvEscape(r[f]));
        values.push(gtypeLabels[i]);
        lines.push(values.join("\t"));
      });
    }

    await TableManager.switchDataset(originalDataset); // restore whatever the user was looking at

    if (lines.length <= 1) {
      alert("No rows to export with the current settings.");
      return;
    }

    const tsvContent = lines.join("\n");

    try {
      let response = await fetch("output.tsv", {
        method: "PUT",
        body: tsvContent,
      });

      if (!response.ok) {
        throw new Error(
          `Errore HTTP: ${response.status} ${response.statusText}`,
        );
      }

      for (const [idx, filterModel] of filters.entries()) {
        response = await fetch(DataManager.outFilterURI[idx], {
          method: "PUT",
          body: JSON.stringify(filterModel),
        });

        if (!response.ok) {
          throw new Error(
            `Errore HTTP: ${response.status} ${response.statusText}`,
          );
        }
      }

      alert("File salvato con successo!");
    } catch (error) {
      alert(`Errore durante il salvataggio: ${error.message}`);
    }
  }

  static async saveState(whichDataset, state) {

    const notes = {};
    const tags = {};
    datasets.getActive().rows.forEach((r) => {
      if (r["Notes"]) notes[r.__id] = r["Notes"];
      if (r["Tags"]) tags[r.__id] = r["Tags"];
    });

    const obj = {
      state: state,
      notes: notes,
      tags: tags,
    };

    await fetch(this.stateURI[whichDataset], {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(obj),
    });
  }

  static async getState(whichDataset) {
    try {
      const res = await fetch(this.stateURI[whichDataset]);
      const state = await res.json();
      return state;
    } catch (err) {
      console.error("Invalid JSON:", err);
    }
  }
}