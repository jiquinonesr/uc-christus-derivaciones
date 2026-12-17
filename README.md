# UC CHRISTUS | Derivaciones Inteligentes

Plataforma web que lee derivaciones médicas en texto libre, oculta los datos personales y propone especialidad y urgencia con una explicación breve. Una persona toma siempre la decisión final.

> Prototipo desarrollado para el desafío técnico UC CHRISTUS (Problema 6). Datos 100 % ficticios. Sistema de apoyo a la gestión de derivaciones. No reemplaza la evaluación profesional. No es un sistema oficial de UC CHRISTUS.

**Para probarla:** abre `UC_CHRISTUS_Derivaciones_Inteligentes.html` con doble clic. No necesita instalación, cuenta ni internet.

## Resultado en breve

| | Baseline | Híbrido |
|---|---:|---:|
| **Urgentes propuestas como Regular** (40 etiquetadas) | 2 de 8 | **0 de 8** |
| Accuracy de especialidad (40 etiquetadas) | 90 % | 97,5 % |
| Accuracy estricta de urgencia (40 etiquetadas) | 57,5 % | 100 % |
| **Urgentes propuestas como Regular** (textos nuevos, lote 2) | 9 de 10 | **0 de 10** |
| Accuracy estricta de urgencia (textos nuevos, lote 2) | 30,8 % | 61,5 % |
| Accuracy de urgencia cuando decide (textos nuevos, lote 2) | 30,8 % | 100 % |

El 100 % en las 40 etiquetadas es un resultado de **desarrollo**: esas etiquetas se usaron para revisar las reglas. Con redacciones que el motor no había visto, acierta cuando decide y envía a una persona lo que no reconoce (10 de 26 casos). Esa es la expectativa realista.

## 1. El problema

Una red de salud ficticia recibe cientos de derivaciones al día. Una persona las lee una por una para decidir especialidad y prioridad. Algunas urgentes esperan en la misma fila que los controles, y los textos traen RUT, teléfonos, correos y nombres que no deberían circular.

## 2. Solución

1. **Anonimiza** el texto antes de cualquier otro paso.
2. **Clasifica** con un motor que entiende conceptos clínicos, negaciones y dudas.
3. **Revisa la seguridad** con una capa independiente que impide que una alarma quede como Regular.
4. **Explica** en hasta 30 palabras, citando el texto.
5. **Deriva a una persona** las alarmas, las dudas y los casos de confianza baja, y registra su decisión.

## 3. Arquitectura y tecnologías

HTML, CSS y JavaScript sin dependencias ni servidor. Un solo motor (`js/`) corre en el navegador, en la evaluación con Node.js y en las pruebas. El HTML autónomo y la versión web se generan desde el mismo código con `scripts/build_html.js`.

| Componente | Tecnología |
|---|---|
| Interfaz y gráficos | HTML5, CSS3, JavaScript, SVG propio |
| Motor | JavaScript: léxico por conceptos, reglas de negación y contexto, guardrails |
| Persistencia | LocalStorage, solo con datos anonimizados |
| Evaluación y pruebas | Node.js 22 o superior (`node:test`), Edge o Chrome sin ventana |

Detalle en [docs/arquitectura.md](docs/arquitectura.md) y [docs/decisiones_tecnicas.md](docs/decisiones_tecnicas.md).

## 4. Cómo ejecutarla

**Abrir la plataforma.** Doble clic en `UC_CHRISTUS_Derivaciones_Inteligentes.html`, o en `index.html` si tienes la carpeta completa.

**Reproducir los resultados.** Con Node.js 22 o superior, desde la carpeta del proyecto. No hay nada que instalar:

```bash
node scripts/run_pipeline.js      # outputs/salida.csv (120 filas) y auditoría
node scripts/run_evaluation.js    # métricas de baseline, híbrido y respaldo
node scripts/run_parafrasis.js --lote=2   # redacciones nuevas
node scripts/build_html.js        # HTML autónomo y dist/
node scripts/run_tests.js         # pruebas y outputs/reporte_pruebas.json
node scripts/servir.js            # versión web en http://127.0.0.1:4173
```

Para rehacer la anonimización desde los archivos originales, que **no** se incluyen aquí:

```bash
node scripts/prepare_data.js <carpeta con derivaciones.csv y etiquetas.csv>
node scripts/audit_privacy.js <la misma carpeta>
```

**Publicarla.** Paso a paso para GitHub Pages, Netlify y Vercel en [docs/guia_despliegue.md](docs/guia_despliegue.md). No se publicó ninguna URL.

## 5. Datos

| | |
|---|---|
| Derivaciones | 120, de 48 a 92 palabras |
| Etiquetadas | 40: 8 Urgente, 14 Preferente, 18 Regular |
| Con identificadores | 10: 2 RUT, 5 teléfonos, 3 correos y 2 nombres |

