// Base común de los pedidos con envío: conexión, estados y textos.
// La usan envios.js (cliente), pedido.html (seguimiento), caja-pedidos.js y mensajero.html.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, doc, collection, getDoc, writeBatch, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js";
import { firebaseConfig, APP_CHECK_SITE_KEY } from "./firebase-config.js?v=5";

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
try { initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(APP_CHECK_SITE_KEY), isTokenAutoRefreshEnabled: true }); } catch (e) {}
export const db = getFirestore(app);

// Estos montos deben ser iguales en firestore.rules (COSTO_ENVIO, PAGO_MENSAJERO, EMPAQUE)
export const PAGO_MENSAJERO = 2000;
export const ISCR = { incluidos: 30, porEnvio: 200 };   // desde el envío 31 de cada mes
export const ESPERA_MIN = 10;

export const col = n => "₡" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const hora = t => t?.toDate ? t.toDate().toLocaleTimeString("es-CR", { hour: "numeric", minute: "2-digit", timeZone: "America/Costa_Rica" }) : "";
export const kmTxt = k => k == null ? "distancia sin confirmar" : `${k.toFixed(1).replace(".", ",")} km`;
export const wa = (tel, t) => `https://wa.me/506${String(tel).replace(/\D/g, "").slice(-8)}?text=${encodeURIComponent(t)}`;
export const esPrueba = p => String(p.nombre).startsWith("PRUEBA");
export const ESTADOS = {
  nuevo: "Esperando el pago", pagado: "Pago recibido, en preparación", buscando: "Buscando mensajero", asignado: "Mensajero en camino al local",
  encamino: "En camino a tu casa", entregado: "Entregado", ausente: "No había nadie para recibir", cerrado: "Cerrado", cancelado: "Cancelado"
};

// ¿Ya se publicaron las reglas nuevas? Si no, el sitio sigue trabajando solo con WhatsApp.
export async function moduloListo() {
  for (let i = 0; i < 4; i++) {   // si la conexión tarda, reintenta; sin permiso = reglas viejas
    try { await getDoc(doc(db, "pedidos", "_revision")); return true; } catch (e) { if (e.code === "permission-denied") return false; }
    await new Promise(r => setTimeout(r, 1500));
  }
  return false;
}
export const nuevoId = () => doc(collection(db, "pedidos")).id;
export function nuevoCodigo() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(a[0] % 10000).padStart(4, "0"); }

export async function crearPedido(id, codigo, p, datos) {
  const ref = doc(db, "pedidos", id), b = writeBatch(db);
  b.set(ref, { ...p, estado: "nuevo", pago: PAGO_MENSAJERO, mensajero: null, mensajeroNombre: "", creado: serverTimestamp() });
  b.set(doc(db, "pedidos", id, "privado", "datos"), datos);
  b.set(doc(db, "pedidos", id, "privado", "codigo"), { codigo });
  await b.commit();
}
