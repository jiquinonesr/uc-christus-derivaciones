# Manual de usuario

Abre `UC_CHRISTUS_Derivaciones_Inteligentes.html` con doble clic. Usa solo casos ficticios.

## Gestora de derivaciones

**Ver qué atender primero.** En «Bandeja de derivaciones», la lista parte ordenada por prioridad. Puedes buscar por ID, filtrar y ordenar por cualquier columna. «Ver» abre el texto anonimizado, con la evidencia resaltada.

**Analizar una derivación.** En «Nueva derivación», escribe o pega el texto y presiona «Analizar con IA». «Agregar a la bandeja» la guarda en este navegador, ya anonimizada.

**Exportar.** En «Reportes» están todos los archivos. `salida.csv` tiene el formato del desafío.

## Médico revisor

En «Revisión humana» están los casos que necesitan a una persona, con el motivo:

| Motivo | Qué significa |
|---|---|
| Confirmar señal de alarma | La propuesta es Urgente |
| Definir prioridad | El sistema no propuso una: debes elegirla |
| Verificar especialidad | La confianza es baja |

A la izquierda está la propuesta de la IA y a la derecha tu decisión. «Confirmar propuesta» la acepta tal cual. Si cambias algo, usa «Guardar decisión». La observación se anonimiza al guardar. «Volver a pendiente» deshace una decisión.

Las decisiones quedan **solo en tu navegador**. Para compartirlas, usa «Exportar decisiones».

## Responsable de privacidad

«Privacidad y seguridad» muestra cuántos datos se ocultaron, el estado del sistema, el registro de eventos y qué hay guardado en el navegador. «Borrar datos locales» elimina todo lo guardado y no se puede deshacer.

## Cómo leer los resaltados

| Estilo | Significado |
|---|---|
| Rojo | Señal de alarma |
| Azul | Evidencia usada |
| Tachado gris | Síntoma negado |
| Violeta | Mencionado con duda |
| Fondo oscuro | Dato personal ocultado |

La confianza va de 0 a 1 y es una estimación del propio sistema. No es una probabilidad clínica.

## Problemas frecuentes

| Qué pasa | Qué hacer |
|---|---|
| Se ve código en vez de la página | Descarga el archivo y ábrelo con el navegador, no desde la vista previa |
| Dice «Respaldo activo» | Apaga «Simular falla» en «Privacidad y seguridad» |
| Desaparecieron las decisiones | Estaban en otro navegador, en una ventana de incógnito o se borraron los datos del sitio |
