import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  SHORTCUT_QUICK_HELP,
  SHORTCUT_QUICK_STEPS,
  SHORTCUT_STEPS,
  SHORTCUT_TROUBLESHOOTING,
} from "./guide";

// Jerga que un principiante no tiene por qué conocer: solo vive en la configuración manual.
const JARGON =
  /\b(401|422|429|500|HTTP|JSON|POST|idempotency(_key)?|Authorization|Bearer|encabezados?|endpoint|UUID)\b/i;

describe("guía rápida del Atajo (Atajo ya armado)", () => {
  const quick = SHORTCUT_QUICK_STEPS.join("\n");
  const quickHelp = SHORTCUT_QUICK_HELP.join("\n");

  it("son pocos pasos", () => {
    expect(SHORTCUT_QUICK_STEPS.length).toBeLessThanOrEqual(5);
  });

  it("no usa jerga técnica en los pasos ni en «Si algo falla»", () => {
    expect(quick).not.toMatch(JARGON);
    expect(quickHelp).not.toMatch(JARGON);
  });

  it("recorre generar y copiar el token, abrir el Atajo, pegar y el Botón de Acción", () => {
    expect(quick).toContain("«Generar token nuevo»");
    expect(quick).toContain("«Copiar»");
    expect(quick).toContain("«Abrir el Atajo»");
    expect(quick).toContain("«Copiar dirección»");
    expect(quick).toContain("Botón de Acción");
  });

  it("pega el token antes que la dirección: el token solo se muestra una vez", () => {
    expect(quick.indexOf("pega el token")).toBeGreaterThan(-1);
    expect(quick.indexOf("pega el token")).toBeLessThan(quick.indexOf("«Copiar dirección»"));
  });

  it("no pide escribir rubros: el Atajo los trae de Duckfi y pregunta rubro y cuenta", () => {
    expect(quick).not.toMatch(/separados por comas|Comida,Otros/);
    expect(quick).toMatch(/eliges el rubro y la cuenta/);
  });

  it("explica que sin internet el gasto se guarda y se envía después", () => {
    expect(quick).toMatch(/Sin internet también funciona/);
  });

  it("«Si algo falla» cubre los mensajes que muestra la notificación", () => {
    expect(quickHelp).toContain("«Token inválido»");
    expect(quickHelp).toContain("«Guardado sin conexión»");
    expect(quickHelp).toContain("«Se enviará después»");
    expect(quickHelp).toContain("«La fecha del gasto no es válida");
    expect(quickHelp).toContain("«Abre el Atajo con internet la primera vez»");
    expect(quickHelp).toContain("«No existe el rubro");
    expect(quickHelp).toMatch(/rubro nuevo/);
  });

  it("ya no pide revisar MOVS antes de reintentar: los pendientes no se duplican", () => {
    expect(quickHelp).not.toMatch(/antes de volver a intentarlo/);
  });
});

describe("docs/guia-atajo-ios.md en sincronía con la pantalla", () => {
  const doc = readFileSync(resolve(process.cwd(), "docs/guia-atajo-ios.md"), "utf8");

  it("contiene cada paso rápido y cada línea de «Si algo falla», tal cual", () => {
    for (const line of [...SHORTCUT_QUICK_STEPS, ...SHORTCUT_QUICK_HELP]) {
      expect(doc).toContain(line);
    }
  });

  it("enlaza la lista de acciones del Atajo compartido", () => {
    expect(doc).toContain("(atajo-compartido.md)");
  });
});

describe("configuración manual del Atajo", () => {
  const steps = SHORTCUT_STEPS.join("\n");
  const help = SHORTCUT_TROUBLESHOOTING.join("\n");

  it("la idempotency_key cambia en cada ejecución: fecha ISO 8601 con segundos + número aleatorio", () => {
    expect(steps).toContain("Fecha actual");
    expect(steps).toContain("ISO 8601");
    expect(steps).toContain("segundos");
    expect(steps).toContain("Número aleatorio");
    expect(steps).toContain("999999999");
  });

  it("no prescribe un UUID ni un texto fijo como clave", () => {
    expect(steps).not.toMatch(/UUID/i);
    expect(steps).toContain("No uses un texto fijo");
  });

  it("incluye la petición completa y la asignación al Botón de Acción", () => {
    expect(steps).toContain("POST");
    expect(steps).toContain("Authorization = Bearer <tu token>");
    expect(steps).toMatch(/amount.*category.*idempotency_key/s);
    expect(steps).toContain("Botón de Acción");
  });

  it("ante 500 o sin conexión pide revisar MOVS › iPhone antes de reintentar", () => {
    expect(help).toContain(
      "500 o sin conexión: antes de volver a ejecutar el Atajo revisa MOVS › filtro iPhone",
    );
    expect(help).not.toContain("evita registrar dos veces");
  });

  it("explica el aviso «Ya registrado»", () => {
    expect(help).toContain("«✓ Ya registrado: …»");
  });
});
