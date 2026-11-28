import {datasets} from "./state.js"
import {TableManager} from "./TableManager.js"
import {UIManager} from "./UIManager.js"
import {DataManager} from "./DataManager.js"

function main() {
  document.addEventListener("DOMContentLoaded", async () => {
    UIManager.setup();

    const fileNamesRes = await fetch("user_file_names.json");
    const fileNames = await fileNamesRes.json();

    const missing = [];
    for (let i = 0; i < 4; i++) {
      const response = await fetch(`input${i + 1}.tsv`);
      if (response.status == 404) {
        missing.push(i);
        datasets.addEmpty();
        continue;
      }
      const blob = await response.blob();
      const file = new File([blob], fileNames[i], {
        type: blob.type || "text/tsv",
        lastModified: Date.now(),
      });

      await DataManager.loadFile(file);
      const filtersRes = await fetch(DataManager.filterURI[i]);
      if (filtersRes.ok) {
        const filters = await filtersRes.json();
        datasets.get(i).filterModel = filters;
      }
    }
    if (missing.includes(2)) UIManager.els.COMPbtn.classList.add("disabled");
    if (missing.includes(3)) UIManager.els.IMPRbtn.classList.add("disabled");

    await TableManager.switchDataset(0);
    document.getElementById("fileTabs").classList.remove("hidden");
  });
}

main();