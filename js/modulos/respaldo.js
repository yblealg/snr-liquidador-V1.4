registrarModulo({
  id: "respaldo", titulo: "Respaldo", orden: 4,
  montar(el) {
    const q = (s) => el.querySelector(s);
    let per = "mes";
    const PER = [["hoy", "Hoy"], ["semana", "Esta semana"], ["mes", "Este mes"], ["trimestre", "Este trimestre"], ["anio", "Este año"], ["todo", "Todo"]];
    el.innerHTML = `<div class="tarjeta"><h3>Respaldo completo</h3>
      <p class="suave">Guarda todo el historial y los contadores en un archivo .json. Sirve para restaurar en otro computador y para migrar a Firebase.</p>
      <div class="rejilla"><button class="btn btn-mini" type="button" id="r-exp">Descargar respaldo</button>
      <label>Restaurar desde archivo<input id="r-file" type="file" accept=".json"></label></div><p id="r-msg" class="suave"></p><p id="r-uso" class="suave"></p></div>
    <dialog id="r-dlg"><p id="r-dlg-txt"></p><div class="dlg-botones"><button type="button" data-r="nuevas">Agregar solo las nuevas</button><button type="button" data-r="reemplazar">Reemplazar también las que ya existen</button><button type="button" data-r="no">Cancelar</button></div></dialog>
    <div class="tarjeta"><h3>Informes para leer</h3>
      <div class="periodos">${PER.map((p) => `<button type="button" data-per="${p[0]}">${p[1]}</button>`).join("")}</div>
      <div class="rejilla"><button class="btn btn-mini" type="button" data-inf="xlsx">Excel</button><button class="btn btn-mini" type="button" data-inf="csv">CSV</button><button class="btn btn-mini" type="button" data-inf="pdf">PDF</button></div>
      <p id="r-cont" class="suave"></p></div>`;
    const datos = () => { const d = Fechas.desde(per); return Almacen.listar().filter((r) => !d || r.fechaLiq >= d); };
    const resumen = () => { el.querySelectorAll("[data-per]").forEach((b) => b.classList.toggle("activo", b.dataset.per === per)); q("#r-cont").textContent = datos().length + " liquidaciones en el período."; };
    const liqRows = (l) => [["LR", "Fecha", "Solicitante", "Identificación", "Tipo documento", "Número", "Origen", "Matrículas", "Derechos", "Conservación", "Certificados", "Total", "Impresiones"]].concat(l.map((r) => [r.lr, Fechas.dmy(r.fechaLiq), r.solicitante, r.id, r.tipoDoc, r.numDoc, r.origen, r.matriculas.map((n) => "040-" + n).join(" "), r.totales.derechos, r.totales.conservacion, r.totales.certificados, r.totales.total, r.impresiones || 0]));
    const actoRows = (l) => [["LR", "Código", "Acto", "Cuantía / Cant.", "Tarifa", "Derechos", "Conservación"]].concat(l.flatMap((r) => r.filas.map((f) => [r.lr, f.cod, f.acto, f.entrada, f.tarifa, f.derechos, f.conservacion])));
    q("#r-exp").addEventListener("click", () => { Descarga.archivo("respaldo_sir_" + Fechas.hoy() + ".json", JSON.stringify(Almacen.exportar(), null, 1), "application/json"); Almacen.marcarRespaldo(); q("#r-msg").textContent = "Respaldo descargado."; });
    const dlg = q("#r-dlg"), uso = () => { const u = Almacen.uso(); q("#r-uso").textContent = "Espacio usado del historial: " + u + " %" + (u >= 70 ? ". Descargue un respaldo y borre liquidaciones antiguas." : "."); };
    dlg.addEventListener("click", (e) => { if (e.target.dataset.r) dlg.close(e.target.dataset.r); });
    q("#r-file").addEventListener("change", (e) => {
      const f = e.target.files[0]; if (!f) return; const fr = new FileReader();
      fr.onload = async () => {
        let d, a;
        try { d = JSON.parse(fr.result); a = Almacen.analizarRespaldo(d); } catch (x) { q("#r-msg").textContent = x instanceof SyntaxError ? "El archivo no es un respaldo válido." : x.message; return; }
        q("#r-dlg-txt").textContent = "El archivo trae " + a.total + " liquidaciones: " + a.nuevas + " nuevas y " + a.existentes + " que ya existen." + (a.omitidas ? " Se omitirán " + a.omitidas + " registros dañados." : "") + " Antes de aplicar se descargará una copia de su estado actual.";
        const op = await new Promise((res) => { dlg.returnValue = "no"; dlg.onclose = () => res(dlg.returnValue); dlg.showModal(); });
        if (op === "no") { q("#r-msg").textContent = "Restauración cancelada."; return; }
        try { Descarga.archivo("copia_antes_de_restaurar_" + Fechas.hoy() + ".json", JSON.stringify(Almacen.exportar(), null, 1), "application/json"); q("#r-msg").textContent = Almacen.importar(d, op === "reemplazar") + " liquidaciones aplicadas."; resumen(); uso(); }
        catch (x) { q("#r-msg").textContent = "No se pudo restaurar: " + x.message; }
      };
      fr.readAsText(f); e.target.value = "";
    });
    el.addEventListener("click", (e) => {
      if (e.target.dataset.per) { per = e.target.dataset.per; resumen(); }
      const t = e.target.dataset.inf; if (!t) return; const l = datos(), nom = "informe_sir_" + Fechas.hoy();
      if (t === "csv") { Descarga.csv(nom + "_liquidaciones.csv", liqRows(l)); Descarga.csv(nom + "_actos.csv", actoRows(l)); }
      if (t === "xlsx") { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(liqRows(l)), "Liquidaciones"); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(actoRows(l)), "Actos"); XLSX.writeFile(wb, nom + ".xlsx"); }
      if (t === "pdf") {
        const doc = new window.jspdf.jsPDF("l", "mm", "letter"), m = (n) => "$ " + n.toLocaleString("es-CO"), tot = l.reduce((s, r) => s + r.totales.total, 0);
        doc.setFontSize(13); doc.text("Informe de liquidaciones · " + CONFIG.oficina, 14, 16); doc.setFontSize(9); doc.text("Generado el " + new Date().toLocaleString("es-CO") + " · " + l.length + " liquidaciones · total " + m(tot), 14, 22);
        doc.autoTable({ startY: 27, head: [["LR", "Fecha", "Solicitante", "Matr.", "Derechos", "Conserv.", "Certificados", "Total"]], headStyles: { fillColor: [44, 62, 80] }, styles: { fontSize: 8 }, body: l.map((r) => [r.lr, Fechas.dmy(r.fechaLiq), r.solicitante || "—", r.matriculas.length, m(r.totales.derechos), m(r.totales.conservacion), m(r.totales.certificados), m(r.totales.total)]) });
        doc.save(nom + ".pdf");
      }
    });
    resumen(); uso();
  }
});
