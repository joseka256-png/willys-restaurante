// Pestañas "Envíos" y "Cuentas" del panel de caja. Un solo botón grande por pedido, según el paso.
import { db, col, esc, hora, kmTxt, wa, esPrueba, ESTADOS, ISCR, moduloListo } from "./pedidos.js?v=1";
import { doc, collection, query, where, orderBy, onSnapshot, getDoc, updateDoc, runTransaction, serverTimestamp, Timestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = id => document.getElementById(id);
const PASO = {
  nuevo: ["Pago recibido", "Revisá en el banco que el SINPE entró. No basta la foto del comprobante."],
  pagado: ["Buscar mensajero", "Ya se puede cocinar."],
  buscando: [null, "Avisales también por WhatsApp a los que están disponibles:"],
  asignado: [null, "Entregale el pedido cuando llegue."],
  encamino: [null, "Va en camino."],
  entregado: ["Mensajero pagado", "Mandale el pago al mensajero y tocá el botón."],
  ausente: ["Pedido devuelto y mensajero pagado", "No había nadie. Refrigerá el pedido: el cliente puede retirarlo hoy."]
};
let pedidos = [], datos = {}, mens = [], ctx, anteriores = null, audio;

export async function iniciar(c) {
  ctx = c;
  if (!await moduloListo()) { $("pPedidos").innerHTML = $("pCuentas").innerHTML = `<div class="card"><h2>Falta publicar las reglas</h2><p>Los pedidos siguen llegando por WhatsApp. Este panel se activa cuando se publiquen las reglas nuevas de Firestore.</p></div>`; return; }
  document.head.insertAdjacentHTML("beforeend", `<style>
    .pd{border:1.5px solid var(--borde);border-radius:16px;padding:16px;margin-bottom:14px;background:#fff}.pd.ya{border-color:var(--naranja);background:#fff7f1}
    .pd-t{display:flex;justify-content:space-between;gap:10px;font-weight:700}.pd-e{font-size:.82rem;font-weight:700;color:var(--naranja-osc)}
    .pd ul{margin:8px 0 8px 18px;font-size:.92rem}.pd p{font-size:.9rem;margin-bottom:6px}.pd .btn{margin-top:8px}.pd-ac{display:flex;gap:8px;flex-wrap:wrap}
    .pd-ac .btn,.pd-ac a{padding:9px 14px;font-size:.88rem;text-decoration:none}#pCuentas td.n,#pCuentas th.n{text-align:right}#pCuentas thead ~ tbody td,#pCuentas th,#pCuentas td.n{white-space:nowrap}</style>`);
  addEventListener("pointerdown", () => { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); }, { passive: true });
  const h = new Date(Date.now() - 6 * 3600000), mes = new Date(Date.UTC(h.getUTCFullYear(), h.getUTCMonth(), 1, 6));
  onSnapshot(query(collection(db, "pedidos"), where("creado", ">=", Timestamp.fromDate(mes)), orderBy("creado", "desc")), s => {
    pedidos = s.docs.map(d => ({ id: d.id, ...d.data() }));
    const ahora = Object.fromEntries(pedidos.map(p => [p.id, p.estado]));
    if (anteriores && pedidos.some(p => (!anteriores[p.id] && p.estado === "nuevo") || (anteriores[p.id] && anteriores[p.id] !== p.estado && ["entregado", "ausente"].includes(p.estado)))) sonar();
    anteriores = ahora; traerDatos(); pintar();
  }, () => { $("pPedidos").innerHTML = `<div class="card">No se pudo leer la lista. Revisá la conexión y recargá.</div>`; });
  onSnapshot(collection(db, "mensajeros"), s => { mens = s.docs.map(d => ({ id: d.id, ...d.data() })); pintar(); }, () => {});
}
function sonar() {
  try { [0, .25, .5].forEach(t => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = .25; o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + .15); }); } catch (e) {}
  ctx.toast("🔔 Hay novedades en Envíos");
}
const abiertos = () => pedidos.filter(p => PASO[p.estado]);
async function traerDatos() {
  for (const p of abiertos()) if (!datos[p.id]) {
    datos[p.id] = {};
    try { const [a, b] = await Promise.all(["datos", "codigo"].map(x => getDoc(doc(db, "pedidos", p.id, "privado", x)))); datos[p.id] = { ...a.data(), ...b.data() }; pintar(); } catch (e) { delete datos[p.id]; }
  }
}
function pintar() {
  const ab = abiertos(), listos = mens.filter(m => m.activo && m.disponible);
  $("pedCuenta").textContent = ab.length ? `(${ab.length})` : "";
  $("pPedidos").innerHTML = `<div class="card"><h2>Envíos en curso</h2><p style="font-size:.88rem;color:var(--gris);margin-bottom:14px">Mensajeros disponibles: <b>${listos.map(m => esc(m.nombre)).join(", ") || "ninguno por ahora"}</b></p>
    ${ab.map(p => { const d = datos[p.id] || {}, [boton, ayuda] = PASO[p.estado];
      return `<div class="pd ${boton ? "ya" : ""}"><div class="pd-t"><span>${esc(d.nombre || p.nombre)}</span><span>${col(p.total)}</span></div>
      <div class="pd-e">${ESTADOS[p.estado]}${p.mensajeroNombre ? " · " + esc(p.mensajeroNombre) : ""} · pidió a las ${hora(p.creado)}</div>
      <ul>${(d.items || []).map(i => `<li>${esc(i)}</li>`).join("")}</ul>${d.nota ? `<p><b>Nota:</b> ${esc(d.nota)}</p>` : ""}
      <p>${esc(d.direccion || "")} · ${kmTxt(p.km)}</p><p><b>Código del cliente:</b> ${esc(d.codigo || "…")}</p><p style="color:var(--gris)">${ayuda}</p>
      ${p.estado === "buscando" ? `<div class="pd-ac">${listos.map(m => `<a class="btn dark" target="_blank" rel="noopener" href="${wa(m.telefono, `Hola ${m.nombre}, hay un envío de Willy's: ${kmTxt(p.km)}, pago ${col(p.pago)}. Para aceptarlo: ${new URL("mensajero.html", location.href).href}`)}">Avisar a ${esc(m.nombre)}</a>`).join("") || "<small>Nadie está disponible. Llamá a un mensajero o coordiná el retiro con el cliente.</small>"}</div>` : ""}
      ${boton ? `<button class="btn big" data-ac="sigue" data-id="${p.id}">${boton}${p.estado === "entregado" || p.estado === "ausente" ? ` (${col(p.pago)})` : ""}</button>` : ""}
      <div class="pd-ac">${d.telefono ? `<a class="btn ghost" target="_blank" rel="noopener" href="${wa(d.telefono, `Hola ${d.nombre}, le escribimos de Willy's por su pedido.`)}">Escribir al cliente</a>` : ""}
      ${["nuevo", "pagado", "buscando"].includes(p.estado) ? `<button class="btn ghost" data-ac="cancela" data-id="${p.id}">Cancelar</button>` : ""}
      ${p.estado === "asignado" ? `<button class="btn ghost" data-ac="otro" data-id="${p.id}">Buscar otro mensajero</button>` : ""}
      ${p.estado === "encamino" ? `<button class="btn ghost" data-ac="entregado" data-id="${p.id}">Marcar entregado sin código</button>` : ""}</div></div>`; }).join("") || `<p>No hay envíos en curso.</p>`}</div>`;
  $("pPedidos").querySelectorAll("[data-ac]").forEach(b => b.onclick = () => accion(b));
  cuentas();
}
async function accion(b) {
  const p = pedidos.find(x => x.id === b.dataset.id), ref = doc(db, "pedidos", p.id), a = b.dataset.ac;
  const textos = { cancela: ["Cancelar pedido", "¿Cancelar este pedido? Si ya pagó, hay que devolverle el dinero."], otro: ["Buscar otro mensajero", `¿Quitarle el envío a ${p.mensajeroNombre}?`], entregado: ["Entregado sin código", "¿Confirmaste con el cliente que ya recibió?"] };
  if (textos[a] && !await ctx.confirmar(...textos[a])) return;
  b.disabled = true;
  try {
    if (a === "cancela") await updateDoc(ref, { estado: "cancelado" });
    else if (a === "otro") await updateDoc(ref, { estado: "buscando", mensajero: null, mensajeroNombre: "" });
    else if (a === "entregado") await updateDoc(ref, { estado: "entregado", fin: serverTimestamp() });
    else if (p.estado === "nuevo") await updateDoc(ref, { estado: "pagado" });
    else if (p.estado === "pagado") await updateDoc(ref, { estado: "buscando" });
    else ctx.toast(await cerrar(p, ref));
  } catch (e) { ctx.toast("No se pudo guardar. Intentá de nuevo."); b.disabled = false; }
}
// Cierra el envío (mensajero pagado) y suma el sello si la comida llega al mínimo y el cliente tiene tarjeta
async function cerrar(p, ref) {
  const L = ctx.LEALTAD, tel = datos[p.id]?.telefono;
  return runTransaction(db, async tx => {
    const s = await tx.get(ref); if (!["entregado", "ausente"].includes(s.data().estado)) throw new Error("estado");
    let t = null, tref = null;
    if (s.data().estado === "entregado" && p.comida >= L.montoMinimo && tel && !esPrueba(p)) { tref = doc(db, "tarjetas", tel); t = await tx.get(tref); }
    const suma = t?.exists() && t.data().sellos < L.meta ? (L.modo === "porCada" ? Math.min(Math.floor(p.comida / L.montoMinimo), L.meta - t.data().sellos) : 1) : 0;
    tx.update(ref, { estado: "cerrado", resultado: s.data().estado, pagadoEn: serverTimestamp(), sello: suma });
    if (suma) {
      const n = t.data().sellos;
      tx.set(doc(collection(db, "tarjetas", tel, "movimientos")), { tipo: "sello", monto: p.comida, sellosAgregados: suma, sellosAntes: n, sellosDespues: n + suma, staffUid: ctx.staff.uid, staffNombre: ctx.staff.nombre, fecha: serverTimestamp() });
      tx.update(tref, { sellos: n + suma, actualizada: serverTimestamp() });
    }
    return suma ? "✓ Envío cerrado y sello agregado" : "✓ Envío cerrado";
  });
}
// Cuentas del mes: solo los entregados cuentan para ISCR Tech; los ausentes también se le pagan al mensajero
export function calcular(lista) {
  let n = 0;
  const filas = lista.filter(p => p.fin && !esPrueba(p) && ["entregado", "ausente", "cerrado"].includes(p.estado)).sort((a, b) => a.fin.toMillis() - b.fin.toMillis()).map(p => {
    const entregado = (p.resultado || p.estado) === "entregado"; if (entregado) n++;
    const iscr = entregado && n > ISCR.incluidos ? ISCR.porEnvio : 0;
    return { p, n: entregado ? n : null, iscr, queda: p.envio - p.pago - iscr };
  });
  const suma = f => filas.reduce((t, x) => t + f(x), 0);
  return { filas, envio: suma(x => x.p.envio), mensajeros: suma(x => x.p.pago), debe: suma(x => x.p.estado === "cerrado" ? 0 : x.p.pago), iscr: suma(x => x.iscr), queda: suma(x => x.queda), comida: suma(x => x.p.comida + x.p.empaque) };
}
function cuentas() {
  const c = calcular(pedidos), por = {};
  c.filas.forEach(({ p }) => { const m = por[p.mensajeroNombre || "Sin mensajero"] ??= { n: 0, t: 0 }; m.n++; m.t += p.pago; });
  $("pCuentas").innerHTML = `<div class="card"><h2>Cuentas de envíos de este mes</h2><table><tbody>
    <tr><td>Cobrado a clientes por envíos</td><td class="n num">${col(c.envio)}</td></tr><tr><td>Para mensajeros${c.debe ? ` (pendiente ${col(c.debe)})` : ""}</td><td class="n num">${col(c.mensajeros)}</td></tr>
    <tr><td>Para ISCR Tech (${col(ISCR.porEnvio)} desde el envío ${ISCR.incluidos + 1})</td><td class="n num">${col(c.iscr)}</td></tr><tr><td><b>Le queda a Willy's por envíos</b></td><td class="n num"><b>${col(c.queda)}</b></td></tr>
    <tr><td>Ventas de comida y empaque con envío</td><td class="n num">${col(c.comida)}</td></tr></tbody></table><p style="font-size:.82rem;color:var(--gris);margin-top:8px">No incluye mensualidad ni IVA. El conteo empieza de cero cada mes.</p></div>
    <div class="card"><h2>Por mensajero</h2>${Object.entries(por).map(([k, v]) => `<p>${esc(k)}: ${v.n} envío${v.n > 1 ? "s" : ""}, ${col(v.t)}</p>`).join("") || "<p>Todavía no hay envíos este mes.</p>"}</div>
    <div class="card"><h2>Detalle</h2><div style="overflow:auto"><table><thead><tr><th>N.º</th><th>Fecha</th><th>Mensajero</th><th class="n">Envío</th><th class="n">Mensajero</th><th class="n">ISCR</th><th class="n">Queda</th></tr></thead><tbody>
    ${[...c.filas].reverse().map(x => `<tr><td>${x.n ?? "Ausente"}</td><td>${x.p.fin.toDate().toLocaleDateString("es-CR", { day: "2-digit", month: "short", timeZone: "America/Costa_Rica" })} ${hora(x.p.fin)}</td><td>${esc(x.p.mensajeroNombre)}</td><td class="n">${col(x.p.envio)}</td><td class="n">${col(x.p.pago)}</td><td class="n">${col(x.iscr)}</td><td class="n">${col(x.queda)}</td></tr>`).join("")}</tbody></table></div></div>`;
}
