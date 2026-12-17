/*
 * Lee el paquete oficial (que NO se publica) y escribe la versión anonimizada.
 * Uso: node scripts/prepare_data.js <carpeta con derivaciones.csv y etiquetas.csv>
 *      (por defecto: ./privado, ignorada por git y excluida del ZIP)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { UCD, RAIZ, leerCSV } = require('./motor');

const origen = path.resolve(process.argv[2] || path.join(RAIZ, 'privado'));
const D = leerCSV(path.join(origen, 'derivaciones.csv'));
const E = new Map(leerCSV(path.join(origen, 'etiquetas.csv')).map((e) => [e.derivacion_id, e]));

const derivaciones = D.map((d) => {
  const a = UCD.anonymizer.anonimizar(d.texto);
  const e = E.get(d.derivacion_id);
  return {
    id: d.derivacion_id, edad: d.edad_rango, texto: a.texto, conteos: a.conteos,
    etiqueta: e ? { especialidad: e.especialidad, urgencia: e.urgencia, alarma: e.senal_de_alarma === 'si' } : null,
  };
});
const salida = {
  aviso: 'Datos 100 % ficticios del desafío, anonimizados antes de guardarse. Las etiquetas existen solo para 40 derivaciones.',
  total: derivaciones.length, etiquetadas: derivaciones.filter((d) => d.etiqueta).length, derivaciones,
};
fs.mkdirSync(path.join(RAIZ, 'data'), { recursive: true });
fs.writeFileSync(path.join(RAIZ, 'data', 'derivaciones_anonimizadas.json'), JSON.stringify(salida, null, 1));
console.log(`${salida.total} derivaciones, ${salida.etiquetadas} etiquetadas, ${derivaciones.filter((d) => Object.values(d.conteos).some(Boolean)).length} con identificadores ocultados`);
