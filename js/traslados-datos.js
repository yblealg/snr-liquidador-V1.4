// Base de traslados 040 -> 041. destino(n): "041-x" si fue trasladada, null si no, undefined si no se pudo verificar.
const Traslados = (() => {
  let datos = null, estado = "pendiente", promesa = null, inv = null, claves = null;
  function cargar() {
    if (!promesa) promesa = fetch("data/traslados.json?v=" + CONFIG.version).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((d) => { datos = d; estado = "ok"; return estado; })
      .catch((e) => { console.error("Traslados:", e); estado = "error"; promesa = null; return estado; });
    return promesa;
  }
  const destino = (n) => { if (!datos) return undefined; const d = datos.t[n]; return d ? datos.destino + "-" + d : null; };
  const origen = (n) => { if (!datos) return undefined; if (!inv) { inv = {}; for (const o in datos.t) inv[datos.t[o]] = o; } const o = inv[n]; return o ? datos.origen + "-" + o : null; };
  const sugerir = (pref, max) => { if (!datos) return []; if (!claves) claves = Object.keys(datos.t); const r = []; for (const k of claves) if (k.startsWith(pref)) { r.push({ o: k, d: datos.t[k] }); if (r.length >= max) break; } return r; };
  return { cargar, estado: () => estado, corte: () => (datos ? datos.corte : null), destino, origen, sugerir };
})();