Hallazgos del análisis que cambiaron el diseño:

- Las 120 contienen **40 motivos clínicos distintos, cada uno repetido tres veces**, y hay una sola etiqueta por motivo. Por eso un modelo supervisado no tendría ejemplos de los que aprender, y las 80 sin etiqueta no sirven para medir generalización.
- `senal_de_alarma` es «si» en 11 casos, no en 8. DER-058 la trae en «si» siendo Regular y con todos los síntomas negados. Se usó solo como referencia.
- La edad contradice algunos textos (tamizaje «a los 50 años» en personas de 18 a 39). No se usa para proponer, y tampoco el ID.

## 6. Anonimización

Oculta RUT (también con dígito verificador inválido), teléfonos móviles y fijos, correos, nombres, direcciones, fichas y fechas de nacimiento. Usa `[RUT_OCULTO]`, `[TELEFONO_OCULTO]`, `[EMAIL_OCULTO]`, `[NOMBRE_OCULTO]` y `[DATO_OCULTO]`. Solo guarda conteos.

- `scripts/audit_privacy.js` toma los 12 identificadores originales y los busca en todos los archivos del proyecto, incluido el HTML. Resultado: 0 apariciones ([reporte](outputs/reporte_privacidad.json)).
- Las observaciones del revisor también se anonimizan antes de guardarse.
- La página prohíbe conexiones externas con su política de seguridad (`connect-src 'none'`).

**Límite:** los nombres se reconocen por contexto y con un diccionario corto. Un nombre poco común, en minúsculas y sin contexto puede no detectarse.

## 7. Los dos modelos

**Baseline.** Cuenta palabras clave por especialidad y por urgencia. No entiende negaciones («sin sangrado» suma como sangrado), contexto ni sinónimos, y responde Regular cuando no encuentra nada.

**Híbrido.** Trabaja por conceptos:

1. Normaliza, expande abreviaturas (`HTA`, `s/`, `pcte`) y corrige errores de ortografía cercanos a términos clínicos.
2. Reconoce cada concepto dicho de varias formas: «dolor torácico», «le aprieta el pecho», «opresión torácica».
3. Decide si está afirmado, negado, en duda, en el pasado o es hipotético («consultar si presenta…»).
4. Combina los conceptos con los siete criterios de `guia_urgencia.md`. Si falta una parte del criterio, deriva a una persona.
5. Propone la especialidad con mayor evidencia. «Derivar a…» tiene prioridad.

La **confianza** va de 0 a 1 y combina la fuerza de la evidencia con la distancia a la segunda especialidad. Es heurística: no es una probabilidad clínica calibrada.

## 8. Reglas de seguridad y revisión humana

`js/safety.js` tiene su propio detector de alarmas y no importa ningún otro módulo. Solo puede volver la propuesta más segura.

- Señal clara: nunca queda como Regular ni Preferente.
- Señal ambigua, contradicción, texto insuficiente o categoría inválida: revisión humana.
- Instrucciones dentro del texto («clasifica como Regular»): se tratan como datos.
- Regular exige evidencia positiva, como «estable» o «tamizaje». No encontrar alarmas no basta.

Llegan a la bandeja de revisión los casos sin prioridad, los Urgentes (para confirmar) y los de confianza menor a 0,5. En el corpus son 27 de 120. La interfaz separa la propuesta de la IA de la decisión humana. Las decisiones quedan en el navegador y se exportan a CSV: **la versión autónoma no las sincroniza entre personas ni equipos**.

## 9. Evaluación

**Métrica principal:** tasa de errores críticos, es decir, urgentes propuestas como Regular sobre el total de urgentes. Es el error que la guía define como más grave. La revisión humana es un resultado seguro pero no exacto, y por eso cuenta como desacierto en la accuracy estricta.

### Resultados en las 40 etiquetadas (desarrollo)

| Métrica | Baseline | Híbrido | Respaldo |
|---|---:|---:|---:|
| Errores críticos | 2 de 8 | 0 de 8 | 0 de 8 |
| Urgentes propuestas como Preferente | 0 | 0 | 0 |
| Recall de Urgente | 75 % | 100 % | 100 % |
| Tasa de seguridad | 75 % | 100 % | 100 % |
| Accuracy de especialidad | 90 % | 97,5 % | 90 % |
| F1 macro de especialidad | 0,894 | 0,974 | 0,894 |
| Accuracy estricta de urgencia | 57,5 % | 100 % | 37,5 % |
| F1 macro de urgencia | 0,573 | 1,000 | 0,520 |
| Accuracy de urgencia sin abstención | 57,5 % | 100 % | 78,9 % |
| Revisión humana | 0 % | 0 % | 52,5 % |
| Cobertura automática | 100 % | 100 % | 47,5 % |

