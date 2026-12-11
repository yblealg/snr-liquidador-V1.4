// PDF de la liquidación: se arma solo con lo guardado en el registro, para que las reimpresiones salgan idénticas.
const PDFLiq = (() => {
  let logo;
  const cargarLogo = () => logo !== undefined ? Promise.resolve(logo) : new Promise((res) => {
    const im = new Image();
    im.onload = () => { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; c.getContext("2d").drawImage(im, 0, 0); logo = c.toDataURL("image/jpeg"); res(logo); };
    im.onerror = () => { logo = null; res(null); };
    im.src = "img/logoSNR.jpg";
  });
  const m = (n) => "$ " + n.toLocaleString("es-CO");
  async function generar(rec, reimpresion) {
    const doc = new window.jspdf.jsPDF("p", "mm", "letter"), AZUL = [44, 62, 80];
    const lg = await cargarLogo(); if (lg) doc.addImage(lg, "JPEG", 10, 10, 35, 25);
    doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.text("SUPERINTENDENCIA DE NOTARIADO Y REGISTRO", 50, 20);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text("Oficina de Registro de Instrumentos Públicos de Barranquilla", 50, 26);
    doc.setFontSize(9); doc.text("Fecha de liquidación: " + Fechas.dmy(rec.fechaLiq), 200, 33, { align: "right" });
    doc.setFont("helvetica", "bold"); doc.text("LIQUIDACIÓN " + rec.lr, 200, 38, { align: "right" });
    doc.setLineWidth(0.4); doc.line(10, 41, 200, 41);
    const marcas = [rec.modificada ? "MODIFICADA el " + Fechas.dmy(rec.modificada) : "", reimpresion > 0 ? "REIMPRESIÓN " + reimpresion : ""].filter(Boolean);
    doc.setFontSize(10); doc.text("DATOS DEL INTERESADO Y DEL DOCUMENTO" + (marcas.length ? " (" + marcas.join(", ") + ")" : ""), 10, 48);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9);
    // Cada campo se parte en varias líneas al llegar al borde de su columna.
    const col = (campos, x, y0, ancho) => { let y = y0; campos.forEach((c) => { doc.setFont("helvetica", c[1] ? "bold" : "normal"); const ls = doc.splitTextToSize(c[0], ancho); doc.text(ls, x, y); y += ls.length * 4.2 + 1.2; }); return y; };
    const MAX = 60, ms = rec.matriculas.map((n) => "040-" + n);
    const mtxt = ms.length ? "Matrículas (" + ms.length + "): " + ms.slice(0, MAX).join(", ") + (ms.length > MAX ? " … y " + (ms.length - MAX) + " más (ver historial)" : "") : "Sin matrícula";
    doc.setFontSize(9);
    const yIzq = col([["Solicitante: " + (rec.solicitante || "N/A")], ["Identificación: " + (rec.id || "N/A")], [mtxt, true]], 10, 54, 105);
    const yDer = col([["REFERENCIA DEL DOCUMENTO", true], ["Tipo: " + (rec.tipoDoc || "N/A")], ["Número: " + (rec.numDoc || "N/A")], ["Fecha: " + Fechas.dmy(rec.fechaDoc)], ["Origen: " + (rec.origen || "N/A")]], 125, 54, 75);
    const yFin = Math.max(yIzq, yDer);
    const comun = { theme: "striped", headStyles: { fillColor: AZUL, halign: "center" }, styles: { fontSize: 8, cellPadding: 2 }, margin: { left: 10, right: 10, bottom: 24 } };
    doc.autoTable(Object.assign({}, comun, { startY: yFin + 4,
      head: [["Código", "Acto / Concepto", "Cuantía / Cant.", "Tarifa", "Derechos", "Conservación"]],
      body: rec.filas.map((f) => [f.cod, f.acto, f.entrada, f.tarifa, m(f.derechos), m(f.conservacion)]),
      columnStyles: { 4: { halign: "right" }, 5: { halign: "right" } } }));
    if (rec.certDetalle.length) doc.autoTable(Object.assign({}, comun, { startY: doc.lastAutoTable.finalY + 6,
      head: [["Certificados asociados", "Cantidad", "Valor unitario", "Total"]],
      body: rec.certDetalle.map((c) => ["Certificado de tradición y libertad (" + c.tarifa + ")", c.cant, m(c.unit), m(c.total)]),
      columnStyles: { 2: { halign: "right" }, 3: { halign: "right" } } }));
    let y = doc.lastAutoTable.finalY + 10; if (y > 240) { doc.addPage(); y = 20; }
    const t = rec.totales;
    [["Valor derechos", t.derechos], ["Valor conservación documental", t.conservacion], ["Valor certificados asociados", t.certificados]].forEach((l, i) => {
      doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text(l[0], 130, y + i * 6); doc.text(m(l[1]), 200, y + i * 6, { align: "right" });
    });
    doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.line(130, y + 19, 200, y + 19);
    doc.text("VALOR TOTAL", 130, y + 25); doc.text(m(t.total), 200, y + 25, { align: "right" });
    if (rec.avisos && rec.avisos.length) {
      let ya = y + 33; if (ya > 245) { doc.addPage(); ya = 20; }
      doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.text("Avisos aceptados al generar:", 10, ya);
      doc.setFont("helvetica", "normal"); doc.text(doc.splitTextToSize("· " + rec.avisos.join("   · "), 190), 10, ya + 4);
    }
    const n = doc.getNumberOfPages(), quien = CONFIG.funcionario + " - " + CONFIG.cargo, ahora = new Date().toLocaleString("es-CO");
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFillColor(AZUL[0], AZUL[1], AZUL[2]); doc.rect(10, 262, 190, 12, "F"); doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "normal"); doc.setFontSize(7.5);
      doc.text("Liquidación informativa; no constituye recibo de pago oficial.", 13, 267);
      doc.text("Generado por: " + quien + " · " + ahora + " · " + rec.lr + " · Página " + i + " de " + n, 13, 271.5); doc.setTextColor(0, 0, 0);
    }
    doc.save("Liquidacion_" + rec.lr + ".pdf");
  }
  async function reimprimir(lr) { const rec = Almacen.listar().find((r) => r.lr === lr); if (!rec) return; rec.impresiones = (rec.impresiones || 0) + 1; rec.ultimaImpresion = Fechas.hoy(); Almacen.guardar(rec); await generar(rec, rec.impresiones - 1); }
  return { generar, reimprimir };
})();
