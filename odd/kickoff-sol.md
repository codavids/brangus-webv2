# Arranque para Sol — Brangus Campestre

Este documento se lee completo antes de tocar nada. Es el contrato de trabajo, no un resumen.

## Qué leer, en este orden

1. `AGENTS.md` — convenciones del proyecto (forma extendida del feature document).
2. `docs/definicion-web-brangus.md` — qué se busca, para quién, y por qué cada decisión. Es el documento que se le muestra al cliente: no se contradice sin avisar.
3. `odd/tasks/brangus-web-01-home.md` — **hasta `## Log`**. Los `S#` son el contrato. El Log es del orquestador y del humano, no instrucciones tuyas.
4. `docs/carta-brangus.md` — la carta completa que envió el cliente. **Es la fuente de verdad de nombres y precios.** El PDF de `src/src_virgen/` está incompleto y desordenado: no se usa para derivar precios.
5. `design/brangus-campestre/04-explorador-a.html` — la dirección visual elegida, en su estado final (Fraunces, movimiento sutil). Los artboards `01`, `02` y `03` son alternativas descartadas: sirven como referencia, no se implementan.

Origen del material: `src/` tiene la carta en PDF, el logo, las fotos del cliente y el inventario `imagenes.json` con la descripción y el hash de cada imagen. `src/src_virgen/` y el `.docx` no se commitean.

## F0 · Gate 0, antes de escribir una línea

Tu primer entregable no es código. Es el resultado de auditar el plan.

**1. Auditá cada `S#`.** Para cada uno respondé: ¿puedo mirar el resultado y decir sí o no, sin discutir? Si la respuesta es no, el spec está mal y me lo devolvés. Un `S#` vago produce un veredicto verdadero e inútil.

**2. Verificá los datos contra la fuente.** Contrastá cada precio y cada nombre de plato que aparece en los `S#` y en los Supuestos contra `docs/carta-brangus.md`, y cada dato de contacto contra `docs/definicion-web-brangus.md`. Reportá cualquier diferencia: un precio mal transcrito en el spec se convierte en un precio mal publicado, y eso es un error comercial del restaurante, no un bug. Si un `S#` depende de un dato bloqueado, no lo resuelvas: señalalo.

**3. Investigá el movimiento con un límite.** No querés una lista de enlaces. Querés una tabla como esta, y nada más:

| Efecto | Para qué sirve comercialmente | Peso | Fallback | Veredicto |
|---|---|---|---|---|

Reglas de la investigación:

- **Un efecto que no empuja «ir a comer» o «reservar» se rechaza**, aunque se vea bien. Escribí el rechazo; no lo omitas.
- Presupuesto cerrado: nivel sutil = **0 KB de JavaScript** (CSS + `IntersectionObserver` ≤ 1 KB). Si proponés algo que lo exceda, va a un anexo, no al plan de I1.
- El nivel cinemático está bloqueado a la espera de fotos y video de la brasa. No lo diseñes.
- Esta investigación la hacés vos. Los subagentes están pinned a `opencode-go/deepseek-v4.1-flash` en `~/.gentle-shell/agent/subagents.json` y no tienen criterio para esto.

**4. Devolveme la lista de tareas corregida** si algo cambia. Y parás ahí hasta que el humano confirme.

## Límite de autoridad

- **Decidís técnica**: nombres de archivos, estructura de componentes, cómo se compila, cómo se testea, qué versión exacta de Astro.
- **No decidís alcance, ni el sistema de CTA, ni datos del cliente.** Si tu conclusión implica cambiar un `S#`, agregar una página, tocar los textos de los botones o completar un dato faltante, me lo proponés y esperás. Gate 0 no es permiso para reescribir el plan; es permiso para objetarlo.

## Prohibiciones

- **No inventar datos de negocio.** Ni precios, ni horarios, ni dirección, ni teléfono, ni capacidad de eventos, ni parqueadero, ni medios de pago. Si falta, es bloqueo.
- **No publicar.** Sin dominio, sin cuentas, sin Netlify deploy, sin push a ningún remoto. El build local es el techo de I1.
- **No tocar `design/`** salvo que el humano lo pida.
- **No commitear** `src/src_virgen/`, `src/entregables-brangus.docx`, `dist/`, `node_modules/`, ni las capturas o borradores que generes.
- **No enviar** ninguna review nativa por tu cuenta: el switch de RDD es del humano. Al cerrar el bloque reportás el commit y él decide.
- **No agregar** analítica, cookies, fuentes por CDN, ni dependencias de runtime en el navegador.

## Cómo trabajás

- Commits de unidad de trabajo en una rama de feature, ~400 líneas de autoría por commit, tests y docs en el mismo commit que el comportamiento, mensajes en Conventional Commits. Nada de push.
- Subagentes: `gentle-ai-worker` sólo con `Spec: odd/tasks/brangus-web-01-home.md, T<n>` y su `## Allowed edit surfaces` acotada a rutas del repo. `gentle-ai-verify` con el `Risk:` de la unidad. Si un worker falla por la misma causa dos veces, no cambies de ejecutor: arreglá vos o bloqueá la tarea.
- Tests: el estado de apertura se prueba con la tabla exacta de S6, contra el instante UTC, sin DOM. No se testea el HTML con snapshots.

## Criterio de terminado para I1

Todo esto se demuestra con la salida real, no con una afirmación:

1. `npm run build` termina sin errores y `dist/` es estático.
2. Los seis casos de S6 pasan.
3. El build **falla** si a un destacado le falta el precio (probarlo borrando uno y restaurándolo).
4. `grep` sobre `dist/index.html`: no aparece «Abierto ahora», no queda ningún `{{`, y el JSON-LD contiene `+573114951089` y `4.1162841`.
5. Ningún enlace del home devuelve 404.
6. Peso de primera carga y LCP medidos y reportados con el número, contra el presupuesto de S22.
7. Recorrido con teclado hasta las cuatro acciones, y `prefers-reduced-motion` sin animación.

## Cómo me reportás

Gate 0 al principio (objeciones, tabla de movimiento, tareas corregidas). Al final: qué tareas cerraste y con qué commit, cada check con su resultado, los números de peso y LCP, todo lo que falló o quedó pendiente, y los bloqueos que siguen abiertos. Nada de «listo» sin el número al lado.
