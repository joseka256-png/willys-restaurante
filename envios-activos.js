// =========================================================
//  INTERRUPTOR DE PEDIDOS CON ENVÍO — Willy's
//
//    "apagado"    → la página queda como antes: botones "Pedir" que abren WhatsApp
//    "prueba"     → solo se ve entrando con  ?envio=prueba  al final de la dirección,
//                   y el pedido le llega a ISCR Tech, no al restaurante
//    "encendido"  → lo ven todos y el pedido le llega al restaurante
//
//  Para quitarlo: poner "apagado" y guardar en main. Se publica solo en unos minutos.
//  Si este archivo falta o tiene un error, queda apagado.
// =========================================================
export const MODO = "encendido";

export const ENVIOS = {
  costo: 2500,
  radioKm: 3,
  origen: [9.8703, -83.9055],      // Willy's según Google Maps
  factorCarretera: 1.3,            // la calle es más larga que la línea recta
  horario: { 1: ["07:00", "15:00"], 2: ["07:00", "15:00"], 3: ["07:00", "15:00"], 4: ["07:00", "15:00"], 5: ["07:00", "15:00"], 6: ["07:00", "15:00"] },  // 0 = domingo (cerrado)
  cierreAntesMin: 45,              // último pedido con envío: 45 min antes de cerrar
  empaque: 300,                    // por pedido
  sinpe: { numero: "7169-7874", titular: "" },   // PENDIENTE: nombre completo del titular
  mensajeros: true,                // módulo de mensajeros (false = el pedido va solo por WhatsApp)
  soporteWhatsapp: "50686901930"
};
