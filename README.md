# Aplicación de Tareas (Versión con Programación Funcional)

Este es un proyecto de consola para gestionar una lista de tareas. Es una **refactorización** del proyecto anterior que usaba prototipos.

El objetivo principal fue reescribir toda la lógica de negocio aplicando los principios de la **Programación Funcional (PF)**, como la **inmutabilidad** y las **funciones puras**.

La funcionalidad externa es la misma (agregar, editar, buscar, guardar en JSON), pero la arquitectura interna es completamente diferente.

---

## 🚀 El Gran Cambio: El Paradigma Funcional

En lugar de "clases" que guardan estado y se modifican a sí mismas (como `Tarea.prototype.actualizar`), toda la lógica ahora se basa en funciones puras que no cambian datos, sino que devuelven datos nuevos.

### 1. Inmutabilidad (Los datos no se modifican)

Este es el pilar del cambio. Nada se modifica, todo se reemplaza.

* **Tareas:** Un objeto de tarea **nunca** se cambia.
    * `crearTarea` y `actualizarTarea` devuelven un `Object.freeze()`.
    * Para editar una tarea, la función `actualizarTarea(tareaAntigua, datosNuevos)` no modifica `tareaAntigua`, sino que **devuelve un objeto de tarea completamente nuevo** con los cambios aplicados.

* **Listas de Tareas:** La lista principal de tareas **nunca** se modifica.
    * No existe `this.tareas.push()`.
    * Para agregar una tarea, la función `anadirTareaALista(lista, tarea)` usa el *spread syntax* (`[...lista, tarea]`) para **devolver una lista completamente nueva**.
    * Para actualizar una tarea en la lista, la función `reemplazarTareaEnLista(lista, ...)` usa `.map()` para **devolver una lista nueva** donde la tarea vieja fue reemplazada.

### 2. Funciones Puras (La Lógica de Negocio)

La gran mayoría del código ahora son funciones puras. No dependen de `this` ni de ningún estado externo; solo dependen de sus argumentos de entrada para producir un resultado.

* `crearTarea(datos)`: Toma datos, devuelve 1 Tarea.
* `actualizarTarea(tarea, datos)`: Toma 1 Tarea, devuelve 1 Tarea nueva.
* `anadirTareaALista(lista, tarea)`: Toma 1 Lista, devuelve 1 Lista nueva.
* `filtrarPorEstado(lista, estado)`: Toma 1 Lista, devuelve 1 Lista nueva (filtrada).
* `ordenarTareasPorTitulo(lista)`: Toma 1 Lista, devuelve 1 Lista nueva (ordenada).
* `mapearTareasDesdeJSON(datosJson)`: Toma datos crudos, devuelve 1 Lista de Tareas.
* `mapearTareasParaJSON(lista)`: Toma 1 Lista de Tareas, devuelve datos crudos para JSON.

### 3. Separación de Lógica Pura vs. Impura

El código está claramente dividido:

* **Lógica Pura (Todo lo de arriba):** Es el "cerebro". No sabe que existe una consola ni archivos. Solo recibe y devuelve datos.

* **Capa Impura (`ToDoApp`):** Es la "cáscara" que interactúa con el mundo exterior. Sus únicas responsabilidades son:
    1.  **I/O de Consola:** Hablar con el usuario (`io.ask`).
    2.  **I/O de Archivos:** Llamar a `cargarDatos` y `guardarDatos`.
    3.  **Manejo del Estado:** Guardar el **único** estado de la aplicación (`this.tareas`).

El `ToDoApp` nunca modifica el estado directamente. Llama a una función pura y **reemplaza** el estado anterior por el nuevo:

```javascript
// Así se actualiza el estado en la capa impura:
const nuevaTarea = crearTarea(...);
this.tareas = anadirTareaALista(this.tareas, nuevaTarea);
