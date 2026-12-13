(() => {
 const references = window.GAGGLE_COMPONENT_REFERENCES;
 const current = references?.guides?.['ja58-ckp-removal'];
 if (current?.path !== "manuals/diagnostic-pages-20261130/ja58-ckp-removal.8067d7b0f0.pdf") return;
 Object.assign(current, {"path":"manuals/fleet-shared/ja58-ckp-sensor-seal.fdaa20ba2623.pdf","imageDir":"assets/source-evidence/fleet-shared/ja58-ckp-sensor-seal.fdaa20ba2623","pages":2,"sourceSha256":"fdaa20ba2623bd580cbfc947e27ad6a06fdf7636abdc72dc9420e16d99fb571d","pageLabels":{"1":"感測器、固定耳與 O 型環定位","2":"曲軸感測器拆卸與回裝"},"external":false,"title":"曲軸感測器與 O 型環拆裝","sourcePages":[1,2],"pdfPageBySource":{"1":1,"2":2},"referenceLabel":"施工說明"});
 for (const number of [8, 20, 22]) {
  const entry = references["routes"]?.['ja58|E-15|' + number]?.find(item => item.guide === 'ja58-ckp-removal');
  if (entry) Object.assign(entry, { page: 1, pages: [1, 2], label: current.title });
 }
})();
