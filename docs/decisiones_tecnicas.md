# Decisiones técnicas

| Decisión | Por qué | Qué se pierde |
|---|---|---|
| Reglas por conceptos, sin entrenar un modelo | Hay 40 etiquetas y cada motivo clínico aparece una sola vez entre ellas | Cobertura: lo que no está en el léxico va a una persona |
| Sin TF-IDF ni embeddings | Con una etiqueta por motivo no hay vecinos que comparar, y un modelo local pesaría decenas de MB en el HTML | Similitud con frases nunca vistas, como «un elefante en el pecho» |
| Sin LLM externo | Enviar derivaciones a terceros contradice el requisito de privacidad. Tampoco hay que pagar ni depender de la red | Comprensión general del lenguaje |
| Regular exige evidencia positiva | No encontrar alarmas puede significar que el texto usa palabras desconocidas | Más casos a revisión humana |
| Una alarma incompleta va a revisión | La guía pide el criterio completo: «ideas de suicidio **con plan**» | Algunas urgentes reales llegan como revisión |
| Guardrails con detector propio | Si compartieran código con el clasificador, compartirían sus errores | Dos listas de alarmas que mantener |
| El respaldo nunca propone Regular | El baseline dice Regular cuando no encuentra palabras, y eso es incertidumbre | 52,5 % de revisión humana mientras está activo |
| DER-106 queda como error | Una regla para «aptitud física → Cardiología» solo serviría para acertar la etiqueta | 1 de 40 en especialidad |
| JavaScript sin dependencias | Un archivo de menos de 300 KB que abre en cualquier equipo, sin CDN | Hubo que escribir los gráficos |

## Interpretaciones de la guía

- **«Dolor de pecho opresivo con síntomas».** Opresivo, o dolor torácico con dos síntomas asociados, o irradiación al brazo o la mandíbula: Urgente. Dolor de pecho sin más datos: revisión humana.
- **Cuadros graves que la guía no menciona** (convulsiones, boca torcida, dificultad para hablar, sangrado abundante): revisión humana. No se inventó un criterio clínico nuevo.
- **«Soplo cardíaco nuevo, sin síntomas».** La guía no lo menciona. Se tomó como Preferente porque así está etiquetado (DER-046). Es una regla aprendida de las etiquetas.
- **Frases administrativas.** Se descartan solo si la frase completa calza con un patrón. «Vive con su familia y tiene dolor de pecho» sí se analiza.

## Cómo se evitó medir mal

1. El motor no contiene ningún ID del corpus, y una prueba lo verifica.
2. La accuracy estricta cuenta la revisión humana como desacierto, para que abstenerse no infle el resultado.
3. Los lotes de textos nuevos se corrieron una vez, con la huella del motor guardada en `outputs/parafrasis_*_primera_corrida.json`. El script no permite sobrescribir esos archivos.
4. El baseline se escribió una vez y no se debilitó ni se mejoró después.
