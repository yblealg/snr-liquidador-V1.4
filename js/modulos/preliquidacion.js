registrarModulo({
  id: "preliquidacion", titulo: "Preliquidación", orden: 2,
  alMostrar(el) { if (el.__cargar) el.__cargar(); },
  montar(el) {
    const q = (s) => el.querySelector(s);
    const fmt = (n) => "$ " + n.toLocaleString("es-CO");
    const etiq = (t) => (/^\d+$/.test(t) ? t + " %" : t);
    const num = (s) => Number(String(s).replace(/\D/g, "")) || 0;
    const d = new Date(), hoy = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const matriculas = [], actos = [], certs = { EXENTO: 0, MEDIO: 0, NORMAL: 0 };
    let sel = null;
    const cods = Object.keys(CATALOGO_SIR).map(Number).sort((a, b) => a - b);
    el.innerHTML = `
    <div class="tarjeta"><h3>Encabezado del documento</h3>
      <div id="p-edit" class="banner-edicion" hidden><span id="p-edit-txt"></span><button type="button" class="mini" id="p-edit-no">Cancelar edición</button></div>
      <div class="rejilla">
        <label>Tipo de documento<input id="p-tipo" list="dl-tipos" placeholder="ESCRITURA" autocomplete="off"></label>
        <label>Número<input id="p-num" inputmode="numeric"></label>
        <label>Fecha<input id="p-fecha" type="date" value="${hoy}"></label>
        <label>Origen (notaría o juzgado)<input id="p-origen"></label>
        <label>Solicitante<input id="p-sol"></label>
        <label>Identificación<input id="p-id"></label>
      </div>
      <p id="p-notaenc" class="aviso-nota" hidden></p>
      <label>Matrículas (círculo 040) · <b id="p-cont">0 matrículas</b>
        <input id="p-mat" inputmode="numeric" placeholder="Número y Enter, o pegue varias" autocomplete="off"></label>
      <p id="p-msgmat" class="msg-error" hidden></p>
      <div id="p-chips" class="chips"></div>
      <p id="p-estado" class="suave"></p>
    </div>
    <div class="tarjeta"><h3>Actos</h3>
      <label>Acto (código o nombre)<input id="p-acto" list="dl-actos" autocomplete="off" placeholder="Ej: 1 o venta"></label>
      <div id="p-campos" class="rejilla" hidden>
        <label><span id="p-lval"></span><input id="p-val" inputmode="numeric"></label>
        <label id="p-bav" hidden>Avalúo catastral<input id="p-av" inputmode="numeric"></label>
        <label>Tarifa<select id="p-tar"></select></label>
        <button type="button" class="btn btn-mini" id="p-add">Agregar</button>
      </div>
      <p id="p-notatar" class="aviso-nota" hidden></p>
      <p id="p-msgacto" class="msg-error" hidden></p>
      <div class="tabla-scroll"><table class="tabla"><thead><tr><th>Cód.</th><th>Acto</th><th>Cuantía / cant.</th><th>Tarifa</th><th>Derechos</th><th>Conserv.</th><th></th></tr></thead><tbody id="p-filas"></tbody></table></div>
    </div>
    <div class="tarjeta"><h3>Certificados asociados</h3>
      <div class="rejilla"><label>Exento<input id="c-EXENTO" type="number" min="0" value="0"></label>
      <label>Medio<input id="c-MEDIO" type="number" min="0" value="0"></label>
      <label>Normal<input id="c-NORMAL" type="number" min="0" value="0"></label></div>
    </div>
    <div class="tarjeta resumen" id="p-res"></div>
    <div class="tarjeta"><button class="btn" id="p-pdf" type="button">Generar liquidación (PDF)</button><p id="p-msgpdf" class="msg-error" hidden></p></div>
    <dialog id="p-dlg"><p id="p-dlg-txt"></p><div class="dlg-botones"><button type="button" data-r="re">Volver a imprimir la existente</button><button type="button" data-r="nueva">Guardar como nueva</button><button type="button" data-r="no">Cancelar</button></div></dialog>
    <dialog id="p-conf"><p id="p-conf-txt"></p><div class="dlg-botones"><button type="button" data-r="si" id="p-conf-si"></button><button type="button" data-r="no" id="p-conf-no"></button></div></dialog>
    <datalist id="dl-tipos">${TIPOS_DOCUMENTO.map((t) => `<option value="${t}">`).join("")}</datalist>
    <datalist id="dl-actos">${cods.map((c) => `<option value="${c} - ${escHtml(CATALOGO_SIR[c].acto)}">`).join("")}</datalist>`;

    function aviso(id, txt) { const p = q(id); p.textContent = txt || ""; p.hidden = !txt; }

    // ---- Matrículas: se validan contra la base de traslados, como el SIR ----
    function agregarMat(texto) {
      const partes = texto.trim().split("-"), n = partes[partes.length - 1].replace(/\D/g, "");
      if (!n) return null;
      if (partes.length > 1 && partes[0].trim() !== "040") return "La matrícula " + texto.trim() + " no es del círculo 040.";
      if (n.length > 6) return "La matrícula " + n + " no es válida (máximo 6 dígitos).";
      if (matriculas.some((m) => m.n === n)) return "La matrícula 040-" + n + " ya está en la lista.";
      const dest = Traslados.destino(n);
      if (dest) return "Resultado de la validación de la matrícula 040-" + n + ": El folio ya ha sido trasladado con matrícula " + dest + ".";
      matriculas.push({ n, sinVerificar: dest === undefined });
      return null;
    }
    function pintarMat() {
      q("#p-cont").textContent = matriculas.length + (matriculas.length === 1 ? " matrícula" : " matrículas");
      q("#p-chips").innerHTML = matriculas.map((m, i) => `<span class="chip${m.sinVerificar ? " chip-amarillo" : ""}" title="${m.sinVerificar ? "Sin verificar traslado" : ""}">040-${m.n}<button type="button" data-mat="${i}" aria-label="Quitar">✕</button></span>`).join("");
    }
    const mat = q("#p-mat");
    mat.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault(); const err = agregarMat(mat.value); aviso("#p-msgmat", err); mat.value = ""; pintarMat();
    });
    mat.addEventListener("paste", (e) => {
      e.preventDefault();
      const errs = (e.clipboardData.getData("text") || "").split(/[\s,;]+/).filter(Boolean).map(agregarMat).filter(Boolean);
      aviso("#p-msgmat", errs.join("  ·  ")); pintarMat();
    });
    q("#p-chips").addEventListener("click", (e) => { const i = e.target.dataset.mat; if (i !== undefined) { matriculas.splice(+i, 1); pintarMat(); } });

    // ---- Actos ----
    // ---- Alertas en el campo ----
    const dlgC = q("#p-conf");
    dlgC.addEventListener("click", (e) => { if (e.target.dataset.r) dlgC.close(e.target.dataset.r); });
    const confirmar = (txt, si, no) => new Promise((res) => { q("#p-conf-txt").textContent = txt; q("#p-conf-si").textContent = si; q("#p-conf-no").textContent = no; dlgC.returnValue = "no"; dlgC.onclose = () => res(dlgC.returnValue === "si"); dlgC.showModal(); });
    const reducida = (t) => !!t && t !== "NORMAL";
    function notaTarifa() { const t = q("#p-tar").value, n = q("#p-notatar"); n.textContent = reducida(t) ? "Tarifa " + etiq(t) + ": verifique el soporte de esta tarifa antes de generar." : ""; n.hidden = !reducida(t); }
    function notaEnc() { const f = q("#p-fecha").value, n = q("#p-notaenc"), mal = !f || f > hoy; n.textContent = mal ? "La fecha del documento está vacía o es posterior a hoy." : ""; n.hidden = !mal; }
    q("#p-tar").addEventListener("change", notaTarifa);
    q("#p-fecha").addEventListener("change", notaEnc);
    let ocupado = false;
    async function elegirActo() {
      if (ocupado) return;
      const c = parseInt(q("#p-acto").value, 10), act = CATALOGO_SIR[c];
      if (!act) { sel = null; q("#p-campos").hidden = true; q("#p-notatar").hidden = true; aviso("#p-msgacto", q("#p-acto").value ? "Código inexistente en el catálogo." : ""); return; }
      if (sel && sel.cod === c && !q("#p-campos").hidden) return;
      const rep = actos.some((a) => a.cod === c);
      if (rep) { ocupado = true; let ok; try { ok = await confirmar("Ya agregó el " + c + " (" + act.acto + "). ¿Agregarlo otra vez?", "Sí, agregarlo", "No"); } finally { ocupado = false; } if (!ok) { q("#p-acto").value = ""; return; } }
      aviso("#p-msgacto", ""); sel = { cod: c, act, repetido: rep };
      q("#p-lval").textContent = act.tipo === "CON_CUANTIA" ? "Cuantía" : act.tipo === "VALOR_DIGITADO" ? "Valor" : "Cantidad";
      q("#p-bav").hidden = !(act.base === "MAYOR_VALOR_AVALUO" || act.base === "AVALUO");
      q("#p-tar").innerHTML = act.tarifas.map((t) => `<option value="${t}"${t === act.tarifaDefecto ? " selected" : ""}>${etiq(t)}</option>`).join("");
      q("#p-val").value = act.tipo === "CON_CUANTIA" || act.tipo === "VALOR_DIGITADO" ? "" : "1";
      notaTarifa(); q("#p-campos").hidden = false; q("#p-val").focus(); q("#p-val").select();
    }
    q("#p-acto").addEventListener("change", elegirActo);
    q("#p-acto").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); elegirActo(); } });
    async function agregarActo() {
      if (!sel || ocupado) return;
      const v = num(q("#p-val").value), av = num(q("#p-av").value), t = sel.act.tipo, conCuantia = t === "CON_CUANTIA" || t === "VALOR_DIGITADO", usaAv = sel.act.base === "MAYOR_VALOR_AVALUO" || sel.act.base === "AVALUO";
      if (v <= 0) { aviso("#p-msgacto", "Digite un valor mayor que cero."); return; }
      const notas = []; ocupado = true;
      try {
        if (conCuantia && (v < 1000 || v >= 1e11)) { if (!(await confirmar("¿Es correcto " + fmt(v) + " como valor de este acto?", "Sí, es correcto", "Corregir"))) return; notas.push("Valor " + fmt(v) + " confirmado en el acto " + sel.cod); }
        if (usaAv && av <= 0) { if (!(await confirmar("Sin avalúo catastral el cobro puede quedar por debajo del real. ¿Continuar sin avalúo?", "Continuar sin avalúo", "Corregir"))) return; notas.push("Acto " + sel.cod + " sin avalúo catastral"); }
      } finally { ocupado = false; }
      if (sel.repetido) notas.push("Acto " + sel.cod + " repetido");
      actos.push({ cod: sel.cod, tarifa: q("#p-tar").value, valor: conCuantia ? v : 0, cantidad: conCuantia ? 1 : v, avaluo: av, aviso: notas.join("; ") });
      sel = null; q("#p-campos").hidden = true; q("#p-notatar").hidden = true; q("#p-av").value = ""; q("#p-acto").value = ""; aviso("#p-msgacto", ""); q("#p-acto").focus(); pintar();
    }
    q("#p-add").addEventListener("click", agregarActo);
    q("#p-campos").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); agregarActo(); } });
    q("#p-filas").addEventListener("click", (e) => { const i = e.target.dataset.del; if (i !== undefined) { actos.splice(+i, 1); pintar(); } });
    ["EXENTO", "MEDIO", "NORMAL"].forEach((k) => q("#c-" + k).addEventListener("input", (e) => { certs[k] = Math.max(0, parseInt(e.target.value, 10) || 0); pintar(); }));

    // ---- Resumen en vivo ----
    function pintar() {
      const r = Motor.liquidar(actos, certs);
      q("#p-filas").innerHTML = r.filas.map((f, i) => {
        const act = CATALOGO_SIR[f.cod], entrada = act.tipo === "CON_CUANTIA" || act.tipo === "VALOR_DIGITADO" ? fmt(f.valor) : f.cantidad;
        return `<tr><td>${f.cod}</td><td>${escHtml(f.acto)}</td><td>${entrada}</td><td>${etiq(f.tarifa)}</td><td>${fmt(f.derechos)}</td><td>${fmt(f.conservacion)}</td><td><button type="button" class="x" data-del="${i}" aria-label="Quitar">✕</button></td></tr>`;
      }).join("") || '<tr><td colspan="7" class="suave">Aún no hay actos.</td></tr>';
      const falta = actos.some((a) => CATALOGO_SIR[a.cod].certificado === "OBLIGATORIO") && certs.EXENTO + certs.MEDIO + certs.NORMAL === 0;
      q("#p-res").className = "tarjeta resumen" + (falta ? " resumen-aviso" : "");
      q("#p-res").innerHTML = `<dl><dt>Valor derechos</dt><dd>${fmt(r.derechos)}</dd><dt>Valor conservación documental</dt><dd>${fmt(r.conservacion)}</dd><dt>Valor certificados asociados</dt><dd>${fmt(r.certificados)}</dd><dt class="total">Valor total</dt><dd class="total">${fmt(r.total)}</dd></dl>` +
        (falta ? '<p class="aviso-cert">Este acto exige certificado de tradición para notificar al juzgado.</p>' : "");
    }
    // ---- Guardar, detectar repetida y generar PDF ----
    const dlg = q("#p-dlg");
    const preguntar = (txt) => new Promise((res) => { q("#p-dlg-txt").textContent = txt; dlg.returnValue = "no"; dlg.onclose = () => res(dlg.returnValue); dlg.showModal(); });
    dlg.addEventListener("click", (e) => { if (e.target.dataset.r) dlg.close(e.target.dataset.r); });
    const firma = () => JSON.stringify([matriculas.map((m) => m.n).sort(), q("#p-tipo").value.trim(), q("#p-num").value.trim(), q("#p-fecha").value, actos.map((a) => [a.cod, a.valor, a.cantidad, a.avaluo, a.tarifa]), certs]);
    function construir(r, f, lr) {
      const c = PARAMETROS_SIR.certificados, fecha = Fechas.hoy();
      return { lr: lr || Almacen.siguienteLR(fecha.slice(0, 4), CONFIG.circulo), fechaLiq: fecha, firma: f, tipoDoc: q("#p-tipo").value.trim(), numDoc: q("#p-num").value.trim(), fechaDoc: q("#p-fecha").value, origen: q("#p-origen").value.trim(), solicitante: q("#p-sol").value.trim().toUpperCase(), id: q("#p-id").value.trim(), matriculas: matriculas.map((m) => m.n),
        filas: r.filas.map((x) => { const t = CATALOGO_SIR[x.cod].tipo; return { cod: x.cod, acto: x.acto, entrada: t === "CON_CUANTIA" || t === "VALOR_DIGITADO" ? fmt(x.valor) : String(x.cantidad), tarifa: etiq(x.tarifa), derechos: x.derechos, conservacion: x.conservacion }; }),
        certDetalle: ["NORMAL", "MEDIO", "EXENTO"].filter((t) => certs[t] > 0).map((t) => ({ tarifa: t, cant: certs[t], unit: c[t], total: certs[t] * c[t] })),
        totales: { derechos: r.derechos, conservacion: r.conservacion, certificados: r.certificados, total: r.total }, impresiones: 0 };
    }
    // ---- Edición de una liquidación guardada (conserva el LR) ----
    let editando = null;
    function limpiar() {
      matriculas.length = 0; actos.length = 0; ["EXENTO", "MEDIO", "NORMAL"].forEach((k) => { certs[k] = 0; q("#c-" + k).value = 0; });
      ["#p-tipo", "#p-num", "#p-origen", "#p-sol", "#p-id", "#p-acto", "#p-av", "#p-val"].forEach((s) => { q(s).value = ""; }); q("#p-fecha").value = hoy;
      sel = null; q("#p-campos").hidden = true; q("#p-notatar").hidden = true; aviso("#p-msgmat", ""); aviso("#p-msgacto", ""); notaEnc(); pintarMat(); pintar();
    }
    function marcarEdicion(rec) {
      editando = rec; q("#p-edit").hidden = !rec;
      if (rec) q("#p-edit-txt").textContent = "Editando " + rec.lr + ". Al guardar se conserva el mismo LR y queda registro de lo que cambió.";
      q("#p-pdf").textContent = rec ? "Guardar cambios y generar PDF" : "Generar liquidación (PDF)";
    }
    q("#p-edit-no").addEventListener("click", () => { marcarEdicion(null); limpiar(); });
    el.__cargar = () => {
      const lr = window.__editar; if (!lr) return; window.__editar = null;
      const rec = Almacen.listar().find((r) => r.lr === lr); if (!rec) return;
      limpiar(); const f = JSON.parse(rec.firma);
      rec.matriculas.forEach((n) => matriculas.push({ n, sinVerificar: false }));
      q("#p-tipo").value = rec.tipoDoc; q("#p-num").value = rec.numDoc; q("#p-fecha").value = rec.fechaDoc; q("#p-origen").value = rec.origen; q("#p-sol").value = rec.solicitante; q("#p-id").value = rec.id;
      f[4].forEach((a) => actos.push({ cod: a[0], valor: a[1], cantidad: a[2], avaluo: a[3], tarifa: a[4], aviso: "" }));
      ["EXENTO", "MEDIO", "NORMAL"].forEach((k) => { certs[k] = f[5][k] || 0; q("#c-" + k).value = certs[k]; });
      marcarEdicion(rec); notaEnc(); pintarMat(); pintar();
    };
    // ---- Revisión final antes de generar ----
    function pendientes() {
      const p = [], sv = matriculas.filter((m) => m.sinVerificar).length, f = q("#p-fecha").value, red = actos.filter((a) => reducida(a.tarifa));
      if (sv) p.push(sv + " matrícula(s) sin verificar traslado (la base no cargó).");
      if (matriculas.length > 1 && actos.some((a) => CATALOGO_SIR[a.cod].tipo === "SIN_CUANTIA") && !actos.some((a) => a.cod === 99)) p.push("Hay " + matriculas.length + " matrículas y no agregó el código 99 (folio adicional).");
      if (actos.some((a) => CATALOGO_SIR[a.cod].certificado === "OBLIGATORIO") && certs.EXENTO + certs.MEDIO + certs.NORMAL === 0) p.push("Embargo o demanda sin certificado de tradición.");
      if (red.length) p.push("Tarifa reducida o exenta en: " + red.map((a) => a.cod + " (" + etiq(a.tarifa) + ")").join(", ") + ". Verifique el soporte.");
      if (!f || f > hoy) p.push("La fecha del documento está vacía o es posterior a hoy.");
      return p;
    }
    q("#p-pdf").addEventListener("click", async () => {
      const r = Motor.liquidar(actos, certs);
      if (!actos.length && !r.certificados) { aviso("#p-msgpdf", "Agregue al menos un acto o un certificado."); return; }
      aviso("#p-msgpdf", "");
      const f = firma(), pend = pendientes();
      if (editando && f === editando.firma) { aviso("#p-msgpdf", "No hay cambios respecto a lo guardado."); return; }
      let avisos = actos.map((a) => a.aviso).filter(Boolean);
      if (pend.length) {
        if (!(await confirmar("Revise antes de generar:\n• " + pend.join("\n• ") + "\n\n¿Generar de todos modos?", "Generar de todos modos", "Volver a corregir"))) return;
        avisos = avisos.concat(pend);
      }
      let rec = null, previa = null;
      if (editando) {
        const v = editando; rec = construir(r, f, v.lr);
        rec.fechaLiq = v.fechaLiq; rec.impresiones = v.impresiones || 0; rec.ultimaImpresion = v.ultimaImpresion; rec.modificada = Fechas.hoy();
        rec.cambios = (v.cambios || []).concat([{ fecha: Fechas.hoy(), antes: { tipoDoc: v.tipoDoc, numDoc: v.numDoc, fechaDoc: v.fechaDoc, origen: v.origen, solicitante: v.solicitante, id: v.id, matriculas: v.matriculas, firma: v.firma, totales: v.totales } }]);
      } else {
        previa = Almacen.listar().find((x) => x.firma === f);
        if (previa) {
          const op = await preguntar("Ya existe " + previa.lr + ", liquidada el " + Fechas.dmy(previa.fechaLiq) + " por " + fmt(previa.totales.total) + ". ¿Qué desea hacer?");
          if (op === "no") return;
          if (op === "re") rec = previa;
        }
        if (!rec) rec = construir(r, f);
      }
      if (rec !== previa) rec.avisos = avisos;
      rec.impresiones = (rec.impresiones || 0) + 1; rec.ultimaImpresion = Fechas.hoy();
      try { Almacen.guardar(rec); await PDFLiq.generar(rec, rec.impresiones - 1); if (editando) marcarEdicion(null); } catch (e) { console.error(e); aviso("#p-msgpdf", "No se pudo generar el PDF: " + e.message); }
    });
    pintar(); pintarMat(); notaEnc(); el.__cargar();
    Traslados.cargar().then((e) => {
      q("#p-estado").textContent = e === "ok" ? "Traslados verificados con la base al " + Traslados.corte() + "." : "No se pudo cargar la base de traslados: las matrículas quedan sin verificar.";
    });
  }
});
