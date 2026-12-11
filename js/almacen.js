// Única pieza que guarda datos. Hoy usa el navegador; para pasar a Firebase solo se cambia este archivo.
const Fechas = {
  iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); },
  hoy() { return this.iso(new Date()); },
  dmy(iso) { if (!iso) return "—"; const p = iso.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; },
  desde(per) {
    const n = new Date(), d = new Date(n.getFullYear(), n.getMonth(), n.getDate());
    if (per === "hoy") return this.iso(d);
    if (per === "semana") { d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return this.iso(d); } // semana desde el lunes
    if (per === "mes") return this.iso(new Date(n.getFullYear(), n.getMonth(), 1));
    if (per === "trimestre") return this.iso(new Date(n.getFullYear(), Math.floor(n.getMonth() / 3) * 3, 1));
    if (per === "anio") return this.iso(new Date(n.getFullYear(), 0, 1));
    return "";
  }
};
const Almacen = (() => {
  const K = "sir_liquidaciones", C = "sir_contadores";
  const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) || def; } catch (e) { return def; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { throw new Error("El almacenamiento del navegador está lleno. Descargue un respaldo y borre liquidaciones antiguas."); } };
  const valido = (r) => !!r && typeof r.lr === "string" && /^LR-\d{4}-\d{3}-\d{4}$/.test(r.lr) && /^\d{4}-\d{2}-\d{2}$/.test(r.fechaLiq || "") && Array.isArray(r.matriculas) && Array.isArray(r.filas) && Array.isArray(r.certDetalle) && !!r.totales && typeof r.totales.total === "number";
  const analizar = (d) => { if (!d || !Array.isArray(d.liquidaciones)) throw new Error("El archivo no es un respaldo válido."); return d.liquidaciones.filter(valido); };
  return {
    listar: () => leer(K, []),
    guardar(rec) { const l = leer(K, []), i = l.findIndex((x) => x.lr === rec.lr); if (i >= 0) l[i] = rec; else l.push(rec); escribir(K, l); },
    borrar(lr) { escribir(K, leer(K, []).filter((x) => x.lr !== lr)); },
    exportar: () => ({ app: "SNR SIR", version: CONFIG.version, exportado: new Date().toISOString(), liquidaciones: leer(K, []), contadores: leer(C, {}) }),
    analizarRespaldo(d) {
      const v = analizar(d), ex = new Set(leer(K, []).map((x) => x.lr));
      return { total: v.length, omitidas: d.liquidaciones.length - v.length, nuevas: v.filter((r) => !ex.has(r.lr)).length, existentes: v.filter((r) => ex.has(r.lr)).length };
    },
    importar(d, reemplazar) {
      const v = analizar(d), l = leer(K, []); let n = 0;
      v.forEach((r) => { const i = l.findIndex((x) => x.lr === r.lr); if (i < 0) { l.push(r); n++; } else if (reemplazar) { l[i] = r; n++; } });
      escribir(K, l);
      const c = leer(C, {}); Object.keys(d.contadores || {}).forEach((y) => { c[y] = Math.max(c[y] || 0, d.contadores[y] | 0); });
      l.forEach((r) => { const y = r.lr.slice(3, 7), s = parseInt(r.lr.slice(-4), 10) || 0; c[y] = Math.max(c[y] || 0, s); });
      escribir(C, c); return n;
    },
    uso() { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf("sir_") === 0) n += k.length + (localStorage.getItem(k) || "").length; } return Math.round((n / 5000000) * 100); },
    ultimoRespaldo: () => localStorage.getItem("sir_ultimo_respaldo"),
    marcarRespaldo: () => localStorage.setItem("sir_ultimo_respaldo", Fechas.hoy()),
    siguienteLR(anio, circulo) { const c = leer(C, {}), pre = "LR-" + anio + "-" + circulo + "-", mx = leer(K, []).filter((r) => r.lr.indexOf(pre) === 0).reduce((m, r) => Math.max(m, parseInt(r.lr.slice(-4), 10) || 0), 0); c[anio] = Math.max(c[anio] || 0, mx) + 1; escribir(C, c); return "LR-" + anio + "-" + circulo + "-" + String(c[anio]).padStart(4, "0"); }
  };
})();
const Descarga = {
  archivo(nombre, contenido, tipo) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([contenido], { type: tipo })); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); },
  csv(nombre, filas) { this.archivo(nombre, "\ufeff" + filas.map((f) => f.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\r\n"), "text/csv;charset=utf-8"); }
};
