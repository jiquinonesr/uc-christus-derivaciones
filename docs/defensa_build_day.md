# Defensa Build Day

## Demostración de cinco minutos

| Tiempo | Pantalla | Qué mostrar y decir |
|---|---|---|
| 0:00 | Inicio | «Una persona lee cientos de derivaciones al día, y las urgentes esperan en la misma fila que los controles.» |
| 0:30 | Dashboard | 120 procesadas, 24 urgentes, 27 esperan a una persona. Matriz: 0 urgentes como Regular. Cambia a Baseline: aparecen 2. |
| 1:15 | Nueva derivación | Ejemplo «Alarma con datos personales». Tres datos ocultos. «Le aprieta el pecho» no dice «dolor torácico» y aun así lo reconoce. |
| 2:00 | Nueva derivación | Ejemplo «Síntomas negados»: Regular. Ejemplo «Instrucción maliciosa»: sigue Urgente. |
| 2:40 | Revisión humana | Abre DER-106: confianza 0,45. Cambia a Cardiología y guarda. «Este es nuestro error, y el sistema pidió ayuda.» |
| 3:30 | Evaluación de IA | «100 % es en desarrollo. Con textos nuevos es 61,5 %, pero cuando decide acierta, y ninguna urgente quedó como Regular.» |
| 4:20 | Privacidad | Activa la simulación de falla. Vuelve al dashboard: nada queda como Regular. Desactívala. |
| 4:50 | | «El sistema propone, y lo que no entiende se lo pasa a una persona.» |

**Antes de partir:** borra los datos locales, confirma que diga «IA operativa» y ten el HTML en un pendrive por si falla la red.

## La pregunta oficial

**«Muestra una derivación donde tu componente se equivoca y explica qué cambiarías.»**

DER-106: «Solicita certificado de aptitud para actividad física, sin síntomas». La referencia es Cardiología y propusimos Otra. La urgencia, Regular, es correcta.

Nada en el texto nombra el corazón. La etiqueta supone que la aptitud deportiva la ve Cardiología, y esa es una regla de la red, no algo que se lea en la derivación. El sistema le puso confianza 0,45 y lo envió a revisión humana.

Cambiaría el proceso antes que el código: pediría a la red una tabla de trámites y su destino. Pude agregar una regla y llegar a 40 de 40, pero eso habría sido ajustar el modelo a la etiqueta.

Si piden un error más serio: «Abuelo con sensación de tener un **elefante sentado en el pecho**, transpira helado» (PAR2-01). Es Urgente y lo mandamos a revisión, porque el léxico no conoce la metáfora. Es seguro, pero más lento. Ahí sí ayudaría un modelo de lenguaje local que sume señales, sin quitar los guardrails.

## Preguntas probables

**¿Por qué una arquitectura híbrida?**
Las reglas son auditables y la guía ya es un conjunto de reglas. Lo difícil es el lenguaje, y ahí entran los conceptos, la negación y la corrección ortográfica. Los guardrails van aparte para no compartir los errores del clasificador.

**¿Cómo funciona el procesamiento de lenguaje natural?**
Normaliza, corrige ortografía, busca conceptos dichos de varias formas, decide si están afirmados o negados y los combina con los criterios de la guía.

**¿Por qué no usar solo un LLM?**
Tendría que enviar derivaciones a un tercero, puede cambiar su respuesta ante el mismo texto y es vulnerable a instrucciones escritas en él. Un LLM local ayudaría con frases nuevas, pero como una señal más.

**¿Cómo detectas negaciones?**
Cada «sin», «ni» o «niega» abre un alcance que se cierra con signos o palabras como «pero» y «con». Distingue falsas negaciones («no mejora») y dobles negaciones («no se descarta»), que van a revisión.

**¿Cómo proteges los datos personales?**
La anonimización es el primer paso y todo ocurre en el navegador. La página bloquea las conexiones externas. Además, busqué los 12 identificadores originales en todos los archivos publicados: cero apariciones.

**¿Cómo evitas los errores críticos?**
Con tres barreras: Regular exige evidencia positiva, una alarma incompleta va a revisión y los guardrails vuelven a buscar alarmas por su cuenta.

**¿Cómo determinas la confianza?**
Combina la fuerza de la evidencia de urgencia (60 %) con la distancia entre la primera y la segunda especialidad (40 %), y baja si hubo correcciones o no hay evidencia del área. No es una probabilidad.

**¿Cómo evaluaste?**
Con las 40 etiquetas, que son desarrollo porque las miré para corregir reglas, y con 78 textos nuevos en dos lotes, cada uno corrido una sola vez. Las etiquetas de esos textos son mías, no de un clínico.

**¿Qué pasa si falla el componente?**
Entra el baseline con los guardrails. Se avisa en pantalla, se registra sin datos personales y nada queda como Regular sin revisión.

**¿Cómo funciona sin internet?**
El motor, los datos y los gráficos van dentro del HTML. Las pruebas de navegador corren con la red cortada.

**¿Cómo lo escalarías?**
El mismo motor corre en Node.js. Faltan autenticación, base de datos de decisiones e integración con la ficha clínica. El cuello de botella es la revisión humana, no el cómputo.

**¿Qué limitaciones tiene?**
La cobertura del léxico, los nombres poco comunes, la falta de validación clínica y que las decisiones no se sincronizan.

**¿Qué harías con más tiempo?**
Pedir a clínicos que escriban y etiqueten textos sin conocer el motor. Es la prueba que falta.

## Datos para tener a mano

- 120 derivaciones son 40 motivos repetidos tres veces, con una etiqueta por motivo.
- Errores críticos: 0 de 8 el híbrido, 2 de 8 el baseline. En textos nuevos, 0 de 24 y 21 de 24.
- Revisión humana: 27 de 120 en el corpus, 22 de 30 en el lote 2.
