# Convenciones del proyecto

## Feature documents (ODD)

Al crear un feature document en `odd/tasks/<feature>.md`, usá la forma extendida:

```
# <Feature>
Pierna: <alcance en una línea>. Riesgo: <item N de alto riesgo | none>

## Specs
## Supuestos
## Tasks
## Log
```

El orden no se cambia. Los subagentes leen hasta `## Log`, así que tienen que ver
Specs, Supuestos y Tasks — y no el Log, que es del orquestador.

### Specs

- Cada `S#` es una regla **verificable**: alguien puede mirar el resultado y decir
  sí o no, sin discutir.
- Citá los strings exactos entre «comillas». Nunca los parafrasees.
- Escribí el comportamiento observable, no la solución técnica: "el filtro actualiza
  la lista sin recargar", no "usar React Query".
- Incluí siempre un `S#` de **alcance negativo** (lo que NO va en esta iteración) y
  uno de **stack y restricciones**.
- Si no sabés un valor, no lo inventes dentro de un `S#`: va en Supuestos.

### Supuestos

- Todo hueco que se llena sin preguntar al humano va acá, con su origen:
  - `[inventado]` — dato de negocio que no sé. Corregir antes de publicar.
  - `[inferido]` — deducido del rubro o del contexto.
  - `[técnico]` — decisión de implementación del agente.
- Un supuesto `[inventado]` **no se endurece en el código**: se escribe en un solo
  lugar, marcado, para que corregirlo sea un cambio de una línea.
- Cuando el humano lo confirma, se marca `[confirmado]`. No se borra.

### Tasks

- Una línea por tarea: `T<n> · S<x> · <ruta> · <commit>`.
- El commit se completa **después** de observar el resultado y sus checks. Nunca antes.

### Log

- `L1` es el pedido original del humano, literal. Nunca se resume ni se edita.
- Cada corrección se agrega verbatim como un `L` nuevo, y reescribe solo el `S#`
  afectado, reabriendo solo su tarea.

## Verificación

Verify da un veredicto por cada `S#`. Si un `S#` es vago, el veredicto es verdadero
e inútil: la causa se arregla en el spec, no en el código.
