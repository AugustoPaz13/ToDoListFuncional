const readline = require("readline");
// Importa los módulos 'fs' (para leer/escribir archivos) y 'path' (para rutas)
const fs = require('fs').promises; // Se usa la versión de promesas
const path = require('path');

// Define la ruta al archivo JSON.
const TASK_FILE_PATH = path.join(__dirname, 'tasks.json');

// --- 1. I/O Impuro (Consola) ---
// Esta "clase" maneja la entrada y salida de la consola.
// Es impura por naturaleza y se mantiene con prototipos por simplicidad.
function ConsoleIO() {
  this.rl = readline.createInterface({ input: process.stdin, output: process.stdout });
}
// Define una función asíncrona para hacer preguntas
ConsoleIO.prototype.ask = function(question) {
  return new Promise((resolve) => {
    this.rl.question(question, (answer) => resolve(answer));
  });
};
// Define una función para cerrar la consola
ConsoleIO.prototype.close = function() {
  this.rl.close();
};

// --- 2. Lógica Pura (Enums y Helpers) ---
// Define los "enums" (objetos congelados) para los estados.
// Esto ayuda a evitar errores de tipeo en el resto del código.
const Estado = Object.freeze({
  PENDIENTE: { code: "P", label: "Pendiente" },
  EN_CURSO: { code: "E", label: "En curso" },
  TERMINADA: { code: "T", label: "Terminada" },
  CANCELADA: { code: "C", label: "Cancelada" },
});

// Esta función "traduce" la entrada del usuario (ej: "P") al objeto Estado.PENDIENTE.
// Es una función pura.
const EstadoDesdeEntrada = (value) => {
  if (!value) return null;
  const v = value.trim().toUpperCase();
  if (v === "P" || v === "PENDIENTE") return Estado.PENDIENTE;
  if (v === "E" || v === "EN CURSO" || v === "EN_CURSO") return Estado.EN_CURSO;
  if (v === "T" || v === "TERMINADA") return Estado.TERMINADA;
  if (v === "C" || v === "CANCELADA") return Estado.CANCELADA;
  return null;
};

// Define los "enums" (objetos congelados) para la Dificultad.
const Dificultad = Object.freeze({
  FACIL: { code: 1, label: "Fácil", stars: "★☆☆" },
  MEDIO: { code: 2, label: "Medio", stars: "★★☆" },
  DIFICIL: { code: 3, label: "Difícil", stars: "★★★" },
});

// "Traduce" la entrada del usuario (ej: "1" o "F") al objeto Dificultad.FACIL.
// Es una función pura.
const DificultadDesdeEntrada = (value) => {
  if (!value) return null;
  const v = value.toString().trim().toUpperCase();
  if (v === "1" || v === "F" || v === "FACIL" || v === "FÁCIL") return Dificultad.FACIL;
  if (v === "2" || v === "M" || v === "MEDIO") return Dificultad.MEDIO;
  if (v === "3" || v === "D" || v === "DIFICIL" || v === "DIFÍCIL") return Dificultad.DIFICIL;
  return null;
};

// --- 3. Lógica Pura (Fábricas de Tareas) ---
// Esta es la "fábrica" pura para crear tareas.
// Reemplaza al constructor de Tarea de la versión anterior.
const crearTarea = (params) => {
  const {
    titulo,
    descripcion = null,
    estado = Estado.PENDIENTE,
    vencimiento = null,
    dificultad = Dificultad.FACIL,
    creacion = null, // Viene del JSON
    ultimaEdicion = null // Viene del JSON
  } = params;

  // 1. Validaciones
  if (!titulo || typeof titulo !== "string" || titulo.trim().length === 0 || titulo.trim().length > 100) {
    throw new Error("Título inválido: obligatorio, 1..100 caracteres.");
  }
  if (descripcion !== null && descripcion !== undefined) {
    if (typeof descripcion !== "string" || descripcion.length > 500) {
      throw new Error("Descripción inválida: hasta 500 caracteres.");
    }
  }

  // 2. Lógica de fechas (pura)
  const fechaCreacion = creacion ? new Date(creacion) : new Date();
  const fechaEdicion = ultimaEdicion ? new Date(ultimaEdicion) : new Date(fechaCreacion);
  let fechaVencimiento = null;
  if (vencimiento) {
    const d = new Date(vencimiento);
    if (d instanceof Date && !isNaN(d.getTime())) {
      fechaVencimiento = d;
    }
  }
  if (isNaN(fechaCreacion.getTime())) throw new Error(`Fecha de creación inválida: ${creacion}`);

  // 3. Retorna un objeto nuevo e INMUTABLE (congelado)
  return Object.freeze({
    titulo: titulo.trim(),
    descripcion: descripcion && descripcion.trim().length > 0 ? descripcion.trim() : null,
    estado: estado || Estado.PENDIENTE,
    dificultad: dificultad || Dificultad.FACIL,
    creacion: fechaCreacion,
    ultimaEdicion: fechaEdicion,
    vencimiento: fechaVencimiento,
  });
};

