registrarModulo({
  id: "inicio", titulo: "Inicio", orden: 1,
  alMostrar(el) { if (el.__pintar) el.__pintar(); },
  montar(el, ctx) {
    const fmt = (n) => "$ " + n.toLocaleString("es-CO");
    function pintar() {
      const todas = Almacen.listar(), hoy = todas.filter((r) => r.fechaLiq === Fechas.hoy()), rec = todas.slice(-5).reverse();
      const catOk = typeof CATALOGO_SIR === "object" && Object.keys(CATALOGO_SIR).length > 0, res = PARAMETROS_SIR.resolucion;
      const ult = Almacen.ultimoRespaldo(), dias = ult ? Math.floor((Date.now() - new Date(ult + "T00:00:00")) / 86400000) : null;
      const resp = !ult ? '<span class="mal">Aún no hay respaldo. Descargue uno en el menú Respaldo.</span>' : dias > 30 ? `<span class="mal">Último respaldo hace ${dias} días. Conviene hacer uno nuevo.</span>` : `<span class="ok">Último respaldo: ${Fechas.dmy(ult)}</span>`;
      el.innerHTML = `<div class="tarjeta"><h2>Bienvenido, ${escHtml(ctx.config.funcionario)}</h2>
        <div class="rejilla"><div><b>${hoy.length}</b> liquidaciones hoy</div><div>Total liquidado hoy: <b>${fmt(hoy.reduce((s, r) => s + r.totales.total, 0))}</b></div>
        <a class="btn btn-mini btn-enlace" href="#preliquidacion">Nueva liquidación</a><a class="btn btn-mini btn-enlace" href="#traslados">Consultar un traslado</a></div></div>
        <div class="tarjeta"><h3>Últimas liquidaciones</h3><div class="tabla-scroll"><table class="tabla"><tbody>${rec.map((r) => `<tr><td><b>${escHtml(r.lr)}</b></td><td>${Fechas.dmy(r.fechaLiq)}</td><td>${escHtml(r.solicitante || "—")}</td><td>${fmt(r.totales.total)}</td><td><button type="button" class="mini" data-pdf="${r.lr}">PDF</button></td></tr>`).join("") || '<tr><td class="suave">Aún no hay liquidaciones.</td></tr>'}</tbody></table></div></div>
        <div class="tarjeta"><h3>Estado del sistema</h3><ul class="estado">
        <li>Catálogo de actos: ${catOk ? `<span class="ok">${Object.keys(CATALOGO_SIR).length} actos cargados</span>` : '<span class="mal">no se cargó</span>'}</li>
        <li>Resolución: <span class="ok">${escHtml(res.numero)}, vigente desde ${escHtml(res.vigencia)}</span></li>
        <li>Base de traslados: <span id="i-tras" class="pendiente">cargando…</span></li><li>${resp}</li><li>Espacio del historial: ${Almacen.uso() >= 70 ? `<span class="mal">${Almacen.uso()} %, conviene respaldar y limpiar</span>` : `<span class="ok">${Almacen.uso()} %</span>`}</li></ul></div>`;
      Traslados.cargar().then((e) => { const s = el.querySelector("#i-tras"); if (s) { s.className = e === "ok" ? "ok" : "mal"; s.textContent = e === "ok" ? "con corte al " + Traslados.corte() : "no se pudo cargar"; } });
    }
    el.__pintar = pintar; pintar();
    el.addEventListener("click", async (e) => { if (e.target.dataset.pdf) { await PDFLiq.reimprimir(e.target.dataset.pdf); pintar(); } });
  }
});
