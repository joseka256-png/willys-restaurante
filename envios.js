// Carrito con retiro o envío a domicilio. Datos e interruptor: envios-activos.js.
// Usa MENU, CONFIG y pintarCategoria de index.html. Si está apagado, no cambia nada.
let A = null;
try { A = await import("./envios-activos.js?t=" + Date.now()); } catch (e) {}
const E = A?.ENVIOS, pide = window.ENVIO_PRUEBA || new URLSearchParams(location.search).get("envio") === "prueba";
const modo = A?.MODO === "encendido" ? "encendido" : A?.MODO === "prueba" && pide ? "prueba" : "apagado";
if (modo !== "apagado" && E) {
  iniciar();
}

function iniciar() {
  const prueba = modo === "prueba", CLAVE = "willys_carrito";
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const col = n => "₡" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const num = t => +String(t).replace(/\D/g, ""), dig = t => t.replace(/\D/g, ""), coma = n => n.toFixed(1).replace(".", ",");
  const min = h => { const [a, b] = h.split(":").map(Number); return a * 60 + b; };
  const horaTxt = m => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m >= 720 ? "p. m." : "a. m."}`;

  // ---------- opciones de cada plato: tamaños y combo ----------
  function opciones(sec, p) {
    const pr = p.precio.split("/").map(num), et = (p.desc || "").replace(/\.$/, "").split("/").map(x => x.trim());
    const base = { nombre: `${sec.titulo}: ${p.nombre}`, elegir: /a elegir|con…|, .* o /i.test(p.nombre + " " + (p.desc || "")) || /\b(o|u)\b/.test(p.nombre) };
    const ops = pr.map((v, i) => ({ ...base, precio: v, nombre: base.nombre + (pr.length > 1 ? ` (${et.length === pr.length ? et[i].toLowerCase() : col(v)})` : ""), boton: pr.length > 1 ? (et.length === pr.length ? et[i] : col(v)) : "Agregar" }));
    if (p.combo) ops.push({ ...base, precio: num(p.combo), nombre: base.nombre + " (combo)", boton: "Combo" });
    return ops;
  }

  // ---------- horario (hora de Costa Rica) y distancia ----------
  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  function estado(margen) {
    const f = new Date(Date.now() - 6 * 3600000), d = f.getUTCDay(), m = f.getUTCHours() * 60 + f.getUTCMinutes(), h = E.horario[d];
    if (h && m >= min(h[0]) && m <= min(h[1]) - margen) return { abierto: true };
    if (h && m < min(h[0])) return { vuelve: `hoy a las ${horaTxt(min(h[0]))}` };
    for (let i = 1; i <= 7; i++) { const k = (d + i) % 7; if (E.horario[k]) return { vuelve: `${i === 1 ? "mañana" : "el " + DIAS[k]} a las ${horaTxt(min(E.horario[k][0]))}` }; }
  }
  function kmHasta(lat, lng) {
    const r = x => x * Math.PI / 180, [a, b] = E.origen;
    const h = Math.sin(r(lat - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(lat)) * Math.sin(r(lng - b) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h)) * E.factorCarretera;
  }

  // ---------- pantalla ----------
  document.head.insertAdjacentHTML("beforeend", `<style>
  .plato-row .meta{flex-wrap:wrap;gap:6px}
  .mas{font:700 .8rem 'Poppins',sans-serif;border:1.5px solid var(--naranja);background:transparent;color:inherit;border-radius:50px;padding:7px 14px;cursor:pointer}
  .mas:hover,.mas.ok{background:var(--naranja);color:#fff}
  .ped-fab{position:fixed;left:16px;bottom:24px;z-index:61;display:none;align-items:center;gap:8px;background:var(--naranja-osc);color:#fff;border:2px solid #fff;border-radius:50px;padding:13px 20px;font:700 .95rem 'Poppins',sans-serif;cursor:pointer;box-shadow:0 10px 26px rgba(0,0,0,.3)}
  .ped-fab.si{display:flex}
  .ped-velo{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:90;display:none}.ped-velo.si{display:block}
  .ped{position:fixed;inset:0 0 0 auto;width:min(420px,100%);background:#fff;color:var(--negro);z-index:91;overflow-y:auto;overscroll-behavior:contain;transform:translateX(105%);visibility:hidden;transition:.3s}
  .ped.si{transform:none;visibility:visible}
  .ped-top{display:flex;justify-content:space-between;align-items:center;padding:18px 22px;border-bottom:1px solid var(--borde)}
  .ped-x{width:40px;height:40px;border-radius:50%;border:0;background:var(--crema);font-size:1.3rem;cursor:pointer;color:inherit}
  .ped-lista{padding:4px 22px}.ped-it{display:flex;align-items:center;gap:10px;padding:12px 0;border-bottom:1px dashed var(--borde)}
  .ped-it>div:first-child{flex:1;font-weight:600;font-size:.93rem;line-height:1.3}.ped-it small{display:block;color:var(--gris);font-weight:400}
  .ped-it button{width:34px;height:34px;border-radius:50%;border:1.5px solid var(--borde);background:var(--crema);font-weight:700;cursor:pointer;color:inherit}
  .ped-form{background:var(--crema);padding:18px 22px 26px;border-top:1px solid var(--borde)}
  .ped-ln{display:flex;justify-content:space-between;font-size:.92rem;color:var(--gris);margin-bottom:4px}
  .ped-ln.tot{font-size:1.2rem;font-weight:800;color:var(--negro);margin:6px 0 14px}.ped-ln.tot span:last-child{color:var(--naranja-osc)}
  .ped-c{margin-bottom:14px}.ped-c>label{display:block;font-weight:600;font-size:.9rem;margin-bottom:6px}
  .ped-c input,.ped-c textarea{width:100%;padding:12px 14px;border-radius:12px;border:1.5px solid var(--borde);font:1rem 'Poppins',sans-serif;background:#fff;color:var(--negro)}
  .ped-c textarea{min-height:64px;resize:vertical}
  .ped-2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .ped-2 button,.ped-b{font:600 .9rem 'Poppins',sans-serif;border:1.5px solid var(--borde);background:#fff;color:var(--negro);border-radius:12px;padding:10px;cursor:pointer}
  .ped-2 button small{display:block;font-weight:500;color:var(--gris);font-size:.76rem}.ped-2 button[aria-pressed=true]{border-color:var(--naranja);background:#FDE9DC}
  .ped-2 button:disabled{opacity:.55;cursor:not-allowed}
  .ped-caja{background:#fff;border:1px solid var(--borde);border-radius:12px;padding:12px 14px;margin-bottom:14px;font-size:.88rem}
  .ped-est{font-size:.85rem;font-weight:600;margin-top:8px}.ped-est.mal,#pedMsg{color:#b3261e}.ped-est.bien{color:#1a7a40}
  #pedMsg{font-size:.9rem;font-weight:600;min-height:1.4em;margin-bottom:8px}
  .ped-prueba{border:2px dashed var(--naranja);border-radius:12px;padding:10px 12px;margin-bottom:14px;font-size:.82rem}.ped-prueba .ped-b{padding:6px 10px;margin:6px 4px 0 0;font-size:.8rem}
  .ped-ok{width:100%;justify-content:center;background:#1f8f4d}.ped-ok:hover{background:#187540}
  .ped-ult{position:fixed;left:50%;top:98px;transform:translateX(-50%);z-index:49;background:var(--negro);color:#fff;font-weight:600;font-size:.9rem;padding:10px 18px;border-radius:50px;white-space:nowrap}
  .ped [hidden]{display:none!important}
  </style>`);
  document.body.insertAdjacentHTML("beforeend", `
  <button class="ped-fab" id="pedFab">🛒 Ver pedido <span id="pedFabT"></span></button>
  <div class="ped-velo" id="pedVelo"></div>
  <aside class="ped" id="ped" role="dialog" aria-label="Tu pedido">
    <div class="ped-top"><h3>Tu pedido</h3><button class="ped-x" id="pedX" aria-label="Cerrar">×</button></div>
    <div class="ped-lista" id="pedLista"></div>
    <div class="ped-form" id="pedForm">
      <div class="ped-ln"><span>Comida</span><span id="tCom"></span></div>
      <div class="ped-ln"><span>Empaque</span><span id="tEmp"></span></div>
      <div class="ped-ln" id="lEnv"><span>Envío</span><span>${col(E.costo)}</span></div>
      <div class="ped-ln tot"><span>Total</span><span id="tTot"></span></div>
      ${prueba ? `<div class="ped-prueba"><b>Modo prueba.</b> El pedido se manda al WhatsApp de ISCR Tech, no a Willy's.<br><button class="ped-b" data-sim="1">Simular 1 km</button><button class="ped-b" data-sim="5">Simular 5 km</button><button class="ped-b" data-sim="x">Simular cerrado</button></div>` : ""}
      <div class="ped-c"><label>¿Cómo querés tu pedido?</label><div class="ped-2"><button id="bRet" aria-pressed="true">Paso a retirarlo<small>sin costo de envío</small></button><button id="bEnv" aria-pressed="false">Envío a domicilio<small>${col(E.costo)} · hasta ${E.radioKm} km</small></button></div><p class="ped-est" id="pedCerr" hidden></p></div>
      <div class="ped-c"><label for="pedNom">¿A nombre de quién?</label><input id="pedNom" autocomplete="name" maxlength="60" placeholder="Ej: María Rodríguez"></div>
      <div class="ped-c"><label for="pedNota" id="pedNotaL">Nota para la cocina (opcional)</label><textarea id="pedNota" maxlength="300" placeholder="Ej: pollo a la plancha, estilo casado"></textarea></div>
      <div id="pedEnvio" hidden>
        <div class="ped-c"><label for="pedTel">Tu teléfono</label><input id="pedTel" type="tel" inputmode="tel" autocomplete="tel" maxlength="14" placeholder="Ej: 8888-8888"></div>
        <div class="ped-c"><label for="pedDir">Dirección exacta</label><textarea id="pedDir" autocomplete="street-address" maxlength="300" placeholder="Barrio, señas, color de la casa o portón…"></textarea></div>
        <div class="ped-c"><button class="ped-b" id="pedUb">📍 Compartir mi ubicación</button><p class="ped-est" id="pedUbM" role="status"></p></div>
        <div class="ped-caja"><b>Pago por SINPE Móvil</b><p>${E.sinpe ? `Al <b style="font-size:1.15rem">${esc(E.sinpe.numero)}</b>${E.sinpe.titular ? `, a nombre de <b>${esc(E.sinpe.titular)}</b>. Revisá el nombre antes de enviar el dinero.` : ". Antes de enviar el dinero, preguntá en el chat a nombre de quién está."}` : "Willy's te confirma por WhatsApp el total y el número de SINPE. <b>Pagá solo después de que te confirmen.</b>"}</p><p style="margin-top:6px">Empezamos a cocinar cuando el pago entra. El tiempo de entrega te lo confirman en el chat.</p></div>
        <div class="ped-caja"><b>Condiciones del envío</b><p>Entregamos hasta ${E.radioKm} km, con un costo de ${col(E.costo)}. El pedido se paga por adelantado y debe haber alguien para recibir. Si no hay nadie, te llamamos y esperamos 10 minutos. Después podés retirarlo en el local durante la hora siguiente, siempre antes del cierre. Por ser comida preparada, no devolvemos el dinero si no hubo quien recibiera. Si el error es nuestro, repetimos el pedido o te devolvemos el dinero.</p></div>
        <label class="acepto"><input type="checkbox" id="pedOk"> <span>Acepto el costo y las condiciones del envío, y que Willy's guarde mi nombre, teléfono y dirección para entregar este pedido. Solo los ven la caja y el mensajero que lo lleva.</span></label>
      </div>
      <div id="pedMsg" role="alert"></div>
      <a class="btn ped-ok" id="pedIr" href="#" target="_blank" rel="noopener">Enviar pedido por WhatsApp</a>
    </div>
  </aside>`);

  const $ = id => document.getElementById(id);
  // Módulo de mensajeros: se activa solo cuando las reglas nuevas están publicadas
  let P = null, idPed = "", codPed = "";
  if (E.mensajeros) import("./pedidos.js?v=2").then(async m => { if (await m.moduloListo()) { P = m; idPed = P.nuevoId(); codPed = P.nuevoCodigo(); enlace(); verUltimo(); } }).catch(() => {});
  const urlPed = id => new URL("pedido.html?id=" + id, location.href).href;
  function verUltimo() {
    let u = null; try { u = JSON.parse(localStorage.getItem("willys_pedido")); } catch (e) {}
    $("pedUlt")?.remove();
    if (u && Date.now() - u.t < 6 * 3600000) document.body.insertAdjacentHTML("beforeend", `<a class="ped-ult" id="pedUlt" href="${urlPed(u.id)}">🛵 Ver mi pedido en curso</a>`);
  }
  let car = [], conEnvio = false, km = null, mapa = "", cerrado = false, simCerrado = false;
  try { car = (JSON.parse(localStorage.getItem(CLAVE)) || []).filter(i => i && i.nombre && i.precio > 0 && i.cant > 0); } catch (e) {}
  const comida = () => car.reduce((s, i) => s + i.precio * i.cant, 0);
  const total = () => comida() + E.empaque + (conEnvio ? E.costo : 0);

  function pintar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(car)); } catch (e) {}
    $("pedFab").classList.toggle("si", car.length > 0); $("pedFabT").textContent = col(comida());
    $("pedForm").hidden = !car.length;
    $("pedLista").innerHTML = car.map((i, k) => `<div class="ped-it"><div>${esc(i.nombre)}<small>${col(i.precio)} c/u</small></div><button data-k="${k}" data-d="-1" aria-label="Quitar uno">−</button><b>${i.cant}</b><button data-k="${k}" data-d="1" aria-label="Agregar uno">+</button></div>`).join("") || `<p style="padding:50px 0;text-align:center;color:var(--gris)">Tu pedido está vacío. Agregá platos desde el menú.</p>`;
    $("pedLista").querySelectorAll("button").forEach(b => b.onclick = () => { const i = car[b.dataset.k]; i.cant += +b.dataset.d; if (i.cant < 1) car.splice(b.dataset.k, 1); pintar(); });
    $("tCom").textContent = col(comida()); $("tEmp").textContent = col(E.empaque); $("tTot").textContent = col(total()); $("lEnv").hidden = !conEnvio;
    $("pedNotaL").textContent = car.some(i => i.elegir) ? "Nota: indicá la proteína o la opción que elegís" : "Nota para la cocina (opcional)";
    enlace();
  }
  function enlace() {
    const nota = $("pedNota").value.trim();
    const cab = conEnvio
      ? `Hola Willy's, quiero un pedido con *ENVÍO A DOMICILIO*:\n\n*A nombre de:* ${$("pedNom").value.trim()}\n*Teléfono:* ${$("pedTel").value.trim()}\n*Dirección:* ${$("pedDir").value.trim()}\n*Ubicación:* ${mapa ? `${mapa} (aprox. ${coma(km)} km)` : "no la compartí; por favor confirmen si llegan."}`
      : `Hola Willy's, quiero un pedido para *RETIRAR*:\n\n*A nombre de:* ${$("pedNom").value.trim()}`;
    const pie = conEnvio
      ? (E.sinpe ? `\n\n*Pago:* SINPE al ${E.sinpe.numero}${E.sinpe.titular ? ` (${E.sinpe.titular})` : ""}. Les mando el comprobante por aquí.` : `\n\nPor favor confírmenme el total, el tiempo y el número de SINPE para pagar.`) + `\nAcepté el costo y las condiciones del envío.` + (P ? `\n\n*Seguimiento:* ${urlPed(idPed)}` : "")
      : `\n\nPor favor avísenme a qué hora está listo.`;
    const msg = (prueba ? "*PRUEBA — NO PREPARAR*\n\n" : "") + cab + "\n\n" + car.map(i => `• ${i.cant} x ${i.nombre} — ${col(i.precio * i.cant)}`).join("\n") +
      `\n\nComida: ${col(comida())}\nEmpaque: ${col(E.empaque)}${conEnvio ? `\nEnvío: ${col(E.costo)}` : ""}\n*Total: ${col(total())}*` + (nota ? `\n\n*Nota:* ${nota}` : "") + pie;
    $("pedIr").href = `https://wa.me/${prueba ? E.soporteWhatsapp : CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;
  }
  function horario() {
    const e = estado(E.cierreAntesMin);
    cerrado = simCerrado || (!prueba && !e.abierto);
    $("bEnv").disabled = cerrado; $("pedCerr").hidden = !cerrado;
    $("pedCerr").textContent = cerrado ? "El envío no está disponible ahora." + (e.vuelve ? ` Vuelve ${e.vuelve}` : "") : "";
    if (cerrado && conEnvio) elegir(false);
  }
  function elegir(si) { conEnvio = si; $("bEnv").setAttribute("aria-pressed", si); $("bRet").setAttribute("aria-pressed", !si); $("pedEnvio").hidden = !si; $("pedMsg").textContent = ""; pintar(); }
  function falta() {
    if (conEnvio) { horario(); if (!conEnvio) return ["bRet", "El envío ya no está disponible a esta hora. Podés elegir retiro."]; }
    if ($("pedNom").value.trim().length < 2) return ["pedNom", "Escribí a nombre de quién es el pedido."];
    if (car.some(i => i.elegir) && $("pedNota").value.trim().length < 3) return ["pedNota", "Escribí en la nota la proteína o la opción que elegís."];
    if (!conEnvio) return null;
    if (!/^(506)?[2-8]\d{7}$/.test(dig($("pedTel").value))) return ["pedTel", "Escribí un teléfono de 8 dígitos."];
    if ($("pedDir").value.trim().length < 10) return ["pedDir", "Escribí la dirección exacta, con señas."];
    if (km !== null && km > E.radioKm) return ["pedUb", `Tu ubicación queda fuera de los ${E.radioKm} km de envío. Podés elegir retiro.`];
    if (!$("pedOk").checked) return ["pedOk", "Marcá que aceptás las condiciones del envío."];
    return null;
  }
  function ubicar(lat, lng) {
    km = kmHasta(lat, lng); mapa = `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
    const ok = km <= E.radioKm; $("pedUbM").className = "ped-est " + (ok ? "bien" : "mal");
    $("pedUbM").textContent = ok ? `✓ Estás a unos ${coma(km)} km. Sí llegamos.` : `Estás a unos ${coma(km)} km y por ahora llegamos hasta ${E.radioKm} km. Podés elegir retiro.`;
    enlace();
  }
  const ver = si => { $("ped").classList.toggle("si", si); $("pedVelo").classList.toggle("si", si); if (si) { horario(); $("pedX").focus(); } };

  // ---------- botones del menú ----------
  const base = window.pintarCategoria;
  function botones(cat) {
    const platos = MENU[cat].flatMap(s => s.platos.map(p => [s, p]));
    document.querySelectorAll("#grid .plato-row").forEach((fila, i) => {
      const [s, p] = platos[i], a = fila.querySelector(".pedir"); if (!a) return;
      const m = a.parentNode; a.remove();
      for (const o of opciones(s, p)) {
        const b = document.createElement("button"); b.className = "mas"; b.textContent = "+ " + o.boton; b.setAttribute("aria-label", `Agregar ${o.nombre}, ${col(o.precio)}`);
        b.onclick = () => { const y = car.find(c => c.nombre === o.nombre); y ? y.cant++ : car.push({ nombre: o.nombre, precio: o.precio, elegir: o.elegir, cant: 1 }); pintar(); const t = b.textContent; if (t[0] === "+") { b.textContent = "✓ Agregado"; b.classList.add("ok"); setTimeout(() => { b.textContent = t; b.classList.remove("ok"); }, 900); } };
        m.append(b);
      }
    });
  }
  window.pintarCategoria = c => { base(c); botones(c); };
  window.pintarCategoria(document.querySelector(".tab.active").dataset.cat);

  $("pedFab").onclick = () => ver(true); $("pedX").onclick = $("pedVelo").onclick = () => ver(false);
  document.addEventListener("keydown", e => e.key === "Escape" && ver(false));
  $("bRet").onclick = () => elegir(false); $("bEnv").onclick = () => { horario(); if (!cerrado) elegir(true); };
  ["pedNom", "pedNota", "pedTel", "pedDir", "pedOk"].forEach(id => $(id).addEventListener("input", () => { $("pedMsg").textContent = ""; enlace(); }));
  const sinUb = () => { $("pedUbM").className = "ped-est"; $("pedUbM").textContent = "No pudimos leer tu ubicación. Podés seguir: Willy's te confirma por WhatsApp si llega."; };
  $("pedUb").onclick = () => { if (!navigator.geolocation) return sinUb(); $("pedUbM").textContent = "Buscando tu ubicación…"; navigator.geolocation.getCurrentPosition(p => ubicar(p.coords.latitude, p.coords.longitude), sinUb, { enableHighAccuracy: true, timeout: 12000 }); };
  document.querySelectorAll("[data-sim]").forEach(b => b.onclick = () => { if (b.dataset.sim === "x") { simCerrado = !simCerrado; b.textContent = simCerrado ? "Simular abierto" : "Simular cerrado"; return horario(); } if (!conEnvio) elegir(true); ubicar(E.origen[0] - b.dataset.sim / E.factorCarretera / 111.19, E.origen[1]); });
  $("pedIr").onclick = e => {
    const f = falta(); enlace();
    if (f) { e.preventDefault(); $("pedMsg").textContent = f[1]; $(f[0]).focus(); return; }
    if (conEnvio && P) {
      const nom = $("pedNom").value.trim().replace(/\s+/g, " "), id = idPed;
      try { localStorage.setItem("willys_pedido", JSON.stringify({ id, codigo: codPed, t: Date.now() })); } catch (err) {}
      P.crearPedido(id, codPed,
        { nombre: ((prueba ? "PRUEBA " : "") + nom.split(" ")[0]).slice(0, 40), km: km === null ? null : Math.round(km * 10) / 10, comida: comida(), empaque: E.empaque, envio: E.costo, total: total() },
        { nombre: nom, telefono: dig($("pedTel").value).slice(-8), direccion: $("pedDir").value.trim(), mapa, items: car.map(i => `${i.cant} x ${i.nombre} — ${col(i.precio * i.cant)}`), nota: $("pedNota").value.trim() }
      ).then(verUltimo).catch(() => { try { localStorage.removeItem("willys_pedido"); } catch (err) {} });
      idPed = P.nuevoId(); codPed = P.nuevoCodigo();
    }
    setTimeout(() => { car = []; $("pedNota").value = ""; $("pedOk").checked = false; elegir(false); ver(false); }, 600);
  };
  pintar();
}