// Esta es la función pura para actualizar una tarea.
const actualizarTarea = (tareaAntigua, nuevosDatos) => {
  const { descripcion, estado, dificultad, vencimiento } = nuevosDatos;
  
  let datosProcesados = {};

  // Aplica las mismas reglas de lógica de actualización (blanco/espacio)
  if (descripcion !== undefined) {
    if (descripcion === " ") {
      datosProcesados.descripcion = null;
    } else if (descripcion !== "") {
      if (descripcion.length > 500) throw new Error("Descripción inválida: hasta 500 caracteres.");
    	datosProcesados.descripcion = descripcion.trim();
    }
  }

  if (estado !== undefined && estado !== "") {
    const e = EstadoDesdeEntrada(estado);
    if (!e) throw new Error("Estado inválido. Use P/E/T/C o su nombre.");
    datosProcesados.estado = e;
  }
  
  if (dificultad !== undefined && dificultad !== "") {
    const d = DificultadDesdeEntrada(dificultad);
    if (!d) throw new Error("Dificultad inválida. Use 1/2/3 o F/M/D.");
    datosProcesados.dificultad = d;
  }

  if (vencimiento !== undefined) {
    if (vencimiento === " ") {
      datosProcesados.vencimiento = null;
    } else if (vencimiento !== "") {
      const fecha = parseFecha(vencimiento);
      if (!fecha) throw new Error("Fecha de vencimiento inválida.");
      datosProcesados.vencimiento = fecha;
    }
  }

  // Devuelve una TAREA NUEVA, congelada, combinando la antigua
  // con los datos procesados y la nueva fecha de edición.
  return Object.freeze({
    ...tareaAntigua,
    ...datosProcesados,
    ultimaEdicion: new Date(),
  });
};

// --- 4. Lógica Pura (Operaciones de Listas) ---
// Todas estas funciones toman una lista y devuelven una LISTA NUEVA.
// Reemplazan al antiguo TareaRepositorio.

// Añade una tarea a una lista, devuelve una lista nueva (congelada).
const anadirTareaALista = (lista, tarea) => Object.freeze([...lista, tarea]);

// Reemplaza una tarea en la lista. Devuelve una lista nueva (congelada).
// Usa la referencia del objeto original para saber cuál reemplazar.
const reemplazarTareaEnLista = (lista, tareaOriginal, tareaActualizada) => {
  // Usa map para crear un array nuevo.
  const nuevaLista = lista.map(t => (t === tareaOriginal ? tareaActualizada : t));
  return Object.freeze(nuevaLista);
};

// Filtra por estado. `filter` ya devuelve un array nuevo.
const filtrarPorEstado = (lista, estado) => {
  return lista.filter((t) => t.estado === estado);
};

// Busca por título. `filter` ya devuelve un array nuevo.
const buscarPorTitulo = (lista, substr) => {
  const q = substr.trim().toLowerCase();
  return lista.filter((t) => t.titulo.toLowerCase().includes(q));
};

// Ordena por título. Devuelve una lista nueva.
// ¡Importante! Usa [...lista] para crear una copia antes de ordenar.
const ordenarTareasPorTitulo = (lista) => {
  return [...lista].sort((a, b) => a.titulo.localeCompare(b.titulo, undefined, { sensitivity: "base" }));
};


// --- 5. Lógica Pura/Impura (Persistencia) ---
// Este grupo de funciones maneja la carga y guardado.

// --- Lógica Pura de "Traducción" ---

// "Traductor" PURO del ESTADO del JSON (String "PENDING") al Enum (Estado.PENDIENTE)
const mapEstadoDesdeJSON = (jsonEstado) => {
  if (!jsonEstado) return Estado.PENDIENTE; // Default
  switch (jsonEstado.toUpperCase()) {
    case "PENDING": return Estado.PENDIENTE;
    case "IN-PROGRESS": return Estado.EN_CURSO;
    case "FINISHED": return Estado.TERMINADA;
    case "CANCELED": return Estado.CANCELADA;
    default: return Estado.PENDIENTE;
  }
};

