registrarModulo({
  id: "traslados", titulo: "Consulta de traslados", orden: 3,
  montar(el) {
    const q = (s) => el.querySelector(s);
    let filas = [];
    el.innerHTML = `<div class="tarjeta"><h3>Consulta de traslados</h3>
      <div class="periodos"><button type="button" data-m="ind" class="activo">Individual</button><button type="button" data-m="lote">Por lote</button></div>
      <p id="t-estado" class="suave"></p>
      <div id="t-ind"><label>Matrícula (ej. 040-301432, 041-98068 o solo el número)<input id="t-q" inputmode="numeric" autocomplete="off" autofocus></label>
        <div id="t-sug" class="sugerencias"></div><div id="t-res"></div></div>
      <div id="t-lote" hidden><label>Pegue las matrículas, una por línea<textarea id="t-area" rows="6"></textarea></label>
        <div class="rejilla"><button class="btn btn-mini" type="button" id="t-proc">Procesar lista</button><button class="btn btn-mini" type="button" id="t-csv" hidden>Exportar CSV</button></div>
        <div class="tabla-scroll"><table class="tabla" id="t-tab" hidden><thead><tr><th>#</th><th>Ingresado</th><th>Estado</th><th>Origen (040)</th><th>Destino (041)</th></tr></thead><tbody id="t-filas"></tbody></table></div></div></div>`;
    const leer = (t) => { t = String(t).trim(); if (!t || /[^0-9\-\s]/.test(t)) return null; const p = t.split("-"), n = p[p.length - 1].replace(/\D/g, ""); if (!/^\d{1,6}$/.test(n)) return null; const c = p.length > 1 ? p[0].replace(/\D/g, "") : null; return { c: c === "040" || c === "041" ? c : null, n: String(parseInt(n, 10)) }; };
    const buscar = (x) => { const r = []; if (x.c !== "041") { const d = Traslados.destino(x.n); if (d) r.push({ t: "T", a: "040-" + x.n, b: d }); } if (x.c !== "040") { const o = Traslados.origen(x.n); if (o) r.push({ t: "V", a: "041-" + x.n, b: o }); } return r; };
    Traslados.cargar().then((e) => { q("#t-estado").textContent = e === "ok" ? "Base de traslados de Barranquilla (040) a Soledad (041), con corte al " + Traslados.corte() + "." : "No se pudo cargar la base de traslados. Recargue la página."; });
    el.querySelectorAll("[data-m]").forEach((b) => b.addEventListener("click", () => { el.querySelectorAll("[data-m]").forEach((x) => x.classList.toggle("activo", x === b)); q("#t-ind").hidden = b.dataset.m !== "ind"; q("#t-lote").hidden = b.dataset.m !== "lote"; }));
    function consultar(txt) {
      q("#t-sug").innerHTML = ""; const x = leer(txt), out = q("#t-res");
      if (!x) { out.innerHTML = '<p class="msg-error">Escriba un número de matrícula válido (1 a 6 dígitos).</p>'; return; }
      if (Traslados.estado() !== "ok") { out.innerHTML = '<p class="msg-error">La base de traslados no está disponible.</p>'; return; }
      const r = buscar(x);
      out.innerHTML = r.length ? r.map((f) => `<div class="resultado ok-borde"><p>${f.t === "T" ? "Resultado de la validación de la matrícula " + f.a + ": El folio ya ha sido trasladado con matrícula <b>" + f.b + "</b>." : "La matrícula <b>" + f.a + "</b> proviene de la matrícula <b>" + f.b + "</b>."}</p><button type="button" class="mini" data-copiar="${f.t === "T" ? f.b : f.b}">Copiar ${f.b}</button></div>`).join("")
        : `<div class="resultado aviso-borde"><p>Sin registro: la base no tiene la matrícula ${escHtml(x.c ? x.c + "-" : "")}${x.n}. Esta consulta solo cubre traslados de Barranquilla (040) a Soledad (041); no es una negativa absoluta.</p></div>`;
    }
    q("#t-q").addEventListener("keydown", (e) => { if (e.key === "Enter") consultar(e.target.value); });
    q("#t-q").addEventListener("input", (e) => { const n = e.target.value.replace(/\D/g, ""); q("#t-sug").innerHTML = n.length >= 3 ? Traslados.sugerir(n, 6).map((s) => `<button type="button" data-q="040-${s.o}">040-${s.o} → 041-${s.d}</button>`).join("") : ""; });
    el.addEventListener("click", (e) => { if (e.target.dataset.q) { q("#t-q").value = e.target.dataset.q; consultar(e.target.dataset.q); } if (e.target.dataset.copiar) { navigator.clipboard.writeText(e.target.dataset.copiar); e.target.textContent = "Copiado"; } });
    q("#t-proc").addEventListener("click", () => {
      const ls = q("#t-area").value.split("\n").map((l) => l.trim().split(/\s+/)[0]).filter(Boolean);
      filas = ls.map((l) => { const x = leer(l); if (!x) return [l, "INVÁLIDO", "-", "-"]; const r = buscar(x); if (!r.length) return [l, "SIN REGISTRO", "-", "-"]; const f = r[0]; return [l, (f.t === "T" ? "TRASLADADO" : "PROVIENE DE 040") + (r.length > 1 ? " (ambigua: use 040- o 041-)" : ""), f.t === "T" ? f.a : f.b, f.t === "T" ? f.b : f.a]; });
      q("#t-filas").innerHTML = filas.map((f, i) => `<tr><td>${i + 1}</td><td>${escHtml(f[0])}</td><td>${f[1]}</td><td>${f[2]}</td><td>${f[3]}</td></tr>`).join("");
      q("#t-tab").hidden = !filas.length; q("#t-csv").hidden = !filas.length;
    });
    q("#t-csv").addEventListener("click", () => Descarga.csv("traslados_lote_" + Fechas.hoy() + ".csv", [["Item", "Ingresado", "Estado", "Origen", "Destino"]].concat(filas.map((f, i) => [i + 1].concat(f)))));
  }
});
