export let gridApi = null;

export function setGridApi(api) {
  gridApi?.destroy();   
  gridApi = api;
}

export const datasets = {
  _activeidx: -1,
  getActive: () => {
    return datasets._list[datasets._activeidx];
  },
  get: (idx) => {
    return datasets._list[idx];
  },
  addEmpty: () => {
    datasets._list.push({});
  },
  _list: [],
  columnState: [],
};