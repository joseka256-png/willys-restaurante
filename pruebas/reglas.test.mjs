import { test, before, beforeEach, after } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertFails as no, assertSucceeds as si } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection, query, where, orderBy, writeBatch, serverTimestamp as ya, Timestamp } from "firebase/firestore";
let env; const ID = "AAAAAAAAAAAAAAAAAAAA", ID2 = "BBBBBBBBBBBBBBBBBBBB";
before(async () => { env = await initializeTestEnvironment({ projectId: "demo-willys", firestore: { rules: readFileSync("../firestore.rules", "utf8") } }); });
after(() => env.cleanup());
const libre = () => env.unauthenticatedContext().firestore(), como = u => env.authenticatedContext(u).firestore();
const P = x => ({ nombre: "Ana", km: 1.2, comida: 4500, empaque: 300, envio: 2500, total: 7300, pago: 2000, estado: "nuevo", mensajero: null, mensajeroNombre: "", creado: ya(), ...x });
const D = x => ({ nombre: "Ana Mora", telefono: "88887777", direccion: "Barrio, portón negro", mapa: "", items: ["1 x Pinto"], nota: "", ...x });
function crear(db, p = {}, d = {}, c = "1234", id = ID) { const b = writeBatch(db); b.set(doc(db, "pedidos", id), P(p)); b.set(doc(db, "pedidos", id, "privado", "datos"), D(d)); b.set(doc(db, "pedidos", id, "privado", "codigo"), { codigo: c }); return b.commit(); }
const poner = x => env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), "pedidos", ID), x));
const ped = u => doc(como(u), "pedidos", ID);
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => { const d = c.firestore();
    await setDoc(doc(d, "staff", "caja"), { nombre: "Caja" });
    for (const [u, a] of [["m1", true], ["m2", true], ["baja", false]]) await setDoc(doc(d, "mensajeros", u), { nombre: u, telefono: "88880000", activo: a, disponible: true });
    await setDoc(doc(d, "tarjetas", "88887777"), { nombre: "Ana Mora", telefono: "88887777", sellos: 0, canjes: 0, creada: ya(), actualizada: ya() });
  });
});
test("el cliente crea su pedido completo y ve el estado", async () => { await si(crear(libre())); await si(getDoc(doc(libre(), "pedidos", ID))); });
test("la revisión del módulo funciona sin sesión", () => si(getDoc(doc(libre(), "pedidos", "_revision"))));
test("no se aceptan pedidos alterados", async () => {
  for (const x of [{ envio: 0, total: 4800 }, { pago: 9000 }, { total: 100 }, { estado: "pagado" }, { mensajero: "m1" }, { km: 5 }, { extra: 1 }, { comida: -1, total: 2799 }, { empaque: 0, total: 7000 }]) await no(crear(libre(), x));
  await no(crear(libre(), {}, { telefono: "123" })); await no(crear(libre(), {}, { direccion: "x" })); await no(crear(libre(), {}, {}, "12"));
  await no(setDoc(doc(libre(), "pedidos", ID), P()));
});
test("nadie de afuera lee datos privados, listas ni cambia pedidos", async () => {
  await crear(libre());
  for (const db of [libre(), como("cualquiera"), como("m1"), como("baja")]) for (const x of ["datos", "codigo"]) await no(getDoc(doc(db, "pedidos", ID, "privado", x)));
  await no(getDocs(collection(libre(), "pedidos"))); await no(getDocs(collection(como("m1"), "pedidos"))); await no(updateDoc(doc(libre(), "pedidos", ID), { estado: "pagado" }));
  await no(updateDoc(ped("m1"), { estado: "pagado" })); await no(crear(libre())); await no(setDoc(doc(libre(), "pedidos", ID, "privado", "codigo"), { codigo: "0000" }));
  await no(getDocs(collection(como("m1"), "mensajeros"))); await no(deleteDoc(ped("caja")));
});
test("recorrido completo", async () => {
  await crear(libre()); const c = ped("caja");
  await si(getDocs(query(collection(como("caja"), "pedidos"), where("creado", ">=", Timestamp.fromMillis(0)), orderBy("creado", "desc")))); await si(getDoc(doc(como("caja"), "pedidos", ID, "privado", "codigo")));
  await no(updateDoc(c, { estado: "buscando" })); await si(updateDoc(c, { estado: "pagado" })); await no(updateDoc(c, { estado: "buscando", envio: 1 })); await si(updateDoc(c, { estado: "buscando" }));
  await si(getDocs(query(collection(como("m1"), "pedidos"), where("estado", "==", "buscando")))); await no(getDocs(query(collection(como("baja"), "pedidos"), where("estado", "==", "buscando"))));
  const toma = u => ({ estado: "asignado", mensajero: u, mensajeroNombre: u, aceptado: ya() });
  await no(updateDoc(ped("baja"), toma("baja"))); await no(updateDoc(ped("m1"), toma("m2"))); await si(updateDoc(ped("m1"), toma("m1"))); await no(updateDoc(ped("m2"), toma("m2")));
  await si(getDoc(doc(como("m1"), "pedidos", ID, "privado", "datos"))); await no(getDoc(doc(como("m1"), "pedidos", ID, "privado", "codigo"))); await no(getDoc(doc(como("m2"), "pedidos", ID, "privado", "datos")));
  await si(getDocs(query(collection(como("m1"), "pedidos"), where("mensajero", "==", "m1")))); await no(updateDoc(ped("m2"), { estado: "encamino" })); await si(updateDoc(ped("m1"), { estado: "encamino" }));
  await no(updateDoc(ped("m1"), { estado: "entregado", codigoDado: "9999", fin: ya() })); await no(updateDoc(ped("m1"), { estado: "entregado", fin: ya() })); await no(updateDoc(ped("m1"), { estado: "ausente", fin: ya() }));
  await si(updateDoc(ped("m1"), { estado: "entregado", codigoDado: "1234", fin: ya() })); await no(getDoc(doc(como("m1"), "pedidos", ID, "privado", "datos"))); await no(updateDoc(ped("m1"), { estado: "cerrado" }));
  const db = como("caja"), b = writeBatch(db); b.update(doc(db, "pedidos", ID), { estado: "cerrado", resultado: "entregado", pagadoEn: ya(), sello: 1 });
  b.update(doc(db, "tarjetas", "88887777"), { sellos: 1, actualizada: ya() }); b.set(doc(db, "tarjetas", "88887777", "movimientos", "x"), { tipo: "sello", staffUid: "caja", fecha: ya() }); await si(b.commit());
  await no(updateDoc(c, { estado: "buscando" }));
});
test("nadie en la casa: hay que esperar 10 minutos", async () => {
  await crear(libre()); await poner({ estado: "encamino", mensajero: "m1", mensajeroNombre: "m1" });
  await si(updateDoc(ped("m1"), { llegada: ya() })); await no(updateDoc(ped("m1"), { llegada: ya() })); await no(updateDoc(ped("m1"), { estado: "ausente", fin: ya() }));
  await poner({ llegada: Timestamp.fromMillis(Date.now() - 11 * 60000) }); await si(updateDoc(ped("m1"), { estado: "ausente", fin: ya() }));
  await si(updateDoc(ped("caja"), { estado: "cerrado", resultado: "ausente", pagadoEn: ya(), sello: 0 }));
});
test("soltar, reasignar y cancelar", async () => {
  await crear(libre()); await poner({ estado: "asignado", mensajero: "m1", mensajeroNombre: "m1" }); await si(updateDoc(ped("m1"), { estado: "buscando", mensajero: null, mensajeroNombre: "" }));
  await si(updateDoc(ped("m2"), { estado: "asignado", mensajero: "m2", mensajeroNombre: "m2", aceptado: ya() })); await no(updateDoc(ped("caja"), { estado: "cancelado" }));
  await si(updateDoc(ped("caja"), { estado: "buscando", mensajero: null, mensajeroNombre: "" })); await si(updateDoc(ped("caja"), { estado: "cancelado" })); await no(updateDoc(ped("caja"), { estado: "pagado" }));
});
test("el mensajero solo cambia su disponibilidad", async () => {
  const m = u => doc(como("m1"), "mensajeros", u); await si(updateDoc(m("m1"), { disponible: false })); await no(updateDoc(m("m1"), { activo: false })); await no(updateDoc(m("m1"), { nombre: "Otro" })); await no(updateDoc(m("m2"), { disponible: false }));
  await no(setDoc(doc(como("x"), "mensajeros", "x"), { nombre: "x", activo: true })); await no(updateDoc(doc(como("baja"), "mensajeros", "baja"), { disponible: true }));
});
test("las tarjetas siguen protegidas", async () => { await no(updateDoc(doc(libre(), "tarjetas", "88887777"), { sellos: 9 })); await no(updateDoc(doc(como("m1"), "tarjetas", "88887777"), { sellos: 1, actualizada: ya() })); await no(getDocs(collection(como("m1"), "tarjetas"))); });