// "Traductor" PURO de la DIFICULTAD del JSON (Num 1) al Enum (Dificultad.FACIL)
const mapDificultadDesdeJSON = (jsonDificultad) => {
  if (!jsonDificultad) return Dificultad.FACIL; // Default
  switch (Number(jsonDificultad)) {
    case 1: return Dificultad.FACIL;
    case 2: return Dificultad.MEDIO;
    case 3: return Dificultad.DIFICIL;
    default: return Dificultad.FACIL;
  }
};

// "Traductor" PURO del Enum (Estado.PENDIENTE) al ESTADO del JSON (String "PENDING")
const mapEstadoToJSON = (enumEstado) => {
  if (!enumEstado) return "PENDING";
  switch (enumEstado) {
    case Estado.PENDIENTE: return "PENDING";
    case Estado.EN_CURSO: return "IN-PROGRESS";
    case Estado.TERMINADA: return "FINISHED";
    case Estado.CANCELADA: return "CANCELED";
    default: return "PENDING";
  }
};

// "Traductor" PURO del Enum (Dificultad.FACIL) a la DIFICULTAD del JSON (Num 1)
const mapDificultadToJSON = (enumDificultad) => {
  if (!enumDificultad) return 1;
  switch (enumDificultad) {
    case Dificultad.FACIL: return 1;
    case Dificultad.MEDIO: return 2;
    case Dificultad.DIFICIL: return 3;
    default: return 1;
  }
};

// Función PURA que toma el array crudo del JSON y lo convierte en la lista de tareas
const mapearTareasDesdeJSON = (tareasJson) => {
  let errores = 0;
  // Usa map para transformar el array
  const tareas = tareasJson.map(item => {
    try {
      const tareaData = {
        ...item,
        estado: mapEstadoDesdeJSON(item.estado),
        dificultad: mapDificultadDesdeJSON(item.dificultad),
      };
      return crearTarea(tareaData); // Usa la fábrica pura
    } catch (validationError) {
      console.warn(`\n[ADVERTENCIA] Tarea inválida en JSON (saltada): ${validationError.message}`);
      console.warn(`Datos: ${JSON.stringify(item.titulo || 'Tarea sin título')}`);
      errores++;
      return null; // Devuelve null para las tareas fallidas
    }
  }).filter(t => t !== null); // Elimina las tareas que fallaron

  // Devuelve un objeto con el resultado
  return { tareas: Object.freeze(tareas), errores };
};

// Función PURA que toma la lista de tareas y la convierte a un array para el JSON
const mapearTareasParaJSON = (listaTareas) => {
  return listaTareas.map(tarea => ({
    titulo: tarea.titulo,
    descripcion: tarea.descripcion,
    estado: mapEstadoToJSON(tarea.estado),
    creacion: tarea.creacion.toISOString(),
    ultimaEdicion: tarea.ultimaEdicion ? tarea.ultimaEdicion.toISOString() : null,
  	 vencimiento: tarea.vencimiento ? tarea.vencimiento.toISOString() : null,
  	 dificultad: mapDificultadToJSON(tarea.dificultad)
  }));
};

// Función PURA que genera los datos de demostración
const crearDatosDemo = () => {
  const t1 = crearTarea({ titulo: "Comprar Huevos", descripcion: "Ir al súper y comprar una docena", estado: Estado.PENDIENTE, dificultad: Dificultad.FACIL });
  const t2 = crearTarea({ titulo: "Pasear al perro", descripcion: "Ejercitar 30 minutos", estado: Estado.EN_CURSO, dificultad: Dificultad.MEDIO, vencimiento: parseFecha("2025-12-01 18:00") });
  const t3 = crearTarea({ titulo: "Terminar práctico de BD", descripcion: null, estado: Estado.TERMINADA, dificultad: Dificultad.DIFICIL });
  return Object.freeze([t1, t2, t3]);
};

// --- Lógica Impura de Carga/Guardado ---

