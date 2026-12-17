(() => {
  const references = window.GAGGLE_COMPONENT_REFERENCES;
  if (!references) return;
  const guides = {
  "ja55": {
    "id": "ja55-fuel-pump-sender-test",
    "title": "燃油泵與油位浮筒量測",
    "path": "manuals/ct125-fuel-electrical/ja55-fuel-pump-sender-test.9102a902d198.pdf",
    "imageDir": "assets/source-evidence/ct125-fuel-electrical/ja55-fuel-pump-sender-test.9102a902d198",
    "pages": 1,
    "sourcePages": [
      1
    ],
    "referenceOnly": true,
    "procedureCompletionCredit": false,
    "sourceSha256": "9102a902d198719a6c4399be595bf1dc3fcadf2783eb92b84deadcf69cce9933",
    "evidenceLinks": {
      "1": [
        {
          "url": "https://gagaauto.github.io/gaggle-assets-02/manuals/service_manual.pdf#page=163",
          "title": "JA55 原廠全車配線圖"
        }
      ]
    }
  },
  "ja65": {
    "id": "ja65-fuel-pump-sender-test",
    "title": "燃油泵與油位浮筒量測",
    "path": "manuals/ct125-fuel-electrical/ja65-fuel-pump-sender-test.b4d5f25926cc.pdf",
    "imageDir": "assets/source-evidence/ct125-fuel-electrical/ja65-fuel-pump-sender-test.b4d5f25926cc",
    "pages": 1,
    "sourcePages": [
      1
    ],
    "referenceOnly": true,
    "procedureCompletionCredit": false,
    "sourceSha256": "b4d5f25926cc7308ef728e0dcb8fef8d264c157e750b3c6da8c3ce271822430e",
    "evidenceLinks": {
      "1": [
        {
          "url": "https://gagaauto.github.io/gaggle-assets-02/manuals/research_20261023/ja65_service.pdf#page=273",
          "title": "JA65 原廠配線圖・PDF 第 273 頁"
        },
        {
          "url": "https://gagaauto.github.io/gaggle-assets-02/manuals/research_20261023/ja65_service.pdf#page=274",
          "title": "JA65 原廠配線圖・PDF 第 274 頁"
        },
        {
          "url": "https://gagaauto.github.io/gaggle-assets-02/manuals/research_20261023/ja65_service.pdf#page=275",
          "title": "JA65 原廠配線圖・PDF 第 275 頁"
        },
        {
          "url": "https://gagaauto.github.io/gaggle-assets-02/manuals/research_20261023/ja65_service.pdf#page=276",
          "title": "JA65 原廠配線圖・PDF 第 276 頁"
        }
      ]
    }
  }
};
  for (const [variant, guide] of Object.entries(guides)) {
    references.guides[guide.id] = guide;
    const entry = { id: guide.id + '-1', guide: guide.id, page: 1, pages: [1],
      label: guide.title, section: 'diagnostic' };
    for (const key of ['F-21|*', 'F-21|1', 'F-38|*']) {
      const route = (references.routes[variant + '|' + key] ??= []);
      if (!route.some(item => item.id === entry.id)) {
        const position = key === 'F-38|*' && route.length ? 1 : 0;
        route.splice(position, 0, entry);
      }
    }
  }
})();