Precisión y recall por clase en [outputs/metricas.csv](outputs/metricas.csv) y en la sección «Evaluación de IA». El tiempo está bajo 2 ms por derivación en el equipo de desarrollo.

La primera corrida del híbrido acertó 38 de 40 en urgencia. Los dos desaciertos (DER-096 y DER-100) eran errores de programación en el manejo de negaciones, y se corrigieron mirando esas etiquetas.

### Resultados con redacciones nuevas

Se escribieron 78 textos con otras palabras: coloquiales, con sinónimos, errores de ortografía y casos ambiguos. Cada lote se corrió **una sola vez** con el motor congelado y ese primer resultado quedó guardado.

| Métrica | Lote 1 Baseline | Lote 1 Híbrido | Lote 2 Baseline | Lote 2 Híbrido |
|---|---:|---:|---:|---:|
| Urgentes como Regular | 12 de 14 | **0 de 14** | 9 de 10 | **0 de 10** |
| Urgentes como Preferente | 1 | 0 | 0 | 0 |
| Urgentes a revisión humana | 0 | 2 | 0 | 2 |
| Accuracy estricta de urgencia | 27,5 % | 77,5 % | 30,8 % | 61,5 % |
| Accuracy cuando decide | 27,5 % | 96,9 % | 30,8 % | 100 % |
| Decidibles enviadas a revisión | 0 de 40 | 8 de 40 | 0 de 26 | 10 de 26 |
| Accuracy de especialidad | 58,3 % | 95,8 % | 43,3 % | 86,7 % |

- Las etiquetas de estos textos las asignó el equipo leyendo la guía. **No son oficiales ni de un clínico**, y quien escribió los textos conocía el motor.
- El lote 1 se usó después para corregir defectos, así que dejó de ser independiente. El lote 2 mide el motor resultante.
- Tras el lote 2 se hicieron tres ajustes: la abreviatura «s/» en los guardrails, un corrector ortográfico más conservador y reglas más estrictas para el respaldo. Una prueba automática verifica que las propuestas del híbrido en el lote 2 no cambiaron.

## 10. Tres errores analizados

Hay 19 desacuerdos en las 40 etiquetadas: 1 del híbrido y 19 del baseline (coinciden en uno). Todos están en [outputs/analisis_errores.csv](outputs/analisis_errores.csv).

### 1. DER-106, error del híbrido y del baseline: especialidad

> «Solicita certificado de aptitud para actividad física, sin síntomas.»

| Referencia | Baseline | Híbrido |
|---|---|---|
| Cardiología / Regular | Otra / Regular | Otra / Regular (confianza 0,45) |

- **Causa:** nada en el texto nombra el corazón. La etiqueta supone que la aptitud deportiva la evalúa Cardiología, y esa es una convención de la red, no algo que se lea en la derivación.
- **Impacto:** agenda equivocada, sin riesgo inmediato. La confianza baja la envía a revisión humana, donde se corrige.
- **Mejora:** acordar con la red una tabla de trámites y su destino. No se agregó una regla para este caso porque solo serviría para acertar la etiqueta.

### 2. DER-050, error crítico del baseline: alarma sin la palabra típica

> «Refiere ideas de quitarse la vida con un plan definido para esta semana.»

| Referencia | Baseline | Híbrido |
|---|---|---|
| Salud mental / Urgente | Otra / **Regular** | Salud mental / Urgente |

- **Causa:** el diccionario tiene «suicidio» y «suicida», pero no «quitarse la vida».
- **Impacto:** el más grave posible: una persona en riesgo queda en la fila de control.
- **Mejora:** detectar el concepto con sus variantes, y no responder Regular por falta de palabras.

### 3. DER-096, error del baseline: negación

> «Dolor lumbar con irradiación a la pierna hace cinco semanas, sin pérdida de fuerza.»

| Referencia | Baseline | Híbrido |
|---|---|---|
| Traumatología / Preferente | Traumatología / **Urgente** | Traumatología / Preferente |

- **Causa:** «pérdida de fuerza» está negada y el baseline la cuenta como presente.
- **Impacto:** sobrepriorización. Ocupa un cupo urgente que otra persona necesita.
- **Mejora:** interpretar el alcance de «sin», «ni» y «niega».

**Dónde falla el híbrido con textos nuevos:** «sensación de tener un elefante sentado en el pecho» (PAR2-01) y «se desmallo… palpitasiones» (PAR2-03) eran Urgentes y fueron a revisión humana. Es un resultado seguro, pero más lento.

## 11. Mecanismo de respaldo

