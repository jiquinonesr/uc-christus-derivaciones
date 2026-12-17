# Evaluación económica y valor

Nada de esto se midió en operación. Son estimaciones con supuestos explícitos, para decidir si vale la pena un piloto.

## Tiempo de clasificación

Supuestos: 300 derivaciones al día, 3 minutos para leer una completa y 1 minuto para verificar una propuesta clara.

| Escenario | Lectura completa | Minutos por derivación | Horas al día | Ahorro |
|---|---:|---:|---:|---:|
| Hoy | 100 % | 3,00 | 15,0 | |
| Como el corpus | 27 de 120 (22,5 %) | 1,45 | 7,3 | 52 % |
| Redacción nueva (lote 2) | 22 de 30 (73 %) | 2,47 | 12,3 | 18 % |

Fórmula: `p × 3 + (1 − p) × 1`, donde `p` es la proporción que necesita lectura completa. El lote 2 tiene más urgentes y ambiguos que una fila normal, así que 18 % es un caso conservador.

**Qué medir en un piloto:** los minutos reales por derivación y `p` con textos reales anonimizados.

## Otros beneficios

| Beneficio | Evidencia en el prototipo | Qué falta demostrar |
|---|---|---|
| Menos errores críticos | 0 de 8 frente a 2 de 8 del baseline; 0 de 24 frente a 21 de 24 en textos nuevos | Comparación con la tasa actual de las personas, que no se conoce |
| Urgentes primero | La bandeja ordena por prioridad | Efecto en los tiempos de espera |
| Consistencia | El mismo texto da siempre el mismo resultado | Acuerdo con varios revisores clínicos |
| Trazabilidad | Propuesta, evidencia, decisión y fecha por caso | Auditoría central y control de acceso |
| Protección de datos | 12 de 12 identificadores ocultos, 0 conexiones externas | Cobertura de nombres con datos reales |

## Costos

| Concepto | Prototipo | En producción |
|---|---|---|
| API por derivación | USD 0 | USD 0 si el motor sigue siendo local |
| Infraestructura | USD 0 en planes gratuitos | Servidor, base de datos, autenticación y respaldo: por cotizar |
| Implementación | Horas de desarrollo | Integración con la ficha clínica, seguridad y validación clínica |
| Mantenimiento | | Revisión periódica del léxico por un clínico y un desarrollador |
| Supervisión humana | | El costo recurrente principal |

## Escala

El motor tarda menos de 2 ms por derivación, así que el volumen no es el límite. Lo que no escala solo es la revisión humana, y depende de la cobertura del léxico. Por eso la mejor inversión siguiente es ampliar el léxico con las decisiones de los revisores, no comprar infraestructura.