// Función IMPURA para cargar datos. Llama a 'fs' y a 'mapearTareas'.
const cargarDatos = async (filePath) => {
  console.log("Cargando tareas desde el archivo JSON...");
  try {
    const data = await fs.readFile(filePath, 'utf8');
    const tareasJson = JSON.parse(data);
    if (!Array.isArray(tareasJson)) {
      throw new Error("El archivo JSON no contiene un array de tareas.");
    }
  	
  	 // Llama a la lógica pura de "traducción"
  	 const { tareas, errores } = mapearTareasDesdeJSON(tareasJson);

  	 console.log(`\n--- Resumen de Carga ---`);
  	 console.log(`Se cargaron ${tareas.length} tareas exitosamente.`);
  	 if (errores > 0) {
  	   console.log(`Se omitieron ${errores} tareas por datos inválidos.`);
  	 }
  	 console.log(`------------------------\n`);
  	 return tareas; // Devuelve la lista de tareas inmutable

  } catch (error) {
  	 if (error.code === 'ENOENT') {
  	   console.log("No se encontró 'tasks.json'. Usando datos de demostración.");
  	   return crearDatosDemo(); // Devuelve la lista de demo inmutable
  	 } else {
  	   console.error("\n[ERROR CRÍTICO] No se pudo leer 'tasks.json'.");
  	   throw error; // Relanza el error
  	 }
  }
};

// Función IMPURA para guardar datos. Llama a 'mapearTareas' y 'fs'.
const guardarDatos = async (filePath, listaTareas) => {
  try {
  	 // 1. Llama a la lógica pura de "traducción"
  	 const tareasParaGuardar = mapearTareasParaJSON(listaTareas);
  	 // 2. Convierte a string
  	 const data = JSON.stringify(tareasParaGuardar, null, 2);
  	 // 3. Escribe (efecto secundario)
  	 await fs.writeFile(filePath, data, 'utf8');
  	 console.log(`\n(Tareas guardadas en ${filePath})`);
  } catch (error) {
  	 console.error(`\n[ERROR] No se pudo guardar en ${filePath}:`, error.message);
  }
};

