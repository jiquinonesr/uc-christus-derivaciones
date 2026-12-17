# Arquitectura

```mermaid
flowchart TD
  T["Texto de la derivación"] --> A["1. Anonimización<br/>anonymizer.js"]
  A --> P["2. Preprocesamiento<br/>preprocessing.js"]
  P --> C{"3. Clasificador híbrido<br/>negation + lexicon + classifier"}
  C -- "funciona" --> S["4. Safety Guardrails<br/>safety.js"]
  C -- "falla" --> B["Respaldo<br/>baseline.js"] --> S
  S --> R["5. Propuesta: especialidad, urgencia,<br/>confianza y explicación"]
  R --> H["6. Decisión de una persona"]
```

`js/fallback.js` es el único punto de entrada (`UCD.pipeline.procesar`) y garantiza ese orden. Si falla la anonimización, el texto no se procesa ni se muestra.

## Un motor, tres usos

| Uso | Cómo lo carga |
|---|---|
| Navegador | Etiquetas `<script>` en `index.html`, o incrustado en el HTML autónomo |
| Evaluación y `salida.csv` | `scripts/motor.js` carga los mismos archivos en Node.js |
| Pruebas | El mismo `scripts/motor.js` |

Una prueba descarga `salida.csv` desde el navegador y verifica que sea idéntica, byte a byte, a la que genera Node.js.

Los scripts son clásicos y no módulos ES porque los navegadores bloquean `import` al abrir un archivo con doble clic.

## Módulos del motor

| Archivo | Responsabilidad |
|---|---|
| `anonymizer.js` | Oculta identificadores y devuelve solo conteos |
| `preprocessing.js` | Normalización, abreviaturas, ortografía y descarte de frases administrativas |
| `negation.js` | Estado de cada palabra: afirmado, negado, incierto, histórico o hipotético |
| `lexicon.js` | Conceptos clínicos, rasgos de urgencia y áreas de derivación |
| `classifier.js` | Especialidad, alarmas según la guía, urgencia, confianza y explicación |
| `baseline.js` | Palabras clave, para comparar y para el respaldo |
| `safety.js` | Guardrails independientes: no importa ningún otro módulo |
| `fallback.js` | Orquestación, respaldo y registro de eventos |
| `evaluation.js` | Métricas y análisis de errores |
| `export.js` | CSV y descargas |

## Datos y privacidad

- `data/datos.js` contiene las 120 derivaciones ya anonimizadas. Los originales no forman parte del proyecto.
- LocalStorage guarda tres claves: `ucd.decisiones.v1`, `ucd.nuevas.v1` y `ucd.eventos.v1`. Ninguna contiene texto sin anonimizar.
- La política de seguridad de la página bloquea toda conexión saliente. Las pruebas de navegador corren sin red y verifican que no se intente ninguna.

## Para escalar

El motor no tiene estado y procesa cada derivación de forma independiente, así que puede correr igual en un servidor Node.js. Faltaría agregar autenticación, base de datos de decisiones, auditoría central e integración con la ficha clínica.