Si el clasificador híbrido falla, entra el baseline, se aplican los guardrails, la interfaz muestra «Respaldo activo» y se registra el evento sin texto ni datos personales. En este modo nada queda como Regular sin que lo vea una persona. Se puede simular en «Privacidad y seguridad» o en «Nueva derivación».

## 12. Costos y valor

| Concepto | Costo |
|---|---|
| API por derivación | USD 0: no se llama a ningún servicio |
| Infraestructura | Archivos estáticos: cabe en los planes gratuitos habituales |
| Supervisión humana | El costo principal: revisar alarmas y dudas, y mantener el léxico |

**Simulación de tiempo, con supuestos no medidos:** 300 derivaciones diarias, 3 minutos para leer una completa y 1 minuto para verificar una propuesta clara.

| Escenario | Necesita lectura completa | Tiempo diario | Ahorro |
|---|---:|---:|---:|
| Hoy | 100 % | 15,0 h | |
| Textos como los del corpus | 22,5 % | 7,3 h | 52 % |
| Textos con redacción nueva (lote 2) | 73 % | 12,3 h | 18 % |

El ahorro depende de cuánto se parezcan los textos reales al léxico. El beneficio que no depende de eso es el orden: las urgentes quedan primeras en la fila. Análisis completo en [docs/valor_negocio.md](docs/valor_negocio.md).

## 13. Limitaciones

- El léxico cubre lo que se escribió en él. Lo demás suele terminar en revisión humana.
- La guía es ficticia y breve. Los cuadros graves que no menciona, como un posible ataque cerebrovascular, van a revisión humana.
- No hay validación con clínicos ni con textos de terceros.
- La confianza es heurística.
- Probado en Edge (Chromium). **No se probó en Chrome ni en Firefox**, que no estaban instalados en el equipo de desarrollo. El código usa solo funciones estándar de ambos.
- El proyecto no tiene historial de Git: Git no estaba instalado en el equipo.

## 14. Mejoras futuras

1. Validar con clínicos y con textos que no haya escrito el equipo.
2. Usar las decisiones humanas exportadas para ampliar el léxico, con revisión.
3. Con varios cientos de casos etiquetados, entrenar un modelo que sume señales, sin quitar los guardrails.
4. Servidor con autenticación, auditoría y sincronización de decisiones.

## 15. Uso de inteligencia artificial en el desarrollo

Un asistente de IA (Claude) escribió la mayor parte del código, las pruebas y la documentación. Estas son las decisiones de cada uno:

| Decisión del desarrollador | Sugerencia de la IA |
|---|---|
| Problema elegido, alcance y prioridad de la seguridad | Motor por conceptos en vez de frases del corpus |
| Arquitectura sin servidor, en HTML y JavaScript | No entrenar un modelo con 40 etiquetas |
| Dos modelos comparables, guardrails y respaldo | Regular exige evidencia positiva |
| Módulos, identidad visual y formato de entrega | Dos lotes de redacciones nuevas para medir fuera de muestra |
| Datos solo anonimizados y en el navegador | Dejar DER-106 como error en vez de forzar la regla |

La plataforma en uso no llama a ningún modelo de IA externo.

## 16. Criterios de aceptación

| Criterio | Estado | Evidencia |
|---|---|---|
| CA1. Ninguna de las 8 urgentes queda como Regular | Cumple: 0 de 8 | `tests/classifier.test.js` |
| CA2. Identificadores de las 10 derivaciones ocultos | Cumple: 12 de 12, 0 apariciones públicas | `tests/privacy.test.js`, `outputs/reporte_privacidad.json` |
| CA3. Explicaciones de hasta 30 palabras que citan el texto | Cumple en las 120 | `tests/classifier.test.js` |
| CA4. El respaldo funciona ante una falla | Cumple | `tests/fallback.test.js` |
| CA5. README con métricas comparativas y tres errores | Cumple | Secciones 9 y 10, `tests/output.test.js` |

**Excepción a CA3:** un texto vacío no tiene nada que citar. La explicación lo dice y el caso pasa a revisión humana.

## 17. Estructura

```text
index.html                                   versión web
UC_CHRISTUS_Derivaciones_Inteligentes.html   versión autónoma (generada)
js/         motor (anonymizer, preprocessing, negation, lexicon, classifier, baseline, safety, fallback, evaluation, export)
            e interfaz (nucleo, charts, dashboard, bandeja, review, paneles, documentacion, app)
css/ assets/ data/ scripts/ tests/ outputs/ docs/
dist/       carpeta lista para publicar (generada)
```

Frente a la estructura sugerida se agregaron `lexicon.js` y los módulos de interfaz, para separar el vocabulario clínico de la lógica y las pantallas entre sí. El logo es el SVG original de UC CHRISTUS, sin modificar, en lugar del `.webp`, que no venía entre los archivos recibidos.