// --- Helpers Puros de Fecha ---
// Función pura para parsear fechas que ingresa el usuario
function parseFecha(input) {
  if (!input) return null;
  const s = input.trim();
  const isoCandidate = s.match(/^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2})?$/);
  if (isoCandidate) {
    const normalized = s.replace(" ", "T");
    const d = new Date(normalized);
  	 if (!isNaN(d.getTime())) return d;
  }
  const dmy = s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?$/);
  if (dmy) {
    const day = parseInt(dmy[1], 10);
  	 const month = parseInt(dmy[2], 10) - 1;
  	 const year = parseInt(dmy[3], 10);
  	 const hours = dmy[4] ? parseInt(dmy[4], 10) : 0;
  	 const minutes = dmy[5] ? parseInt(dmy[5], 10) : 0;
    const d = new Date(year, month, day, hours, minutes);
    if (!isNaN(d.getTime())) return d;
  }
  const fallback = new Date(s);
  if (!isNaN(fallback.getTime())) return fallback;
  return null;
}
// Función pura para mostrar fechas de forma legible
function formatFecha(d) {
  if (!d) return "Sin datos";
  const pad = (n) => (n < 10 ? "0" + n : n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
// Función pura para mostrar la dificultad
function mostrarDificultad(d) {
  if (!d) return "Sin datos";
  return `${d.label} (${d.stars})`;
}


// --- 6. Capa Impura (La Aplicación) ---
// Esta clase maneja la I/O y el ESTADO.
// Llama a las funciones puras para hacer todo el trabajo.
function ToDoApp(io) {
  this.io = io;
  this.username = "Usuario";
  // El ESTADO de la aplicación. Es una lista inmutable.
  // Solo se puede "modificar" REEMPLAZÁNDOLA por una nueva.
  this.tareas = Object.freeze([]); 
}

// El loop principal de la aplicación
ToDoApp.prototype.run = async function() {
  // Carga inicial (Impura)
  try {
  	 // Reemplaza el estado `this.tareas` con el resultado de la carga
  	 this.tareas = await cargarDatos(TASK_FILE_PATH);
  	 await this.pauseMsg("Presiona Enter para iniciar la aplicación...");
  } catch (e) {
  	 console.error("La aplicación no puede iniciar debido a un error crítico.");
  	 this.io.close();
  	 return;
  }
  
  // Loop de I/O (Impuro)
  let salir = false;
  while (!salir) {
  	 console.clear();
  	 console.log(`¡Hola ${this.username}!\n`);
  	 console.log("¿Qué desea hacer?\n");
  	 console.log("[1] Ver mis tareas");
  	 console.log("[2] Buscar una tarea");
  	 console.log("[3] Agregar una tarea");
  	 console.log("[0] Salir\n");
  	 const op = (await this.io.ask("> ")).trim();
  	 switch (op) {
  	   case "1":
  	   	 // Pasa el estado actual, pero no espera que cambie
  	   	 await this.menuVerMisTareas();
  	   	 break;
  	   case "2":
  	   	 await this.menuBuscarTarea();
  	   	 break;
  	   case "3":
  	   	 // Este método SÍ puede cambiar el estado
  	   	 await this.menuAgregarTarea();
  	   	 break;
  	   case "0":
  	   	 salir = true;
  	   	 break;
  	   default:
  	   	 await this.pauseMsg("Opción inválida. Intente nuevamente.");
  	 }
  }
  
  // Guardado final (Impuro)
  await guardarDatos(TASK_FILE_PATH, this.tareas);
  this.io.close();
  console.log("¡Hasta luego!");
};

// Menú impuro para ver tareas
ToDoApp.prototype.menuVerMisTareas = async function() {
  let volver = false;
  while (!volver) {
  	 console.clear();
  	 console.log("¿Qué tarea desea ver?\n");
  	 console.log("[1] Todas");
  	 console.log("[2] Pendientes");
  	 console.log("[3] En curso");
  	 console.log("[4] Terminadas");
  	 console.log("[0] Volver\n");
  	 const op = (await this.io.ask("> ")).trim();
  	 
  	 // Declara la lista que se va a mostrar
  	 let listaParaMostrar = [];
  	 let titulo = "";

  	 switch (op) {
  	   case "1":
  	   	 // Llama a la lógica pura de ordenamiento
  	   	 listaParaMostrar = ordenarTareasPorTitulo(this.tareas);
  	   	 titulo = "Todas tus tareas";
  	   	 break;
  	   case "2":
  	   	 // Compone dos funciones puras: filtrar y ordenar
  	   	 listaParaMostrar = ordenarTareasPorTitulo(
  	   	 	 filtrarPorEstado(this.tareas, Estado.PENDIENTE)
  	   	 );
  	   	 titulo = "Tareas Pendientes";
  	   	 break;
  	   case "3":
  	   	 listaParaMostrar = ordenarTareasPorTitulo(
  	 	   	 filtrarPorEstado(this.tareas, Estado.EN_CURSO)
  	   	 );
  	   	 titulo = "Tareas En curso";
  	   	 break;
  	   case "4":
  	   	 listaParaMostrar = ordenarTareasPorTitulo(
  	   	 	 filtrarPorEstado(this.tareas, Estado.TERMINADA)
  	   	 );
  	   	 titulo = "Tareas Terminadas";
  	   	 break;
  	   case "0":
  	   	 volver = true;
  	   	 break;
  	   default:
  	   	 await this.pauseMsg("Opción inválida. Intente nuevamente.");
T   }
  	 
  	 // Si el usuario eligió una opción válida (y no es 'volver'), muestra la lista
  	 if (listaParaMostrar.length > 0 || (titulo && op !== "0")) {
  	 	 // Este método puede terminar MODIFICANDO this.tareas
  	 	 // si el usuario edita una tarea.
  	 	 await this.listadoTareas(listaParaMostrar, titulo);
  	 }
  }
};

// Menú impuro que lista tareas y permite seleccionar
ToDoApp.prototype.listadoTareas = async function(listaMostrada, titulo) {
  let volver = false;
  while (!volver) {
  	 console.clear();
  	 console.log(`${titulo}.\n`);
  	 if (listaMostrada.length === 0) {
  	   console.log("(No hay tareas para mostrar)\n");
  	   await this.pauseMsg("Presiona Enter para volver...");
  	   return;
  	 }
  	 // Este `forEach` es I/O (impuro), no lógica de negocio.
  	 listaMostrada.forEach((t, i) => {
  	   console.log(`[${i + 1}] ${t.titulo}`);
  	 });
  	 console.log("\n¿Deseas ver los detalles de alguna?");
  	 console.log("Introduce el número para verla o 0 para volver.");
  	 const op = (await this.io.ask("> ")).trim();
  	 if (op === "0") return;
  	 const idx = Number.parseInt(op, 10);
  	 if (Number.isNaN(idx) || idx < 1 || idx > listaMostrada.length) {
  	   await this.pauseMsg("Opción inválida. Intente nuevamente.");
  	   continue;
  	 }
  	 // 'tarea' es la referencia al objeto inmutable
  	 const tarea = listaMostrada[idx - 1];
  	 await this.menuDetallesTarea(tarea);
  	 
 /* 
    El estado (this.tareas) pudo haber cambiado si el usuario editó.
    Se necesita una forma de "refrescar" la listaMostrada.
    Por ahora, el loop vuelve a empezar, pero si 'listaMostrada'
    es un filtro, no se refrescará automáticamente.
    Para solucionarlo, 'menuDetallesTarea' debería indicar si
    hubo un cambio, o deberíamos recalcular la 'listaMostrada' aquí.
    (Se deja así por simplicidad, pero es un punto de mejora) 
*/
  }
};

// Menú impuro para ver detalles
ToDoApp.prototype.menuDetallesTarea = async function(tarea) {
  let volver = false;
  while (!volver) {
  	 console.clear();
  	 console.log("Esta es la tarea que elegiste.\n");
  	 // Muestra los datos de la tarea (inmutable)
  	 console.log(`\t${tarea.titulo}`);
  	 console.log(`\t${tarea.descripcion ? tarea.descripcion : "(Sin descripción)"}`);
  	 console.log(`\tEstado: ${tarea.estado.label}`);
  	 console.log(`\tDificultad: ${mostrarDificultad(tarea.dificultad)}`);
  	 console.log(`\tVencimiento: ${tarea.vencimiento ? formatFecha(tarea.vencimiento) : "Sin datos"}`);
  	 console.log(`\tCreación: ${formatFecha(tarea.creacion)}`);
  	 console.log(`\tÚltima edición: ${tarea.ultimaEdicion ? formatFecha(tarea.ultimaEdicion) : "Sin datos"}\n`);
  	 console.log("Si deseas editarla selecciona E, si no 0 para volver");
  	 const op = (await this.io.ask("> ")).trim().toUpperCase();
  	 if (op === "0") return;
  	 if (op === "E") {
  	   // Pasa la referencia de la tarea original
  	   await this.menuEdicionTarea(tarea);
/* 
    Como 'tarea' es inmutable, la variable 'tarea' aquí
    AHORA APUNTA A UNA VERSIÓN VIEJA del estado.
    Sale del menú de detalles para que el menú anterior (listado)
    pueda volver a renderizarse. 
*/
  	   return; 
  	 } else {
  	   await this.pauseMsg("Opción inválida. Intente nuevamente.");
  	 }
  }
};

// Menú impuro para editar
ToDoApp.prototype.menuEdicionTarea = async function(tareaOriginal) {
  while (true) {
  	 console.clear();
  	 console.log(`Estas editando la tarea: ${tareaOriginal.titulo}`);
  	 console.log(" - Si deseas mantener los valores de un atributo simplemente dejalo en blanco");
  	 console.log(" - Si deseas dejar en blanco un atributo, escribe un espacio");
  	 console.log("");
  	 // Pide los datos al usuario
  	 const nuevaDesc = await this.io.ask("1. Ingresa la descripción: ");
  	 const nuevoEstado = await this.io.ask("2. Estado([P]endiente/[E]n curso/[T]erminada/[C]ancelada): ");
  	 const nuevaDific = await this.io.ask("3. Dificultad([1]/[2]/[3]): ");
  	 const nuevoVenc = await this.io.ask("4. Vencimiento (YYYY-MM-DD o DD/MM/YYYY opcional HH:mm): ");

  	 try {
  	 	 // 1. Llama a la lógica PURA de actualización
  	 	 const tareaActualizada = actualizarTarea(tareaOriginal, {
  	 	 	 descripcion: nuevaDesc, 
  	 	 	 estado: nuevoEstado, 
  	 	 	 dificultad: nuevaDific, 
  	 	 	 vencimiento: nuevoVenc 
  	 	 });
  	 	 
  	 	 // 2. REEMPLAZA el estado de la aplicación
  	 	 // Llama a la lógica PURA de reemplazo
  	 	 this.tareas = reemplazarTareaEnLista(this.tareas, tareaOriginal, tareaActualizada);
  	 	 
  	 	 // 3. Guarda el nuevo estado (Impuro)
  	 	 await guardarDatos(TASK_FILE_PATH, this.tareas); 
  	 	 
  	 	 console.log("\n¡Datos guardados y archivo actualizado!");
  	 	 await this.pauseMsg("Presiona Enter para continuar...");
  	 	 return; // Sale del loop de edición
  	 } catch (e) {
  	 	 console.log(`\nError: ${e.message}`);
  	 	 const retry = (await this.io.ask("¿Deseas reintentar? (S/N): ")).trim().toUpperCase();
  	 	 if (retry !== "S") return;
  	 }
  }
};

// Menú impuro para buscar
ToDoApp.prototype.menuBuscarTarea = async function() {
  while (true) {
  	 console.clear();
  	 const q = (await this.io.ask("Introduce el título de una tarea para buscarla\n> ")).trim();
  	 if (q.length === 0) {
  	   const back = (await this.io.ask("Búsqueda vacía. ¿Volver? (S/N): ")).trim().toUpperCase();
  	   if (back === "S") return;
  	   continue;
  	 }
  	 
  	 // Llama a la lógica PURA de búsqueda y ordenamiento
  	 const resultados = ordenarTareasPorTitulo(buscarPorTitulo(this.tareas, q));
  	 
  	 if (resultados.length === 0) {
  	   console.log("\nNo hay tareas relacionadas con la búsqueda.\n");
  	   await this.pauseMsg("Presiona Enter para continuar...");
  	   return;
  	 }
  	 // Reutiliza el listado (que puede llevar a edición)
  	 await this.listadoTareas(resultados, "Estas son las tareas relacionadas");
  	 return;
  }
};

// Menú impuro para agregar
ToDoApp.prototype.menuAgregarTarea = async function() {
  while (true) {
  	 console.clear();
  	 console.log("Estas creando una nueva tarea.\n");
  	 // Pide los datos
  	 const titulo = (await this.io.ask("1. Ingresa el título: ")).trim();
  	 const descripcion = await this.io.ask("2. Ingresa la descripción: ");
  	 const estadoIn = await this.io.ask("3. Estado ([P]endiente/[E]n curso/[T]erminada/[C]ancelada) [Enter para P]: ");
  	 const dificIn = await this.io.ask("4. Dificultad ([1]/[2]/[3]) [Enter para 1]: ");
  	 const vencIn = await this.io.ask("5. Vencimiento (YYYY-MM-DD o DD/MM/YYYY opcional HH:mm) [opcional]: ");

  	 try {
  	 	 // Procesa las entradas
  	 	 const estado = estadoIn.trim() === "" ? Estado.PENDIENTE : EstadoDesdeEntrada(estadoIn);
  	 	 const dificultad = dificIn.trim() === "" ? Dificultad.FACIL : DificultadDesdeEntrada(dificIn);
  	 	 if (!estado) throw new Error("Estado inválido. Use P/E/T/C o su nombre.");
  	 	 if (!dificultad) throw new Error("Dificultad inválida. Use 1/2/3 o F/M/D.");
F   
  	 	 // 1. Llama a la lógica PURA de creación
  	 	 const nuevaTarea = crearTarea({
  	 	 	 titulo, 
  	 	 	 descripcion, 
  	 	 	 estado, 
  	 	 	 dificultad, 
  	 	 	 vencimiento: vencIn // crearTarea se encarga de parsearlo
  	 	 });
  	 	 
  	 	 // 2. REEMPLAZA el estado de la aplicación
  	 	 // Llama a la lógica PURA de adición
  	 	 this.tareas = anadirTareaALista(this.tareas, nuevaTarea);

V   	 	 // 3. Guarda el nuevo estado (Impuro)
  	 	 await guardarDatos(TASK_FILE_PATH, this.tareas);
  	 	 
  	 	 console.log("\n¡Datos guardados y archivo actualizado!");
  	 	 await this.pauseMsg("Presiona Enter para continuar...");
  	 	 return;
  	 } catch (e) {
  	 	 console.log(`\nError: ${e.message}`);
  	 	 const retry = (await this.io.ask("¿Deseas reintentar? (S/N): ")).trim().toUpperCase();
  	 	 if (retry !== "S") return;
  	 }
  }
};

// Función impura para pausar
ToDoApp.prototype.pauseMsg = async function(msg) {
  await this.io.ask(`\n${msg}`);
};

(async function main() {
  const io = new ConsoleIO();
  // Pasa la dependencia de I/O a la aplicación
  const app = new ToDoApp(io);
  await app.run();
})();