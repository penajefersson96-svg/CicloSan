// Ejecutar con:  node --test tests/admin-sanes-core.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  esc, round2, maxMiembros, simbolo, formatMoney, formatMontoInput, parseMonto, parseTasa,
  comisiones, cuotaBase, formatFecha, labelEstado, mapSan, clasificarSanes, textoSeguro,
  validarFormularioSan, mensajeError
} from '../admin/js/admin-sanes-core.js';

test('esc neutraliza HTML y nulos', () => {
  assert.equal(esc('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(esc(`"a" & 'b' \`c\``), '&quot;a&quot; &amp; &#39;b&#39; &#96;c&#96;');
  assert.equal(esc(null), '');
  assert.equal(esc(undefined), '');
  assert.equal(esc(42), '42');
});

test('tipo → cupos y símbolo de moneda', () => {
  assert.equal(maxMiembros('rapido'), 5);
  assert.equal(maxMiembros('lento'), 10);
  assert.equal(simbolo('USD'), 'US$');
  assert.equal(simbolo('VES'), 'Bs');
  assert.equal(simbolo(undefined), 'Bs');
});

test('formatMoney usa el símbolo de la moneda y coma decimal', () => {
  assert.equal(formatMoney(1234.5, 'VES'), 'Bs 1.234,50');
  assert.equal(formatMoney(100, 'USD'), 'US$ 100,00');
  assert.equal(formatMoney('x', 'USD'), 'US$ 0,00');
  assert.equal(formatMoney(Infinity), 'Bs 0,00');
});

test('formatMontoInput interpreta los dígitos como centavos', () => {
  assert.equal(formatMontoInput('1'), '0,01');
  assert.equal(formatMontoInput('12345'), '123,45');
  assert.equal(formatMontoInput('abc'), '');
  assert.equal(formatMontoInput('10000'), '100,00');
});

test('parseMonto lee lo que formatMontoInput escribe', () => {
  assert.equal(parseMonto('1.234,50'), 1234.5);
  assert.equal(parseMonto('100,00'), 100);
  assert.equal(parseMonto(''), 0);
  assert.equal(parseMonto(formatMontoInput('9999999')), 99999.99);
});

test('parseTasa acepta coma o punto y rechaza basura', () => {
  assert.equal(parseTasa('936,35'), 936.35);
  assert.equal(parseTasa('936.35'), 936.35);
  assert.equal(parseTasa('1.234,56'), 1234.56);
  assert.equal(parseTasa(' 935,4819 '), 935.48);
  assert.ok(Number.isNaN(parseTasa('')));
  assert.ok(Number.isNaN(parseTasa('abc')));
  assert.ok(Number.isNaN(parseTasa('9,3,5')));
  assert.ok(Number.isNaN(parseTasa('-5')));
});

test('comisiones: 15% fraccionada y 13% de una vez, redondeadas', () => {
  assert.deepEqual(comisiones(100), { fraccionada: 15, unica: 13 });
  assert.deepEqual(comisiones(0.1), { fraccionada: 0.02, unica: 0.01 });
  assert.deepEqual(comisiones(0), { fraccionada: 0, unica: 0 });
  assert.deepEqual(comisiones('abc'), { fraccionada: 0, unica: 0 });
});

test('cuotaBase: San de $100 → $20 (rápido) o $10 (lento)', () => {
  assert.equal(cuotaBase(100, 'rapido'), 20);
  assert.equal(cuotaBase(100, 'lento'), 10);
  assert.equal(cuotaBase(25, 'lento'), 2.5);
});

test('round2 no se equivoca en casos de borde', () => {
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(2.345), 2.35);
  assert.equal(round2(0.1 + 0.2), 0.3);
});

test('formatFecha no corre el día', () => {
  assert.equal(formatFecha('2026-12-07'), '07/12/2026');
  assert.equal(formatFecha('2026-12-07T00:00:00-04:00'), '07/12/2026');
  assert.equal(formatFecha(null), '—');
  assert.equal(formatFecha('basura'), '—');
});

test('labelEstado', () => {
  assert.equal(labelEstado('abierto'), 'Abierto');
  assert.equal(labelEstado(undefined), '');
});

test('mapSan convierte la fila de Supabase (y asume Bs/Venezuela si faltan)', () => {
  const s = mapSan({
    id: 'u1', nombre: 'San A', tipo: 'rapido', monto: '100.00', max_miembros: 5, miembros: 2,
    lleno: false, estado: 'abierto', fecha_inicio: null, comision_fraccionada: '15.00',
    comision_unica: '13.00', es_copia: true, moneda: 'USD', pais_codigo: 'VE', created_at: 'x'
  });
  assert.equal(s.monto, 100);
  assert.equal(s.maxMiembros, 5);
  assert.equal(s.moneda, 'USD');
  assert.equal(s.esCopia, true);
  assert.equal(s.comisionFraccionada, 15);
  const viejo = mapSan({ id: 'u2', nombre: 'B', tipo: 'lento', monto: 1, max_miembros: 10, estado: 'abierto' });
  assert.equal(viejo.moneda, 'VES');
  assert.equal(viejo.paisCodigo, 'VE');
  assert.equal(viejo.miembros, 0);
});

test('clasificarSanes separa disponibles, en llenado y activos', () => {
  const lista = [
    { id: 1, estado: 'abierto', miembros: 0 },
    { id: 2, estado: 'abierto', miembros: 3 },
    { id: 3, estado: 'activo', miembros: 5 },
    { id: 4, estado: 'terminado', miembros: 5 }
  ];
  const c = clasificarSanes(lista);
  assert.deepEqual(c.disponibles.map((s) => s.id), [1]);
  assert.deepEqual(c.llenado.map((s) => s.id), [2]);
  assert.deepEqual(c.activos.map((s) => s.id), [3]);
});

test('textoSeguro coincide con el criterio del servidor', () => {
  assert.ok(textoSeguro('Ciclo Rápido #01', 60));
  assert.ok(textoSeguro("D'Angelo Pérez-Núñez", 60));
  assert.ok(!textoSeguro('<script>', 60));
  assert.ok(!textoSeguro('a&b', 60));
  assert.ok(!textoSeguro('a"b', 60));
  assert.ok(!textoSeguro('a\\b', 60));
  assert.ok(!textoSeguro('a`b', 60));
  assert.ok(!textoSeguro('a{b}', 60));
  assert.ok(!textoSeguro('   ', 60));
  assert.ok(!textoSeguro('x'.repeat(61), 60));
  assert.ok(!textoSeguro('línea\nnueva', 60));
});

test('validarFormularioSan', () => {
  const ok = { nombre: 'San 1', tipo: 'rapido', monto: 100, moneda: 'USD' };
  assert.equal(validarFormularioSan(ok), null);
  assert.ok(validarFormularioSan({ ...ok, nombre: '' }));
  assert.ok(validarFormularioSan({ ...ok, nombre: '<b>' }));
  assert.ok(validarFormularioSan({ ...ok, tipo: 'otro' }));
  assert.ok(validarFormularioSan({ ...ok, moneda: 'EUR' }));
  assert.ok(validarFormularioSan({ ...ok, monto: 0 }));
  assert.ok(validarFormularioSan({ ...ok, monto: -5 }));
  assert.ok(validarFormularioSan({ ...ok, monto: 1e12 }));
});

test('mensajeError traduce códigos y nunca muestra texto crudo', () => {
  assert.match(mensajeError({ message: 'SAN_ACTIVO_NO_SE_ELIMINA' }), /No se puede eliminar un San activo/);
  assert.match(mensajeError({ message: 'MONTO_INVALIDO' }), /monto/i);
  assert.match(mensajeError({ message: 'new row violates check constraint "pais_pagos_texto_seguro"' }), /datos de pago/i);
  const generico = mensajeError({ message: 'relation "x" does not exist: SELECT secret FROM ...' });
  assert.equal(generico, 'No se pudo completar la acción. Intenta de nuevo.');
  assert.equal(mensajeError(null), 'No se pudo completar la acción. Intenta de nuevo.');
});