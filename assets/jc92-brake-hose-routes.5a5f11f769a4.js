(() => {
  const routes = window.GAGGLE_COMPONENT_REFERENCES?.routes;
  if (!routes) return;
  const replacements = {"jc92|F-15|2":"jc92-rear-master-removal-mobile-1","jc92|F-5-10|19":"jc92-front-master-removal-mobile-1","jc92|F-5-10|20":"jc92-front-master-removal-mobile-1"};
  for (const [key, id] of Object.entries(replacements)) {
    if (!Array.isArray(routes[key])) continue;
    const remaining = routes[key].filter(route => route.id !== id);
    if (remaining.length) routes[key] = remaining;
    else delete routes[key];
  }
})();
