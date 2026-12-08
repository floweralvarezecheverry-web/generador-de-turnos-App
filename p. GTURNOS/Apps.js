const STORAGE_KEY = "empleadosTurnos";
const STORAGE_RULES_KEY = "reglasTurnos";
const STORAGE_UNIDADES_KEY = "unidadesTurnos";
const STORAGE_MANUALES_KEY = "cambiosTurnosManuales";
const STORAGE_USUARIOS_UNIDADES_KEY = "usuariosPorUnidad";
const STORAGE_UNIDADES_CONFIG_KEY = "configuracionUnidadesTurnos";
const STORAGE_ORDEN_CUADROS_KEY = "ordenCuadrosTurnos";
const STORAGE_ROLES_PERSONALIZADOS_KEY = "rolesPersonalizadosTurnos";
const STORAGE_HORARIOS_MANUALES_KEY = "horariosManualesTurnos";
const STORAGE_DETALLES_CAMBIOS_KEY = "detallesCambiosTurnos";
const STORAGE_MODO_MANUAL_KEY = "modoManualTurnos";
const STORAGE_MAPA_ASIGNACION_KEY = "mapaAsignacionTurnosActivo";
const STORAGE_CUADROS_GUARDADOS_KEY = "cuadrosGuardadosTurnos";
const STORAGE_PAREJAS_KEY = "parejasTurnosTurnos";
const STORAGE_DIAS_ROL_KEY = "diasPorRolTurnos";
const COLOR_UNIDAD_PREDETERMINADO = "#2563eb";
const STORAGE_COLOR_TEMA_KEY = "colorTemaTurnos";
const STORAGE_REGLAS_GENERALES_KEY = "reglasGeneralesTurnos";
const STORAGE_REGLAS_CONTRATO_KEY = "reglasPorTipoContratoTurnos";
const REGLAS_GENERALES_BASE = {
    descansoEntreTurnos: { activa: true, valor: 12 },
    descansoSemanal: { activa: true, valor: 36 },
    maxHorasAnuales: { activa: true, valor: 1592 },
    maxHorasSemanales: { activa: true, valor: 40 },
    maxHorasMensuales: { activa: true, valor: 160 },
    vacacionesImpidenTurno: { activa: true },
    respetarPuesto: { activa: true }
};
const DEFAULT_UNIDADES = ["Unidad 1", "Unidad 2", "Unidad 4", "Unidad 5"];
const UNIDADES_BASE = [...DEFAULT_UNIDADES];
const esUnidadConLetra = (unidad) => /^unidad\s*[a-z]$/i.test(String(unidad || "").trim());

let empleados = cargarEmpleadosGuardados();
let reglasGenerales = cargarReglasGenerales();
let reglasPorEmpleado = cargarReglasGuardadas();
let nombresUnidades = cargarUnidadesGuardadas();
let cambiosTurnosManuales = cargarCambiosManuales();
let configuracionUnidades = cargarConfiguracionUnidades();
let ordenCuadros = cargarOrdenCuadros();
let diasPorRol = (() => {
    try {
        const datos = JSON.parse(localStorage.getItem(STORAGE_DIAS_ROL_KEY) || "[]");
        return Array.isArray(datos) ? datos : [];
    } catch (error) {
        return [];
    }
})();

let parejasTurno = (() => {
    try {
        const datos = JSON.parse(localStorage.getItem(STORAGE_PAREJAS_KEY) || "null");
        return { activa: Boolean(datos?.activa), reglas: Array.isArray(datos?.reglas) ? datos.reglas : [] };
    } catch (error) {
        return { activa: false, reglas: [] };
    }
})();

let rolesPersonalizadosGuardados = cargarRolesPersonalizadosGuardados();
let horariosManualesTurnos = cargarHorariosManualesGuardados();
let detallesCambiosManuales = cargarDetallesCambiosManuales();
let empleadoActivo = { nombre: null };
let asignacionesActuales = [];
let fechasPeriodoActual = [];
let cambioTurnoActivo = null;
let arrastreTurno = null;
let avisosCobertura = new Map();
let semillasContinuidad = null;
const historialCambios = [];
const botonDeshacerCambio = document.getElementById("botonDeshacerCambio");

function actualizarBotonDeshacer() {
    if (!botonDeshacerCambio) return;
    botonDeshacerCambio.disabled = historialCambios.length === 0;
    botonDeshacerCambio.textContent = historialCambios.length ? `Deshacer (${historialCambios.length})` : "Deshacer";
}

function registrarHistorialCambios() {
    historialCambios.push(JSON.stringify({
        cambios: cambiosTurnosManuales,
        horarios: horariosManualesTurnos,
        detalles: detallesCambiosManuales,
        reglas: reglasPorEmpleado
    }));
    if (historialCambios.length > 30) historialCambios.shift();
    actualizarBotonDeshacer();
}

function deshacerUltimoCambio() {
    const instantanea = historialCambios.pop();
    actualizarBotonDeshacer();
    if (!instantanea) return;
    const estado = JSON.parse(instantanea);
    cambiosTurnosManuales = estado.cambios;
    horariosManualesTurnos = estado.horarios;
    detallesCambiosManuales = estado.detalles;
    reglasPorEmpleado = estado.reglas;
    guardarCambiosManuales();
    guardarHorariosManuales();
    guardarDetallesCambiosManuales();
    guardarReglas();
    mostrarEmpleados();
    generarTurnos();
}

botonDeshacerCambio?.addEventListener("click", deshacerUltimoCambio);

const nombreEmpleado = document.getElementById("nombreEmpleado");
const porcentajeHoras = document.getElementById("porcentajeHoras");
const rotacionUnidades = document.getElementById("rotacionUnidades");
const cargoEmpleado = document.getElementById("cargoEmpleado");
const botonAgregar = document.getElementById("botonAgregar");
const listaEmpleados = document.getElementById("listaEmpleados");
const botonGenerar = document.getElementById("botonGenerar");
const botonActualizarCuadro = document.getElementById("botonActualizarCuadro");
const progresoGeneracion = document.getElementById("progresoGeneracion");
const barraProgresoGeneracion = document.getElementById("barraProgresoGeneracion");
const textoProgresoGeneracion = document.getElementById("textoProgresoGeneracion");
const porcentajeProgresoGeneracion = document.getElementById("porcentajeProgresoGeneracion");
const cuadrosTurnos = document.getElementById("cuadrosTurnos");
const tituloCuadro = document.getElementById("tituloCuadro");
const detalleCuadro = document.getElementById("detalleCuadro");
const estadoCuadro = document.getElementById("estadoCuadro");
const botonImprimirCuadro = document.getElementById("botonImprimirCuadro");
const botonDescargarCuadro = document.getElementById("botonDescargarCuadro");
const botonImagenCuadro = document.getElementById("botonImagenCuadro");
const metricaEmpleados = document.getElementById("metricaEmpleados");
const metricaUnidades = document.getElementById("metricaUnidades");
const metricaDias = document.getElementById("metricaDias");
const metricaCambios = document.getElementById("metricaCambios");
const fechaInicioTurnos = document.getElementById("fechaInicioTurnos");
const fechaFinTurnos = document.getElementById("fechaFinTurnos");
const festivosTurnos = document.getElementById("festivosTurnos");
const STORAGE_FESTIVOS_KEY = "festivosTurnos";
if (festivosTurnos) {
    festivosTurnos.value = localStorage.getItem(STORAGE_FESTIVOS_KEY) || "";
    festivosTurnos.addEventListener("change", () => localStorage.setItem(STORAGE_FESTIVOS_KEY, festivosTurnos.value));
}

function obtenerFestivos() {
    return new Set((festivosTurnos?.value || "").split(/[\s,;]+/).filter((valor) => /^\d{4}-\d{2}-\d{2}$/.test(valor)));
}

// Durante la generación se reutilizan catálogos, horarios y días de la semana ya calculados.
let cacheGeneracion = null;
let generacionEnCurso = false;

function actualizarProgresoGeneracion(valor, texto) {
    const porcentaje = Math.min(100, Math.max(0, Math.round(valor)));
    if (progresoGeneracion) progresoGeneracion.hidden = false;
    if (barraProgresoGeneracion) barraProgresoGeneracion.value = porcentaje;
    if (porcentajeProgresoGeneracion) porcentajeProgresoGeneracion.textContent = `${porcentaje}%`;
    if (textoProgresoGeneracion) textoProgresoGeneracion.textContent = texto;
}

function finalizarProgresoGeneracion(texto = "Cuadro generado correctamente") {
    actualizarProgresoGeneracion(100, texto);
}

function obtenerDiaSemanaFecha(valor) {
    const cache = cacheGeneracion?.diasSemana;
    let dia = cache?.get(valor);
    if (dia === undefined) {
        dia = new Date(`${valor}T00:00:00`).getDay();
        cache?.set(valor, dia);
    }
    return dia;
}

function ejecutarConCacheGeneracion(funcion) {
    cacheGeneracion = { diasSemana: new Map(), catalogos: new Map() };
    try {
        return funcion();
    } finally {
        cacheGeneracion = null;
    }
}

// Sábados, domingos y festivos: se cubren siempre y se reparten entre el equipo.
function esDiaEspecial(fecha, festivos) {
    const diaSemana = obtenerDiaSemanaFecha(fecha.valor);
    return diaSemana === 0 || diaSemana === 6 || festivos.has(fecha.valor);
}

function contarDiasEspecialesTrabajados(registro, fechasPeriodo, festivos) {
    return registro.turnosOriginalesPorFecha.reduce((total, turno, indice) =>
        total + (esDiaEspecial(fechasPeriodo[indice], festivos) && !["Descanso", "Libre", "Vacaciones"].includes(turno) ? 1 : 0), 0);
}
const archivoExcel = document.getElementById("archivoExcel");
const fechaHoraActual = document.getElementById("fechaHoraActual");
const botonTodosEmpleados = document.getElementById("botonTodosEmpleados");
const buscadorEmpleados = document.getElementById("buscadorEmpleados");
const modalEmpleado = document.getElementById("modalEmpleado");
const modalTitulo = document.getElementById("modalTitulo");
const cerrarModalEmpleado = document.getElementById("cerrarModalEmpleado");
const guardarModalEmpleado = document.getElementById("guardarModalEmpleado");
const botonEliminarEmpleado = document.getElementById("botonEliminarEmpleado");
const tipoContrato = document.getElementById("tipoContrato");
const jornada = document.getElementById("jornada");
const porcentajeHorasEmpleado = document.getElementById("porcentajeHorasEmpleado");
const unidadActual = document.getElementById("unidadActual");
const fechaAlta = document.getElementById("fechaAlta");
const sexoEmpleado = document.getElementById("sexoEmpleado");
const transportePropio = document.getElementById("transportePropio");
const cargoEmpleadoModal = document.getElementById("cargoEmpleadoModal");
const responsabilidadesCargo = document.getElementById("responsabilidadesCargo");
const observacionesEmpleado = document.getElementById("observacionesEmpleado");
const contenedorReglasEmpleado = document.getElementById("contenedorReglasEmpleado");
const modalCambioTurno = document.getElementById("modalCambioTurno");
const cerrarModalCambioTurno = document.getElementById("cerrarModalCambioTurno");
const guardarCambioTurno = document.getElementById("guardarCambioTurno");
const nuevoTurnoIndividual = document.getElementById("nuevoTurnoIndividual");
const unidadCambioTurno = document.getElementById("unidadCambioTurno");
const horarioManualCambioTurno = document.getElementById("horarioManualCambioTurno");
const observacionCambioTurno = document.getElementById("observacionCambioTurno");
const ordenadoPorCambioTurno = document.getElementById("ordenadoPorCambioTurno");
const detalleCambioTurno = document.getElementById("detalleCambioTurno");
const listaSugerenciasCobertura = document.getElementById("listaSugerenciasCobertura");
const configuracionUnidadesElemento = document.getElementById("configuracionUnidades");
const guardarConfiguracionUnidadesBoton = document.getElementById("guardarConfiguracionUnidades");
const nuevaUnidad = document.getElementById("nuevaUnidad");
const agregarUnidadBoton = document.getElementById("agregarUnidad");
const quitarUnidadBoton = document.getElementById("quitarUnidadBoton");
const unidadNuevoRol = document.getElementById("unidadNuevoRol");
const crearRolUnidadBoton = document.getElementById("crearRolUnidad");
const eliminarRolUnidadBoton = document.getElementById("eliminarRolUnidad");
const tabs = document.querySelectorAll(".tab");
const tabPanels = document.querySelectorAll(".tab-panel");
const pestañasPrincipales = document.querySelectorAll(".principal-tab");
const panelesPrincipales = document.querySelectorAll(".principal-panel");
const ordenEmpleados = document.getElementById("ordenEmpleados");
const selectorColorTema = document.getElementById("colorTema");
const botonRestablecerColorTema = document.getElementById("restablecerColorTema");
let ordenEmpleadosActual = "unidad";

function aplicarColorTema(color) {
    if (!/^#[\da-f]{6}$/i.test(color)) return;
    const [rojo, verde, azul] = color.slice(1).match(/.{2}/g).map((componente) => parseInt(componente, 16));
    const estilo = document.documentElement.style;
    estilo.setProperty("--color-acento", color);
    estilo.setProperty("--color-acento-oscuro", `#${[rojo, verde, azul].map((componente) => Math.round(componente * 0.78).toString(16).padStart(2, "0")).join("")}`);
    estilo.setProperty("--color-acento-suave", `rgb(${rojo}, ${verde}, ${azul})`);
    estilo.setProperty("--color-acento-rgb", `${rojo}, ${verde}, ${azul}`);
}

if (selectorColorTema) {
    const colorGuardado = localStorage.getItem(STORAGE_COLOR_TEMA_KEY);
    if (colorGuardado && /^#[\da-f]{6}$/i.test(colorGuardado)) selectorColorTema.value = colorGuardado;
    aplicarColorTema(selectorColorTema.value);
    selectorColorTema.addEventListener("input", () => {
        aplicarColorTema(selectorColorTema.value);
        localStorage.setItem(STORAGE_COLOR_TEMA_KEY, selectorColorTema.value);
    });
    botonRestablecerColorTema?.addEventListener("click", () => {
        selectorColorTema.value = "#2563eb";
        aplicarColorTema(selectorColorTema.value);
        localStorage.removeItem(STORAGE_COLOR_TEMA_KEY);
    });
}

const diasSemana = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const catalogoTurnos = [
    { codigo: "M1", nombre: "Mañana estándar 1", horario: "07:45 - 14:45", descripcion: "Turno principal de mañana para unidades y refuerzos." },
    { codigo: "M2", nombre: "Mañana estándar 2", horario: "07:45 - 14:45", descripcion: "Turno principal de mañana para unidades y refuerzos." },
    { codigo: "M3", nombre: "Mañana especial", horario: "07:45 - 11:45", descripcion: "Puestos de apoyo específico de mañana." },
    { codigo: "M4", nombre: "Mañana operativo 4", horario: "07:45 - 14:45", descripcion: "Funciones definidas según unidad." },
    { codigo: "M5", nombre: "Mañana operativo 5", horario: "07:45 - 14:45", descripcion: "Funciones definidas según unidad." },
    { codigo: "M6", nombre: "Mañana adicional", horario: "07:45 - 14:45", descripcion: "Cobertura o apoyo semanal." },
    { codigo: "T1", nombre: "Tarde estándar 1", horario: "15:00 - 22:00", descripcion: "Turno principal de tarde para unidades." },
    { codigo: "T2", nombre: "Tarde estándar 2", horario: "15:00 - 22:00", descripcion: "Turno principal de tarde para unidades." },
    { codigo: "T3", nombre: "Tarde intermedio", horario: "14:40 - 21:40", descripcion: "Turno de tarde con entrada adelantada." },
    { codigo: "T4", nombre: "Tarde cierre", horario: "15:00 - 22:00", descripcion: "Personal asignado a cierres." },
    { codigo: "CM", nombre: "Coordinación de mañana", horario: "07:45 - 14:45", descripcion: "Turno de coordinación en horario de mañana." },
    { codigo: "CT", nombre: "Coordinación de tarde", horario: "15:00 - 22:00", descripcion: "Turno de coordinación en horario de tarde." },
    { codigo: "CD", nombre: "Centro de Día", horario: "08:15 - 17:15", descripcion: "Jornada de atención en Centro de Día." },
    { codigo: "CD (Reducido)", nombre: "Centro de Día parcial", horario: "07:30 - 11:30", descripcion: "Turno parcial de mañana en Centro de Día." },
    { codigo: "RF", nombre: "Refuerzo matutino", horario: "07:45 - 11:45", descripcion: "Apoyo específico durante horas pico." },
    { codigo: "Vacaciones", nombre: "Vacaciones", horario: "No trabaja", descripcion: "Ausencia planificada entre las fechas indicadas." }
];
const STORAGE_ROLES_BASE_ELIMINADOS_KEY = "rolesBaseEliminadosTurnos";
const CODIGOS_ROL_PROTEGIDOS = ["Vacaciones"];
function cargarRolesBaseEliminados() {
    try {
        const guardados = JSON.parse(localStorage.getItem(STORAGE_ROLES_BASE_ELIMINADOS_KEY) || "[]");
        return Array.isArray(guardados) ? guardados : [];
    } catch (error) {
        return [];
    }
}
cargarRolesBaseEliminados().forEach((codigo) => {
    const indice = catalogoTurnos.findIndex((turno) => turno.codigo === codigo);
    if (indice >= 0 && !CODIGOS_ROL_PROTEGIDOS.includes(codigo)) catalogoTurnos.splice(indice, 1);
});
const CARGOS_PROFESIONALES = ["Coordinador", "Auxiliar", "Limpieza", "Enfermero", "Médico", "Otros"];
const GRUPOS_TURNO_PERFIL = {
    manana: (codigo) => /^(M|CD|RF)/.test(codigo),
    tarde: (codigo) => /^T/.test(codigo),
    noche: (codigo) => /^N/.test(codigo)
};
// Cualidades de turno por profesión: grupos permitidos, máximo de días seguidos, días libres fijos y turnos preferidos.
// M/T seguidos de un número son exclusivos de Auxiliar; CM/CT de Coordinador y ENF.M/ENF-T de Enfermero.
const PERFILES_PROFESION = {
    Coordinador: {
        icono: "🧭", grupos: ["manana", "tarde"], maxConsecutivos: 5, diasLibre: ["Sábado", "Domingo"],
        preferidos: ["CM", "CT"], rotacionLibres: false,
        descripcion: "Turnos CM y CT, fines de semana libres y máximo 5 días seguidos."
    },
    Auxiliar: {
        icono: "🤝", grupos: ["manana", "tarde"], maxConsecutivos: 5, diasLibre: [],
        preferidos: ["M1", "T1"], rotacionLibres: true,
        descripcion: "Rota entre mañana y tarde con descansos rotativos y máximo 5 días seguidos."
    },
    Limpieza: {
        icono: "🧽", grupos: ["manana"], excluidos: ["M1"], maxConsecutivos: 5, diasLibre: ["Domingo"],
        preferidos: ["M3", "M2"], rotacionLibres: true,
        descripcion: "Solo turnos de mañana, domingo libre y máximo 5 días seguidos."
    },
    Enfermero: {
        icono: "🩺", grupos: ["manana", "tarde", "noche"], excluidos: ["M1"], maxConsecutivos: 4, diasLibre: [],
        preferidos: ["ENF.M", "ENF-T"], rotacionLibres: true,
        descripcion: "Turnos ENF.M y ENF-T para enfermería, con máximo 4 días seguidos."
    },
    Médico: {
        icono: "⚕️", grupos: ["manana", "tarde"], excluidos: ["M1"], maxConsecutivos: 4, diasLibre: ["Domingo"],
        preferidos: ["M2", "T1"], rotacionLibres: true,
        descripcion: "Mañana o tarde, domingo libre y máximo 4 días seguidos."
    },
    Otros: {
        icono: "👤", grupos: ["manana", "tarde", "noche"], maxConsecutivos: 5, diasLibre: [],
        preferidos: ["M1"], rotacionLibres: true,
        descripcion: "Sin restricciones propias: se usan solo las reglas generales y de la unidad."
    }
};
function obtenerProfesionExclusivaPorTurno(turno) {
    const codigo = String(turno || "").trim().toUpperCase();
    if (/^[MT]\d+$/.test(codigo)) return "Auxiliar";
    if (/^(CM|CT)$/.test(codigo)) return "Coordinador";
    if (/^(ENF\.M|ENF-T)$/.test(codigo)) return "Enfermero";
    return null;
}
let cargoFiltroActual = "";

function obtenerPerfilProfesion(cargo) {
    return PERFILES_PROFESION[cargo] || PERFILES_PROFESION.Otros;
}

function codigoEnGruposPerfil(codigo, perfil) {
    // Los roles creados por el usuario se respetan siempre: la profesión solo restringe el catálogo base.
    if (esRolPersonalizado(codigo)) return true;
    if (perfil.excluidos?.includes(codigo)) return false;
    const esEstandar = Object.values(GRUPOS_TURNO_PERFIL).some((prueba) => prueba(codigo));
    if (!esEstandar) return true;
    return perfil.grupos.some((grupo) => GRUPOS_TURNO_PERFIL[grupo](codigo));
}

// Punto único de control: un turno o rol solo se asigna si corresponde a la profesión del empleado.
function turnoCompatibleConProfesion(regla, turno) {
    if (["Descanso", "Libre", "Vacaciones"].includes(turno)) return true;
    const profesionExclusiva = obtenerProfesionExclusivaPorTurno(turno);
    if (profesionExclusiva && (regla?.cargo || "Otros") !== profesionExclusiva) return false;
    if (regla?.perfilProfesionActivo === false) return true;
    return codigoEnGruposPerfil(turno, obtenerPerfilProfesion(regla?.cargo));
}

function filtrarTurnosPorPerfil(turnos, regla) {
    const compatibles = turnos.filter((turno) => turnoCompatibleConProfesion(regla, turno));
    if (regla?.perfilProfesionActivo === false) return compatibles;
    const perfil = obtenerPerfilProfesion(regla?.cargo);
    const permitidos = compatibles.filter((turno) => turno === "Vacaciones" || codigoEnGruposPerfil(turno, perfil));
    return permitidos.some((turno) => turno !== "Vacaciones") ? permitidos : compatibles;
}

function obtenerMaxConsecutivosEfectivo(regla) {
    const propio = Number(regla?.maxTurnos) || 0;
    if (regla?.perfilProfesionActivo === false) return propio;
    const limite = obtenerPerfilProfesion(regla?.cargo).maxConsecutivos;
    return propio ? Math.min(propio, limite) : limite;
}

function aplicarPerfilProfesionAEmpleado(nombre) {
    const regla = reglasPorEmpleado[nombre];
    if (!regla) return false;
    const cargo = regla.cargo || "Otros";
    const perfil = obtenerPerfilProfesion(cargo);
    const unidad = obtenerUnidadAsignada(regla, "");
    const candidatos = obtenerCatalogoTurnosEmpleado(regla)
        .map((turno) => turno.codigo)
        .filter((codigo) => turnoCompatibleConProfesion(regla, codigo) && turnoAsignableEnUnidad(unidad, codigo));
    if (!candidatos.length) return false;

    const preferidos = perfil.preferidos.filter((codigo) => candidatos.includes(codigo));
    const turnosPreferidos = preferidos.length ? preferidos : [candidatos[0]];
    reglasPorEmpleado[nombre] = {
        ...regla,
        perfilProfesionActivo: true,
        turnosPreferidos,
        turnoPreferido: turnosPreferidos[0],
        maxTurnos: Math.min(Number(regla.maxTurnos) || perfil.maxConsecutivos, perfil.maxConsecutivos),
        descanso: true,
        rotacionLibres: perfil.rotacionLibres,
        diasLibre: [...new Set([...(regla.diasLibre || []), ...perfil.diasLibre])]
    };
    return true;
}

function aplicarPerfilAProfesion(cargo) {
    const afectados = empleados.filter((nombre) => cargoDeEmpleado(nombre) === cargo);
    const aplicados = afectados.filter(aplicarPerfilProfesionAEmpleado).length;
    if (aplicados) {
        guardarReglas();
        mostrarEmpleados();
        actualizarCuadroTrasCambioPersonal();
    }
    return { total: afectados.length, aplicados };
}

function cargoDeEmpleado(nombre) {
    return reglasPorEmpleado[nombre]?.cargo || "Otros";
}

function obtenerEmpleadosDeProfesion(cargo = "") {
    return empleados.filter((nombre) => !cargo || cargoDeEmpleado(nombre) === cargo);
}

// El cuadro generado permanece tal cual hasta que el usuario dé otra orden (generar, actualizar o limpiar).
function actualizarCuadroTrasCambioPersonal() {
    if (asignacionesActuales.length && estadoCuadro) {
        estadoCuadro.textContent = "Hay cambios de personal: pulsa «Actualizar cuadro» para aplicarlos";
        estadoCuadro.className = "estado-cuadro estado-pendiente";
    }
}

// Un único filtro compartido por Gestión de personal y Generador/cuadrante.
function establecerFiltroProfesion(cargo) {
    cargoFiltroActual = Object.hasOwn(PERFILES_PROFESION, cargo) ? cargo : "";
    mostrarEmpleados();
    if (asignacionesActuales.length) renderizarCuadrosVisibles();
    else renderizarPanelProfesiones();
}

function renderizarPanelProfesiones() {
    const detalle = document.getElementById("detalleProfesion");
    ["filtroProfesiones", "filtroProfesionesCuadro"].forEach((id) => {
        const contenedor = document.getElementById(id);
        if (contenedor) renderizarBotonesProfesion(contenedor);
    });
    if (!detalle) return;
    detalle.hidden = !cargoFiltroActual;
    if (cargoFiltroActual) {
        detalle.dataset.cargo = cargoFiltroActual;
        const perfil = obtenerPerfilProfesion(cargoFiltroActual);
        const descripcion = document.getElementById("descripcionProfesion");
        if (descripcion) descripcion.textContent = `${cargoFiltroActual}: ${perfil.descripcion}`;
    }
}

function renderizarBotonesProfesion(contenedor) {
    contenedor.innerHTML = "";
    const opciones = contenedor.id === "filtroProfesionesCuadro"
        ? Object.keys(PERFILES_PROFESION).map((cargo) => [cargo, cargo])
        : [["", "Todas"], ...Object.keys(PERFILES_PROFESION).map((cargo) => [cargo, cargo])];
    opciones.forEach(([cargo, etiqueta]) => {
        const cantidad = empleados.filter((nombre) => !cargo || cargoDeEmpleado(nombre) === cargo).length;
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "boton-profesion" + (cargoFiltroActual === cargo ? " activo" : "");
        boton.dataset.cargo = cargo;
        boton.setAttribute("aria-pressed", String(cargoFiltroActual === cargo));
        boton.textContent = `${cargo ? obtenerPerfilProfesion(cargo).icono + " " : ""}${etiqueta} (${cantidad})`;
        boton.addEventListener("click", () => establecerFiltroProfesion(cargo));
        contenedor.appendChild(boton);
    });
}

function aplicarPerfilProfesionSeleccionada() {
    if (!cargoFiltroActual) return;
    const { total, aplicados } = aplicarPerfilAProfesion(cargoFiltroActual);
    alert(total
        ? `Perfil de ${cargoFiltroActual} aplicado a ${aplicados} de ${total} empleado(s).`
        : `No hay empleados con el cargo ${cargoFiltroActual}.`);
}

function generarTurnosProfesionSeleccionada() {
    const profesionSolicitada = cargoFiltroActual;
    if (!profesionSolicitada) return;
    const empleadosActivos = empleados.filter((nombre) =>
        cargoDeEmpleado(nombre) === profesionSolicitada &&
        reglasPorEmpleado[nombre]?.participaRotacion !== false
    );
    if (!empleadosActivos.length) {
        alert(`No hay empleados activos con el cargo ${profesionSolicitada}. Activa al menos uno para generar su cuadro.`);
        return;
    }
    generarTurnosDesdeBoton(profesionSolicitada);
}

function aplicarPerfilAlEmpleadoActivo() {
    const nombre = empleadoActivo.nombre;
    if (!nombre || !reglasPorEmpleado[nombre]) return;
    reglasPorEmpleado[nombre].cargo = cargoEmpleadoModal?.value || reglasPorEmpleado[nombre].cargo || "Otros";
    if (!aplicarPerfilProfesionAEmpleado(nombre)) {
        alert("Ningún turno de la unidad es compatible con este perfil profesional");
        return;
    }
    guardarReglas();
    mostrarEmpleados();
    abrirModalEmpleado(nombre);
    actualizarCuadroTrasCambioPersonal();
    alert("Perfil profesional aplicado");
}

function actualizarFechaHora() {
    if (!fechaHoraActual) return;

    const ahora = new Date();
    const fecha = ahora.toLocaleDateString("es-ES", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
    const hora = ahora.toLocaleTimeString("es-ES", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });

    fechaHoraActual.textContent = `${fecha} · ${hora}`;
}

actualizarFechaHora();
setInterval(actualizarFechaHora, 1000);

if (botonAgregar && nombreEmpleado && listaEmpleados) {
    botonAgregar.addEventListener("click", agregarEmpleado);
    nombreEmpleado.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            agregarEmpleado();
        }
    });
}

if (botonGenerar) {
    botonGenerar.addEventListener("click", () => {
        unidadFiltroCuadro = "";
        const selectorUnidad = document.getElementById("unidadGenerarCuadro");
        if (selectorUnidad) selectorUnidad.value = "";
        generarTurnosDesdeBoton();
    });
}

if (botonActualizarCuadro) {
    botonActualizarCuadro.addEventListener("click", generarTurnosDesdeBoton);
}

[fechaInicioTurnos, fechaFinTurnos].forEach((campo) => {
    campo?.addEventListener("change", () => {
        fechasPeriodoManuales = true;
    });
});

if (guardarConfiguracionUnidadesBoton) {
    guardarConfiguracionUnidadesBoton.addEventListener("click", guardarConfiguracionUnidades);
}

if (agregarUnidadBoton) {
    agregarUnidadBoton.addEventListener("click", agregarNuevaUnidad);
}

if (quitarUnidadBoton) {
    quitarUnidadBoton.addEventListener("click", quitarUnidadConfigurada);
}

if (crearRolUnidadBoton) {
    crearRolUnidadBoton.addEventListener("click", crearRolParaUnidad);
}

eliminarRolUnidadBoton?.addEventListener("click", eliminarRolDeUnidadConfigurada);

if (archivoExcel) {
    archivoExcel.addEventListener("change", manejarArchivoExcel);
}

if (botonTodosEmpleados) {
    botonTodosEmpleados.addEventListener("click", alternarTodosLosEmpleados);
}

if (buscadorEmpleados) {
    buscadorEmpleados.addEventListener("input", mostrarEmpleados);
}

document.getElementById("botonAplicarPerfilProfesion")?.addEventListener("click", aplicarPerfilProfesionSeleccionada);
document.getElementById("botonGenerarProfesion")?.addEventListener("click", generarTurnosProfesionSeleccionada);
document.getElementById("botonPerfilEmpleado")?.addEventListener("click", aplicarPerfilAlEmpleadoActivo);

if (cargoEmpleadoModal) {
    cargoEmpleadoModal.addEventListener("change", () => {
        mostrarResponsabilidadesCargo(cargoEmpleadoModal.value);
        const selectorCargo = document.getElementById("cargoResponsabilidades");
        if (selectorCargo) {
            selectorCargo.value = cargoEmpleadoModal.value;
            actualizarSelectorRolesResponsabilidades(true);
            refrescarResponsabilidades();
        }
    });
}

if (ordenEmpleados) {
    ordenEmpleados.addEventListener("change", () => {
        ordenEmpleadosActual = ordenEmpleados.value || "unidad";
        mostrarEmpleados();
    });
}

if (cuadrosTurnos) {
    cuadrosTurnos.addEventListener("click", manejarClickCuadroTurnos);
    cuadrosTurnos.addEventListener("dragstart", iniciarArrastreCuadro);
    cuadrosTurnos.addEventListener("dragend", limpiarEstadoArrastreCuadros);
    cuadrosTurnos.addEventListener("dragover", permitirSoltarCuadro);
    cuadrosTurnos.addEventListener("drop", soltarCuadro);
    cuadrosTurnos.addEventListener("contextmenu", (event) => {
        const celda = event.target.closest(".celda-turno-editable");
        if (!celda || !celda.draggable) return;
        event.preventDefault();
        if (confirm(`¿Borrar el turno de ${celda.dataset.empleado} (${celda.dataset.fecha})?`)) {
            borrarTurnoCelda(celda.dataset.empleado, celda.dataset.fecha);
        }
    });
}

if (cerrarModalCambioTurno) {
    cerrarModalCambioTurno.addEventListener("click", cerrarEditorCambioTurno);
}

document.getElementById("borrarCambioTurno")?.addEventListener("click", () => {
    if (!cambioTurnoActivo) return;
    const { empleado, fecha } = cambioTurnoActivo;
    cerrarEditorCambioTurno();
    borrarTurnoCelda(empleado, fecha);
});

if (guardarCambioTurno) {
    guardarCambioTurno.addEventListener("click", guardarCambioTurnoIndividual);
}

if (cerrarModalEmpleado) {
    cerrarModalEmpleado.addEventListener("click", cerrarModal);
}

if (guardarModalEmpleado) {
    guardarModalEmpleado.addEventListener("click", guardarCambiosEmpleado);
}

if (botonImprimirCuadro) {
    botonImprimirCuadro.addEventListener("click", () => imprimirSoloCuadro());
}

if (botonDescargarCuadro) {
    botonDescargarCuadro.addEventListener("click", descargarCuadroCsv);
}

if (botonImagenCuadro) {
    botonImagenCuadro.addEventListener("click", descargarCuadroImagen);
}

if (botonEliminarEmpleado) {
    botonEliminarEmpleado.addEventListener("click", eliminarEmpleado);
}

if (tabs.length) {
    tabs.forEach((tab) => {
        tab.addEventListener("click", () => {
            cambiarPestanaEmpleado(tab.dataset.tab);
        });
    });
}

if (pestañasPrincipales.length) {
    pestañasPrincipales.forEach((pestaña) => {
        pestaña.addEventListener("click", () => cambiarPestanaPrincipal(pestaña.dataset.principalTab));
    });
}

function cambiarPestanaPrincipal(nombrePestana) {
    if (nombrePestana === "cuadrante") prepararTurnosIndividuales();
    pestañasPrincipales.forEach((pestaña) => {
        const activa = pestaña.dataset.principalTab === nombrePestana;
        pestaña.classList.toggle("active", activa);
        pestaña.setAttribute("aria-selected", String(activa));
    });
    panelesPrincipales.forEach((panel) => {
        const activo = panel.id === `principal-${nombrePestana}`;
        panel.classList.toggle("active", activo);
        panel.hidden = !activo;
    });
}

function cambiarPestanaEmpleado(nombrePestana) {
    tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === nombrePestana));
    tabPanels.forEach((panel) => {
        const activo = panel.id === `tab-${nombrePestana}`;
        panel.classList.toggle("active", activo);
        panel.style.display = activo ? "block" : "none";
    });

    if (nombrePestana === "responsabilidades") {
        cancelarEdicionFuncionResponsabilidad();
        const selectorCargo = document.getElementById("cargoResponsabilidades");
        const selectorRol = document.getElementById("rolResponsabilidades");
        if (selectorCargo && cargoEmpleadoModal) selectorCargo.value = cargoEmpleadoModal.value;
        actualizarSelectorRolesResponsabilidades(true);
        const reglasEmpleado = reglasPorEmpleado[empleadoActivo.nombre] || {};
        const rolesDisponibles = obtenerRolesDeProfesion(selectorCargo?.value || "Otros");
        const rolPreferido = [reglasEmpleado.turnoPreferido, ...(reglasEmpleado.turnosPreferidos || [])]
            .find((rol) => rolesDisponibles.includes(rol));
        if (selectorRol && rolPreferido) selectorRol.value = rolPreferido;
        renderizarResponsabilidadesEditables();
        renderizarGestionResponsabilidades();
    }

    if (nombrePestana === "reglas" && empleadoActivo.nombre) {
        try {
            renderizarReglasEmpleadoModal(empleadoActivo.nombre);
        } catch (error) {
            console.error("No se pudo abrir la pestaña de reglas", error);
            if (contenedorReglasEmpleado) {
                contenedorReglasEmpleado.textContent = "No se pudieron cargar las reglas de este empleado.";
            }
        }
    }
}

function cargarEmpleadosGuardados() {
    const guardados = localStorage.getItem(STORAGE_KEY);
    if (!guardados) return [];

    try {
        const array = JSON.parse(guardados);
        return Array.isArray(array) ? array : [];
    } catch (error) {
        console.error("No se pudieron cargar los empleados guardados", error);
        return [];
    }
}

function cargarReglasGenerales() {
    let guardadas = {};
    try {
        guardadas = JSON.parse(localStorage.getItem(STORAGE_REGLAS_GENERALES_KEY)) || {};
    } catch (error) {
        console.error("No se pudieron cargar las reglas generales", error);
    }
    const resultado = {};
    Object.entries(REGLAS_GENERALES_BASE).forEach(([clave, base]) => {
        resultado[clave] = { ...base, ...(guardadas[clave] || {}) };
    });
    return resultado;
}

function inicializarReglasGenerales() {
    document.querySelectorAll("[data-regla-general]").forEach((campo) => {
        const clave = campo.dataset.reglaGeneral;
        if (!reglasGenerales[clave]) return;
        if (campo.type === "checkbox") campo.checked = reglasGenerales[clave].activa;
        else campo.value = reglasGenerales[clave].valor;

        campo.addEventListener("change", () => {
            if (campo.type === "checkbox") {
                reglasGenerales[clave].activa = campo.checked;
            } else {
                const numero = Number(campo.value);
                if (!Number.isFinite(numero) || numero <= 0) {
                    campo.value = reglasGenerales[clave].valor;
                    return;
                }
                reglasGenerales[clave].valor = numero;
            }
            marcarReglasPendientes();
            renderizarReglasPorContrato();
        });
    });
}

inicializarReglasGenerales();

const TIPOS_CONTRATO_REGLAS = ["Fijo", "Fijo discontinuo", "Temporal", "Indefinido", "Prácticas"];
const CAMPOS_REGLA_CONTRATO = [
    ["descansoEntreTurnos", "Descanso mínimo entre turnos", "Horas", 1, 1],
    ["descansoSemanal", "Descanso semanal mínimo", "Horas", 1, 1],
    ["maxHorasSemanales", "Máximo de horas semanales", "h", 1, 0.5],
    ["maxHorasMensuales", "Máximo de horas mensuales", "h", 1, 0.5],
    ["maxHorasAnuales", "Máximo de horas anuales", "h", 1, 1]
];

function clonarReglasGenerales() {
    return Object.fromEntries(Object.entries(reglasGenerales).map(([clave, regla]) => [clave, { ...regla }]));
}

function cargarReglasPorContrato() {
    try {
        const guardadas = JSON.parse(localStorage.getItem(STORAGE_REGLAS_CONTRATO_KEY) || "{}");
        return guardadas && typeof guardadas === "object" ? guardadas : {};
    } catch (error) {
        console.error("No se pudieron cargar las reglas por tipo de contrato", error);
        return {};
    }
}

let reglasPorContrato = cargarReglasPorContrato();

function obtenerReglasAplicables(regla) {
    const tipo = regla?.tipoContrato || "Fijo";
    const perfil = reglasPorContrato[tipo];
    const resultado = clonarReglasGenerales();
    Object.entries(perfil || {}).forEach(([clave, excepcion]) => {
        if (!resultado[clave] || !excepcion || excepcion.heredar === true) return;
        resultado[clave] = { ...resultado[clave], ...excepcion };
        delete resultado[clave].heredar;
    });
    return resultado;
}

function guardarReglasPorContrato() {
    localStorage.setItem(STORAGE_REGLAS_CONTRATO_KEY, JSON.stringify(reglasPorContrato));
}

function marcarReglasPendientes() {
    const estado = document.getElementById("estadoGuardadoReglas");
    if (estado) estado.textContent = "Cambios sin guardar.";
}

function renderizarReglasPorContrato() {
    const panel = document.getElementById("reglasContratoPanel");
    const selector = document.getElementById("tipoContratoReglas");
    if (!panel || !selector) return;

    const tipo = selector.value;
    const perfil = reglasPorContrato[tipo] || {};
    panel.innerHTML = "";

    const ayuda = document.createElement("p");
    ayuda.className = "ayuda-regla";
    ayuda.textContent = `Configura qué reglas hereda el contrato «${tipo}» y cuáles tienen un valor propio.`;
    panel.appendChild(ayuda);

    CAMPOS_REGLA_CONTRATO.forEach(([clave, etiqueta, unidad, minimo, paso]) => {
        const guardada = perfil[clave];
        const hereda = !guardada || guardada.heredar === true;
        const regla = hereda ? reglasGenerales[clave] : { ...reglasGenerales[clave], ...guardada };
        const fila = document.createElement("div");
        fila.className = "regla-contrato-fila";
        fila.innerHTML = `
            <label for="contrato-${clave}">${etiqueta}</label>
            <div>
                <label class="check-inline"><input type="checkbox" data-contrato-hereda="${clave}" ${hereda ? "checked" : ""}> Usar regla base</label>
                <input id="contrato-${clave}" type="number" min="${minimo}" step="${paso}" value="${regla.valor}" ${hereda ? "disabled" : ""}>
                <span>${unidad}</span>
                <label class="check-inline"><input type="checkbox" data-contrato-activa="${clave}" ${regla.activa !== false ? "checked" : ""} ${hereda ? "disabled" : ""}> Activa</label>
            </div>
        `;
        const valor = fila.querySelector(`#contrato-${clave}`);
        const activa = fila.querySelector(`[data-contrato-activa="${clave}"]`);
        const heredarControl = fila.querySelector(`[data-contrato-hereda="${clave}"]`);
        const actualizar = () => {
            const heredar = heredarControl.checked;
            valor.disabled = heredar;
            activa.disabled = heredar;
            if (heredar) {
                perfil[clave] = { heredar: true };
            } else {
                const numero = Number(valor.value);
                if (!Number.isFinite(numero) || numero < minimo) {
                    valor.value = regla.valor;
                    marcarReglasPendientes();
                    return;
                }
                perfil[clave] = { heredar: false, valor: numero, activa: activa.checked };
            }
            reglasPorContrato[tipo] = perfil;
            marcarReglasPendientes();
        };
        heredarControl.addEventListener("change", actualizar);
        valor.addEventListener("change", actualizar);
        activa.addEventListener("change", actualizar);
        panel.appendChild(fila);
    });

    ["vacacionesImpidenTurno", "respetarPuesto"].forEach((clave) => {
        const guardada = perfil[clave];
        const hereda = !guardada || guardada.heredar === true;
        const regla = hereda ? reglasGenerales[clave] : { ...reglasGenerales[clave], ...guardada };
        const fila = document.createElement("div");
        fila.className = "regla-contrato-check";
        fila.innerHTML = `
            <span>${clave === "vacacionesImpidenTurno" ? "Las vacaciones impiden asignar turno" : "Respetar puesto/cualificación"}</span>
            <label class="check-inline"><input type="checkbox" data-contrato-hereda="${clave}" ${hereda ? "checked" : ""}> Usar regla base</label>
            <label class="check-inline"><input type="checkbox" data-contrato-activa="${clave}" ${regla.activa !== false ? "checked" : ""} ${hereda ? "disabled" : ""}> Activa</label>
        `;
        const heredarControl = fila.querySelector(`[data-contrato-hereda="${clave}"]`);
        const activa = fila.querySelector(`[data-contrato-activa="${clave}"]`);
        const actualizar = () => {
            activa.disabled = heredarControl.checked;
            perfil[clave] = heredarControl.checked
                ? { heredar: true }
                : { heredar: false, activa: activa.checked };
            reglasPorContrato[tipo] = perfil;
            marcarReglasPendientes();
        };
        heredarControl.addEventListener("change", actualizar);
        activa.addEventListener("change", actualizar);
        panel.appendChild(fila);
    });
}

function capturarPerfilContratoDesdePanel(tipo, panel) {
    const perfil = reglasPorContrato[tipo] || {};
    let valido = true;
    CAMPOS_REGLA_CONTRATO.forEach(([clave, , , minimo]) => {
        const campo = panel.querySelector(`#contrato-${clave}`);
        const activa = panel.querySelector(`[data-contrato-activa="${clave}"]`);
        const hereda = panel.querySelector(`[data-contrato-hereda="${clave}"]`);
        if (!campo || !activa || !hereda) {
            valido = false;
            return;
        }
        if (hereda.checked) {
            perfil[clave] = { heredar: true };
            return;
        }
        const numero = Number(campo.value);
        if (!Number.isFinite(numero) || numero < minimo) {
            valido = false;
            return;
        }
        perfil[clave] = { heredar: false, valor: numero, activa: activa.checked };
    });
    ["vacacionesImpidenTurno", "respetarPuesto"].forEach((clave) => {
        const activa = panel.querySelector(`[data-contrato-activa="${clave}"]`);
        const hereda = panel.querySelector(`[data-contrato-hereda="${clave}"]`);
        if (!activa || !hereda) {
            valido = false;
            return;
        }
        perfil[clave] = hereda.checked ? { heredar: true } : { heredar: false, activa: activa.checked };
    });
    if (valido) reglasPorContrato[tipo] = perfil;
    return valido;
}

function guardarConfiguracionReglas() {
    let valido = true;
    document.querySelectorAll("[data-regla-general]").forEach((campo) => {
        const clave = campo.dataset.reglaGeneral;
        if (!reglasGenerales[clave]) return;
        if (campo.type === "checkbox") {
            reglasGenerales[clave].activa = campo.checked;
            return;
        }
        const numero = Number(campo.value);
        if (!Number.isFinite(numero) || numero <= 0) {
            valido = false;
            return;
        }
        reglasGenerales[clave].valor = numero;
    });

    const selector = document.getElementById("tipoContratoReglas");
    const panel = document.getElementById("reglasContratoPanel");
    if (selector && panel && !capturarPerfilContratoDesdePanel(selector.value, panel)) valido = false;

    if (!valido) {
        const estado = document.getElementById("estadoGuardadoReglas");
        if (estado) estado.textContent = "Revisa los valores antes de guardar.";
        return;
    }

    localStorage.setItem(STORAGE_REGLAS_GENERALES_KEY, JSON.stringify(reglasGenerales));
    guardarReglasPorContrato();
    const estado = document.getElementById("estadoGuardadoReglas");
    if (estado) {
        estado.textContent = "Reglas guardadas.";
        window.setTimeout(() => {
            if (estado.textContent === "Reglas guardadas.") estado.textContent = "";
        }, 3000);
    }
}

document.getElementById("tipoContratoReglas")?.addEventListener("change", renderizarReglasPorContrato);
document.getElementById("guardarConfiguracionReglas")?.addEventListener("click", guardarConfiguracionReglas);
renderizarReglasPorContrato();

function cargarReglasGuardadas() {
    const guardadas = localStorage.getItem(STORAGE_RULES_KEY);
    if (!guardadas) return {};

    try {
        const data = JSON.parse(guardadas);
        return data && typeof data === "object" ? data : {};
    } catch (error) {
        console.error("No se pudieron cargar las reglas guardadas", error);
        return {};
    }
}

function cargarUnidadesGuardadas() {
    const guardadas = localStorage.getItem(STORAGE_UNIDADES_KEY);
    if (!guardadas) return [...DEFAULT_UNIDADES];

    try {
        const array = JSON.parse(guardadas);
        const numericas = Array.isArray(array) ? array.filter((unidad) => !esUnidadConLetra(unidad)) : [];
        return numericas.length ? numericas : [...DEFAULT_UNIDADES];
    } catch (error) {
        console.error("No se pudieron cargar los nombres de las unidades", error);
        return [...DEFAULT_UNIDADES];
    }
}

function guardarEmpleados() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(empleados));
}

function guardarReglas() {
    localStorage.setItem(STORAGE_RULES_KEY, JSON.stringify(reglasPorEmpleado));
}

function cargarCambiosManuales() {
    const guardados = localStorage.getItem(STORAGE_MANUALES_KEY);
    if (!guardados) return {};

    try {
        const datos = JSON.parse(guardados);
        if (!datos || typeof datos !== "object") return {};
        Object.keys(datos).forEach((clave) => {
            if (datos[clave] === "Libre") datos[clave] = "Descanso";
        });
        return datos;
    } catch (error) {
        console.error("No se pudieron cargar los cambios manuales de turnos", error);
        return {};
    }
}

function guardarCambiosManuales() {
    localStorage.setItem(STORAGE_MANUALES_KEY, JSON.stringify(cambiosTurnosManuales));
}

function cargarHorariosManualesGuardados() {
    const guardados = localStorage.getItem(STORAGE_HORARIOS_MANUALES_KEY);
    if (!guardados) return {};

    try {
        const datos = JSON.parse(guardados);
        return datos && typeof datos === "object" ? datos : {};
    } catch (error) {
        console.error("No se pudieron cargar los horarios manuales", error);
        return {};
    }
}

function guardarHorariosManuales() {
    localStorage.setItem(STORAGE_HORARIOS_MANUALES_KEY, JSON.stringify(horariosManualesTurnos));
}

function cargarDetallesCambiosManuales() {
    const guardados = localStorage.getItem(STORAGE_DETALLES_CAMBIOS_KEY);
    if (!guardados) return {};

    try {
        const datos = JSON.parse(guardados);
        return datos && typeof datos === "object" ? datos : {};
    } catch (error) {
        console.error("No se pudieron cargar los detalles de los cambios manuales", error);
        return {};
    }
}

function guardarDetallesCambiosManuales() {
    localStorage.setItem(STORAGE_DETALLES_CAMBIOS_KEY, JSON.stringify(detallesCambiosManuales));
}

function cargarOrdenCuadros() {
    const guardado = localStorage.getItem(STORAGE_ORDEN_CUADROS_KEY);
    const ordenPredeterminado = ["mañanas", "tardes", "noches"];
    if (!guardado) return ordenPredeterminado;

    try {
        const orden = JSON.parse(guardado);
        return Array.isArray(orden) ? [...new Set([...orden, ...ordenPredeterminado])].filter((grupo) => grupo !== "otros") : ordenPredeterminado;
    } catch (error) {
        console.error("No se pudo cargar el orden de los cuadros", error);
        return ordenPredeterminado;
    }
}

function guardarOrdenCuadros() {
    localStorage.setItem(STORAGE_ORDEN_CUADROS_KEY, JSON.stringify(ordenCuadros));
}

function cargarRolesPersonalizadosGuardados() {
    const guardados = localStorage.getItem(STORAGE_ROLES_PERSONALIZADOS_KEY);
    if (!guardados) return [];
    try {
        const roles = JSON.parse(guardados);
        return Array.isArray(roles) ? roles.filter((rol) => rol && rol.codigo && rol.horario) : [];
    } catch (error) {
        console.error("No se pudieron cargar los roles personalizados", error);
        return [];
    }
}

function guardarRolesPersonalizados() {
    localStorage.setItem(STORAGE_ROLES_PERSONALIZADOS_KEY, JSON.stringify(rolesPersonalizadosGuardados));
}

function cargarConfiguracionUnidades() {
    const guardada = localStorage.getItem(STORAGE_UNIDADES_CONFIG_KEY);
    const base = {
        "Unidad 1": { color: "#2563eb", turnos: ["M1", "M2", "M3", "T1", "T2", "CM", "CT"] },
        "Unidad 2": { color: "#16a34a", turnos: ["M4", "M5", "M6", "T3", "T4", "CM", "CT"] },
        "Unidad 4": { color: "#2563eb", turnos: ["M1", "M2", "M3", "T1", "T2", "CM", "CT"] },
        "Unidad 5": { color: "#16a34a", turnos: ["M4", "M5", "M6", "T3", "T4", "CM", "CT"] }
    };
    if (!guardada) return base;
    try {
        const configuracion = { ...base, ...JSON.parse(guardada) };
        Object.values(configuracion).forEach((unidad) => {
            unidad.turnos = [...new Set([...(unidad.turnos || []), "CM", "CT"])];
        });
        const normalizada = normalizarConfiguracionUnidades(configuracion);
        localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(normalizada));
        return normalizada;
    } catch (error) {
        console.error("No se pudo cargar la configuración de unidades", error);
        return base;
    }
}

function normalizarConfiguracionUnidades(configuracion) {
    const resultado = {};

    Object.entries(configuracion || {}).forEach(([nombre, datos]) => {
        if (esUnidadConLetra(nombre)) return;
        const numero = extraerNumeroUnidad(nombre);
        const nombreNormalizado = numero === null ? nombre.trim() : `Unidad ${numero}`;
        const actual = resultado[nombreNormalizado];
        const turnos = Array.isArray(datos?.turnos) ? datos.turnos : [];
        const puestos = normalizarPuestosUnidad({
            ...(actual?.puestos || {}),
            ...(datos?.puestos || {})
        });
        const profesionesPermitidas = Array.isArray(datos?.profesionesPermitidas)
            ? [...new Set(datos.profesionesPermitidas.filter((cargo) => typeof cargo === "string" && cargo.trim()))]
            : actual?.profesionesPermitidas || [];

        resultado[nombreNormalizado] = actual
            ? {
                color: datos?.color || actual.color,
                turnos: [...new Set([...actual.turnos, ...turnos])],
                puestos,
                profesionesPermitidas
            }
            : {
                color: datos?.color || COLOR_UNIDAD_PREDETERMINADO,
                turnos: [...new Set(turnos)],
                puestos,
                profesionesPermitidas
            };
    });

    return resultado;
}

function normalizarPuestosUnidad(puestos) {
    if (!puestos || typeof puestos !== "object") return undefined;
    const resultado = {};
    ["manana", "tarde", "descanso"].forEach((clave) => {
        const valor = puestos[clave];
        resultado[clave] = valor === null || valor === undefined || valor === ""
            ? null
            : Number.isFinite(Number(valor)) && Number(valor) >= 0
                ? Math.floor(Number(valor))
                : null;
    });
    return resultado;
}

function guardarConfiguracionUnidades() {
    sincronizarConfiguracionUnidadesDesdeFormulario();
    localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(configuracionUnidades));
    renderizarConfiguracionUnidades();
    actualizarSelectorUnidades();
    mostrarEmpleados();
    alert("Configuración de unidades guardada");
}

function sincronizarConfiguracionUnidadesDesdeFormulario() {
    const datos = {};
    document.querySelectorAll("[data-config-unidad]").forEach((bloque) => {
        const unidad = bloque.dataset.configUnidad;
        datos[unidad] = {
            color: normalizarColor(bloque.querySelector("input[type='color']")?.value),
            turnos: Array.from(bloque.querySelectorAll("input[data-config-turno]:checked")).map((input) => input.value),
            puestos: configuracionUnidades[unidad]?.puestos,
            profesionesPermitidas: configuracionUnidades[unidad]?.profesionesPermitidas
        };
    });
    configuracionUnidades = normalizarConfiguracionUnidades({ ...configuracionUnidades, ...datos });
}

// Validación y alta de un rol personalizado, compartida por todos los formularios que crean roles.
function registrarRolPersonalizado({ codigo, nombre, horario, descripcion }) {
    if (!codigo || !nombre || !horario) {
        alert("Completa el código, el nombre y el horario del rol");
        return false;
    }
    if (!/^[A-Z][A-Z0-9.-]{1,7}$/.test(codigo)) {
        alert("El código debe empezar por una letra y tener entre 2 y 8 caracteres");
        return false;
    }
    if (!/^\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}$/.test(horario)) {
        alert("El horario debe tener el formato 07:45 - 14:45");
        return false;
    }
    if (obtenerCatalogoTurnosEmpleado({}).some((turno) => turno.codigo.toUpperCase() === codigo)) {
        alert("Ese código ya existe en la aplicación");
        return false;
    }
    rolesPersonalizadosGuardados.push({ codigo, nombre, horario, descripcion: descripcion || "Rol personalizado" });
    guardarRolesPersonalizados();
    return true;
}

function crearRolParaUnidad() {
    const unidad = unidadNuevoRol?.value;
    const codigo = document.getElementById("codigoNuevoRolUnidad")?.value.trim().toUpperCase();
    const horario = document.getElementById("horarioNuevoRolUnidad")?.value.trim();
    const descripcion = document.getElementById("descripcionNuevoRolUnidad")?.value.trim() || "Rol personalizado";
    const nombre = codigo;

    if (!unidad) {
        alert("Selecciona una unidad");
        return;
    }

    sincronizarConfiguracionUnidadesDesdeFormulario();
    const claveUnidad = Object.keys(configuracionUnidades).find((nombreUnidad) => unidadesSonIguales(nombreUnidad, unidad));
    if (!claveUnidad) {
        alert("La unidad seleccionada ya no está disponible");
        return;
    }

    if (!registrarRolPersonalizado({ codigo, nombre, horario, descripcion })) return;
    configuracionUnidades[claveUnidad].turnos = [...new Set([...configuracionUnidades[claveUnidad].turnos, codigo])];
    localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(configuracionUnidades));
    renderizarConfiguracionUnidades();
    actualizarSelectorUnidades();
    mostrarEmpleados();

    ["codigoNuevoRolUnidad", "horarioNuevoRolUnidad", "descripcionNuevoRolUnidad"].forEach((id) => {
        const campo = document.getElementById(id);
        if (campo) campo.value = "";
    });
    alert(`Rol ${codigo} añadido a ${claveUnidad}`);
}

function agregarNuevaUnidad() {
    if (!nuevaUnidad) return;

    const nombre = nuevaUnidad.value.trim().replace(/\s+/g, " ");
    if (!nombre) {
        alert("Escribe el nombre de la nueva unidad");
        return;
    }

    const existe = Object.keys(configuracionUnidades).some((unidad) => unidadesSonIguales(unidad, nombre));
    if (existe) {
        alert("Esa unidad ya existe");
        return;
    }

    const numero = extraerNumeroUnidad(nombre);
    const nombreNormalizado = numero === null ? nombre : `Unidad ${numero}`;
    configuracionUnidades[nombreNormalizado] = {
        color: obtenerColorUnidadDisponible(),
        turnos: []
    };
    localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(configuracionUnidades));
    nuevaUnidad.value = "";
    renderizarConfiguracionUnidades();
    actualizarSelectorUnidades();
}

function quitarUnidadConfigurada() {
    if (!nuevaUnidad) return;

    const unidad = nuevaUnidad.value.trim().replace(/\s+/g, " ");
    if (!unidad) {
        alert("Escribe el nombre de la unidad que quieres quitar");
        return;
    }

    if (!window.confirm(`¿Quieres quitar la unidad ${unidad}? Los empleados que la tengan asignada quedarán sin esa unidad.`)) return;

    const clave = Object.keys(configuracionUnidades).find((item) => unidadesSonIguales(item, unidad));
    if (!clave) {
        alert("No se encontró una unidad con ese nombre");
        return;
    }
    delete configuracionUnidades[clave];
    localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(configuracionUnidades));

    Object.values(reglasPorEmpleado).forEach((regla) => {
        if (!regla.rotacionUnidades) return;
        regla.rotacionUnidades = regla.rotacionUnidades
            .split(/[,;]+/)
            .map((item) => item.trim())
            .filter((item) => item && !unidadesSonIguales(item, unidad))
            .join(", ");
    });
    guardarReglas();

    renderizarConfiguracionUnidades();
    actualizarSelectorUnidades();
    mostrarEmpleados();
    nuevaUnidad.value = "";
    alert(`Unidad ${unidad} eliminada`);
}

function obtenerColorUnidadDisponible() {
    const colores = ["#f97316", "#9333ea", "#0891b2", "#dc2626", "#65a30d", "#c026d3"];
    const usados = Object.values(configuracionUnidades).map((configuracion) => configuracion.color);
    return colores.find((color) => !usados.includes(color)) || "#64748b";
}

function ordenarUnidades(elementos, obtenerNombre) {
    return elementos.sort((a, b) => {
        const nombreA = obtenerNombre(a);
        const nombreB = obtenerNombre(b);
        const numeroA = extraerNumeroUnidad(nombreA);
        const numeroB = extraerNumeroUnidad(nombreB);

        if (numeroA !== null && numeroB !== null && numeroA !== numeroB) {
            return numeroA - numeroB;
        }
        if (numeroA !== null && numeroB === null) return -1;
        if (numeroA === null && numeroB !== null) return 1;
        return nombreA.localeCompare(nombreB, "es", { sensitivity: "base" });
    });
}

function extraerNumeroUnidad(nombre) {
    const coincidencia = String(nombre || "").match(/(?:unidad|u)\s*(\d+)/i) || String(nombre || "").match(/^\s*(\d+)\s*$/);
    return coincidencia ? Number(coincidencia[1]) : null;
}

function renderizarConfiguracionUnidades() {
    if (!configuracionUnidadesElemento) return;
    configuracionUnidadesElemento.innerHTML = "";
    const turnosDisponibles = [...catalogoTurnos, ...rolesPersonalizadosGuardados].filter((turno, indice, turnos) =>
        turno.codigo !== "Vacaciones" && turnos.findIndex((item) => item.codigo === turno.codigo) === indice
    );
    ordenarUnidades(Object.entries(configuracionUnidades), ([unidad]) => unidad).forEach(([unidad, configuracion]) => {
        const bloque = document.createElement("div");
        bloque.className = "configuracion-unidad-item";
        bloque.dataset.configUnidad = unidad;
        bloque.style.setProperty("--color-unidad", normalizarColor(configuracion.color));
        const titulo = document.createElement("h4");
        titulo.textContent = unidad;
        bloque.appendChild(titulo);
        const color = document.createElement("input");
        color.type = "color";
        color.value = normalizarColor(configuracion.color);
        color.setAttribute("aria-label", `Color de ${unidad}`);
        bloque.appendChild(color);
        const turnos = document.createElement("div");
        turnos.className = "configuracion-turnos-checkboxes";
        turnosDisponibles.forEach((turno) => {
            const label = document.createElement("label");
            label.className = "check-inline";
            label.innerHTML = `<input type="checkbox" data-config-turno value="${turno.codigo}"> ${turno.codigo}`;
            label.querySelector("input").checked = configuracion.turnos.includes(turno.codigo);
            turnos.appendChild(label);
        });
        bloque.appendChild(turnos);
        configuracionUnidadesElemento.appendChild(bloque);
    });
    actualizarSelectorUnidadNuevoRol();
    renderizarPuestosUnidades();
    renderizarCoberturaProfesiones();
    renderizarDiasPorRol();
    renderizarParejas();
}

function actualizarSelectorUnidadNuevoRol() {
    if (!unidadNuevoRol) return;
    const valorAnterior = unidadNuevoRol.value;
    unidadNuevoRol.innerHTML = "";
    ordenarUnidades(Object.keys(configuracionUnidades), (unidad) => unidad).forEach((unidad) => {
        const opcion = document.createElement("option");
        opcion.value = unidad;
        opcion.textContent = unidad;
        unidadNuevoRol.appendChild(opcion);
    });
    const opcionAnterior = Array.from(unidadNuevoRol.options).find((opcion) => unidadesSonIguales(opcion.value, valorAnterior));
    if (opcionAnterior) unidadNuevoRol.value = opcionAnterior.value;
}

function eliminarRolDeUnidadConfigurada() {
    const unidad = unidadNuevoRol?.value;
    const codigo = document.getElementById("codigoNuevoRolUnidad")?.value.trim().toUpperCase();
    if (!unidad || !codigo) {
        alert("Selecciona una unidad e indica el código del rol");
        return;
    }

    const claveUnidad = Object.keys(configuracionUnidades).find((nombre) => unidadesSonIguales(nombre, unidad));
    if (!claveUnidad) {
        alert("La unidad seleccionada ya no está disponible");
        return;
    }
    if (!esRolEliminable(codigo)) {
        alert("Ese rol no existe o no se puede quitar");
        return;
    }
    if (!configuracionUnidades[claveUnidad].turnos.includes(codigo)) {
        alert(`El rol ${codigo} no está asignado a ${claveUnidad}`);
        return;
    }
    if (!window.confirm(`¿Quieres quitar el rol ${codigo} de ${claveUnidad}?`)) return;

    sincronizarConfiguracionUnidadesDesdeFormulario();
    configuracionUnidades[claveUnidad].turnos = configuracionUnidades[claveUnidad].turnos.filter((turno) => turno !== codigo);

    const sigueAsignado = Object.values(configuracionUnidades).some((configuracion) => configuracion.turnos.includes(codigo));
    if (!sigueAsignado) quitarRolPersonalizadoDelCatalogo(codigo);
    localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(configuracionUnidades));
    renderizarConfiguracionUnidades();
    actualizarSelectorUnidades();
    mostrarEmpleados();
    const codigoCampo = document.getElementById("codigoNuevoRolUnidad");
    if (codigoCampo) codigoCampo.value = "";
    alert(`Rol ${codigo} eliminado de ${claveUnidad}`);
}

function renderizarPuestosUnidades() {
    const contenedor = document.getElementById("configuracionPuestos");
    if (!contenedor) return;
    contenedor.innerHTML = "";
    const campos = [["manana", "Mañana"], ["tarde", "Tarde"], ["descanso", "Descanso"]];
    ordenarUnidades(Object.keys(configuracionUnidades), (unidad) => unidad).forEach((unidad) => {
        const puestos = configuracionUnidades[unidad].puestos || {};
        const fila = document.createElement("div");
        fila.className = "puestos-unidad-item";
        fila.dataset.puestosUnidad = unidad;
        fila.style.setProperty("--color-unidad", normalizarColor(configuracionUnidades[unidad].color));
        const titulo = document.createElement("h4");
        titulo.textContent = unidad;
        fila.appendChild(titulo);
        campos.forEach(([clave, etiqueta]) => {
            const label = document.createElement("label");
            label.textContent = `${etiqueta} `;
            const input = document.createElement("input");
            input.type = "number";
            input.min = "0";
            input.step = "1";
            input.placeholder = "Sin límite";
            input.dataset.puesto = clave;
            input.value = puestos[clave] ?? "";
            label.appendChild(input);
            fila.appendChild(label);
        });
        contenedor.appendChild(fila);
    });
}

function guardarPuestosUnidades() {
    const errores = [];
    document.querySelectorAll("[data-puestos-unidad]").forEach((fila) => {
        const unidad = fila.dataset.puestosUnidad;
        if (!configuracionUnidades[unidad]) return;
        const puestos = {};
        fila.querySelectorAll("input[data-puesto]").forEach((input) => {
            const valor = input.value.trim();
            if (valor !== "" && (!/^\d+$/.test(valor) || Number(valor) < 0)) {
                errores.push(`${unidad}: ${input.dataset.puesto}`);
            }
            puestos[input.dataset.puesto] = valor === "" ? null : Number(valor);
        });
        if (!errores.length) configuracionUnidades[unidad].puestos = normalizarPuestosUnidad(puestos);
    });
    if (errores.length) {
        alert(`Los puestos deben ser números enteros iguales o superiores a 0. Revisa: ${errores.join(", ")}.`);
        return;
    }
    localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(configuracionUnidades));
    alert("Puestos requeridos guardados. Pulsa Actualizar cuadro para aplicarlos.");
}

function profesionPermitidaEnUnidad(unidad, regla) {
    const permitidas = obtenerConfiguracionUnidad(unidad)?.profesionesPermitidas;
    return !permitidas?.length || permitidas.includes(regla?.cargo || "Otros");
}

function horarioManualAplicable(asignacion, fecha) {
    const clave = claveCambioTurno(asignacion.empleado, fecha);
    const turno = cambiosTurnosManuales[clave];
    const unidad = detallesCambiosManuales[clave]?.unidadNueva || asignacion.unidad;
    if (turno && !["Descanso", "Libre", "Vacaciones"].includes(turno) &&
        !profesionPermitidaEnUnidad(unidad, asignacion.regla)) return "";
    return horariosManualesTurnos[clave] || "";
}

function renderizarCoberturaProfesiones() {
    const contenedor = document.getElementById("configuracionCoberturaProfesiones");
    if (!contenedor) return;
    contenedor.replaceChildren();
    const catalogo = [...catalogoTurnos, ...rolesPersonalizadosGuardados];
    ordenarUnidades(Object.keys(configuracionUnidades), (unidad) => unidad).forEach((unidad) => {
        const configuracion = configuracionUnidades[unidad];
        const bloque = document.createElement("fieldset");
        bloque.className = "cobertura-profesiones-unidad";
        bloque.dataset.coberturaUnidad = unidad;
        const titulo = document.createElement("legend");
        titulo.textContent = unidad;
        bloque.appendChild(titulo);
        CARGOS_PROFESIONALES.forEach((cargo) => {
            const label = document.createElement("label");
            label.className = "cobertura-profesion-opcion";
            const input = document.createElement("input");
            input.type = "checkbox";
            input.value = cargo;
            input.checked = (configuracion.profesionesPermitidas || []).includes(cargo);
            const texto = document.createElement("span");
            const turnos = configuracion.turnos
                .filter((codigo) => turnoCompatibleConProfesion({ cargo }, codigo))
                .map((codigo) => catalogo.find((turno) => turno.codigo === codigo))
                .filter(Boolean)
                .map((turno) => `${turno.codigo} (${turno.horario})`);
            texto.textContent = `${cargo}: ${turnos.length ? turnos.join(", ") : "sin turnos compatibles configurados"}`;
            label.append(input, texto);
            bloque.appendChild(label);
        });
        contenedor.appendChild(bloque);
    });
}

document.getElementById("abrirCoberturaProfesiones")?.addEventListener("click", (evento) => {
    const panel = document.getElementById("panelCoberturaProfesiones");
    panel.hidden = !panel.hidden;
    evento.currentTarget.setAttribute("aria-expanded", String(!panel.hidden));
    if (!panel.hidden) renderizarCoberturaProfesiones();
});

document.getElementById("guardarCoberturaProfesiones")?.addEventListener("click", () => {
    document.querySelectorAll("[data-cobertura-unidad]").forEach((bloque) => {
        const configuracion = configuracionUnidades[bloque.dataset.coberturaUnidad];
        if (configuracion) configuracion.profesionesPermitidas = [...bloque.querySelectorAll("input:checked")].map((input) => input.value);
    });
    localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(configuracionUnidades));
    alert("Profesiones permitidas guardadas. Pulsa Actualizar cuadro para aplicarlas.");
});


function guardarDiasPorRol() {
    localStorage.setItem(STORAGE_DIAS_ROL_KEY, JSON.stringify(diasPorRol));
}

function obtenerRolesDiasPorRol() {
    return [...catalogoTurnos, ...rolesPersonalizadosGuardados]
        .filter((turno, i, todos) => turno.codigo !== "Vacaciones" && todos.findIndex((t) => t.codigo === turno.codigo) === i);
}

// Roles que encajan con el empleado: los de su unidad, los suyos propios y los creados globalmente.
function obtenerRolesDiasPorRolEmpleado(empleado) {
    const regla = reglasPorEmpleado[empleado];
    const unidad = obtenerUnidadAsignada(regla, "");
    const codigosUnidad = obtenerConfiguracionUnidad(unidad)?.turnos || [];
    const propios = (regla?.reglasPersonalizadas || []).map((turno) => turno.codigo);
    const globales = rolesPersonalizadosGuardados.map((turno) => turno.codigo);
    const compatibles = new Set([...codigosUnidad, ...propios, ...globales]);
    return obtenerRolesDiasPorRol().filter((turno) => compatibles.has(turno.codigo) && turnoCompatibleConProfesion(regla, turno.codigo));
}

function renderizarDiasPorRol() {
    const selEmpleado = document.getElementById("diasRolEmpleado");
    const selCodigo = document.getElementById("diasRolCodigo");
    const lista = document.getElementById("listaDiasRol");
    if (!selEmpleado || !selCodigo || !lista) return;
    const empleadoPrevio = selEmpleado.value;
    selEmpleado.innerHTML = "";
    empleados.forEach((empleado) => selEmpleado.appendChild(new Option(empleado, empleado)));
    if (empleados.includes(empleadoPrevio)) selEmpleado.value = empleadoPrevio;
    const opciones = document.getElementById("diasRolOpciones");
    opciones.innerHTML = "";
    const rolesEmpleado = selEmpleado.value ? obtenerRolesDiasPorRolEmpleado(selEmpleado.value) : [];
    (rolesEmpleado.length ? rolesEmpleado : obtenerRolesDiasPorRol()).forEach((turno) => {
        const opcion = new Option(turno.nombre || "", turno.codigo);
        opciones.appendChild(opcion);
    });

    lista.innerHTML = "";
    document.getElementById("contadorDiasRol").textContent = diasPorRol.length;
    document.getElementById("vacioDiasRol").hidden = diasPorRol.length > 0;
    diasPorRol.forEach((regla, indice) => {
        const item = document.createElement("li");
        item.textContent = `${regla.empleado}: ${regla.codigo} durante ${regla.dias} día(s) `;
        const quitar = document.createElement("button");
        quitar.type = "button";
        quitar.className = "boton boton-peligro";
        quitar.textContent = "Quitar";
        quitar.addEventListener("click", () => {
            diasPorRol.splice(indice, 1);
            guardarDiasPorRol();
            renderizarDiasPorRol();
        });
        item.appendChild(quitar);
        lista.appendChild(item);
    });
}

function agregarDiasPorRol() {
    const empleado = document.getElementById("diasRolEmpleado")?.value;
    const escrito = document.getElementById("diasRolCodigo")?.value.trim().toUpperCase();
    const dias = Math.floor(Number(document.getElementById("diasRolDias")?.value));
    if (!empleado || !escrito || !Number.isFinite(dias) || dias < 0) {
        alert("Selecciona un empleado, indica un rol y un número de días válido");
        return;
    }
    const codigo = obtenerRolesDiasPorRol().find((turno) => turno.codigo.toUpperCase() === escrito)?.codigo;
    if (!codigo) {
        alert("Ese rol no existe. Créalo primero en «Unidades, turnos y roles».");
        return;
    }
    if (!turnoCompatibleConProfesion(reglasPorEmpleado[empleado], codigo)) {
        alert(`${codigo} no corresponde a la profesión de ${empleado} (${reglasPorEmpleado[empleado]?.cargo || "Otros"})`);
        return;
    }
    const compatibles = obtenerRolesDiasPorRolEmpleado(empleado);
    if (obtenerReglasAplicables(reglasPorEmpleado[empleado]).respetarPuesto.activa &&
        compatibles.length && !compatibles.some((turno) => turno.codigo === codigo)) {
        const unidad = obtenerUnidadAsignada(reglasPorEmpleado[empleado], "sin unidad");
        if (!confirm(`${codigo} no pertenece a la unidad de ${empleado} (${unidad}). ¿Asignarlo igualmente?`)) return;
    }
    diasPorRol = diasPorRol.filter((regla) => !(regla.empleado === empleado && regla.codigo === codigo));
    diasPorRol.push({ empleado, codigo, dias });
    guardarDiasPorRol();
    renderizarDiasPorRol();
    document.getElementById("diasRolCodigo").value = "";
    renderizarConfiguracionUnidades();
}

const campoRolDias = document.getElementById("diasRolCodigo");
campoRolDias?.addEventListener("dblclick", () => {
    campoRolDias.value = "";
    campoRolDias.focus();
    campoRolDias.showPicker?.();
});
const ventanaDiasRol = document.getElementById("ventanaDiasRol");
document.getElementById("verDiasRol")?.addEventListener("click", () => ventanaDiasRol?.showModal());
document.getElementById("cerrarDiasRol")?.addEventListener("click", () => ventanaDiasRol?.close());
ventanaDiasRol?.addEventListener("click", (evento) => {
    if (evento.target === ventanaDiasRol) ventanaDiasRol.close();
});
document.getElementById("agregarDiasRol")?.addEventListener("click", agregarDiasPorRol);
document.getElementById("diasRolEmpleado")?.addEventListener("change", renderizarDiasPorRol);
renderizarDiasPorRol();

// ---- Parejas de turno ----
function guardarParejas() {
    localStorage.setItem(STORAGE_PAREJAS_KEY, JSON.stringify(parejasTurno));
}

function actualizarCuadroTrasCambioParejas() {
    const panelManual = document.getElementById("panelManual");
    if (!asignacionesActuales.length || panelManual && !panelManual.hidden) return;
    generarTurnos();
}

function obtenerRolesUnidadPareja(unidad) {
    return (configuracionUnidades[unidad]?.turnos || []).filter((turno) =>
        ["mañanas", "tardes"].includes(clasificarTurno(turno)) && turno !== "Vacaciones");
}

function renderizarParejas() {
    const selUnidad = document.getElementById("parejaUnidad");
    const selA = document.getElementById("parejaRolA");
    const selB = document.getElementById("parejaRolB");
    const lista = document.getElementById("listaParejas");
    if (!selUnidad || !selA || !selB || !lista) return;
    const previa = selUnidad.value;
    selUnidad.innerHTML = "";
    const unidades = ordenarUnidades(Object.keys(configuracionUnidades), (unidad) => unidad);
    unidades.forEach((unidad) => selUnidad.appendChild(new Option(unidad, unidad)));
    if (unidades.includes(previa)) selUnidad.value = previa;
    const rolA = selA.value, rolB = selB.value;
    [selA, selB].forEach((sel) => {
        sel.innerHTML = "";
        obtenerRolesUnidadPareja(selUnidad.value).forEach((rol) => sel.appendChild(new Option(rol, rol)));
    });
    if ([...selA.options].some((o) => o.value === rolA)) selA.value = rolA;
    if ([...selB.options].some((o) => o.value === rolB)) selB.value = rolB;
    else if (selB.options.length > 1 && selA.value === selB.value) selB.selectedIndex = 1;

    const boton = document.getElementById("alternarParejas");
    boton.textContent = parejasTurno.activa ? "Desactivar parejas" : "Activar parejas";
    boton.setAttribute("aria-pressed", String(parejasTurno.activa));
    boton.classList.toggle("boton-activo", parejasTurno.activa);
    const estado = document.getElementById("estadoParejas");
    estado.textContent = parejasTurno.activa ? "Activado" : "Desactivado";
    estado.classList.toggle("activo", parejasTurno.activa);

    lista.innerHTML = "";
    parejasTurno.reglas.forEach((regla, indice) => {
        const item = document.createElement("li");
        item.textContent = `${regla.unidad}: ${regla.a} + ${regla.b} juntos ${regla.dias} día(s) seguidos `;
        const quitar = document.createElement("button");
        quitar.type = "button";
        quitar.className = "boton boton-peligro";
        quitar.textContent = "Quitar";
        quitar.addEventListener("click", () => {
            parejasTurno.reglas.splice(indice, 1);
            guardarParejas();
            renderizarParejas();
            actualizarCuadroTrasCambioParejas();
        });
        item.appendChild(quitar);
        lista.appendChild(item);
    });
}

function anadirReglaPareja({ unidad, a, b, dias }) {
    if (parejasTurno.reglas.some((r) => r.unidad === unidad && ((r.a === a && r.b === b) || (r.a === b && r.b === a)))) {
        parejasTurno.reglas = parejasTurno.reglas.filter((r) => !(r.unidad === unidad && ((r.a === a && r.b === b) || (r.a === b && r.b === a))));
    }
    // Un rol solo puede pertenecer a una pareja por unidad.
    const ocupado = parejasTurno.reglas.find((r) => r.unidad === unidad && [a, b].some((rol) => [r.a, r.b].includes(rol)));
    if (ocupado) {
        alert(`Un rol de esta pareja ya está en ${ocupado.a} + ${ocupado.b}. Quita esa pareja primero.`);
        return false;
    }
    parejasTurno.reglas.push({ unidad, a, b, dias });
    return true;
}

function agregarPareja() {
    const unidad = document.getElementById("parejaUnidad").value;
    const a = document.getElementById("parejaRolA").value;
    const b = document.getElementById("parejaRolB").value;
    const dias = Math.floor(Number(document.getElementById("parejaDias").value));
    if (!unidad || !a || !b || a === b || !(dias >= 1)) {
        alert("Elige una unidad, dos roles distintos y al menos 1 día.");
        return;
    }
    if (clasificarTurno(a) !== clasificarTurno(b)) {
        alert("Los dos roles de una pareja deben ser de la misma franja (mañana o tarde).");
        return;
    }
    if (!anadirReglaPareja({ unidad, a, b, dias })) return;
    guardarParejas();
    renderizarParejas();
    actualizarCuadroTrasCambioParejas();
}

function aplicarPlantillaParejas() {
    const unidad = document.getElementById("parejaUnidad").value;
    const roles = obtenerRolesUnidadPareja(unidad);
    const faltan = ["M4", "M5", "M6", "T3", "T4"].filter((rol) => !roles.includes(rol));
    if (!unidad || faltan.length) {
        alert(`${unidad || "La unidad"} no tiene los roles ${faltan.join(", ")}. Actívalos en «Turnos asignables».`);
        return;
    }
    parejasTurno.reglas = parejasTurno.reglas.filter((r) => r.unidad !== unidad);
    anadirReglaPareja({ unidad, a: "M4", b: "M5", dias: 3 });
    anadirReglaPareja({ unidad, a: "T3", b: "T4", dias: 4 });
    parejasTurno.activa = true;
    configuracionUnidades[unidad].puestos = { ...(configuracionUnidades[unidad].puestos || {}), manana: 3, tarde: 2 };
    localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(configuracionUnidades));
    guardarParejas();
    renderizarParejas();
    renderizarPuestosUnidades();
    actualizarCuadroTrasCambioParejas();
}

document.getElementById("alternarParejas")?.addEventListener("click", () => {
    parejasTurno.activa = !parejasTurno.activa;
    guardarParejas();
    renderizarParejas();
    actualizarCuadroTrasCambioParejas();
});
document.getElementById("parejaUnidad")?.addEventListener("change", renderizarParejas);
document.getElementById("agregarPareja")?.addEventListener("click", agregarPareja);
document.getElementById("plantillaParejas")?.addEventListener("click", aplicarPlantillaParejas);
renderizarParejas();

// Asigna a las mismas dos personas los roles de cada pareja durante bloques de N días seguidos.
// Se ejecuta antes de los roles únicos, que completan después los roles sin pareja (aleatorios).
function aplicarParejasTurno(unidad, registrosUnidad, todosRegistros, fechasPeriodo) {
    if (!parejasTurno.activa) return;
    const rolesUnidad = obtenerRolesUnidadPareja(unidad);
    const reglas = parejasTurno.reglas.filter((r) => r.unidad === unidad && rolesUnidad.includes(r.a) && rolesUnidad.includes(r.b));
    if (!reglas.length) return;
    const festivos = obtenerFestivos();

    // Los roles de una pareja solo pueden tenerlos sus miembros: se vacían antes de asignar.
    const rolesPareja = new Set(reglas.flatMap((regla) => [regla.a, regla.b]));
    todosRegistros.forEach((registro) => {
        registro.turnosOriginalesPorFecha.forEach((turno, i) => {
            if (rolesPareja.has(turno) && unidadesSonIguales(registro.unidadesPorDia[i] || registro.unidad, unidad)) {
                registro.turnosOriginalesPorFecha[i] = "Descanso";
                delete registro.unidadesPorDia[i];
            }
        });
    });

    // Los bloques de todas las parejas se resuelven por orden cronológico para repartir la disponibilidad.
    const bloques = [];
    reglas.forEach((regla, indiceRegla) => {
        for (let inicio = 0, n = 0; inicio < fechasPeriodo.length; inicio += regla.dias, n++) {
            bloques.push({ regla, indiceRegla, inicio, fin: Math.min(inicio + regla.dias, fechasPeriodo.length), n });
        }
    });
    bloques.sort((x, y) => x.inicio - y.inicio || x.indiceRegla - y.indiceRegla);
    const usos = reglas.map(() => new Map(registrosUnidad.map((registro) => [registro, 0])));

    // Intenta fijar el rol en todo el bloque; devuelve cómo deshacerlo o null si no es posible.
    const intentar = (registro, rol, inicio, fin) => {
        const copia = [...registro.turnosOriginalesPorFecha];
        const restaurar = () => copia.forEach((valor, i) => { registro.turnosOriginalesPorFecha[i] = valor; });
        const deshacer = () => {
            restaurar();
            for (let dia = inicio; dia < fin; dia++) registro.parejaDias?.delete(dia);
        };
        for (let dia = inicio; dia < fin; dia++) {
            const fijoLibre = !esDiaEspecial(fechasPeriodo[dia], festivos) &&
                registro.regla.descanso !== false && registro.regla.diasLibre?.includes(fechasPeriodo[dia].nombre);
            if (registro.turnosOriginalesPorFecha[dia] === "Vacaciones" || fijoLibre || registro.parejaDias?.has(dia) ||
                !intentarAsignarCobertura(registro, dia, rol, unidad, fechasPeriodo)) {
                restaurar();
                return null;
            }
        }
        for (let dia = inicio; dia < fin; dia++) (registro.parejaDias ||= new Set()).add(dia);
        return deshacer;
    };

    bloques.forEach(({ regla, indiceRegla, inicio, fin, n }) => {
        const total = registrosUnidad.length;
        const huecos = (registro) => registro.turnosOriginalesPorFecha.slice(inicio, fin).filter((turno) => ["Descanso", "Libre"].includes(turno)).length;
        // Menos usos primero, luego quien ya trabaja esos días, rotando el desempate entre bloques.
        const orden = registrosUnidad
            .map((registro, i) => ({ registro, usos: usos[indiceRegla].get(registro), huecos: huecos(registro), rot: (i + n * 2) % total }))
            .sort((x, y) => x.usos - y.usos || x.huecos - y.huecos || x.rot - y.rot)
            .map((x) => x.registro);
        let pareja = null;
        for (const primero of orden) {
            const deshacerPrimero = intentar(primero, regla.a, inicio, fin);
            if (!deshacerPrimero) continue;
            const segundo = orden.find((candidato) => candidato !== primero && intentar(candidato, regla.b, inicio, fin));
            if (segundo) {
                pareja = [primero, segundo];
                break;
            }
            deshacerPrimero();
        }
        if (pareja) {
            pareja.forEach((registro) => usos[indiceRegla].set(registro, usos[indiceRegla].get(registro) + 1));
        } else {
            const clave = `${unidad} (pareja ${regla.a}+${regla.b})`;
            avisosCobertura.set(clave, (avisosCobertura.get(clave) || 0) + 1);
        }
    });
}

function aplicarDiasPorRol(todosRegistros, fechasPeriodo) {
    const festivos = obtenerFestivos();
    const trabaja = (turno) => !["Descanso", "Libre", "Vacaciones"].includes(turno);
    const descansa = (turno) => ["Descanso", "Libre"].includes(turno);
    const reglasValidas = diasPorRol.filter((regla) =>
        regla.codigo !== "Vacaciones" &&
        obtenerCatalogoTurnosEmpleado({}).some((turno) => turno.codigo === regla.codigo) &&
        turnoCompatibleConProfesion(reglasPorEmpleado[regla.empleado], regla.codigo)
    );

    // Primero se recortan los excesos para que los días liberados puedan reutilizarse.
    reglasValidas.forEach(({ empleado, codigo, dias }) => {
        const registro = todosRegistros.find((item) => item.empleado === empleado);
        if (!registro) return;
        registro.turnosOriginalesPorFecha
            .map((turno, i) => (turno === codigo ? i : -1))
            .filter((i) => i >= 0)
            .slice(dias)
            .forEach((i) => {
                registro.turnosOriginalesPorFecha[i] = "Descanso";
                delete registro.unidadesPorDia[i];
            });
    });

    reglasValidas.forEach(({ empleado, codigo, dias }) => {
        const registro = todosRegistros.find((item) => item.empleado === empleado);
        if (!registro) return;
        const turnos = registro.turnosOriginalesPorFecha;
        const grupo = clasificarTurno(codigo);
        const puestos = obtenerConfiguracionUnidad(registro.unidad)?.puestos || {};
        const limite = (valor) => (valor === null || valor === undefined || valor === "" || !Number.isFinite(Number(valor)) ? null : Math.max(0, Number(valor)));
        const maxGrupo = grupo === "mañanas" ? limite(puestos.manana) : grupo === "tardes" ? limite(puestos.tarde) : null;
        const minDescanso = limite(puestos.descanso);
        const otrosCodigos = new Set(reglasValidas.filter((r) => r.empleado === empleado && r.codigo !== codigo).map((r) => r.codigo));
        const mismaUnidad = (otro, i) => unidadesSonIguales(otro.unidadesPorDia[i] || otro.unidad, registro.unidad);
        const equipo = todosRegistros.filter((otro) => unidadesSonIguales(otro.unidad, registro.unidad));

        const permitido = (i) => {
            const actual = turnos[i];
            if (actual === codigo || actual === "Vacaciones" || otrosCodigos.has(actual) || registro.unidadesPorDia[i]) return false;
            if (todosRegistros.some((otro) => otro !== registro && mismaUnidad(otro, i) && otro.turnosOriginalesPorFecha[i] === codigo)) return false;
            const especial = esDiaEspecial(fechasPeriodo[i], festivos);
            if (!especial && registro.regla.descanso !== false && registro.regla.diasLibre?.includes(fechasPeriodo[i].nombre)) return false;
            if (maxGrupo !== null && clasificarTurno(actual) !== grupo) {
                const ocupados = todosRegistros.filter((otro) => otro !== registro && mismaUnidad(otro, i) && clasificarTurno(otro.turnosOriginalesPorFecha[i]) === grupo).length;
                if (ocupados >= maxGrupo) return false;
            }
            if (minDescanso !== null && descansa(actual)) {
                const descansando = equipo.filter((otro) => descansa(otro.turnosOriginalesPorFecha[i])).length;
                if (descansando - 1 < minDescanso) return false;
            }
            return true;
        };
        const contar = () => turnos.filter((turno) => turno === codigo).length;

        for (let ronda = 0; ronda < turnos.length && contar() < dias; ronda++) {
            const candidatos = turnos.map((_, i) => i).filter(permitido)
                .sort((a, b) => (descansa(turnos[a]) - descansa(turnos[b])) || a - b);
            // Se reparten los días a lo largo del periodo en lugar de agruparlos al principio.
            const paso = Math.max(1, Math.floor(candidatos.length / Math.max(1, dias - contar())));
            const ordenados = candidatos.filter((_, k) => k % paso === 0).concat(candidatos.filter((_, k) => k % paso !== 0));
            const asignado = ordenados.some((i) => intentarAsignarCobertura(registro, i, codigo, registro.unidad, fechasPeriodo));
            if (!asignado) break;
        }
        const faltan = dias - contar();
        if (faltan > 0) {
            avisosCobertura.set(`${empleado}: ${codigo} por regla de días`, faltan);
        }
    });
}

function cambiarPestanaReglas(nombre) {
    document.querySelectorAll("[data-reglas-tab]").forEach((boton) => {
        const activa = boton.dataset.reglasTab === nombre;
        boton.classList.toggle("active", activa);
        boton.setAttribute("aria-selected", String(activa));
    });
    document.querySelectorAll("[data-reglas-panel]").forEach((panel) => {
        panel.hidden = panel.dataset.reglasPanel !== nombre;
    });
}

document.querySelectorAll("[data-reglas-tab]").forEach((boton) => {
    boton.addEventListener("click", () => cambiarPestanaReglas(boton.dataset.reglasTab));
});
document.getElementById("guardarPuestosUnidades")?.addEventListener("click", guardarPuestosUnidades);

function cargarUsuariosPorUnidad() {
    try {
        const datos = JSON.parse(localStorage.getItem(STORAGE_USUARIOS_UNIDADES_KEY) || "{}");
        return datos && typeof datos === "object" && !Array.isArray(datos) ? datos : {};
    } catch (error) {
        return {};
    }
}

let usuariosPorUnidad = cargarUsuariosPorUnidad();
let usuarioEnEdicion = null;

function guardarUsuariosPorUnidad() {
    localStorage.setItem(STORAGE_USUARIOS_UNIDADES_KEY, JSON.stringify(usuariosPorUnidad));
}

const FRANJAS_USUARIO = [
    { clave: "manana", titulo: "Mañana", patron: /^(M|CM|CD|RF|ENF\.M)/i },
    { clave: "tarde", titulo: "Tarde", patron: /^(T|CT|ENF-T)/i },
    { clave: "noche", titulo: "Noche", patron: /^N/i }
];

function llenarSelectorRolesUnidad(selector, unidad, franja, seleccionado = "") {
    selector.innerHTML = "";
    const sinRol = document.createElement("option");
    sinRol.value = "";
    sinRol.textContent = "—";
    sinRol.title = `Sin rol de ${franja.titulo.toLowerCase()}`;
    selector.appendChild(sinRol);
    const turnos = (configuracionUnidades[unidad]?.turnos || []).filter((codigo) => franja.patron.test(codigo));
    const codigos = seleccionado && !turnos.includes(seleccionado) ? [...turnos, seleccionado] : turnos;
    codigos.forEach((codigo) => {
        const opcion = document.createElement("option");
        opcion.value = codigo;
        opcion.textContent = codigo;
        selector.appendChild(opcion);
    });
    selector.value = seleccionado;
}

// Los usuarios guardados con un único rol pasan a la franja que le corresponde.
function obtenerRolesUsuario(usuario) {
    const roles = { ...(usuario.roles || {}) };
    if (usuario.rol) {
        const franja = FRANJAS_USUARIO.find((item) => item.patron.test(usuario.rol));
        if (franja && !roles[franja.clave]) roles[franja.clave] = usuario.rol;
    }
    return roles;
}

function renderizarUsuariosUnidad() {
    const selector = document.getElementById("usuarioUnidad");
    const lista = document.getElementById("listaUsuariosUnidad");
    if (!selector || !lista) return;
    const anterior = selector.value;
    selector.innerHTML = "";
    Object.keys(configuracionUnidades).forEach((unidad) => {
        const opcion = document.createElement("option");
        opcion.value = unidad;
        opcion.textContent = unidad;
        selector.appendChild(opcion);
    });
    if (Array.from(selector.options).some((opcion) => opcion.value === anterior)) selector.value = anterior;

    FRANJAS_USUARIO.forEach((franja) => {
        const selectorRol = document.querySelector(`#formUsuarioUnidad [data-turno-usuario='${franja.clave}']`);
        if (selectorRol) llenarSelectorRolesUnidad(selectorRol, selector.value, franja, selectorRol.value);
    });
    lista.innerHTML = "";
    const filtro = (document.getElementById("buscarUsuarios")?.value || "").trim().toLowerCase();
    const unidades = Object.keys(configuracionUnidades);
    let hayResultados = false;
    unidades.forEach((unidad) => {
        const usuarios = (usuariosPorUnidad[unidad] || [])
            .map((usuario, indice) => ({ usuario, indice }))
            .filter(({ usuario }) => !filtro || `${usuario.habitacion} ${usuario.nombre} ${usuario.sexo} ${Object.values(obtenerRolesUsuario(usuario)).join(" ")} ${usuario.cuidados || ""} ${unidad}`.toLowerCase().includes(filtro));
        if (filtro && !usuarios.length) return;
        hayResultados = true;
        const titulo = document.createElement("h4");
        titulo.textContent = `${unidad} (${usuarios.length})`;
        lista.appendChild(titulo);
        if (!usuarios.length) {
            const vacio = document.createElement("p");
            vacio.className = "sin-usuarios";
            vacio.textContent = "Sin usuarios";
            lista.appendChild(vacio);
        }
        usuarios.forEach(({ usuario, indice }) => {
            const item = document.createElement("div");
            item.className = "fila-usuario tarjeta-usuario";
            const abrirFicha = document.createElement("button");
            abrirFicha.type = "button";
            abrirFicha.className = "boton-usuario";
            abrirFicha.setAttribute("aria-label", `Abrir ficha de ${usuario.nombre}, habitación ${usuario.habitacion}`);
            const habitacion = document.createElement("span");
            habitacion.className = "usuario-habitacion";
            habitacion.textContent = `Hab. ${usuario.habitacion}`;
            const nombre = document.createElement("strong");
            nombre.className = "usuario-nombre";
            nombre.textContent = usuario.nombre;
            const metadatos = document.createElement("span");
            metadatos.className = "usuario-metadatos";
            const sexo = document.createElement("span");
            sexo.className = "usuario-etiqueta";
            sexo.textContent = usuario.sexo || "Sexo sin indicar";
            const unidadEtiqueta = document.createElement("span");
            unidadEtiqueta.className = "usuario-etiqueta usuario-etiqueta-unidad";
            unidadEtiqueta.textContent = unidad;
            metadatos.append(sexo, unidadEtiqueta);
            const rolesUsuario = obtenerRolesUsuario(usuario);
            const rolesResumen = document.createElement("span");
            rolesResumen.className = "usuario-roles-resumen";
            rolesResumen.textContent = FRANJAS_USUARIO
                .map((franja) => `${franja.titulo}: ${rolesUsuario[franja.clave] || "Sin asignar"}`)
                .join(" · ");
            abrirFicha.append(habitacion, nombre, metadatos, rolesResumen);
            abrirFicha.addEventListener("click", () => abrirFichaUsuario(unidad, usuario));
            const quitar = document.createElement("button");
            quitar.type = "button";
            quitar.className = "boton-eliminar-empleado";
            quitar.textContent = "×";
            quitar.title = `Quitar a ${usuario.nombre} de ${unidad}`;
            quitar.setAttribute("aria-label", `Quitar a ${usuario.nombre} de ${unidad}`);
            quitar.addEventListener("click", () => {
                if (!window.confirm(`¿Quitar a ${usuario.nombre} de ${unidad}?`)) return;
                usuariosPorUnidad[unidad].splice(indice, 1);
                guardarUsuariosPorUnidad();
                renderizarUsuariosUnidad();
            });
            const cambiar = document.createElement("button");
            cambiar.type = "button";
            cambiar.className = "boton-unidad-activa";
            cambiar.textContent = "Cambiar unidad";
            cambiar.setAttribute("aria-label", `Cambiar de unidad a ${usuario.nombre}`);
            cambiar.addEventListener("click", () => mostrarCambioUnidadUsuario(item, cambiar, unidad, indice));
            const acciones = document.createElement("div");
            acciones.className = "acciones-usuario";
            acciones.append(cambiar);
            item.append(abrirFicha, acciones, quitar);
            lista.appendChild(item);
        });
    });
    if (!hayResultados) {
        const vacio = document.createElement("p");
        vacio.className = "sin-usuarios";
        vacio.textContent = "No hay usuarios que coincidan.";
        lista.appendChild(vacio);
    }
}

function abrirFichaUsuario(unidad, usuario) {
    const ventana = document.getElementById("fichaUsuarioUnidad");
    if (!ventana) return;
    usuarioEnEdicion = { unidadOrigen: unidad, usuario };
    document.getElementById("fichaUsuarioTitulo").textContent = `Editar usuario · ${usuario.nombre}`;
    document.getElementById("usuarioUnidad").value = unidad;
    document.getElementById("usuarioHabitacion").value = usuario.habitacion || "";
    document.getElementById("usuarioNombre").value = usuario.nombre || "";
    document.getElementById("usuarioSexo").value = usuario.sexo || "";
    document.getElementById("usuarioCuidados").value = usuario.cuidados || "";
    const roles = obtenerRolesUsuario(usuario);
    FRANJAS_USUARIO.forEach((franja) => {
        const selector = document.querySelector(`#formUsuarioUnidad [data-turno-usuario='${franja.clave}']`);
        if (selector) llenarSelectorRolesUnidad(selector, unidad, franja, roles[franja.clave] || "");
    });
    responsabilidadesNuevoUsuario.length = 0;
    responsabilidadesNuevoUsuario.push(...(usuario.responsabilidades || []).map((item) => ({ ...item })));
    const contadorResponsabilidades = document.getElementById("fichaUsuarioResponsabilidadesConteo");
    crearEditorResponsabilidades(document.getElementById("editorResponsabilidadesUsuario"), responsabilidadesNuevoUsuario, (cantidad) => {
        if (contadorResponsabilidades) {
            contadorResponsabilidades.textContent = `(${cantidad} ${cantidad === 1 ? "responsabilidad" : "responsabilidades"})`;
        }
    });
    document.getElementById("quitarUsuarioFicha").hidden = false;
    ventana.showModal();
}

function abrirNuevoUsuario() {
    const ventana = document.getElementById("fichaUsuarioUnidad");
    if (!ventana) return;
    usuarioEnEdicion = null;
    document.getElementById("fichaUsuarioTitulo").textContent = "Añadir usuario";
    ["usuarioHabitacion", "usuarioNombre", "usuarioCuidados"].forEach((id) => {
        document.getElementById(id).value = "";
    });
    document.getElementById("usuarioSexo").value = "";
    const unidad = document.getElementById("usuarioUnidad").value;
    FRANJAS_USUARIO.forEach((franja) => {
        const selector = document.querySelector(`#formUsuarioUnidad [data-turno-usuario='${franja.clave}']`);
        if (selector) llenarSelectorRolesUnidad(selector, unidad, franja);
    });
    responsabilidadesNuevoUsuario.length = 0;
    document.getElementById("fichaUsuarioResponsabilidadesConteo").textContent = "(0 responsabilidades)";
    crearEditorResponsabilidades(document.getElementById("editorResponsabilidadesUsuario"), responsabilidadesNuevoUsuario);
    document.getElementById("quitarUsuarioFicha").hidden = true;
    ventana.showModal();
    document.getElementById("usuarioHabitacion").focus();
}

function quitarUsuarioEditado() {
    if (!usuarioEnEdicion) return;
    const { unidadOrigen, usuario } = usuarioEnEdicion;
    if (!window.confirm(`¿Quitar a ${usuario.nombre} de ${unidadOrigen}?`)) return;
    const lista = usuariosPorUnidad[unidadOrigen] || [];
    const indice = lista.indexOf(usuario);
    if (indice < 0) return;
    lista.splice(indice, 1);
    guardarUsuariosPorUnidad();
    usuarioEnEdicion = null;
    document.getElementById("fichaUsuarioUnidad").close();
    renderizarUsuariosUnidad();
}

document.getElementById("cerrarFichaUsuario")?.addEventListener("click", () => document.getElementById("fichaUsuarioUnidad")?.close());
document.getElementById("quitarUsuarioFicha")?.addEventListener("click", quitarUsuarioEditado);
document.getElementById("fichaUsuarioUnidad")?.addEventListener("close", () => {
    usuarioEnEdicion = null;
});
document.getElementById("fichaUsuarioUnidad")?.addEventListener("click", (evento) => {
    if (evento.target === evento.currentTarget) evento.currentTarget.close();
});

function mostrarCambioUnidadUsuario(item, boton, unidadOrigen, indice) {
    const destinos = Object.keys(configuracionUnidades).filter((unidad) => unidad !== unidadOrigen);
    if (!destinos.length) {
        alert("No hay otra unidad a la que mover al usuario. Crea primero una unidad.");
        return;
    }
    const selector = document.createElement("select");
    selector.setAttribute("aria-label", "Unidad de destino");
    destinos.forEach((unidad) => {
        const opcion = document.createElement("option");
        opcion.value = unidad;
        opcion.textContent = unidad;
        selector.appendChild(opcion);
    });
    const mover = document.createElement("button");
    mover.type = "button";
    mover.className = "boton boton-primario";
    mover.textContent = "Mover";
    const cancelar = document.createElement("button");
    cancelar.type = "button";
    cancelar.className = "boton boton-secundario";
    cancelar.textContent = "Cancelar";
    const cerrar = () => {
        selector.remove();
        mover.remove();
        cancelar.remove();
        boton.hidden = false;
    };
    cancelar.addEventListener("click", cerrar);
    mover.addEventListener("click", () => moverUsuarioDeUnidad(unidadOrigen, indice, selector.value));
    boton.hidden = true;
    boton.after(selector, mover, cancelar);
}

function moverUsuarioDeUnidad(origen, indice, destino) {
    const usuario = usuariosPorUnidad[origen]?.[indice];
    if (!usuario || !destino || destino === origen) return;
    const ocupantes = usuariosPorUnidad[destino] || [];
    if (ocupantes.some((otro) => otro.habitacion.toLowerCase() === usuario.habitacion.toLowerCase())) {
        alert(`La habitación ${usuario.habitacion} ya está ocupada en ${destino}`);
        return;
    }
    if (!window.confirm(`¿Mover a ${usuario.nombre} de ${origen} a ${destino}? Los roles que no existan en ${destino} se quitarán.`)) return;
    const turnosDestino = configuracionUnidades[destino]?.turnos || [];
    const roles = obtenerRolesUsuario(usuario);
    FRANJAS_USUARIO.forEach((franja) => {
        if (roles[franja.clave] && !turnosDestino.includes(roles[franja.clave])) roles[franja.clave] = "";
    });
    usuariosPorUnidad[origen].splice(indice, 1);
    delete usuario.rol;
    usuario.roles = roles;
    (usuariosPorUnidad[destino] || (usuariosPorUnidad[destino] = [])).push(usuario);
    guardarUsuariosPorUnidad();
    renderizarUsuariosUnidad();
}

function crearUnidadDesdeUsuarios() {
    const nombre = window.prompt("Nombre de la nueva unidad (ejemplo: Unidad 6)");
    if (!nombre || !nuevaUnidad) return;
    nuevaUnidad.value = nombre;
    agregarNuevaUnidad();
    const selector = document.getElementById("usuarioUnidad");
    const creada = Object.keys(configuracionUnidades).find((unidad) => unidadesSonIguales(unidad, nombre.trim()));
    if (selector && creada) selector.value = creada;
    renderizarUsuariosUnidad();
}

function crearEditorResponsabilidades(contenedor, lista, alCambiarCantidad = null) {
    if (!contenedor) return;
    const dibujar = () => {
        contenedor.innerHTML = "";
        const fila = document.createElement("div");
        fila.className = "form-responsabilidad";
        const texto = document.createElement("input");
        texto.type = "text";
        texto.maxLength = 120;
        texto.placeholder = "Nueva responsabilidad";
        texto.setAttribute("aria-label", "Nueva responsabilidad");
        const inicio = document.createElement("input");
        inicio.type = "time";
        inicio.title = "Hora de inicio sugerida";
        inicio.setAttribute("aria-label", "Hora de inicio sugerida");
        const fin = document.createElement("input");
        fin.type = "time";
        fin.title = "Hora de fin sugerida";
        fin.setAttribute("aria-label", "Hora de fin sugerida");
        const añadir = document.createElement("button");
        añadir.type = "button";
        añadir.className = "boton boton-primario boton-actividad";
        añadir.textContent = "Añadir";
        const agregar = () => {
            const valor = texto.value.trim();
            if (!valor) return;
            lista.push({ texto: valor, inicio: inicio.value, fin: fin.value });
            dibujar();
        };
        añadir.addEventListener("click", agregar);
        texto.addEventListener("keydown", (evento) => {
            if (evento.key === "Enter") {
                evento.preventDefault();
                agregar();
            }
        });
        fila.append(texto, inicio, fin, añadir);
        const ul = document.createElement("ul");
        ul.className = "lista-responsabilidades";
        lista.forEach((responsabilidad, indice) => {
            const item = document.createElement("li");
            const span = document.createElement("span");
            span.textContent = responsabilidad.texto;
            const horas = document.createElement("div");
            horas.className = "horas-responsabilidad";
            [["inicio", "Inicio"], ["fin", "Fin"]].forEach(([clave, etiqueta]) => {
                const label = document.createElement("label");
                label.textContent = etiqueta;
                const entrada = document.createElement("input");
                entrada.type = "time";
                entrada.value = responsabilidad[clave] || "";
                entrada.addEventListener("change", () => {
                    responsabilidad[clave] = entrada.value;
                });
                label.appendChild(entrada);
                horas.appendChild(label);
            });
            const eliminar = document.createElement("button");
            eliminar.type = "button";
            eliminar.className = "boton boton-peligro boton-actividad";
            eliminar.textContent = "Eliminar";
            eliminar.addEventListener("click", () => {
                lista.splice(indice, 1);
                dibujar();
            });
            const acciones = document.createElement("div");
            acciones.className = "acciones-responsabilidad";
            acciones.appendChild(eliminar);
            item.append(span, horas, acciones);
            ul.appendChild(item);
        });
        contenedor.append(fila, ul);
        alCambiarCantidad?.(lista.length);
    };
    dibujar();
}

let responsabilidadesNuevoUsuario = [];
crearEditorResponsabilidades(document.getElementById("editorResponsabilidadesUsuario"), responsabilidadesNuevoUsuario);

function guardarUsuarioEnUnidad() {
    const unidad = document.getElementById("usuarioUnidad")?.value;
    const habitacion = document.getElementById("usuarioHabitacion")?.value.trim();
    const nombre = document.getElementById("usuarioNombre")?.value.trim().replace(/\s+/g, " ");
    const sexo = document.getElementById("usuarioSexo")?.value;
    if (!unidad) {
        alert("Crea o selecciona una unidad");
        return;
    }
    if (!habitacion || !nombre || !sexo) {
        alert("Completa el número de habitación, el nombre completo y el sexo");
        return;
    }
    const usuarioOriginal = usuarioEnEdicion?.usuario || null;
    const usuariosDestino = usuariosPorUnidad[unidad] || (usuariosPorUnidad[unidad] = []);
    if (usuariosDestino.some((usuario) => usuario !== usuarioOriginal &&
        String(usuario.habitacion).toLowerCase() === habitacion.toLowerCase())) {
        alert(`La habitación ${habitacion} ya está ocupada en ${unidad}`);
        return;
    }
    const roles = {};
    FRANJAS_USUARIO.forEach((franja) => {
        roles[franja.clave] = document.querySelector(`#formUsuarioUnidad [data-turno-usuario='${franja.clave}']`)?.value || "";
    });
    const cuidados = document.getElementById("usuarioCuidados")?.value.trim() || "";
    if (usuarioEnEdicion && unidad !== usuarioEnEdicion.unidadOrigen &&
        !window.confirm(`¿Mover a ${usuarioOriginal.nombre} de ${usuarioEnEdicion.unidadOrigen} a ${unidad}? Los roles que no existan en ${unidad} se quitarán.`)) return;
    const turnosDestino = configuracionUnidades[unidad]?.turnos || [];
    if (usuarioEnEdicion && unidad !== usuarioEnEdicion.unidadOrigen) {
        FRANJAS_USUARIO.forEach((franja) => {
            if (roles[franja.clave] && !turnosDestino.includes(roles[franja.clave])) roles[franja.clave] = "";
        });
    }
    const usuarioActualizado = {
        ...(usuarioOriginal || {}),
        habitacion,
        nombre,
        sexo,
        roles,
        cuidados,
        responsabilidades: responsabilidadesNuevoUsuario.map((item) => ({ ...item }))
    };
    if (usuarioEnEdicion) {
        const usuariosOrigen = usuariosPorUnidad[usuarioEnEdicion.unidadOrigen] || [];
        const indiceOrigen = usuariosOrigen.indexOf(usuarioOriginal);
        if (indiceOrigen < 0) {
            alert("Este usuario ya no está en la lista. Cierra la ficha y vuelve a abrirla.");
            return;
        }
        if (unidad === usuarioEnEdicion.unidadOrigen) {
            usuariosOrigen[indiceOrigen] = usuarioActualizado;
        } else {
            usuariosOrigen.splice(indiceOrigen, 1);
            usuariosDestino.push(usuarioActualizado);
        }
    } else {
        usuariosDestino.push(usuarioActualizado);
    }
    responsabilidadesNuevoUsuario.length = 0;
    guardarUsuariosPorUnidad();
    usuarioEnEdicion = null;
    document.getElementById("fichaUsuarioUnidad").close();
    renderizarUsuariosUnidad();
}

document.getElementById("usuarioUnidad")?.addEventListener("change", () => {
    const unidad = document.getElementById("usuarioUnidad").value;
    FRANJAS_USUARIO.forEach((franja) => {
        const campo = document.querySelector(`#formUsuarioUnidad [data-turno-usuario='${franja.clave}']`);
        if (!campo) return;
        const rolActual = (configuracionUnidades[unidad]?.turnos || []).includes(campo.value) ? campo.value : "";
        llenarSelectorRolesUnidad(campo, unidad, franja, rolActual);
    });
    renderizarUsuariosUnidad();
});
document.getElementById("buscarUsuarios")?.addEventListener("input", renderizarUsuariosUnidad);
document.getElementById("usuarioGuardar")?.addEventListener("click", guardarUsuarioEnUnidad);
document.getElementById("usuarioIngresar")?.addEventListener("click", abrirNuevoUsuario);

function actualizarSelectorUnidades() {
    llenarSelectorUnidadGenerar();
    renderizarUsuariosUnidad();
    // Las vistas de cuadrante trabajan siempre con todas las unidades configuradas.
}

function obtenerUnidadesConfiguradasUnicas() {
    const unidadesPorClave = new Map();
    Object.keys(configuracionUnidades).forEach((unidad) => {
        const clave = extraerNumeroUnidad(unidad);
        const identificador = clave === null ? `texto:${unidad.trim().toLowerCase()}` : `numero:${clave}`;
        if (!unidadesPorClave.has(identificador)) {
            unidadesPorClave.set(identificador, unidad);
        }
    });
    return Array.from(unidadesPorClave.values());
}

function unidadesSonIguales(unidadA, unidadB) {
    const numeroA = extraerNumeroUnidad(unidadA);
    const numeroB = extraerNumeroUnidad(unidadB);
    if (numeroA !== null && numeroB !== null) return numeroA === numeroB;
    return String(unidadA || "").trim().toLowerCase() === String(unidadB || "").trim().toLowerCase();
}

function claveCambioTurno(empleado, fecha) {
    return `${empleado}::${fecha}`;
}

function abrirModalEmpleado(nombre) {
    if (!modalEmpleado || !modalTitulo) return;
    empleadoActivo.nombre = nombre;
    modalTitulo.textContent = nombre;
    const campoNombreCompleto = document.getElementById("nombreCompletoEmpleado");
    if (campoNombreCompleto) campoNombreCompleto.value = nombre;

    const datos = reglasPorEmpleado[nombre] || {};
    if (tipoContrato) tipoContrato.value = datos.tipoContrato || "Fijo";
    if (jornada) jornada.value = datos.jornada || "Completa";
    if (porcentajeHorasEmpleado) porcentajeHorasEmpleado.value = datos.porcentajeHorasMes ?? 100;
    if (unidadActual) unidadActual.value = datos.rotacionUnidades || nombresUnidades[0] || "Unidad 1";
    const listaUnidades = document.getElementById("unidadesDisponibles");
    if (listaUnidades) {
        listaUnidades.innerHTML = "";
        obtenerUnidadesTrabajoDisponibles(datos.rotacionUnidades).forEach((unidad) => {
            const opcion = document.createElement("option");
            opcion.value = unidad;
            listaUnidades.appendChild(opcion);
        });
    }
    if (fechaAlta) fechaAlta.value = datos.fechaAlta || "";
    if (sexoEmpleado) sexoEmpleado.value = datos.sexo || "";
    if (transportePropio) transportePropio.value = datos.transportePropio || "No";
    if (cargoEmpleadoModal) cargoEmpleadoModal.value = datos.cargo || "Otros";
    mostrarResponsabilidadesCargo(cargoEmpleadoModal?.value || datos.cargo || "Otros");
    if (observacionesEmpleado) observacionesEmpleado.value = datos.observaciones || "";

    try {
        renderizarReglasEmpleadoModal(nombre);
    } catch (error) {
        console.error("No se pudo cargar la pestaña de reglas", error);
        if (contenedorReglasEmpleado) {
            contenedorReglasEmpleado.textContent = "No se pudieron cargar las reglas de este empleado.";
        }
    }
    cambiarPestanaEmpleado("contratacion");
    modalEmpleado.classList.remove("oculto");
    modalEmpleado.setAttribute("aria-hidden", "false");
}

function cerrarModal() {
    if (!modalEmpleado) return;
    modalEmpleado.classList.add("oculto");
    modalEmpleado.setAttribute("aria-hidden", "true");
}

function agregarEmpleado() {
    if (!nombreEmpleado || !listaEmpleados) return;

    const nombre = nombreEmpleado.value.trim();
    if (!nombre) {
        alert("Escribe el nombre del empleado");
        return;
    }

    const nombreNormalizado = nombre.replace(/\s+/g, " ");
    if (empleados.some((empleado) => empleado.toLowerCase() === nombreNormalizado.toLowerCase())) {
        alert("Este empleado ya está en la lista");
        nombreEmpleado.value = "";
        return;
    }

    const porcentaje = Number(porcentajeHoras?.value ?? 100);
    const rotacion = rotacionUnidades?.value || "Rotación libre";
    if (Number.isNaN(porcentaje) || porcentaje < 0 || porcentaje > 100) {
        alert("El porcentaje de horas contratadas debe estar entre 0 y 100");
        return;
    }

    empleados.push(nombreNormalizado);
    reglasPorEmpleado[nombreNormalizado] = {
        turnoPreferido: "M1",
        turnosPreferidos: ["M1"],
        diasLibre: [],
        maxTurnos: Math.min(calcularMaxTurnos(porcentaje), 5),
        descanso: true,
        rotacionLibres: true,
        participaRotacion: true,
        colorUnidad: COLOR_UNIDAD_PREDETERMINADO,
        reglaResponsableUnidad5: true,
        reglaResponsableUnidad4: true,
        porcentajeHorasMes: porcentaje,
        rotacionUnidades: rotacion,
        cargo: cargoEmpleado?.value || "Otros",
        tipoContrato: "Fijo",
        jornada: "Completa",
        fechaAlta: "",
        sexo: "",
        transportePropio: "No",
        observaciones: ""
    };

    nombreEmpleado.value = "";
    if (porcentajeHoras) porcentajeHoras.value = "100";
    if (cargoEmpleado) cargoEmpleado.value = "Otros";
    if (rotacionUnidades) rotacionUnidades.value = nombresUnidades[0] || "Unidad 1";

    guardarEmpleados();
    guardarReglas();
    mostrarEmpleados();
    abrirModalEmpleado(nombreNormalizado);
}

function calcularMaxTurnos(porcentaje) {
    if (porcentaje <= 0) return 0;
    if (porcentaje >= 100) return 7;
    return Math.max(1, Math.round((porcentaje / 100) * 7));
}

const STORAGE_FUNCIONES_ROL_KEY = "funcionesPorProfesionYRol";
const STORAGE_FUNCIONES_ROL_OFF_KEY = "funcionesPorProfesionYRolDeshabilitadas";
const STORAGE_HORARIO_FUNCIONES_ROL_KEY = "horarioFuncionesPorProfesionYRol";
const FUNCIONES_POR_PROFESION_BASE = {
    Auxiliar: {
        M1: ["LEVANTAR"],
        T1: ["ACOSTAR"]
    }
};

function leerFuncionesPorProfesion() {
    try {
        const guardadas = localStorage.getItem(STORAGE_FUNCIONES_ROL_KEY);
        if (guardadas === null) {
            const iniciales = JSON.parse(JSON.stringify(FUNCIONES_POR_PROFESION_BASE));
            localStorage.setItem(STORAGE_FUNCIONES_ROL_KEY, JSON.stringify(iniciales));
            return iniciales;
        }
        const datos = JSON.parse(guardadas);
        return datos && typeof datos === "object" && !Array.isArray(datos) ? datos : {};
    } catch (error) {
        console.error("No se pudieron cargar las funciones por profesión y rol", error);
        return {};
    }
}

function obtenerRolesDeProfesion(cargo) {
    const catalogo = [...catalogoTurnos, ...rolesPersonalizadosGuardados];
    const codigos = catalogo
        .map((turno) => turno.codigo)
        .filter((codigo) => codigo && !["Descanso", "Vacaciones", "Libre"].includes(codigo) &&
            turnoCompatibleConProfesion({ cargo }, codigo));
    const guardados = Object.keys(leerFuncionesPorProfesion()[cargo] || {});
    return [...new Set([...codigos, ...guardados])];
}

function obtenerResponsabilidadesCargo(cargo, rol) {
    const funciones = leerFuncionesPorProfesion()[cargo]?.[rol];
    return Array.isArray(funciones) ? funciones.filter((texto) => typeof texto === "string") : [];
}

const STORAGE_RESPONSABILIDADES_OFF_KEY = STORAGE_FUNCIONES_ROL_OFF_KEY;

function leerResponsabilidadesDeshabilitadas() {
    try {
        const datos = JSON.parse(localStorage.getItem(STORAGE_RESPONSABILIDADES_OFF_KEY) || "{}");
        return datos && typeof datos === "object" && !Array.isArray(datos) ? datos : {};
    } catch (error) {
        console.error("No se pudieron cargar los estados de las funciones", error);
        return {};
    }
}

function claveFuncionRol(cargo, rol, texto) {
    return `${cargo}|${rol}|${texto}`;
}

function responsabilidadDeshabilitada(cargo, rol, texto) {
    return Boolean(leerResponsabilidadesDeshabilitadas()[claveFuncionRol(cargo, rol, texto)]);
}

function establecerResponsabilidadDeshabilitada(cargo, rol, texto, valor) {
    const todas = leerResponsabilidadesDeshabilitadas();
    const clave = claveFuncionRol(cargo, rol, texto);
    if (valor) todas[clave] = true;
    else delete todas[clave];
    localStorage.setItem(STORAGE_RESPONSABILIDADES_OFF_KEY, JSON.stringify(todas));
}

function alternarEstadoResponsabilidad(cargo, rol, texto) {
    establecerResponsabilidadDeshabilitada(cargo, rol, texto, !responsabilidadDeshabilitada(cargo, rol, texto));
}

function obtenerResponsabilidadesActivas(cargo, rol) {
    return obtenerResponsabilidadesCargo(cargo, rol).filter((texto) => !responsabilidadDeshabilitada(cargo, rol, texto));
}

function guardarResponsabilidadesCargo(cargo, rol, lista) {
    const guardadas = leerFuncionesPorProfesion();
    guardadas[cargo] ||= {};
    guardadas[cargo][rol] = lista;
    localStorage.setItem(STORAGE_FUNCIONES_ROL_KEY, JSON.stringify(guardadas));
}

function corregirFuncionProfesional(cargo, rol, texto, nuevoTexto) {
    const actuales = obtenerResponsabilidadesCargo(cargo, rol);
    if (!actuales.includes(texto) || actuales.some((actual) =>
        actual !== texto && actual.toLocaleLowerCase("es-ES") === nuevoTexto.toLocaleLowerCase("es-ES")
    )) return false;
    const indice = actuales.indexOf(texto);
    actuales[indice] = nuevoTexto;
    guardarResponsabilidadesCargo(cargo, rol, actuales);
    const horario = obtenerHorarioResponsabilidad(cargo, rol, texto);
    guardarHorarioResponsabilidad(cargo, rol, texto, null);
    if (horario.inicio || horario.fin) guardarHorarioResponsabilidad(cargo, rol, nuevoTexto, horario);
    const deshabilitada = responsabilidadDeshabilitada(cargo, rol, texto);
    establecerResponsabilidadDeshabilitada(cargo, rol, texto, false);
    if (deshabilitada) establecerResponsabilidadDeshabilitada(cargo, rol, nuevoTexto, true);
    return true;
}

function eliminarFuncionProfesional(cargo, rol, texto) {
    const actuales = obtenerResponsabilidadesCargo(cargo, rol);
    const restantes = actuales.filter((actual) => actual !== texto);
    if (restantes.length === actuales.length) return false;
    guardarResponsabilidadesCargo(cargo, rol, restantes);
    guardarHorarioResponsabilidad(cargo, rol, texto, null);
    establecerResponsabilidadDeshabilitada(cargo, rol, texto, false);
    return true;
}

function mostrarResponsabilidadesCargo(cargo) {
    if (!responsabilidadesCargo) return;
    responsabilidadesCargo.innerHTML = "";
    const regla = reglasPorEmpleado[empleadoActivo?.nombre] || {};
    const roles = obtenerRolesDeProfesion(cargo || "Otros");
    const rolPreferido = [regla.turnoPreferido, ...(regla.turnosPreferidos || [])].find((codigo) => roles.includes(codigo)) || roles[0];
    const responsabilidades = rolPreferido ? obtenerResponsabilidadesActivas(cargo || "Otros", rolPreferido) : [];
    const titulo = document.createElement("small");
    titulo.textContent = `Funciones sugeridas para ${cargo || "Otros"}${rolPreferido ? ` · ${rolPreferido}` : ""}`;
    responsabilidadesCargo.appendChild(titulo);
    const lista = document.createElement("ul");
    responsabilidades.forEach((responsabilidad) => {
        const item = document.createElement("li");
        item.textContent = responsabilidad + textoHorarioResponsabilidad(obtenerHorarioResponsabilidad(cargo || "Otros", rolPreferido, responsabilidad));
        lista.appendChild(item);
    });
    if (!responsabilidades.length) {
        const vacio = document.createElement("li");
        vacio.textContent = "Sin funciones definidas para este rol.";
        lista.appendChild(vacio);
    }
    responsabilidadesCargo.appendChild(lista);
}

const STORAGE_HORARIO_RESPONSABILIDADES_KEY = STORAGE_HORARIO_FUNCIONES_ROL_KEY;

function leerHorariosResponsabilidades() {
    try {
        const datos = JSON.parse(localStorage.getItem(STORAGE_HORARIO_RESPONSABILIDADES_KEY) || "{}");
        return datos && typeof datos === "object" && !Array.isArray(datos) ? datos : {};
    } catch (error) {
        console.error("No se pudieron cargar los horarios de las funciones", error);
        return {};
    }
}

function obtenerHorarioResponsabilidad(cargo, rol, texto) {
    return leerHorariosResponsabilidades()[claveFuncionRol(cargo, rol, texto)] || {};
}

function guardarHorarioResponsabilidad(cargo, rol, texto, datos) {
    const todos = leerHorariosResponsabilidades();
    const clave = claveFuncionRol(cargo, rol, texto);
    if (datos && (datos.inicio || datos.fin)) todos[clave] = datos;
    else delete todos[clave];
    localStorage.setItem(STORAGE_HORARIO_RESPONSABILIDADES_KEY, JSON.stringify(todos));
}

function textoHorarioResponsabilidad(datos) {
    if (!datos?.inicio && !datos?.fin) return "";
    return ` (${datos.inicio || "--:--"} - ${datos.fin || "--:--"})`;
}

function renderizarGestionResponsabilidades() {
    const selector = document.getElementById("cargoResponsabilidades");
    const selectorRol = document.getElementById("rolResponsabilidades");
    const contenedor = document.getElementById("listaResponsabilidadesGestion");
    const botones = document.getElementById("botonesProfesionResponsabilidades");
    if (!selector || !selectorRol) return;
    const cargo = selector.value;
    botones?.querySelectorAll("button").forEach((boton) => {
        const activo = boton.dataset.cargo === cargo;
        boton.classList.toggle("active", activo);
        boton.setAttribute("aria-pressed", String(activo));
    });
    if (!contenedor) return;
    contenedor.innerHTML = "";
    const rol = selectorRol.value;
    const todas = obtenerResponsabilidadesCargo(cargo, rol);
    if (!todas.length) {
        const vacio = document.createElement("li");
        vacio.className = "responsabilidad-vacia";
        vacio.textContent = "Sin funciones para este rol.";
        contenedor.appendChild(vacio);
    }
    todas.forEach((texto) => {
        const item = document.createElement("li");
        const label = document.createElement("label");
        const check = document.createElement("input");
        check.type = "checkbox";
        check.value = texto;
        const apagada = responsabilidadDeshabilitada(cargo, rol, texto);
        label.append(check, ` ${texto}${apagada ? " (deshabilitada)" : ""}`);
        item.classList.toggle("responsabilidad-deshabilitada", apagada);
        item.appendChild(label);
        contenedor.appendChild(item);
    });
}

function refrescarResponsabilidades() {
    renderizarResponsabilidadesEditables();
    renderizarGestionResponsabilidades();
    const cargo = document.getElementById("cargoResponsabilidades")?.value;
    mostrarResponsabilidadesCargo(cargoEmpleadoModal?.value || cargo || "Otros");
}

function actualizarSelectorRolesResponsabilidades(seleccionarPrimero = false) {
    const selectorCargo = document.getElementById("cargoResponsabilidades");
    const selectorRol = document.getElementById("rolResponsabilidades");
    if (!selectorCargo || !selectorRol) return;
    const seleccionado = seleccionarPrimero ? "" : selectorRol.value;
    const roles = obtenerRolesDeProfesion(selectorCargo.value);
    selectorRol.replaceChildren();
    roles.forEach((codigo) => {
        const opcion = document.createElement("option");
        opcion.value = codigo;
        opcion.textContent = codigo;
        selectorRol.appendChild(opcion);
    });
    if (roles.includes(seleccionado)) selectorRol.value = seleccionado;
}

function iniciarGestionResponsabilidades() {
    const selector = document.getElementById("cargoResponsabilidades");
    const selectorRol = document.getElementById("rolResponsabilidades");
    const botones = document.getElementById("botonesProfesionResponsabilidades");
    if (!selector || !selectorRol || !botones) return;
    [...selector.options].forEach((opcion) => {
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "boton boton-secundario boton-actividad";
        boton.dataset.cargo = opcion.value;
        boton.textContent = opcion.textContent;
        boton.addEventListener("click", () => {
            selector.value = opcion.value;
            selector.dispatchEvent(new Event("change"));
        });
        botones.appendChild(boton);
    });
    actualizarSelectorRolesResponsabilidades(true);
    selector.addEventListener("change", () => {
        actualizarSelectorRolesResponsabilidades(true);
        refrescarResponsabilidades();
    });
    selectorRol.addEventListener("change", refrescarResponsabilidades);
    document.querySelectorAll(".subpestana-resp").forEach((pestana) => {
        pestana.addEventListener("click", () => {
            document.querySelectorAll(".subpestana-resp").forEach((p) => p.classList.toggle("active", p === pestana));
            document.getElementById("subresp-listado").hidden = pestana.dataset.subresp !== "listado";
            document.getElementById("subresp-gestionar").hidden = pestana.dataset.subresp !== "gestionar";
            refrescarResponsabilidades();
        });
    });
    const seleccionadas = () => [...document.querySelectorAll("#listaResponsabilidadesGestion input:checked")].map((c) => c.value);
    document.getElementById("deshabilitarSeleccionadas")?.addEventListener("click", () => {
        const cargo = selector.value;
        const rol = selectorRol.value;
        const marcadas = seleccionadas();
        if (!marcadas.length) return alert("Marca al menos una función.");
        marcadas.forEach((texto) => establecerResponsabilidadDeshabilitada(cargo, rol, texto, !responsabilidadDeshabilitada(cargo, rol, texto)));
        refrescarResponsabilidades();
    });
    document.getElementById("eliminarSeleccionadas")?.addEventListener("click", () => {
        const cargo = selector.value;
        const rol = selectorRol.value;
        const marcadas = seleccionadas();
        if (!marcadas.length) return alert("Marca al menos una función.");
        if (!confirm(`¿Eliminar ${marcadas.length} función(es) de ${cargo} · ${rol}?`)) return;
        marcadas.forEach((texto) => {
            guardarHorarioResponsabilidad(cargo, rol, texto, null);
            establecerResponsabilidadDeshabilitada(cargo, rol, texto, false);
        });
        guardarResponsabilidadesCargo(cargo, rol, obtenerResponsabilidadesCargo(cargo, rol).filter((texto) => !marcadas.includes(texto)));
        refrescarResponsabilidades();
    });
}

function renderizarResponsabilidadesEditables() {
    const selector = document.getElementById("cargoResponsabilidades");
    const selectorRol = document.getElementById("rolResponsabilidades");
    const contenedor = document.getElementById("listaResponsabilidadesEditable");
    if (!selector || !selectorRol || !contenedor) return;
    const cargo = selector.value;
    const rol = selectorRol.value;
    const responsabilidades = obtenerResponsabilidadesCargo(cargo, rol);
    contenedor.innerHTML = "";
    if (!responsabilidades.length) {
        const vacio = document.createElement("li");
        vacio.className = "responsabilidad-vacia";
        vacio.textContent = rol ? "Sin funciones. Añade la primera." : "No hay roles configurados para esta profesión.";
        contenedor.appendChild(vacio);
    }
    responsabilidades.forEach((texto) => {
        const item = document.createElement("li");
        const span = document.createElement("span");
        const apagada = responsabilidadDeshabilitada(cargo, rol, texto);
        span.textContent = apagada ? `${texto} (deshabilitada)` : texto;
        item.classList.toggle("responsabilidad-deshabilitada", apagada);
        const corregir = document.createElement("button");
        corregir.type = "button";
        corregir.className = "boton boton-secundario";
        corregir.textContent = "Corregir";
        corregir.setAttribute("aria-label", `Corregir función: ${texto}`);
        corregir.addEventListener("click", () => {
            const entrada = document.getElementById("nuevaResponsabilidad");
            const inicio = document.getElementById("nuevaResponsabilidadInicio");
            const fin = document.getElementById("nuevaResponsabilidadFin");
            if (!entrada || !inicio || !fin) return;
            const horario = obtenerHorarioResponsabilidad(cargo, rol, texto);
            funcionResponsabilidadEnEdicion = { cargo, rol, texto };
            entrada.value = texto;
            inicio.value = horario.inicio || "";
            fin.value = horario.fin || "";
            formularioResponsabilidadBoton().textContent = "Guardar cambios";
            document.getElementById("cancelarEdicionResponsabilidad").hidden = false;
            entrada.focus();
        });
        const eliminar = document.createElement("button");
        eliminar.type = "button";
        eliminar.className = "boton boton-peligro";
        eliminar.textContent = "Eliminar";
        eliminar.setAttribute("aria-label", `Eliminar función: ${texto}`);
        const horario = obtenerHorarioResponsabilidad(cargo, rol, texto);
        const horas = document.createElement("div");
        horas.className = "horas-responsabilidad";
        [["inicio", "Inicio"], ["fin", "Fin"]].forEach(([clave, etiqueta]) => {
            const label = document.createElement("label");
            label.textContent = etiqueta;
            const entrada = document.createElement("input");
            entrada.type = "time";
            entrada.value = horario[clave] || "";
            entrada.setAttribute("aria-label", `Hora de ${etiqueta.toLowerCase()} sugerida: ${texto}`);
            entrada.addEventListener("change", () => {
                guardarHorarioResponsabilidad(cargo, rol, texto, { ...obtenerHorarioResponsabilidad(cargo, rol, texto), [clave]: entrada.value });
                mostrarResponsabilidadesCargo(cargoEmpleadoModal?.value || cargo);
            });
            label.appendChild(entrada);
            horas.appendChild(label);
        });
        eliminar.addEventListener("click", () => {
            if (funcionResponsabilidadEnEdicion?.cargo === cargo && funcionResponsabilidadEnEdicion.rol === rol &&
                funcionResponsabilidadEnEdicion.texto === texto) cancelarEdicionFuncionResponsabilidad();
            eliminarFuncionProfesional(cargo, rol, texto);
            refrescarResponsabilidades();
            mostrarResponsabilidadesCargo(cargoEmpleadoModal?.value || cargo);
        });
        const acciones = document.createElement("div");
        acciones.className = "acciones-responsabilidad";
        const alternar = document.createElement("button");
        alternar.type = "button";
        alternar.className = "boton boton-secundario";
        alternar.textContent = apagada ? "Habilitar" : "Deshabilitar";
        alternar.setAttribute("aria-label", `${apagada ? "Habilitar" : "Deshabilitar"} función: ${texto}`);
        alternar.addEventListener("click", () => {
            alternarEstadoResponsabilidad(cargo, rol, texto);
            refrescarResponsabilidades();
            mostrarResponsabilidadesCargo(cargoEmpleadoModal?.value || cargo);
        });
        acciones.append(corregir, eliminar);
        acciones.prepend(alternar);
        item.append(span, horas, acciones);
        contenedor.appendChild(item);
    });
}

let funcionResponsabilidadEnEdicion = null;

function formularioResponsabilidadBoton() {
    return document.querySelector("#formResponsabilidad button[type='submit']");
}

function cancelarEdicionFuncionResponsabilidad() {
    funcionResponsabilidadEnEdicion = null;
    ["nuevaResponsabilidad", "nuevaResponsabilidadInicio", "nuevaResponsabilidadFin"].forEach((id) => {
        const campo = document.getElementById(id);
        if (campo) campo.value = "";
    });
    const boton = formularioResponsabilidadBoton();
    if (boton) boton.textContent = "Registrar";
    const cancelar = document.getElementById("cancelarEdicionResponsabilidad");
    if (cancelar) cancelar.hidden = true;
}

function iniciarPestanaResponsabilidades() {
    const selector = document.getElementById("cargoResponsabilidades");
    const selectorRol = document.getElementById("rolResponsabilidades");
    const formulario = document.getElementById("formResponsabilidad");
    const entrada = document.getElementById("nuevaResponsabilidad");
    if (!selector || !selectorRol || !formulario || !entrada) return;
    selector.addEventListener("change", cancelarEdicionFuncionResponsabilidad);
    selectorRol.addEventListener("change", cancelarEdicionFuncionResponsabilidad);
    document.getElementById("cancelarEdicionResponsabilidad")?.addEventListener("click", cancelarEdicionFuncionResponsabilidad);
    formulario.addEventListener("submit", (evento) => {
        evento.preventDefault();
        const texto = entrada.value.trim();
        if (!texto) return;
        if (!selectorRol.value) return alert("Selecciona o configura un rol para esta profesión.");
        const inicio = document.getElementById("nuevaResponsabilidadInicio");
        const fin = document.getElementById("nuevaResponsabilidadFin");
        if (inicio?.value && fin?.value && fin.value <= inicio.value && !confirm("La hora de fin es anterior o igual al inicio. ¿Registrar de todos modos?")) return;
        if (funcionResponsabilidadEnEdicion) {
            const { cargo, rol, texto: textoAnterior } = funcionResponsabilidadEnEdicion;
            if (!corregirFuncionProfesional(cargo, rol, textoAnterior, texto)) {
                alert("Ya existe esa función para este rol.");
                return;
            }
            guardarHorarioResponsabilidad(cargo, rol, texto, { inicio: inicio?.value || "", fin: fin?.value || "" });
            cancelarEdicionFuncionResponsabilidad();
            refrescarResponsabilidades();
            return;
        }
        const actuales = obtenerResponsabilidadesCargo(selector.value, selectorRol.value);
        if (actuales.some((item) => item.toLocaleLowerCase("es-ES") === texto.toLocaleLowerCase("es-ES"))) {
            alert("Esa función ya existe para este rol.");
            return;
        }
        actuales.push(texto);
        guardarResponsabilidadesCargo(selector.value, selectorRol.value, actuales);
        guardarHorarioResponsabilidad(selector.value, selectorRol.value, texto, { inicio: inicio?.value || "", fin: fin?.value || "" });
        cancelarEdicionFuncionResponsabilidad();
        refrescarResponsabilidades();
    });
}
document.getElementById("quitarResponsabilidades")?.addEventListener("click", () => {
    const cargo = document.getElementById("cargoResponsabilidades")?.value;
    const rol = document.getElementById("rolResponsabilidades")?.value;
    if (!cargo || !rol) return;
    const actuales = obtenerResponsabilidadesCargo(cargo, rol);
    if (!actuales.length) return;
    if (!confirm(`¿Quitar las ${actuales.length} funciones de ${cargo} · ${rol}?`)) return;
    actuales.forEach((texto) => {
        guardarHorarioResponsabilidad(cargo, rol, texto, null);
        establecerResponsabilidadDeshabilitada(cargo, rol, texto, false);
    });
    guardarResponsabilidadesCargo(cargo, rol, []);
    refrescarResponsabilidades();
});
iniciarPestanaResponsabilidades();
iniciarGestionResponsabilidades();

function mostrarEmpleados() {
    renderizarDiasPorRol();
    if (!listaEmpleados) return;

    listaEmpleados.innerHTML = "";
    renderizarPanelProfesiones();
    const textoBusqueda = buscadorEmpleados?.value.trim().toLocaleLowerCase("es-ES") || "";
    const empleadosFiltrados = empleados.filter((nombre) => {
        const unidad = reglasPorEmpleado[nombre]?.rotacionUnidades || "";
        if (cargoFiltroActual && cargoDeEmpleado(nombre) !== cargoFiltroActual) return false;
        return `${nombre} ${unidad}`.toLocaleLowerCase("es-ES").includes(textoBusqueda);
    });

    empleadosFiltrados.sort((nombreA, nombreB) => compararEmpleados(nombreA, nombreB, ordenEmpleadosActual));

    empleadosFiltrados.forEach((nombre) => {
        const regla = reglasPorEmpleado[nombre] || {};
        const item = document.createElement("div");
        item.className = "empleado-item" + (empleadoActivo.nombre === nombre ? " activo" : "");
        item.dataset.cargo = cargoDeEmpleado(nombre);
        const colorUnidad = obtenerColorUnidad(obtenerUnidadAsignada(regla, ""), regla.colorUnidad);
        item.style.setProperty("--color-unidad", colorUnidad);
        const ficha = document.createElement("button");
        ficha.type = "button";
        ficha.className = "empleado-ficha";
        ficha.innerHTML = `<strong>${nombre}</strong><small><span class="indicador-color-unidad" style="background-color: ${colorUnidad}"></span>${regla.rotacionUnidades || "Sin unidad"}</small><small class="cargo-empleado-lista">${cargoDeEmpleado(nombre)}</small>`;
        ficha.addEventListener("click", () => abrirModalEmpleado(nombre));

        const botonEliminar = document.createElement("button");
        botonEliminar.type = "button";
        botonEliminar.className = "boton-eliminar-empleado";
        botonEliminar.textContent = "×";
        botonEliminar.title = `Eliminar a ${nombre}`;
        botonEliminar.setAttribute("aria-label", `Eliminar a ${nombre}`);
        botonEliminar.addEventListener("click", (event) => {
            event.stopPropagation();
            eliminarEmpleadoDesdeLista(nombre);
        });

        const control = document.createElement("label");
        control.className = "interruptor-rotacion";
        control.title = "Incluir en la generación de turnos";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = regla.participaRotacion !== false;
        checkbox.setAttribute("aria-label", `Incluir a ${nombre} en la rotación`);
        checkbox.addEventListener("click", (event) => event.stopPropagation());
        checkbox.addEventListener("change", () => {
            reglasPorEmpleado[nombre] = {
                ...reglasPorEmpleado[nombre],
                participaRotacion: checkbox.checked
            };
            guardarReglas();
            item.classList.toggle("excluido", !checkbox.checked);
            actualizarCuadroTrasCambioPersonal();
        });
        const indicador = document.createElement("span");
        indicador.className = "interruptor-pista";
        control.appendChild(checkbox);
        control.appendChild(indicador);
        item.appendChild(ficha);

        const unidadesEmpleado = obtenerUnidadesIndividuales(regla.rotacionUnidades);
        if (unidadesEmpleado.length > 1) {
            item.classList.add("multiunidad");
            const unidadVigente = obtenerUnidadAsignada(regla);
            const botonUnidad = document.createElement("button");
            botonUnidad.type = "button";
            botonUnidad.className = "boton-unidad-activa";
            botonUnidad.textContent = unidadesSonIguales(unidadVigente, regla.rotacionUnidades) ? "Unidad: todas" : `Unidad: ${unidadVigente}`;
            botonUnidad.title = "Cambiar la unidad en la que se asignan turnos";
            botonUnidad.addEventListener("click", (event) => {
                event.stopPropagation();
                const posicion = unidadesEmpleado.findIndex((unidad) => unidadesSonIguales(unidad, regla.unidadActiva));
                reglasPorEmpleado[nombre] = { ...regla, unidadActiva: unidadesEmpleado[(posicion + 1) % unidadesEmpleado.length] };
                guardarReglas();
                mostrarEmpleados();
            });
            item.appendChild(botonUnidad);
        }
        item.appendChild(control);
        item.appendChild(botonEliminar);
        item.classList.toggle("excluido", !checkbox.checked);
        listaEmpleados.appendChild(item);
    });

    if (!empleadosFiltrados.length) {
        const vacio = document.createElement("p");
        vacio.className = "lista-vacia";
        vacio.textContent = empleados.length ? "No se encontraron empleados." : "Todavía no hay empleados añadidos.";
        listaEmpleados.appendChild(vacio);
    }
    actualizarBotonTodosEmpleados();
    actualizarSelectorUnidades();
}

function compararEmpleados(nombreA, nombreB, criterio) {
    const reglaA = reglasPorEmpleado[nombreA] || {};
    const reglaB = reglasPorEmpleado[nombreB] || {};

    if (criterio === "unidad") {
        const unidadA = reglaA.rotacionUnidades || "Sin unidad";
        const unidadB = reglaB.rotacionUnidades || "Sin unidad";
        const numeroA = extraerNumeroUnidad(unidadA);
        const numeroB = extraerNumeroUnidad(unidadB);
        let diferenciaUnidad = 0;
        if (numeroA !== null && numeroB !== null) diferenciaUnidad = numeroA - numeroB;
        else if (numeroA !== null) diferenciaUnidad = -1;
        else if (numeroB !== null) diferenciaUnidad = 1;
        else diferenciaUnidad = unidadA.localeCompare(unidadB, "es", { sensitivity: "base" });
        if (diferenciaUnidad !== 0) return diferenciaUnidad;
    }

    if (criterio === "sexo") {
        const sexoA = reglaA.sexo || "Sin indicar";
        const sexoB = reglaB.sexo || "Sin indicar";
        const diferenciaSexo = sexoA.localeCompare(sexoB, "es", { sensitivity: "base" });
        if (diferenciaSexo !== 0) return diferenciaSexo;
    }

    if (criterio === "profesion") {
        const profesionA = reglaA.cargo || "Otros";
        const profesionB = reglaB.cargo || "Otros";
        const diferenciaProfesion = profesionA.localeCompare(profesionB, "es", { sensitivity: "base" });
        if (diferenciaProfesion !== 0) return diferenciaProfesion;
    }

    return nombreA.localeCompare(nombreB, "es", { sensitivity: "base" });
}

function actualizarBotonTodosEmpleados() {
    if (!botonTodosEmpleados) return;

    const empleadosObjetivo = obtenerEmpleadosDeProfesion(cargoFiltroActual);
    const todosActivos = empleadosObjetivo.length > 0 && empleadosObjetivo.every((nombre) => {
        return reglasPorEmpleado[nombre]?.participaRotacion !== false;
    });
    const alcance = cargoFiltroActual ? ` ${cargoFiltroActual}` : "";
    botonTodosEmpleados.textContent = `${todosActivos ? "Desactivar" : "Activar"} todos${alcance}`;
    botonTodosEmpleados.setAttribute("aria-label", todosActivos
        ? `Desactivar todos${alcance} de la rotación`
        : `Activar todos${alcance} para la rotación`);
}

function alternarTodosLosEmpleados() {
    const empleadosObjetivo = obtenerEmpleadosDeProfesion(cargoFiltroActual);
    if (!empleadosObjetivo.length) return;

    const todosActivos = empleadosObjetivo.every((nombre) => {
        return reglasPorEmpleado[nombre]?.participaRotacion !== false;
    });
    const nuevoEstado = !todosActivos;

    empleadosObjetivo.forEach((nombre) => {
        reglasPorEmpleado[nombre] = {
            ...reglasPorEmpleado[nombre],
            participaRotacion: nuevoEstado
        };
    });

    guardarReglas();
    mostrarEmpleados();
    actualizarCuadroTrasCambioPersonal();
}

function eliminarEmpleadoDesdeLista(nombre) {
    const confirmado = window.confirm(`¿Quieres eliminar a ${nombre} de la aplicación?`);
    if (!confirmado) return;

    empleados = empleados.filter((empleado) => empleado !== nombre);
    diasPorRol = diasPorRol.filter((regla) => regla.empleado !== nombre);
    guardarDiasPorRol();
    delete reglasPorEmpleado[nombre];
    Object.keys(cambiosTurnosManuales).forEach((clave) => {
        if (clave.startsWith(`${nombre}::`)) delete cambiosTurnosManuales[clave];
    });
    Object.keys(horariosManualesTurnos).forEach((clave) => {
        if (clave.startsWith(`${nombre}::`)) delete horariosManualesTurnos[clave];
    });
    Object.keys(detallesCambiosManuales).forEach((clave) => {
        if (clave.startsWith(`${nombre}::`)) delete detallesCambiosManuales[clave];
    });

    guardarEmpleados();
    guardarReglas();
    guardarCambiosManuales();
    guardarHorariosManuales();
    guardarDetallesCambiosManuales();
    if (empleadoActivo.nombre === nombre) {
        empleadoActivo.nombre = null;
        cerrarModal();
    }
    mostrarEmpleados();
    actualizarCuadroTrasCambioPersonal();
}

function renderizarReglasEmpleadoModal(nombre) {
    if (!contenedorReglasEmpleado) return;
    const regla = reglasPorEmpleado[nombre] || {
        turnoPreferido: "M1",
        turnosPreferidos: ["M1"],
        diasLibre: [],
        maxTurnos: 5,
        descanso: true,
        rotacionLibres: true
    };

    contenedorReglasEmpleado.innerHTML = "";
    const bloque = document.createElement("div");
    bloque.className = "regla-empleado";

    const grupo = document.createElement("div");
    grupo.className = "grupo-reglas";

    const colorUnidad = document.createElement("div");
    colorUnidad.className = "campo color-unidad-reglas";
    colorUnidad.innerHTML = `
        <label for="modalColorUnidad">Color de la unidad</label>
        <div class="selector-color-unidad">
            <input type="color" id="modalColorUnidad" value="${obtenerColorUnidad(regla.rotacionUnidades, regla.colorUnidad)}">
            <span>Identifica visualmente esta unidad en empleados y cuadrante.</span>
        </div>
    `;
    grupo.appendChild(colorUnidad);

    const unidadReglas = document.createElement("div");
    unidadReglas.className = "campo campo-full unidad-reglas";
    unidadReglas.innerHTML = `
        <label for="modalUnidadTrabajo">Unidad de trabajo</label>
        <div class="unidad-trabajo-visual">
            <span class="indicador-color-unidad grande" style="background-color: ${obtenerColorUnidad(regla.rotacionUnidades, regla.colorUnidad)}"></span>
            <input type="text" id="modalUnidadTrabajo" value="${regla.rotacionUnidades || ""}" placeholder="Escribe la unidad de trabajo">
        </div>
    `;
    grupo.appendChild(unidadReglas);
    const unidadTrabajoInput = unidadReglas.querySelector("#modalUnidadTrabajo");
    const indicadorUnidadTrabajo = unidadReglas.querySelector(".indicador-color-unidad");
    unidadTrabajoInput?.addEventListener("input", () => {
        indicadorUnidadTrabajo.style.backgroundColor = obtenerColorUnidad(unidadTrabajoInput.value, regla.colorUnidad);
    });

    const selectorTurnos = document.createElement("details");
    selectorTurnos.className = "selector-turnos-reglas";
    selectorTurnos.open = true;

    const turnosLabel = document.createElement("summary");
    turnosLabel.textContent = "Seleccionador de roles del empleado";
    selectorTurnos.appendChild(turnosLabel);

    const botonLimpiarSelecciones = document.createElement("button");
    botonLimpiarSelecciones.type = "button";
    botonLimpiarSelecciones.className = "boton boton-secundario boton-limpiar-selecciones";
    botonLimpiarSelecciones.textContent = "Limpiar selecciones";
    botonLimpiarSelecciones.title = "Quitar las selecciones de roles, horarios y unidades";
    botonLimpiarSelecciones.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        selectorTurnos.querySelectorAll("input[data-tipo-turno='preferido']").forEach((input) => {
            input.checked = false;
        });
        horariosColumna.querySelectorAll(".horario-trabajo-opcion").forEach((opcion) => opcion.classList.remove("activo"));
        listaUnidades?.querySelectorAll(".unidad-trabajo-opcion").forEach((opcion) => {
            opcion.classList.remove("activa");
            opcion.setAttribute("aria-pressed", "false");
        });
        unidadTrabajoInput.value = "";
        unidadTrabajoInput.dispatchEvent(new Event("input"));
    });
    selectorTurnos.appendChild(botonLimpiarSelecciones);

    const selectorCuerpo = document.createElement("div");
    selectorCuerpo.className = "selector-roles-cuerpo";
    const unidadesColumna = document.createElement("aside");
    unidadesColumna.className = "unidades-trabajo-columna";
    const tituloUnidades = document.createElement("h4");
    tituloUnidades.textContent = "Unidades de trabajo";
    unidadesColumna.appendChild(tituloUnidades);
    const listaUnidades = document.createElement("div");
    listaUnidades.className = "lista-unidades-trabajo";
    unidadesColumna.appendChild(listaUnidades);
    const rolesColumna = document.createElement("div");
    rolesColumna.className = "roles-empleado-columna";
    const tituloRoles = document.createElement("h4");
    tituloRoles.className = "titulo-roles-empleado";
    tituloRoles.textContent = "Roles del empleado";
    rolesColumna.appendChild(tituloRoles);
    const horariosColumna = document.createElement("aside");
    horariosColumna.className = "horarios-trabajo-columna";
    const tituloHorarios = document.createElement("h4");
    tituloHorarios.textContent = "Horarios por turno";
    horariosColumna.appendChild(tituloHorarios);
    const listasHorarios = new Map();
    const crearListaHorarios = (grupo, titulo) => {
        const bloqueHorarios = document.createElement("div");
        bloqueHorarios.className = "subgrupo-horarios-trabajo";
        const encabezado = document.createElement("h5");
        encabezado.textContent = titulo;
        const lista = document.createElement("div");
        lista.className = "lista-horarios-trabajo";
        bloqueHorarios.append(encabezado, lista);
        horariosColumna.appendChild(bloqueHorarios);
        listasHorarios.set(grupo, lista);
    };
    crearListaHorarios("mañanas", "Mañana");
    crearListaHorarios("tardes", "Tarde");
    crearListaHorarios("otros", "Otros");
    selectorCuerpo.append(rolesColumna, horariosColumna, unidadesColumna);
    selectorTurnos.appendChild(selectorCuerpo);

    const unidadesTrabajo = obtenerUnidadesTrabajoDisponibles(regla.rotacionUnidades);
    const unidadesSeleccionadas = new Set(
        String(regla.rotacionUnidades || "")
            .split(/[,;]+/)
            .map((unidad) => unidad.trim())
            .filter(Boolean)
    );
    unidadesTrabajo.forEach((unidad) => {
        const botonUnidad = document.createElement("button");
        botonUnidad.type = "button";
        botonUnidad.className = "unidad-trabajo-opcion";
        botonUnidad.textContent = unidad;
        if (!UNIDADES_BASE.some((item) => unidadesSonIguales(item, unidad))) {
            botonUnidad.classList.add("item-personalizado");
            botonUnidad.title = "Pulsa para seleccionar. Usa el botón de eliminar para quitar esta unidad.";
            const eliminarUnidad = document.createElement("span");
            eliminarUnidad.className = "eliminar-item-columna";
            eliminarUnidad.textContent = "×";
            eliminarUnidad.title = `Eliminar ${unidad}`;
            eliminarUnidad.setAttribute("aria-label", `Eliminar ${unidad}`);
            eliminarUnidad.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                eliminarUnidadTrabajo(unidad, nombre);
            });
            botonUnidad.appendChild(eliminarUnidad);
        }
        botonUnidad.classList.toggle("activa", Array.from(unidadesSeleccionadas).some((seleccionada) => unidadesSonIguales(unidad, seleccionada)));
        botonUnidad.setAttribute("aria-pressed", String(botonUnidad.classList.contains("activa")));
        botonUnidad.addEventListener("click", () => {
            const seleccionada = Array.from(unidadesSeleccionadas).find((item) => unidadesSonIguales(item, unidad));
            if (seleccionada) {
                unidadesSeleccionadas.delete(seleccionada);
                botonUnidad.classList.remove("activa");
            } else {
                unidadesSeleccionadas.add(unidad);
                botonUnidad.classList.add("activa");
            }
            botonUnidad.setAttribute("aria-pressed", String(botonUnidad.classList.contains("activa")));
            unidadTrabajoInput.value = Array.from(unidadesSeleccionadas).join(", ");
            unidadTrabajoInput.dispatchEvent(new Event("input"));
        });
        listaUnidades.appendChild(botonUnidad);
    });

    const turnosSeleccionados = obtenerTurnosPreferidos(regla);

    const turnosCatalogo = obtenerCatalogoTurnosEmpleado(regla);
    const turnosManana = turnosCatalogo
        .filter((turno) => /^(M|CD|RF)/.test(turno.codigo) || turno.codigo.toUpperCase() === "ENF.M")
        .sort((a, b) => ordenarCodigosTurno(a.codigo, b.codigo));
    const turnosTarde = turnosCatalogo
        .filter((turno) => /^T/.test(turno.codigo) || turno.codigo.toUpperCase() === "ENF-T")
        .sort((a, b) => ordenarCodigosTurno(a.codigo, b.codigo));
    const turnosOtros = turnosCatalogo
        .filter((turno) => !turnosManana.includes(turno) && !turnosTarde.includes(turno))
        .sort((a, b) => ordenarCodigosTurno(a.codigo, b.codigo));

    const actualizarHorarioActivo = (grupo, horario, activo = true) => {
        const listaHorarios = listasHorarios.get(grupo);
        listaHorarios?.querySelectorAll(".horario-trabajo-opcion").forEach((opcion) => {
            opcion.classList.toggle("activo", activo && opcion.dataset.horario === horario);
        });
    };

    const agregarHorariosGrupo = (grupo, turnos) => {
        const horariosUnicos = Array.from(turnos.reduce((horarios, turno) => {
            const horario = turno.horario || "Sin horario";
            if (!horarios.has(horario)) horarios.set(horario, []);
            horarios.get(horario).push(turno);
            return horarios;
        }, new Map()).entries());
        const listaHorarios = listasHorarios.get(grupo);

        horariosUnicos.forEach(([horario, turnosHorario]) => {
            const botonHorario = document.createElement("button");
            botonHorario.type = "button";
            botonHorario.className = "horario-trabajo-opcion";
            botonHorario.dataset.horario = horario;
            botonHorario.textContent = horario;
            botonHorario.title = "Seleccionar este horario de trabajo";
            botonHorario.setAttribute("aria-label", `Seleccionar horario ${horario}`);
            const rolesPersonalizadosHorario = turnosHorario.filter((turno) => esRolEliminable(turno.codigo));
            if (rolesPersonalizadosHorario.length) {
                botonHorario.classList.add("item-personalizado");
                const eliminarHorario = document.createElement("span");
                eliminarHorario.className = "eliminar-item-columna";
                eliminarHorario.textContent = "×";
                eliminarHorario.title = `Eliminar horario ${horario}`;
                eliminarHorario.setAttribute("aria-label", `Eliminar horario ${horario}`);
                eliminarHorario.addEventListener("click", (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    eliminarHorarioTrabajo(horario, nombre);
                });
                botonHorario.appendChild(eliminarHorario);
            }
            botonHorario.addEventListener("click", () => {
                actualizarHorarioActivo(grupo, horario);
            });
            listaHorarios.appendChild(botonHorario);
        });
    };

    agregarHorariosGrupo("mañanas", turnosManana);
    agregarHorariosGrupo("tardes", turnosTarde);
    agregarHorariosGrupo("otros", turnosOtros);

    agregarGrupoTurnos(rolesColumna, "Turnos de mañana", "mañanas", turnosManana, turnosSeleccionados);
    agregarGrupoTurnos(rolesColumna, "Turnos de tarde", "tardes", turnosTarde, turnosSeleccionados);
    agregarGrupoTurnos(rolesColumna, "Otros turnos", "otros", turnosOtros, turnosSeleccionados);
    turnosSeleccionados.forEach((codigo) => {
        const turnoInicial = turnosCatalogo.find((turno) => turno.codigo === codigo);
        if (turnoInicial) actualizarHorarioActivo(clasificarTurno(turnoInicial.codigo), turnoInicial.horario);
    });

    function crearOpcionTurno(turno, grupo) {
        const label = document.createElement("label");
        label.className = "check-inline turno-catalogo";
        const input = document.createElement("input");
        input.type = "checkbox";
        input.value = turno.codigo;
        input.dataset.turnoCodigo = turno.codigo;
        input.dataset.tipoTurno = "preferido";
        input.checked = turnosSeleccionados.includes(turno.codigo);
        const cargoModal = cargoEmpleadoModal?.value || reglasPorEmpleado[nombre]?.cargo;
        if (!turnoCompatibleConProfesion({ ...reglasPorEmpleado[nombre], cargo: cargoModal }, turno.codigo)) {
            input.checked = false;
            input.disabled = true;
            label.classList.add("turno-no-profesion");
            label.title = `No corresponde a la profesión (${cargoModal || "Otros"})`;
        }
        input.addEventListener("change", () => {
            if (input.checked) actualizarHorarioActivo(grupo, turno.horario);
            else if (!selectorTurnos.querySelector(`input[data-tipo-turno='preferido'][data-grupo-turno='${grupo}']:checked`)) {
                actualizarHorarioActivo(grupo, turno.horario, false);
            }
        });
        label.appendChild(input);
        const detalle = document.createElement("span");
        detalle.innerHTML = `<strong>${turno.codigo}</strong><small>${turno.nombre} · ${turno.horario}</small><small>${turno.descripcion}</small>`;
        if (esRolEliminable(turno.codigo)) {
            const eliminarRol = document.createElement("button");
            eliminarRol.type = "button";
            eliminarRol.className = "eliminar-rol-columna";
            eliminarRol.textContent = "×";
            eliminarRol.title = `Eliminar rol ${turno.codigo}`;
            eliminarRol.setAttribute("aria-label", `Eliminar rol ${turno.codigo}`);
            eliminarRol.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                eliminarRolPersonalizado(turno.codigo, nombre);
            });
            detalle.appendChild(eliminarRol);
        }
        label.appendChild(detalle);
        return label;
    }

    function agregarGrupoTurnos(contenedor, titulo, grupo, turnos, seleccionados) {
        if (!turnos.length) return;
        const grupoTurnos = document.createElement("div");
        grupoTurnos.className = "subgrupo-turnos-preferidos";
        const encabezado = document.createElement("h5");
        encabezado.textContent = titulo;
        grupoTurnos.appendChild(encabezado);
        const opciones = document.createElement("div");
        opciones.className = "grupo-reglas catalogo-turnos";
        turnos.forEach((turno) => {
            const opcion = crearOpcionTurno(turno, grupo);
            opcion.querySelector("input").dataset.grupoTurno = grupo;
            opciones.appendChild(opcion);
        });
        grupoTurnos.appendChild(opciones);
        contenedor.appendChild(grupoTurnos);
    }

    const nuevaRegla = document.createElement("details");
    nuevaRegla.className = "nueva-regla-turno";
    nuevaRegla.innerHTML = `
        <summary>Crear nuevo rol de turno</summary>
        <div class="nueva-regla-contenido">
            <div class="form-grid">
                <div class="campo"><label for="nuevoCodigoTurno">Código</label><input type="text" id="nuevoCodigoTurno" list="codigosTurnoGuardados" placeholder="Ejemplo: X1"><datalist id="codigosTurnoGuardados"></datalist></div>
                <div class="campo"><label for="nuevoNombreTurno">Nombre</label><input type="text" id="nuevoNombreTurno" placeholder="Nombre del turno"></div>
                <div class="campo"><label for="nuevoHorarioTurno">Horario</label><input type="text" id="nuevoHorarioTurno" placeholder="07:45 - 14:45"></div>
                <div class="campo campo-full"><label for="nuevaDescripcionTurno">Descripción</label><input type="text" id="nuevaDescripcionTurno" placeholder="Aplicación de este turno"></div>
            </div>
            <small class="ayuda-regla-turno">Completa los datos y pulsa Guardar rol para incorporarlo al seleccionador.</small>
            <div class="crear-unidad-desde-rol">
                <input id="nuevaUnidadDesdeRol" type="text" placeholder="Nombre de la unidad">
                <button id="crearUnidadDesdeRol" class="boton boton-secundario boton-crear-unidad-rol" type="button">Crear unidad de trabajo</button>
            </div>
        </div>
    `;
    const codigosGuardados = obtenerCodigosTurnoGuardados();
    const listaCodigos = nuevaRegla.querySelector("#codigosTurnoGuardados");
    codigosGuardados.forEach((codigo) => {
        const opcion = document.createElement("option");
        opcion.value = codigo;
        listaCodigos.appendChild(opcion);
    });
    selectorTurnos.appendChild(nuevaRegla);

    const vacacionesPanel = document.createElement("div");
    vacacionesPanel.className = "form-grid vacaciones-panel";
    vacacionesPanel.innerHTML = `
        <div class="campo">
            <label for="modalVacacionesInicio">Inicio de vacaciones · etapa 1</label>
            <input type="date" id="modalVacacionesInicio" value="${regla.vacacionesInicio || ""}">
        </div>
        <div class="campo">
            <label for="modalVacacionesFin">Fin de vacaciones · etapa 1</label>
            <input type="date" id="modalVacacionesFin" value="${regla.vacacionesFin || ""}">
        </div>
        <div class="campo">
            <label for="modalVacacionesInicio2">Inicio de vacaciones · etapa 2 (opcional)</label>
            <input type="date" id="modalVacacionesInicio2" value="${regla.vacacionesInicio2 || ""}">
        </div>
        <div class="campo">
            <label for="modalVacacionesFin2">Fin de vacaciones · etapa 2 (opcional)</label>
            <input type="date" id="modalVacacionesFin2" value="${regla.vacacionesFin2 || ""}">
        </div>
        <small class="ayuda-regla vacaciones-ayuda">Puedes dividir las vacaciones en dos periodos. La segunda etapa debe tener inicio y fin, o dejarse completamente vacía.</small>
    `;
    vacacionesPanel.classList.toggle("oculto", !turnosSeleccionados.includes("Vacaciones"));
    rolesColumna.appendChild(vacacionesPanel);
    grupo.appendChild(selectorTurnos);

    const botonGuardarRegla = document.createElement("button");
    botonGuardarRegla.id = "guardarNuevaReglaTurno";
    botonGuardarRegla.type = "button";
    botonGuardarRegla.className = "boton boton-primario boton-guardar-regla";
    botonGuardarRegla.title = "Guardar la selección de roles (y el nuevo rol, si lo has completado)";
    botonGuardarRegla.textContent = "Guardar roles";
    botonGuardarRegla.addEventListener("click", () => {
        const camposNuevoRol = ["#nuevoCodigoTurno", "#nuevoNombreTurno", "#nuevoHorarioTurno", "#nuevaDescripcionTurno"];
        const hayNuevoRol = camposNuevoRol.some((selector) => nuevaRegla.querySelector(selector)?.value.trim());
        if (hayNuevoRol) agregarReglaTurnoEmpleado(nombre, true, nuevaRegla);
        else guardarCambiosEmpleado();
    });
    grupo.appendChild(botonGuardarRegla);

    nuevaRegla.querySelector("#crearUnidadDesdeRol").addEventListener("click", () => {
        const campoUnidad = nuevaRegla.querySelector("#nuevaUnidadDesdeRol");
        const unidad = campoUnidad.value.trim().replace(/\s+/g, " ");
        if (!unidad) return;
        if (Object.keys(configuracionUnidades).some((item) => unidadesSonIguales(item, unidad))) {
            alert("Esa unidad ya existe");
            return;
        }

        const numero = extraerNumeroUnidad(unidad);
        const unidadNormalizada = numero === null ? unidad : `Unidad ${numero}`;
        configuracionUnidades[unidadNormalizada] = {
            color: obtenerColorUnidadDisponible(),
            turnos: []
        };
        localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(configuracionUnidades));
        actualizarSelectorUnidades();
        campoUnidad.value = "";

        const botonUnidad = document.createElement("button");
        botonUnidad.type = "button";
        botonUnidad.className = "unidad-trabajo-opcion";
        botonUnidad.textContent = unidadNormalizada;
        botonUnidad.setAttribute("aria-pressed", "false");
        botonUnidad.addEventListener("click", () => {
            const seleccionadas = new Set(unidadTrabajoInput.value.split(/[,;]+/).map((item) => item.trim()).filter(Boolean));
            const existente = Array.from(seleccionadas).find((item) => unidadesSonIguales(item, unidadNormalizada));
            if (existente) {
                seleccionadas.delete(existente);
                botonUnidad.classList.remove("activa");
            } else {
                seleccionadas.add(unidadNormalizada);
                botonUnidad.classList.add("activa");
            }
            botonUnidad.setAttribute("aria-pressed", String(botonUnidad.classList.contains("activa")));
            unidadTrabajoInput.value = Array.from(seleccionadas).join(", ");
            unidadTrabajoInput.dispatchEvent(new Event("input"));
        });
        listaUnidades.appendChild(botonUnidad);
    });

    const reglasUnidades = document.createElement("div");
    reglasUnidades.className = "reglas-unidades-especiales campo-full";
    const unidadAsignada = regla.rotacionUnidades || "";
    reglasUnidades.innerHTML = `
        <strong>Configuración de comportamiento de la aplicación</strong>
        <label class="check-inline">
            <input type="checkbox" id="modalReglaUnidad5" ${regla.reglaResponsableUnidad5 !== false ? "checked" : ""}>
            Unidad 5: distribuir M4, M5 y M6 por la mañana; T3 y T4 por la tarde
        </label>
        <label class="check-inline">
            <input type="checkbox" id="modalReglaUnidad4" ${regla.reglaResponsableUnidad4 !== false ? "checked" : ""}>
            Unidad 4: distribuir M1, M2 y M3 por la mañana; T1 y T2 por la tarde
        </label>
        <small>La aplicación alterna las franjas por semanas y respeta el horario individual de cada código.</small>
    `;
    if (!unidadCoincide(unidadAsignada, 5)) {
        reglasUnidades.querySelector("#modalReglaUnidad5").checked = false;
    }
    if (!unidadCoincide(unidadAsignada, 4)) {
        reglasUnidades.querySelector("#modalReglaUnidad4").checked = false;
    }
    grupo.appendChild(reglasUnidades);

    const vacacionesCheckbox = selectorTurnos.querySelector("input[value='Vacaciones']");
    vacacionesCheckbox?.addEventListener("change", () => {
        vacacionesPanel.classList.toggle("oculto", !vacacionesCheckbox.checked);
    });

    const labelMax = document.createElement("label");
    labelMax.textContent = "Máximo de turnos consecutivos:";

    const selectMax = document.createElement("input");
    selectMax.type = "number";
    selectMax.min = "1";
    selectMax.max = "31";
    selectMax.id = "modalMaxTurnos";
    selectMax.value = String(Math.min(Math.max(Number(regla.maxTurnos) || 5, 1), 31));
    labelMax.appendChild(selectMax);
    grupo.appendChild(labelMax);

    const botonAplicarMaximo = document.createElement("button");
    botonAplicarMaximo.type = "button";
    botonAplicarMaximo.className = "boton boton-secundario boton-regla-accion";
    botonAplicarMaximo.textContent = "Aplicar máximo manual";
    botonAplicarMaximo.addEventListener("click", () => {
        if (!selectMax.reportValidity()) return;
        guardarCambiosEmpleado();
    });
    grupo.appendChild(botonAplicarMaximo);

    const labelDescanso = document.createElement("label");
    labelDescanso.className = "check-inline";
    labelDescanso.innerHTML = '<input type="checkbox" id="modalDescanso" ' + (regla.descanso !== false ? "checked" : "") + '> Permitir descanso';
    grupo.appendChild(labelDescanso);

    const labelRotacion = document.createElement("label");
    labelRotacion.className = "check-inline";
    labelRotacion.innerHTML = '<input type="checkbox" id="modalRotacionLibres" ' + (regla.rotacionLibres !== false ? "checked" : "") + '> Rotación de libres';
    grupo.appendChild(labelRotacion);

    bloque.appendChild(grupo);

    const diasLabel = document.createElement("div");
    diasLabel.innerHTML = "<strong>Días libres:</strong>";
    bloque.appendChild(diasLabel);

    const diasGrupo = document.createElement("div");
    diasGrupo.className = "grupo-reglas";
    diasSemana.forEach((dia) => {
        const label = document.createElement("label");
        label.className = "check-inline";
        const input = document.createElement("input");
        input.type = "checkbox";
        input.value = dia;
        input.dataset.tipoTurno = "dia";
        input.checked = !!(regla.diasLibre && regla.diasLibre.includes(dia));
        label.appendChild(input);
        label.appendChild(document.createTextNode(dia));
        diasGrupo.appendChild(label);
    });
    bloque.appendChild(diasGrupo);
    contenedorReglasEmpleado.appendChild(bloque);
}

function renombrarEmpleado(anterior, nuevo) {
    historialCambios.length = 0;
    actualizarBotonDeshacer();
    empleados = empleados.map((nombre) => (nombre === anterior ? nuevo : nombre));
    diasPorRol.forEach((regla) => {
        if (regla.empleado === anterior) regla.empleado = nuevo;
    });
    guardarDiasPorRol();
    if (reglasPorEmpleado[anterior]) {
        reglasPorEmpleado[nuevo] = reglasPorEmpleado[anterior];
        delete reglasPorEmpleado[anterior];
    }
    const prefijo = `${anterior}::`;
    [cambiosTurnosManuales, horariosManualesTurnos, detallesCambiosManuales].forEach((almacen) => {
        Object.keys(almacen).filter((clave) => clave.startsWith(prefijo)).forEach((clave) => {
            almacen[`${nuevo}::${clave.slice(prefijo.length)}`] = almacen[clave];
            delete almacen[clave];
        });
    });
    guardarCambiosManuales();
    guardarHorariosManuales();
    guardarDetallesCambiosManuales();
    empleadoActivo.nombre = nuevo;
}

function guardarCambiosEmpleado() {
    if (!empleadoActivo.nombre) return;

    const empleadoAnterior = empleadoActivo.nombre;
    const empleado = (document.getElementById("nombreCompletoEmpleado")?.value || "").trim().replace(/\s+/g, " ");
    if (!empleado) {
        alert("Escribe el nombre completo del empleado");
        return;
    }
    if (empleado !== empleadoAnterior && empleados.some((nombre) => nombre !== empleadoAnterior && nombre.toLowerCase() === empleado.toLowerCase())) {
        alert("Ya existe un empleado con ese nombre");
        return;
    }
    const reglaActual = reglasPorEmpleado[empleadoAnterior] || {};
    const turnosPreferidos = Array.from(document.querySelectorAll("#contenedorReglasEmpleado input[data-tipo-turno='preferido']"))
        .filter((input) => input.checked)
        .map((input) => input.value)
        .filter((turno) => turnoCompatibleConProfesion({ ...reglaActual, cargo: cargoEmpleadoModal?.value || reglaActual.cargo }, turno));
    if (!turnosPreferidos.length) {
        alert("Selecciona al menos un turno preferido compatible con la profesión del empleado");
        return;
    }

    const unidadOriginal = String(reglaActual.rotacionUnidades || "").trim();
    const unidadContrato = unidadActual?.value.trim() || "";
    const unidadRoles = document.getElementById("modalUnidadTrabajo")?.value.trim() || "";
    // Gana el campo que el usuario haya modificado; si ambos cambian, prevalece Contratación.
    const unidadTrabajo = (unidadContrato !== unidadOriginal ? unidadContrato : unidadRoles) || "Sin unidad";
    const turnosAjustados = normalizarTurnosParaUnidad(unidadTrabajo, turnosPreferidos);
    if (!turnosAjustados.length || turnosAjustados.some((turno) =>
        !turno || !turnoCompatibleConProfesion({ ...reglaActual, cargo: cargoEmpleadoModal?.value || reglaActual.cargo }, turno)
    )) {
        alert("La unidad no tiene un turno compatible con la profesión del empleado. Configura primero los turnos de la unidad.");
        return;
    }
    const turnoPreferido = turnosAjustados[0];
    const colorUnidad = normalizarColor(document.getElementById("modalColorUnidad")?.value);
    const vacacionesSeleccionadas = turnosAjustados.includes("Vacaciones");
    const vacacionesInicio = vacacionesSeleccionadas ? document.getElementById("modalVacacionesInicio")?.value || "" : "";
    const vacacionesFin = vacacionesSeleccionadas ? document.getElementById("modalVacacionesFin")?.value || "" : "";
    const vacacionesInicio2 = vacacionesSeleccionadas ? document.getElementById("modalVacacionesInicio2")?.value || "" : "";
    const vacacionesFin2 = vacacionesSeleccionadas ? document.getElementById("modalVacacionesFin2")?.value || "" : "";
    if (vacacionesSeleccionadas && (!vacacionesInicio || !vacacionesFin)) {
        alert("Indica la fecha de inicio y la fecha de fin de las vacaciones");
        return;
    }
    if (vacacionesInicio && vacacionesFin && vacacionesFin < vacacionesInicio) {
        alert("La fecha de fin de vacaciones no puede ser anterior a la fecha de inicio");
        return;
    }
    if ((vacacionesInicio2 && !vacacionesFin2) || (!vacacionesInicio2 && vacacionesFin2)) {
        alert("Completa la fecha de inicio y fin de la segunda etapa de vacaciones, o deja ambas vacías");
        return;
    }
    if (vacacionesInicio2 && vacacionesFin2 && vacacionesFin2 < vacacionesInicio2) {
        alert("La fecha de fin de la segunda etapa no puede ser anterior a su fecha de inicio");
        return;
    }
    const maxTurnos = Number(document.getElementById("modalMaxTurnos")?.value || 2);
    const descanso = document.getElementById("modalDescanso")?.checked || false;
    const rotacionLibres = document.getElementById("modalRotacionLibres")?.checked || false;
    const diasLibre = Array.from(document.querySelectorAll("#contenedorReglasEmpleado input[data-tipo-turno='dia']"))
        .filter((input) => input.checked)
        .map((input) => input.value);

    const datosContrato = {
        tipoContrato: tipoContrato?.value || "Fijo",
        jornada: jornada?.value || "Completa",
        porcentajeHorasMes: Number(porcentajeHorasEmpleado?.value ?? 100),
        rotacionUnidades: unidadActual?.value || nombresUnidades[0] || "Unidad 1",
        fechaAlta: fechaAlta?.value || "",
        sexo: sexoEmpleado?.value || "",
        transportePropio: transportePropio?.value || "No",
        cargo: cargoEmpleadoModal?.value || "Otros",
        observaciones: observacionesEmpleado?.value || ""
    };

    if (empleado !== empleadoAnterior) renombrarEmpleado(empleadoAnterior, empleado);

    reglasPorEmpleado[empleado] = {
        ...reglaActual,
        ...datosContrato,
        rotacionUnidades: unidadTrabajo,
        colorUnidad,
        reglaResponsableUnidad5: unidadCoincide(unidadTrabajo, 5)
            ? true
            : document.getElementById("modalReglaUnidad5")?.checked || false,
        reglaResponsableUnidad4: unidadCoincide(unidadTrabajo, 4)
            ? true
            : document.getElementById("modalReglaUnidad4")?.checked || false,
        turnoPreferido,
        turnosPreferidos: turnosAjustados,
        vacacionesInicio,
        vacacionesFin,
        vacacionesInicio2,
        vacacionesFin2,
        maxTurnos: Math.min(Math.max(1, maxTurnos || 1), 31),
        descanso,
        rotacionLibres,
        diasLibre,
        porcentajeHorasMes: Math.min(Math.max(Number(datosContrato.porcentajeHorasMes) || 0, 0), 100)
    };

    guardarReglas();
    guardarEmpleados();
    historialCambios.length = 0;
    actualizarBotonDeshacer();
    mostrarEmpleados();
    renderizarDiasPorRol();
    abrirModalEmpleado(empleado);
    actualizarCuadroTrasCambioPersonal();
    alert("Cambios guardados correctamente");
}

function esRolPersonalizado(codigo) {
    return rolesPersonalizadosGuardados.some((rol) => rol.codigo === codigo);
}

function esRolEliminable(codigo) {
    return esRolPersonalizado(codigo) || (!CODIGOS_ROL_PROTEGIDOS.includes(codigo) && catalogoTurnos.some((turno) => turno.codigo === codigo));
}

function eliminarRolPersonalizado(codigo, empleadoActual) {
    if (!esRolEliminable(codigo) || !window.confirm(`¿Quieres eliminar el rol ${codigo} de toda la aplicación?`)) return;

    quitarRolPersonalizadoDelCatalogo(codigo);
    Object.values(configuracionUnidades).forEach((configuracion) => {
        configuracion.turnos = configuracion.turnos.filter((turno) => turno !== codigo);
    });
    localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(configuracionUnidades));
    renderizarConfiguracionUnidades();
    actualizarSelectorUnidades();
    mostrarEmpleados();
    renderizarReglasEmpleadoModal(empleadoActual);
}

function quitarRolPersonalizadoDelCatalogo(codigo) {
    diasPorRol = diasPorRol.filter((regla) => regla.codigo !== codigo);
    guardarDiasPorRol();
    renderizarDiasPorRol();
    rolesPersonalizadosGuardados = rolesPersonalizadosGuardados.filter((item) => item.codigo !== codigo);
    quitarRolBaseDelCatalogo(codigo);
    Object.values(reglasPorEmpleado).forEach((regla) => {
        if (Array.isArray(regla.reglasPersonalizadas)) {
            regla.reglasPersonalizadas = regla.reglasPersonalizadas.filter((item) => item.codigo !== codigo);
        }
        if (Array.isArray(regla.turnosPreferidos)) {
            regla.turnosPreferidos = regla.turnosPreferidos.filter((item) => item !== codigo);
        }
        if (regla.turnoPreferido === codigo) regla.turnoPreferido = "M1";
    });
    guardarRolesPersonalizados();
    guardarReglas();
}

function quitarRolBaseDelCatalogo(codigo) {
    const indice = catalogoTurnos.findIndex((turno) => turno.codigo === codigo);
    if (indice < 0 || CODIGOS_ROL_PROTEGIDOS.includes(codigo)) return;
    catalogoTurnos.splice(indice, 1);
    const eliminados = new Set(cargarRolesBaseEliminados());
    eliminados.add(codigo);
    localStorage.setItem(STORAGE_ROLES_BASE_ELIMINADOS_KEY, JSON.stringify([...eliminados]));
}

function eliminarHorarioTrabajo(horario, empleadoActual) {
    const rolesHorario = [...catalogoTurnos, ...rolesPersonalizadosGuardados].filter((rol) => rol.horario === horario && esRolEliminable(rol.codigo));
    if (!rolesHorario.length || !window.confirm(`¿Quieres eliminar el horario ${horario} y sus roles personalizados?`)) return;
    const codigos = new Set(rolesHorario.map((rol) => rol.codigo));
    diasPorRol = diasPorRol.filter((regla) => !codigos.has(regla.codigo));
    guardarDiasPorRol();
    renderizarDiasPorRol();
    rolesPersonalizadosGuardados = rolesPersonalizadosGuardados.filter((rol) => !codigos.has(rol.codigo));
    codigos.forEach(quitarRolBaseDelCatalogo);
    Object.values(configuracionUnidades).forEach((configuracion) => {
        configuracion.turnos = configuracion.turnos.filter((turno) => !codigos.has(turno));
    });
    localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(configuracionUnidades));
    Object.values(reglasPorEmpleado).forEach((regla) => {
        if (Array.isArray(regla.reglasPersonalizadas)) regla.reglasPersonalizadas = regla.reglasPersonalizadas.filter((rol) => !codigos.has(rol.codigo));
        if (Array.isArray(regla.turnosPreferidos)) regla.turnosPreferidos = regla.turnosPreferidos.filter((codigo) => !codigos.has(codigo));
        if (codigos.has(regla.turnoPreferido)) regla.turnoPreferido = "M1";
    });
    guardarRolesPersonalizados();
    guardarReglas();
    renderizarReglasEmpleadoModal(empleadoActual);
}

function eliminarUnidadTrabajo(unidad, empleadoActual) {
    if (UNIDADES_BASE.some((item) => unidadesSonIguales(item, unidad))) return;
    if (!window.confirm(`¿Quieres eliminar la unidad ${unidad} de toda la aplicación?`)) return;

    const configuracion = Object.keys(configuracionUnidades).find((item) => unidadesSonIguales(item, unidad));
    if (configuracion) delete configuracionUnidades[configuracion];
    Object.values(reglasPorEmpleado).forEach((regla) => {
        if (!regla.rotacionUnidades) return;
        regla.rotacionUnidades = regla.rotacionUnidades
            .split(/[,;]+/)
            .map((item) => item.trim())
            .filter((item) => item && !unidadesSonIguales(item, unidad))
            .join(", ");
    });
    localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(configuracionUnidades));
    guardarReglas();
    actualizarSelectorUnidades();
    renderizarReglasEmpleadoModal(empleadoActual);
}

function obtenerCodigosTurnoGuardados() {
    const codigos = [...catalogoTurnos.map((turno) => turno.codigo), ...rolesPersonalizadosGuardados.map((turno) => turno.codigo)];
    Object.values(reglasPorEmpleado).forEach((regla) => {
        if (!Array.isArray(regla?.reglasPersonalizadas)) return;
        regla.reglasPersonalizadas.forEach((turno) => {
            if (turno.codigo && !codigos.includes(turno.codigo)) codigos.push(turno.codigo);
        });
    });
    return codigos.sort(ordenarCodigosTurno);
}

function obtenerUnidadesTrabajoDisponibles(unidadActual) {
    const unidades = [];
    const agregarUnidad = (unidad) => {
        const texto = String(unidad || "").trim();
        if (texto && !unidades.some((item) => unidadesSonIguales(item, texto))) unidades.push(texto);
    };

    Object.keys(configuracionUnidades).forEach(agregarUnidad);
    nombresUnidades.forEach(agregarUnidad);
    empleados.forEach((empleado) => agregarUnidad(reglasPorEmpleado[empleado]?.rotacionUnidades));
    agregarUnidad(unidadActual);

    return ordenarUnidades(unidades.filter((unidad) => !esUnidadConLetra(unidad)), (unidad) => unidad);
}

function guardarReglaAutomatica(nombre, contenedor) {
    const codigo = contenedor.querySelector("#nuevoCodigoTurno")?.value.trim();
    const nombreTurno = contenedor.querySelector("#nuevoNombreTurno")?.value.trim();
    const horario = contenedor.querySelector("#nuevoHorarioTurno")?.value.trim();
    if (!codigo || !nombreTurno || !horario) return;
    agregarReglaTurnoEmpleado(nombre, false);
}

function agregarReglaTurnoEmpleado(nombre, mostrarAviso = true, contenedor = document) {
    const codigo = contenedor.querySelector("#nuevoCodigoTurno")?.value.trim().toUpperCase();
    const nombreTurno = contenedor.querySelector("#nuevoNombreTurno")?.value.trim();
    const horario = contenedor.querySelector("#nuevoHorarioTurno")?.value.trim();
    const descripcion = contenedor.querySelector("#nuevaDescripcionTurno")?.value.trim() || "Rol personalizado";

    if (!codigo || !nombreTurno || !horario) {
        if (mostrarAviso) alert("Completa el código, nombre y horario del nuevo rol");
        return;
    }
    if (!/^[A-Z][A-Z0-9.-]{1,7}$/.test(codigo)) {
        if (mostrarAviso) alert("El código debe empezar por una letra y tener entre 2 y 8 caracteres");
        return;
    }
    if (!/^\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}$/.test(horario)) {
        if (mostrarAviso) alert("El horario debe tener el formato 07:45 - 14:45");
        return;
    }
    if (catalogoTurnos.some((turno) => turno.codigo === codigo) || rolesPersonalizadosGuardados.some((turno) => turno.codigo === codigo)) {
        if (mostrarAviso) alert("Ese código ya existe en la aplicación");
        return;
    }

    const regla = reglasPorEmpleado[nombre] || {};
    const profesionExclusiva = obtenerProfesionExclusivaPorTurno(codigo);
    if (profesionExclusiva && (regla.cargo || "Otros") !== profesionExclusiva) {
        if (mostrarAviso) alert(`${codigo} es exclusivo de ${profesionExclusiva}.`);
        return;
    }
    const reglasPersonalizadas = Array.isArray(regla.reglasPersonalizadas) ? regla.reglasPersonalizadas : [];
    if (reglasPersonalizadas.some((turno) => turno.codigo === codigo)) {
        if (mostrarAviso) alert("Ese código ya existe para este empleado");
        return;
    }

    reglasPersonalizadas.push({ codigo, nombre: nombreTurno, horario, descripcion });
    reglasPorEmpleado[nombre] = {
        ...regla,
        reglasPersonalizadas,
        turnosPreferidos: [...new Set([...(regla.turnosPreferidos || []), codigo])],
        turnoPreferido: regla.turnoPreferido || codigo
    };
    const indiceRolGlobal = rolesPersonalizadosGuardados.findIndex((rol) => rol.codigo === codigo);
    const rolPersonalizado = { codigo, nombre: nombreTurno, horario, descripcion };
    if (indiceRolGlobal >= 0) {
        rolesPersonalizadosGuardados[indiceRolGlobal] = rolPersonalizado;
    } else {
        rolesPersonalizadosGuardados.push(rolPersonalizado);
    }
    guardarRolesPersonalizados();
    // Sin esto la unidad del empleado no lo consideraría asignable y nunca saldría en el cuadro.
    const claveUnidad = Object.keys(configuracionUnidades).find((unidad) => unidadesSonIguales(unidad, obtenerUnidadAsignada(reglasPorEmpleado[nombre], "")));
    if (claveUnidad && Array.isArray(configuracionUnidades[claveUnidad].turnos) && !configuracionUnidades[claveUnidad].turnos.includes(codigo)) {
        configuracionUnidades[claveUnidad].turnos.push(codigo);
        localStorage.setItem(STORAGE_UNIDADES_CONFIG_KEY, JSON.stringify(configuracionUnidades));
        renderizarConfiguracionUnidades();
    }
    guardarReglas();
    renderizarReglasEmpleadoModal(nombre);
    renderizarDiasPorRol();
    if (mostrarAviso) alert(`Rol ${codigo} añadido para ${nombre}`);
}

function eliminarEmpleado() {
    if (!empleadoActivo.nombre) {
        alert("Selecciona un empleado para quitarlo");
        return;
    }

    const nombre = empleadoActivo.nombre;
    const confirmado = window.confirm(`¿Quieres quitar a ${nombre} de la lista?`);
    if (!confirmado) return;

    empleados = empleados.filter((empleado) => empleado !== nombre);
    diasPorRol = diasPorRol.filter((regla) => regla.empleado !== nombre);
    guardarDiasPorRol();
    delete reglasPorEmpleado[nombre];
    Object.keys(cambiosTurnosManuales).forEach((clave) => {
        if (clave.startsWith(`${nombre}::`)) delete cambiosTurnosManuales[clave];
    });
    Object.keys(horariosManualesTurnos).forEach((clave) => {
        if (clave.startsWith(`${nombre}::`)) delete horariosManualesTurnos[clave];
    });
    Object.keys(detallesCambiosManuales).forEach((clave) => {
        if (clave.startsWith(`${nombre}::`)) delete detallesCambiosManuales[clave];
    });
    guardarEmpleados();
    guardarReglas();
    guardarCambiosManuales();
    guardarHorariosManuales();
    guardarDetallesCambiosManuales();
    cerrarModal();
    mostrarEmpleados();
    alert("Empleado quitado correctamente");
}

function manejarArchivoExcel(event) {
    const archivo = event.target.files[0];
    if (!archivo) return;

    const extension = archivo.name.split(".").pop().toLowerCase();
    if (!["xlsx", "xls", "csv"].includes(extension)) {
        alert("Selecciona un archivo Excel o CSV válido");
        return;
    }

    const lector = new FileReader();
    lector.onload = function (e) {
        const datos = e.target.result;
        const libro = XLSX.read(datos, { type: "array" });
        const hoja = libro.Sheets[libro.SheetNames[0]];
        const filas = XLSX.utils.sheet_to_json(hoja, { defval: "" });
        if (!filas.length) {
            alert("El archivo no tiene datos");
            return;
        }

        const nombresNuevos = [];
        filas.forEach((fila) => {
            if (!fila || typeof fila !== "object") return;
            Object.values(fila).forEach((valor) => {
                if (typeof valor === "string" || typeof valor === "number") {
                    const texto = String(valor).trim();
                    if (texto && !nombresNuevos.includes(texto)) nombresNuevos.push(texto);
                }
            });
        });

        const nombresValidos = nombresNuevos.filter((nombre) => {
            const normalizado = nombre.trim();
            return normalizado && !empleados.some((empleado) => empleado.toLowerCase() === normalizado.toLowerCase());
        });

        if (!nombresValidos.length) {
            alert("No se encontraron empleados nuevos en el archivo");
            return;
        }

        nombresValidos.forEach((nombre) => {
            empleados.push(nombre);
            reglasPorEmpleado[nombre] = {
                turnoPreferido: "M1",
                turnosPreferidos: ["M1"],
                diasLibre: [],
                maxTurnos: 5,
                descanso: true,
                rotacionLibres: true,
                participaRotacion: true,
                porcentajeHorasMes: 100,
                rotacionUnidades: nombresUnidades[0] || "Unidad 1",
                tipoContrato: "Fijo",
                jornada: "Completa",
                fechaAlta: "",
                transportePropio: "No",
                observaciones: ""
            };
        });

        guardarEmpleados();
        guardarReglas();
        mostrarEmpleados();
        alert("Empleados cargados correctamente desde Excel");
        archivoExcel.value = "";
    };

    lector.readAsArrayBuffer(archivo);
}

function limpiarCuadroGenerado() {
    asignacionesActuales = [];
    fechasPeriodoActual = [];
    avisosCobertura.clear();
    semillasContinuidad = null;
    informeGenerado = false;
    if (cuadrosTurnos) cuadrosTurnos.innerHTML = "";
    if (tituloCuadro) tituloCuadro.textContent = "Aún no hay un cuadrante generado";
    if (detalleCuadro) establecerDetalleTresLineas(["1. Selecciona un periodo.", "2. Configura unidades, roles y empleados.", "3. Genera el cuadrante para ver el resumen operativo."]);
    if (estadoCuadro) {
        estadoCuadro.textContent = "Pendiente";
        estadoCuadro.className = "estado-cuadro estado-pendiente";
    }
    [metricaEmpleados, metricaUnidades, metricaDias, metricaCambios].forEach((metrica) => {
        if (metrica) metrica.textContent = "0";
    });
    if (botonImprimirCuadro) botonImprimirCuadro.disabled = true;
    if (botonDescargarCuadro) botonDescargarCuadro.disabled = true;
    if (botonImagenCuadro) botonImagenCuadro.disabled = true;
    const resultadoIndividual = document.getElementById("resultadoIndividual");
    if (resultadoIndividual) resultadoIndividual.innerHTML = "";
    prepararTurnosIndividuales();
    mostrarVistaCuadro("cuadro");
    actualizarEstadoInforme();
    actualizarBotonesModoManual();
}

function generarTurnos(alCompletar = null, profesionSolicitada = cargoFiltroActual) {
    if (!cuadrosTurnos) return;
    if (generacionEnCurso) return;
    if (empleados.length === 0) {
        limpiarCuadroGenerado();
        alert("Añade al menos un empleado para generar turnos");
        return;
    }

    const empleadosActivos = empleados.filter((empleado) => {
        const regla = reglasPorEmpleado[empleado] || {};
        return regla.participaRotacion !== false;
    });
    if (empleadosActivos.length === 0) {
        limpiarCuadroGenerado();
        alert("Activa al menos un empleado para generar la rotación");
        return;
    }
    const profesionDeEstaSolicitud = Object.hasOwn(PERFILES_PROFESION, profesionSolicitada)
        ? profesionSolicitada
        : Object.keys(PERFILES_PROFESION).find((cargo) => empleadosActivos.some((empleado) =>
            cargoDeEmpleado(empleado) === cargo
        ));
    if (!profesionDeEstaSolicitud) {
        limpiarCuadroGenerado();
        alert("No hay empleados activos con una profesión válida para generar el cuadrante.");
        return;
    }
    if (profesionDeEstaSolicitud && !empleadosActivos.some((empleado) =>
        cargoDeEmpleado(empleado) === profesionDeEstaSolicitud
    )) {
        alert(`No hay empleados activos con el cargo ${profesionDeEstaSolicitud}. Activa al menos uno para generar su cuadro.`);
        return;
    }

    const fechaInicio = fechaInicioTurnos?.value || obtenerFechaInicioSemana();
    const fechaFin = fechaFinTurnos?.value || obtenerFechaFinSemana();
    if (fechaFin < fechaInicio) {
        alert("La fecha final no puede ser anterior a la fecha inicial");
        return;
    }

    const fechasPeriodo = obtenerFechasPeriodo(fechaInicio, fechaFin);
    generacionEnCurso = true;
    const botonesGeneracion = [botonGenerar, botonActualizarCuadro].filter(Boolean);
    const estadosBotones = botonesGeneracion.map((boton) => boton.disabled);
    botonesGeneracion.forEach((boton) => { boton.disabled = true; });
    actualizarProgresoGeneracion(5, "Preparando el cuadro...");

    window.setTimeout(() => {
        let generacionExitosa = false;
        try {
            actualizarProgresoGeneracion(25, "Calculando asignaciones...");
            const asignaciones = ejecutarConCacheGeneracion(() => construirAsignaciones(empleadosActivos, fechasPeriodo));
            semillasContinuidad = null;

            actualizarProgresoGeneracion(65, "Aplicando reglas y vacaciones...");
            asignacionesActuales = asignaciones;
            fechasPeriodoActual = fechasPeriodo;
            prepararTurnosIndividuales();

            actualizarProgresoGeneracion(85, "Organizando el cuadrante por meses...");
            cargoFiltroActual = profesionDeEstaSolicitud;
            renderizarCuadrosVisibles();
            finalizarProgresoGeneracion();
            generacionExitosa = true;
        } catch (error) {
            actualizarProgresoGeneracion(100, "No se pudo generar el cuadro");
            console.error("No se pudo generar el cuadro de turnos", error);
            alert("No se pudo generar el cuadro de turnos. Revisa los datos e inténtalo de nuevo.");
        } finally {
            generacionEnCurso = false;
            botonesGeneracion.forEach((boton, indice) => {
                boton.disabled = estadosBotones[indice];
            });
            if (generacionExitosa && typeof alCompletar === "function") {
                try {
                    alCompletar();
                } catch (error) {
                    console.error("No se pudo completar la acción posterior a generar turnos", error);
                    alert("Se generó el cuadro, pero no se pudo completar la operación solicitada.");
                }
            }
        }
    }, 20);
}

// La generación calcula a todo el personal (cobertura coherente); solo se muestra la profesión seleccionada.
function renderizarCuadrosVisibles() {
    if (!cuadrosTurnos) return;
    const posiciones = new Map();
    cuadrosTurnos.querySelectorAll(".bloque-turnos").forEach((bloque) => {
        const carrusel = bloque.querySelector(".ventana-carrusel");
        if (!carrusel) return;
        const unidades = new Map();
        carrusel.querySelectorAll(".diapositiva-unidad").forEach((diapositiva) => {
            const meses = new Map();
            diapositiva.querySelectorAll(".bloque-mes-cuadrante").forEach((mes) => {
                const tabla = mes.querySelector(".tabla-contenedor");
                if (tabla) meses.set(mes.dataset.mes, { izquierda: tabla.scrollLeft, arriba: tabla.scrollTop });
            });
            unidades.set(diapositiva.dataset.unidad, { arriba: diapositiva.scrollTop, meses });
        });
        posiciones.set(bloque.dataset.grupoTurnos, { izquierda: carrusel.scrollLeft, unidades });
    });
    cuadrosTurnos.innerHTML = "";
    const visibles = obtenerAsignacionesVisibles();
    renderizarPanelProfesiones();
    actualizarResumenCuadro(visibles, fechasPeriodoActual, unidadFiltroCuadro || "todas");
    actualizarBotonesModoManual();
    actualizarEstadoInforme();

    if (!visibles.length) {
        const vacio = document.createElement("p");
        vacio.className = "grupo-turnos-vacio";
        vacio.textContent = unidadFiltroCuadro
            ? `No hay empleados de ${unidadFiltroCuadro} en este cuadro.`
            : `No hay empleados de ${cargoFiltroActual} en este cuadro.`;
        cuadrosTurnos.appendChild(vacio);
        return;
    }
    ordenCuadros.forEach((grupo) => {
        if (grupo !== "tardes" && grupo !== "otros") {
            renderizarCuadroGrupo(grupo, visibles, fechasPeriodoActual);
        }
    });
    cuadrosTurnos.querySelectorAll(".bloque-turnos").forEach((bloque) => {
        const posicion = posiciones.get(bloque.dataset.grupoTurnos);
        const carrusel = bloque.querySelector(".ventana-carrusel");
        if (!posicion || !carrusel) return;
        carrusel.scrollTo({ left: posicion.izquierda, behavior: "instant" });
        carrusel.querySelectorAll(".diapositiva-unidad").forEach((diapositiva) => {
            const unidad = posicion.unidades.get(diapositiva.dataset.unidad);
            if (!unidad) return;
            diapositiva.scrollTop = unidad.arriba;
            diapositiva.querySelectorAll(".bloque-mes-cuadrante").forEach((mes) => {
                const tabla = mes.querySelector(".tabla-contenedor");
                const desplazamiento = unidad.meses.get(mes.dataset.mes);
                if (tabla && desplazamiento) {
                    tabla.scrollTo({ left: desplazamiento.izquierda, top: desplazamiento.arriba, behavior: "instant" });
                }
            });
        });
    });
}

let unidadFiltroCuadro = "";

function obtenerAsignacionesVisibles() {
    return asignacionesActuales.filter((asignacion) =>
        (!cargoFiltroActual || cargoDeEmpleado(asignacion.empleado) === cargoFiltroActual) &&
        (!unidadFiltroCuadro || unidadesSonIguales(asignacion.unidad, unidadFiltroCuadro))
    );
}

function llenarSelectorUnidadGenerar() {
    const selector = document.getElementById("unidadGenerarCuadro");
    if (!selector) return;
    const anterior = selector.value;
    selector.innerHTML = "";
    const todas = document.createElement("option");
    todas.value = "";
    todas.textContent = "Todas las unidades";
    selector.appendChild(todas);
    Object.keys(configuracionUnidades).forEach((unidad) => {
        const opcion = document.createElement("option");
        opcion.value = unidad;
        opcion.textContent = unidad;
        selector.appendChild(opcion);
    });
    if (Array.from(selector.options).some((opcion) => opcion.value === anterior)) selector.value = anterior;
}

function generarCuadroDeUnidad() {
    const unidad = document.getElementById("unidadGenerarCuadro")?.value || "";
    const hayPersonal = !unidad || empleados.some((nombre) =>
        reglasPorEmpleado[nombre]?.participaRotacion !== false &&
        unidadesSonIguales(obtenerUnidadAsignada(reglasPorEmpleado[nombre]), unidad)
    );
    if (!hayPersonal) {
        alert(`No hay empleados activos asignados a ${unidad}.`);
        return;
    }
    unidadFiltroCuadro = unidad;
    generarTurnosDesdeBoton(cargoFiltroActual, unidad ? renderizarInformeCuadro : null);
}

document.getElementById("botonGenerarUnidad")?.addEventListener("click", generarCuadroDeUnidad);

function construirAsignaciones(empleadosActivos, fechasPeriodo) {
    avisosCobertura = new Map();
    const empleadosPorUnidad = new Map();
    empleadosActivos.forEach((empleado) => {
        const unidad = obtenerUnidadAsignada(reglasPorEmpleado[empleado]);
        if (!empleadosPorUnidad.has(unidad)) empleadosPorUnidad.set(unidad, []);
        empleadosPorUnidad.get(unidad).push(empleado);
    });

    const asignaciones = [];
    const registrosPorUnidad = [];
    const todosRegistros = [];
    let indiceEmpleado = 0;
    ordenarUnidades(Array.from(empleadosPorUnidad.entries()), ([unidad]) => unidad).forEach(([unidad, empleadosUnidad]) => {
        const registrosUnidad = [];
        empleadosUnidad.forEach((empleado) => {
            const regla = reglasPorEmpleado[empleado] || {
                turnoPreferido: "M1",
                turnosPreferidos: ["M1"],
                diasLibre: [],
                maxTurnos: 5,
                descanso: true,
                rotacionLibres: true
            };
            const reglasEmpleado = obtenerReglasAplicables(regla);
            const unidadEmpleado = obtenerUnidadAsignada(regla, "");
            const turnosEmpleado = filtrarTurnosPorPerfil(obtenerTurnosResponsabilidad(unidadEmpleado, regla), regla);
            const turnosProgramables = turnosEmpleado.filter((turno) => turno !== "Vacaciones");
            const turnosOriginalesPorFecha = [];
            let diasConsecutivos = 0;

            for (let indiceDia = 0; indiceDia < fechasPeriodo.length; indiceDia++) {
                const fechaDia = fechasPeriodo[indiceDia].valor;
                const estaDeVacaciones = estaEnVacaciones(regla, fechaDia);
                let turno = semillasContinuidad?.[empleado] !== undefined && turnosProgramables.length
                    ? turnosProgramables[(semillasContinuidad[empleado] + indiceDia) % turnosProgramables.length]
                    : obtenerTurnoResponsabilidad(unidadEmpleado, regla, fechasPeriodo[indiceDia].valor, indiceDia, indiceEmpleado);
                if (!turnosProgramables.length) {
                    turno = "Descanso";
                } else if (!turno || !turnosProgramables.includes(turno)) {
                    turno = turnosProgramables[indiceDia % turnosProgramables.length];
                }

                if (estaDeVacaciones && reglasEmpleado.vacacionesImpidenTurno.activa) {
                    turno = "Vacaciones";
                } else if (!profesionPermitidaEnUnidad(unidad, regla)) {
                    turno = "Descanso";
                } else if (regla.diasLibre && regla.diasLibre.includes(fechasPeriodo[indiceDia].nombre) && regla.descanso !== false) {
                    turno = "Descanso";
                } else if (regla.descanso !== false && obtenerMaxConsecutivosEfectivo(regla) && diasConsecutivos >= Math.max(1, obtenerMaxConsecutivosEfectivo(regla))) {
                    turno = "Descanso";
                }

                turnosOriginalesPorFecha.push(turno);

                // El contador de días consecutivos usa siempre la planificación automática,
                // así un cambio manual en un día no altera los días asignados en otras fechas.
                if (turno === "Descanso" || turno === "Vacaciones" || turno === "Libre") {
                    diasConsecutivos = 0;
                } else {
                    diasConsecutivos += 1;
                }

            }

            const porcentaje = obtenerPorcentajeJornada(regla);
            const limiteHoras = reglasEmpleado.maxHorasAnuales.valor * (porcentaje / 100) * (fechasPeriodo.length / 365);
            aplicarReglasDescanso(turnosOriginalesPorFecha, regla, limiteHoras, fechasPeriodo, porcentaje, indiceEmpleado, reglasEmpleado);
            const registro = { empleado, unidad, regla, reglasAplicadas: reglasEmpleado, porcentaje, limiteHoras, indiceRotacion: indiceEmpleado, turnosOriginalesPorFecha, unidadesPorDia: {} };
            registrosUnidad.push(registro);
            todosRegistros.push(registro);
            indiceEmpleado += 1;
        });
        registrosPorUnidad.push([unidad, registrosUnidad]);
    });

    registrosPorUnidad.forEach(([unidad, registrosUnidad]) => {
        aplicarParejasTurno(unidad, registrosUnidad, todosRegistros, fechasPeriodo);
    });

    const unidadesCobertura = new Set([
        ...Object.keys(configuracionUnidades),
        ...registrosPorUnidad.map(([unidad]) => unidad)
    ]);
    ordenarUnidades(Array.from(unidadesCobertura), (unidad) => unidad).forEach((unidad) => {
        const equipoUnidad = todosRegistros.filter((registro) =>
            nivelCobertura(registro, unidad) < 2 || !obtenerReglasAplicables(registro.regla).respetarPuesto.activa
        );
        aplicarTurnosUnicosPorUnidad(unidad, todosRegistros, fechasPeriodo);
        aplicarPuestosRequeridos(unidad, equipoUnidad, todosRegistros, fechasPeriodo);
    });

    aplicarDiasPorRol(todosRegistros, fechasPeriodo);
    aplicarVacacionesProtegidas(todosRegistros, fechasPeriodo);
    // Las reglas anteriores pueden convertir un turno en descanso o vacaciones.
    // Se completa de nuevo la cobertura sin retirar asignaciones ya fijadas por
    // parejas o por días/roles.
    ordenarUnidades(Array.from(unidadesCobertura), (unidad) => unidad).forEach((unidad) => {
        const equipoUnidad = todosRegistros.filter((registro) =>
            nivelCobertura(registro, unidad) < 2 || !obtenerReglasAplicables(registro.regla).respetarPuesto.activa
        );
        aplicarPuestosRequeridos(unidad, equipoUnidad, todosRegistros, fechasPeriodo, false);
    });

    todosRegistros.forEach(({ empleado, unidad, regla, reglasAplicadas, porcentaje, limiteHoras, turnosOriginalesPorFecha, unidadesPorDia }) => {
        {
            let turnosPorFecha = [];
            turnosOriginalesPorFecha.forEach((turnoOriginal, indiceDia) => {
                const claveManual = claveCambioTurno(empleado, fechasPeriodo[indiceDia].valor);
                const cambioManual = cambiosTurnosManuales[claveManual];
                const vacacionesProtegidas = reglasAplicadas.vacacionesImpidenTurno.activa && estaEnVacaciones(regla, fechasPeriodo[indiceDia].valor);
                const esVacacionManualFueraDeRango = cambioManual === "Vacaciones" && !vacacionesProtegidas;
                const unidadManual = detallesCambiosManuales[claveManual]?.unidadNueva || unidad;
                const descansa = ["Descanso", "Libre", "Vacaciones"].includes(cambioManual);
                const profesionPermitida = descansa || profesionPermitidaEnUnidad(unidadManual, regla);
                if (cambioManual && !profesionPermitida) {
                    const aviso = `Cambio manual incompatible con profesión: ${empleado} en ${unidadManual}`;
                    avisosCobertura.set(aviso, (avisosCobertura.get(aviso) || 0) + 1);
                }
                if (cambioManual && profesionPermitida && turnoCompatibleConProfesion(regla, cambioManual) && !vacacionesProtegidas && !esVacacionManualFueraDeRango) {
                    // El cambio manual solo afecta a esta celda: libera el puesto automático y fija
                    // la unidad del día sin tocar la unidad base ni a los demás empleados.
                    if (descansa || !unidadManual || unidadesSonIguales(unidadManual, unidad)) {
                        delete unidadesPorDia[indiceDia];
                    } else {
                        unidadesPorDia[indiceDia] = unidadManual;
                    }
                    turnosPorFecha.push(cambioManual);
                } else {
                    turnosPorFecha.push(turnoOriginal);
                }
            });

            const ajustesPorRol = aplicarRestriccionesConsecutividadPorRol(turnosPorFecha);
            ajustesPorRol.forEach(({ indice, rol }) => {
                turnosOriginalesPorFecha[indice] = "Descanso";
                delete unidadesPorDia[indice];
                const aviso = `Regla por rol aplicada: ${empleado} (${rol})`;
                avisosCobertura.set(aviso, (avisosCobertura.get(aviso) || 0) + 1);
            });
            const turnosAntesDeLimites = [...turnosPorFecha];
            aplicarReglasDescanso(turnosPorFecha, regla, limiteHoras, fechasPeriodo, porcentaje, indiceEmpleado, reglasAplicadas);
            const diasAjustadosPorContrato = turnosPorFecha.reduce((total, turno, indiceDia) => {
                if (turno === turnosAntesDeLimites[indiceDia]) return total;
                if (["Descanso", "Libre", "Vacaciones"].includes(turno)) delete unidadesPorDia[indiceDia];
                return total + 1;
            }, 0);
            if (diasAjustadosPorContrato) {
                avisosCobertura.set(`Horas ajustadas al contrato: ${empleado}`, diasAjustadosPorContrato);
            }

            const horas = calcularHorasTurnos(turnosPorFecha, regla);
            asignaciones.push({
                empleado,
                unidad,
                color: obtenerColorUnidad(unidad, regla.colorUnidad),
                regla,
                porcentaje,
                horas,
                superaHoras: reglasAplicadas.maxHorasAnuales.activa && horas > limiteHoras,
                turnos: turnosPorFecha,
                turnosOriginales: turnosOriginalesPorFecha,
                unidadesPorDia
            });
        }
    });

    auditarAsignacionesFinales(asignaciones, fechasPeriodo);
    return asignaciones;
}

function auditarAsignacionesFinales(asignaciones, fechasPeriodo) {
    const avisosReglas = Array.from(avisosCobertura.entries()).filter(([clave]) =>
        clave.includes("pareja ") || clave.includes("por regla de días") || clave.startsWith("Horas ajustadas al contrato:") ||
        clave.startsWith("Cambio manual incompatible con profesión:") || clave.startsWith("Regla por rol aplicada:")
    );
    avisosCobertura = new Map(avisosReglas);
    const registrarAviso = (clave) => avisosCobertura.set(clave, (avisosCobertura.get(clave) || 0) + 1);
    const unidades = new Set([
        ...Object.keys(configuracionUnidades),
        ...asignaciones.map((asignacion) => asignacion.unidad)
    ]);

    ordenarUnidades(Array.from(unidades), (unidad) => unidad).forEach((unidad) => {
        const configuracion = obtenerConfiguracionUnidad(unidad);
        const turnosUnicos = [...new Set((configuracion?.turnos || []).filter((turno) =>
            turno !== "Vacaciones" && ["mañanas", "tardes"].includes(clasificarTurno(turno))
        ))];

        fechasPeriodo.forEach((fecha, dia) => {
            turnosUnicos.forEach((turno) => {
                const ocupantes = asignaciones.filter((asignacion) =>
                    asignacion.turnos[dia] === turno &&
                    unidadesSonIguales(asignacion.unidadesPorDia?.[dia] || asignacion.unidad, unidad)
                );
                if (ocupantes.length > 1) {
                    ocupantes.sort((a, b) => {
                        const manualA = cambiosTurnosManuales[claveCambioTurno(a.empleado, fecha.valor)] === turno ? 0 : 1;
                        const manualB = cambiosTurnosManuales[claveCambioTurno(b.empleado, fecha.valor)] === turno ? 0 : 1;
                        return manualA - manualB || nivelCobertura({ unidad: a.unidad, regla: a.regla }, unidad) -
                            nivelCobertura({ unidad: b.unidad, regla: b.regla }, unidad) ||
                            calcularHorasTurnos(a.turnos, a.regla) - calcularHorasTurnos(b.turnos, b.regla);
                    });
                    ocupantes.slice(1).forEach((asignacion) => {
                        asignacion.turnos[dia] = "Descanso";
                        asignacion.turnosOriginales[dia] = "Descanso";
                        if (asignacion.unidadesPorDia) delete asignacion.unidadesPorDia[dia];
                        asignacion.horas = calcularHorasTurnos(asignacion.turnos, asignacion.regla);
                        const reglaHoras = obtenerReglasAplicables(asignacion.regla).maxHorasAnuales;
                        const limiteHoras = reglaHoras.valor * (asignacion.porcentaje / 100) * (fechasPeriodo.length / 365);
                        asignacion.superaHoras = reglaHoras.activa && asignacion.horas > limiteHoras;
                    });
                    registrarAviso(`Turno duplicado corregido: ${unidad} ${turno}`);
                }

                const quedanOcupantes = asignaciones.some((asignacion) =>
                    asignacion.turnos[dia] === turno &&
                    unidadesSonIguales(asignacion.unidadesPorDia?.[dia] || asignacion.unidad, unidad)
                );
                if (!quedanOcupantes) registrarAviso(`${unidad} (${turno})`);
            });

            const puestos = normalizarPuestosUnidad(configuracion?.puestos) || {};
            [["mañana", puestos.manana, "mañanas"], ["tarde", puestos.tarde, "tardes"]].forEach(([nombre, valor, grupo]) => {
                if (valor === null || valor === undefined || valor === "" || !Number.isFinite(Number(valor))) return;
                const asignados = asignaciones.filter((asignacion) =>
                    clasificarTurno(asignacion.turnos[dia]) === grupo &&
                    unidadesSonIguales(asignacion.unidadesPorDia?.[dia] || asignacion.unidad, unidad)
                ).length;
                if (asignados < Number(valor)) registrarAviso(`${unidad} (${nombre})`);
            });
        });
    });
}

function describirAvisoGeneracion(clave, cantidad) {
    if (clave.startsWith("Horas ajustadas al contrato:") || clave.startsWith("Turno duplicado corregido:") ||
        clave.startsWith("Cambio manual incompatible con profesión:")) {
        return `${clave} en ${cantidad} día(s).`;
    }
    return `Sin cubrir: ${clave} durante ${cantidad} día(s).`;
}

function estaEnVacaciones(regla, fecha) {
    if (!obtenerReglasAplicables(regla).vacacionesImpidenTurno.activa) return false;
    return [
        [regla?.vacacionesInicio, regla?.vacacionesFin],
        [regla?.vacacionesInicio2, regla?.vacacionesFin2]
    ].some(([inicio, fin]) => inicio && fin && fecha >= inicio && fecha <= fin);
}

function aplicarVacacionesProtegidas(registros, fechasPeriodo) {
    registros.forEach((registro) => {
        fechasPeriodo.forEach((fecha, indice) => {
            if (estaEnVacaciones(registro.regla, fecha.valor)) {
                registro.turnosOriginalesPorFecha[indice] = "Vacaciones";
                delete registro.unidadesPorDia[indice];
            } else if (registro.turnosOriginalesPorFecha[indice] === "Vacaciones") {
                registro.turnosOriginalesPorFecha[indice] = "Descanso";
                delete registro.unidadesPorDia[indice];
            }
        });
    });
}

function aplicarTurnosUnicosPorUnidad(unidad, todosRegistros, fechasPeriodo) {
    const turnosConfigurados = obtenerConfiguracionUnidad(unidad)?.turnos || [];
    const turnosUnicos = [...new Set(turnosConfigurados.filter((turno) =>
        turno !== "Vacaciones" && ["mañanas", "tardes"].includes(clasificarTurno(turno))
    ))];
    if (!turnosUnicos.length) return;

    const festivos = obtenerFestivos();
    fechasPeriodo.forEach((_, dia) => {
        const especial = esDiaEspecial(fechasPeriodo[dia], festivos);
        const ordenEspecial = (a, b) => libreFijo(a.registro, dia, fechasPeriodo) - libreFijo(b.registro, dia, fechasPeriodo) ||
            contarDiasEspecialesTrabajados(a.registro, fechasPeriodo, festivos) - contarDiasEspecialesTrabajados(b.registro, fechasPeriodo, festivos);
        const turnoDia = (registro) => registro.turnosOriginalesPorFecha[dia];
        const trabajaEnUnidad = (registro) => unidadesSonIguales(registro.unidadesPorDia[dia] || registro.unidad, unidad);
        const asignados = todosRegistros.filter((registro) => trabajaEnUnidad(registro) &&
            !["Descanso", "Libre", "Vacaciones"].includes(turnoDia(registro))
        );
        const ocupados = new Set();

        asignados.forEach((registro) => {
            const turno = turnoDia(registro);
            if (!turnosUnicos.includes(turno) || ocupados.has(turno)) {
                registro.turnosOriginalesPorFecha[dia] = "Descanso";
                delete registro.unidadesPorDia[dia];
                return;
            }
            ocupados.add(turno);
        });

        turnosUnicos.forEach((turno) => {
            if (ocupados.has(turno)) return;
            const grupo = clasificarTurno(turno);
            const candidatos = todosRegistros
                .filter((registro) => ["Descanso", "Libre"].includes(turnoDia(registro)) && !registro.unidadesPorDia[dia])
                .filter((registro) => especial || !(registro.regla.descanso !== false && registro.regla.diasLibre?.includes(fechasPeriodo[dia].nombre)))
                .filter((registro) => {
                    const preferidos = expandirTurnosAgrupados(obtenerTurnosPreferidos(registro.regla));
                    return preferidos.includes(turno) || nivelCobertura(registro, unidad) < 2 ||
                        !obtenerReglasAplicables(registro.regla).respetarPuesto.activa;
                })
                .map((registro) => ({
                    registro,
                    nivel: nivelCobertura(registro, unidad),
                    rol: fueraDeRol(registro, turno),
                    horas: calcularHorasTurnos(registro.turnosOriginalesPorFecha, registro.regla)
                }))
                .sort((a, b) => a.nivel - b.nivel || a.rol - b.rol || (especial ? ordenEspecial(a, b) : 0) || a.horas - b.horas);

            const asignado = candidatos.some(({ registro }) => intentarAsignarCobertura(registro, dia, turno, unidad, fechasPeriodo));
            if (asignado) {
                ocupados.add(turno);
            } else {
                const clave = `${unidad} (${turno})`;
                avisosCobertura.set(clave, (avisosCobertura.get(clave) || 0) + 1);
            }
        });
    });
}

function aplicarPuestosRequeridos(unidad, registros, todosRegistros, fechasPeriodo, ajustarExcesos = true) {
    const puestos = normalizarPuestosUnidad(obtenerConfiguracionUnidad(unidad)?.puestos);
    if (!puestos) return;
    const limite = (valor) => (valor === null || valor === undefined || valor === "" || !Number.isFinite(Number(valor)) ? null : Math.max(0, Number(valor)));
    const maxManana = limite(puestos.manana);
    const maxTarde = limite(puestos.tarde);
    const minDescanso = limite(puestos.descanso);
    if (maxManana === null && maxTarde === null && minDescanso === null) return;
    const maximos = { "mañanas": maxManana, tardes: maxTarde };

    const festivos = obtenerFestivos();
    fechasPeriodo.forEach((_, dia) => {
        const especial = esDiaEspecial(fechasPeriodo[dia], festivos);
        const ordenEspecial = (a, b) => libreFijo(a.registro, dia, fechasPeriodo) - libreFijo(b.registro, dia, fechasPeriodo) ||
            contarDiasEspecialesTrabajados(a.registro, fechasPeriodo, festivos) - contarDiasEspecialesTrabajados(b.registro, fechasPeriodo, festivos);
        const turnoDia = (registro) => registro.turnosOriginalesPorFecha[dia];
        const trabajaEn = (registro) => registro.unidadesPorDia[dia] || registro.unidad;
        const delGrupo = (grupo) => todosRegistros.filter((registro) => unidadesSonIguales(trabajaEn(registro), unidad) && clasificarTurno(turnoDia(registro)) === grupo);
        // Rota el orden cada día para repartir los descansos entre el equipo.
        const rotar = (lista) => lista.map((_, indice) => lista[(indice + dia) % lista.length]);

        ["mañanas", "tardes"].forEach((grupo) => {
            const maximo = maximos[grupo];
            if (maximo === null) return;
            if (ajustarExcesos) {
                rotar(delGrupo(grupo))
                    .sort((a, b) => fueraDeRol(a, turnoDia(a)) - fueraDeRol(b, turnoDia(b)))
                    .slice(maximo).filter((registro) => !registro.parejaDias?.has(dia)).forEach((registro) => {
                    registro.turnosOriginalesPorFecha[dia] = "Descanso";
                    delete registro.unidadesPorDia[dia];
                });
            }
        });

        if (minDescanso !== null && ajustarExcesos) {
            let descansando = registros.filter((registro) => ["Descanso", "Libre"].includes(turnoDia(registro))).length;
            while (descansando < minDescanso) {
                const manana = delGrupo("mañanas");
                const tarde = delGrupo("tardes");
                const origen = manana.length >= tarde.length ? manana : tarde;
                if (!origen.length) break;
                const elegido = rotar(origen)
                    .sort((a, b) => fueraDeRol(b, turnoDia(b)) - fueraDeRol(a, turnoDia(a)))
                    .find((registro) => !registro.parejaDias?.has(dia));
                if (!elegido) break;
                elegido.turnosOriginalesPorFecha[dia] = "Descanso";
                delete elegido.unidadesPorDia[dia];
                descansando += 1;
            }
        }

        const maximoTrabajando = minDescanso === null
            ? Infinity
            : Math.max(0, registros.length - minDescanso);
        ["mañanas", "tardes"].forEach((grupo) => {
            const maximo = maximos[grupo];
            if (maximo === null) return;
            let faltan = maximo - delGrupo(grupo).length;
            if (faltan <= 0) return;
            const usados = new Map();
            delGrupo(grupo).forEach((registro) => usados.set(turnoDia(registro), (usados.get(turnoDia(registro)) || 0) + 1));
            const candidatos = todosRegistros
                .filter((registro) => ["Descanso", "Libre"].includes(turnoDia(registro)) && !registro.unidadesPorDia[dia])
                .filter((registro) => especial || !(registro.regla.descanso !== false && registro.regla.diasLibre?.includes(fechasPeriodo[dia].nombre)))
                .map((registro) => ({ registro, nivel: nivelCobertura(registro, unidad), afinidad: afinidadRolGrupo(registro, unidad, grupo), horas: calcularHorasTurnos(registro.turnosOriginalesPorFecha, registro.regla) }))
                .sort((a, b) => a.nivel - b.nivel || a.afinidad - b.afinidad || (especial ? ordenEspecial(a, b) : 0) || a.horas - b.horas);
            for (const { registro } of candidatos) {
                if (faltan <= 0) break;
                const trabajando = todosRegistros.filter((item) =>
                    unidadesSonIguales(item.unidadesPorDia[dia] || item.unidad, unidad) &&
                    !["Descanso", "Libre", "Vacaciones"].includes(turnoDia(item))
                ).length;
                if (trabajando >= maximoTrabajando && ajustarExcesos) break;
                const turno = elegirTurnoCobertura(registro, unidad, grupo, usados);
                if (turno && intentarAsignarCobertura(registro, dia, turno, unidad, fechasPeriodo)) {
                    usados.set(turno, (usados.get(turno) || 0) + 1);
                    faltan -= 1;
                }
            }
        });

        ["mañanas", "tardes"].forEach((grupo) => {
            const maximo = maximos[grupo];
            if (maximo !== null && delGrupo(grupo).length < maximo) {
                const clave = `${unidad} (${grupo === "mañanas" ? "mañana" : "tarde"})`;
                avisosCobertura.set(clave, (avisosCobertura.get(clave) || 0) + 1);
            }
        });
    });
}

function libreFijo(registro, dia, fechasPeriodo) {
    return registro.regla.descanso !== false && registro.regla.diasLibre?.includes(fechasPeriodo[dia].nombre) ? 1 : 0;
}

// Roles propios del empleado: sus turnos preferidos más los de sus reglas de días por rol.
function obtenerRolesPropios(registro) {
    if (registro.rolesPropios) return registro.rolesPropios;
    const roles = new Set(expandirTurnosAgrupados(obtenerTurnosPreferidos(registro.regla)));
    diasPorRol.filter((item) => item.empleado === registro.empleado).forEach((item) => roles.add(item.codigo));
    registro.rolesPropios = roles;
    return roles;
}

// 0 si el turno forma parte de los roles del empleado; 1 si sería una asignación fuera de rol.
function fueraDeRol(registro, turno) {
    if (["Descanso", "Libre", "Vacaciones"].includes(turno)) return 0;
    return obtenerRolesPropios(registro).has(turno) ? 0 : 1;
}

// 0 si el empleado tiene algún rol propio disponible en el grupo (mañanas/tardes) de la unidad.
function afinidadRolGrupo(registro, unidad, grupo) {
    const grupos = obtenerGruposTurnosUnidad(unidad, registro.regla);
    if (!grupos) return 0;
    const opciones = grupo === "mañanas" ? grupos.manana : grupos.tarde;
    const roles = obtenerRolesPropios(registro);
    return opciones.some((turno) => roles.has(turno) && turnoCompatibleConProfesion(registro.regla, turno)) ? 0 : 1;
}

// 0: pertenece a la unidad, 1: la incluye en su rotaci\u00f3n, 2: otra unidad.
function nivelCobertura(registro, unidad) {
    if (registro.unidad === unidad) return 0;
    const enRotacion = obtenerUnidadesIndividuales(registro.regla.rotacionUnidades).some((item) => unidadesSonIguales(item, unidad));
    return enRotacion ? 1 : 2;
}

function elegirTurnoCobertura(registro, unidad, grupo, usados) {
    const grupos = obtenerGruposTurnosUnidad(unidad, registro.regla);
    const opcionesUnidad = grupos ? (grupo === "ma\u00f1anas" ? grupos.manana : grupos.tarde) : [];
    const propios = expandirTurnosAgrupados(obtenerTurnosPreferidos(registro.regla));
    let opciones = opcionesUnidad.filter((turno) => propios.includes(turno));
    const perteneceAUnidad = nivelCobertura(registro, unidad) < 2;
    if (!opciones.length && (perteneceAUnidad || !obtenerReglasAplicables(registro.regla).respetarPuesto.activa)) opciones = opcionesUnidad;
    const turnosUnicos = new Set((obtenerConfiguracionUnidad(unidad)?.turnos || []).filter((turno) =>
        turno !== "Vacaciones" && ["mañanas", "tardes"].includes(clasificarTurno(turno))
    ));
    opciones = opciones.filter((turno) => turnoCompatibleConProfesion(registro.regla, turno) && (!turnosUnicos.has(turno) || !usados.get(turno)));
    if (!opciones.length) return null;
    return opciones.slice().sort((a, b) => (usados.get(a) || 0) - (usados.get(b) || 0))[0];
}

function intentarAsignarCobertura(registro, dia, turno, unidad, fechasPeriodo) {
    if (!profesionPermitidaEnUnidad(unidad, registro.regla) || !turnoAsignableEnUnidad(unidad, turno) || !turnoCompatibleConProfesion(registro.regla, turno)) return false;
    const original = registro.turnosOriginalesPorFecha;
    const previo = original[dia];
    const normalizar = (turnos) => {
        const copia = [...turnos];
        aplicarReglasDescanso(copia, registro.regla, registro.limiteHoras, fechasPeriodo, registro.porcentaje, registro.indiceRotacion);
        return copia;
    };
    const base = normalizar(original);

    original[dia] = turno;
    const resultado = normalizar(original);
    // Los d\u00edas posteriores a\u00fan no revisados pueden pasar a descanso; los anteriores no deben cambiar.
    const sinConflicto = resultado.every((valor, indice) => {
        if (indice === dia) return valor === turno;
        // Los días ya fijados por una pareja no pueden alterarse.
        if (registro.parejaDias?.has(indice)) return valor === base[indice];
        if (indice > dia && valor === "Descanso") return true;
        return valor === base[indice];
    });

    let seguidos = 0;
    const trabaja = (valor) => !["Descanso", "Libre", "Vacaciones"].includes(valor);
    for (let i = dia; i >= 0 && trabaja(resultado[i]); i--) seguidos++;
    for (let i = dia + 1; i < resultado.length && trabaja(resultado[i]); i++) seguidos++;
    const maxSeguidos = Math.max(1, Number(registro.regla.maxTurnos) || 0);
    const excedeSeguidos = registro.regla.descanso !== false && registro.regla.maxTurnos && seguidos > maxSeguidos;

    if (!sinConflicto || excedeSeguidos) {
        original[dia] = previo;
        return false;
    }
    resultado.forEach((valor, indice) => { original[indice] = valor; });
    if (registro.unidad !== unidad) registro.unidadesPorDia[dia] = unidad;
    return true;
}

function agruparFechasPorMes(fechasPeriodo) {
    const meses = [];
    const porClave = new Map();
    fechasPeriodo.forEach((fecha, indiceFecha) => {
        const clave = fecha.valor.slice(0, 7);
        let mes = porClave.get(clave);
        if (!mes) {
            const fechaMes = new Date(`${fecha.valor}T00:00:00`);
            mes = {
                indice: meses.length,
                nombre: fechaMes.toLocaleDateString("es-ES", { month: "long", year: "numeric" }),
                fechas: []
            };
            mes.nombre = mes.nombre.charAt(0).toUpperCase() + mes.nombre.slice(1);
            porClave.set(clave, mes);
            meses.push(mes);
        }
        mes.fechas.push({ fecha, indiceFecha });
    });
    return meses;
}

function obtenerColorMesCuadrante(indice) {
    return ["#2563eb", "#0f766e", "#c2410c", "#7c3aed", "#be123c", "#4d7c0f"][indice % 6];
}

function renderizarCuadroGrupo(grupo, asignaciones, fechasPeriodo) {
    const gruposMostrados = grupo === "mañanas" ? ["mañanas", "tardes", "sin-turno"] : [grupo];
    const sinTurnoAlguno = (asignacion) => !asignacion.turnos.some((turno) => ["mañanas", "tardes", "noches"].includes(clasificarTurno(turno)));
    const tieneVacanteEnGrupo = (asignacion) => (asignacion.turnosOriginales || []).some((turnoOriginal, indice) => {
        if (!gruposMostrados.includes(clasificarTurno(turnoOriginal))) return false;
        const claveDia = claveCambioTurno(asignacion.empleado, fechasPeriodo[indice]?.valor);
        return Boolean(detallesCambiosManuales[claveDia]);
    });
    const asignacionesGrupo = asignaciones.filter((asignacion) => {
        if (grupo === "mañanas" && sinTurnoAlguno(asignacion)) return true;
        return asignacion.turnos.some((turno) => gruposMostrados.includes(clasificarTurno(turno))) || tieneVacanteEnGrupo(asignacion);
    });
    const nombresGrupo = {
        mañanas: "☀️ / 🌇 Turnos por unidad",
        tardes: "🌇 Tardes",
        noches: "🌙 Noches"
    };
    const bloque = document.createElement("section");
    bloque.className = "bloque-turnos";
    bloque.draggable = true;
    bloque.dataset.grupoTurnos = grupo;
    bloque.title = "Arrastra este cuadro para cambiar su orden";
    const titulo = document.createElement("h3");
    titulo.textContent = nombresGrupo[grupo];
    bloque.appendChild(titulo);

    const resumenGrupo = document.createElement("p");
    resumenGrupo.className = "resumen-grupo-turnos";
    resumenGrupo.textContent = `${asignacionesGrupo.length} ${asignacionesGrupo.length === 1 ? "persona" : "personas"} · ${fechasPeriodo.length} ${fechasPeriodo.length === 1 ? "día" : "días"}`;
    bloque.appendChild(resumenGrupo);

    if (!asignacionesGrupo.length) {
        bloque.classList.add("grupo-sin-datos");
        const vacio = document.createElement("p");
        vacio.className = "grupo-turnos-vacio";
        vacio.textContent = "No hay empleados asignados a este tipo de turno en el periodo seleccionado.";
        bloque.appendChild(vacio);
        cuadrosTurnos.appendChild(bloque);
        return;
    }

    const contenedor = document.createElement("div");
    contenedor.className = "tabla-contenedor";
    const crearTablaUnidad = () => {
        const tabla = document.createElement("table");
        const encabezado = document.createElement("tr");
        encabezado.innerHTML = "<th>Empleado</th>";
        fechasPeriodo.forEach((fecha) => {
            const celda = document.createElement("th");
            celda.textContent = fecha.etiqueta;
            encabezado.appendChild(celda);
        });
        const thead = document.createElement("thead");
        thead.appendChild(encabezado);
        tabla.appendChild(thead);
        const cuerpo = document.createElement("tbody");
        return { tabla, cuerpo };
    };
    const unidades = new Map();

    asignacionesGrupo.forEach((asignacion) => {
        if (!unidades.has(asignacion.unidad)) unidades.set(asignacion.unidad, []);
        unidades.get(asignacion.unidad).push(asignacion);
    });

    if (grupo === "mañanas" && !cargoFiltroActual && !unidadFiltroCuadro) {
        Object.keys(configuracionUnidades).forEach((unidad) => {
            if (!unidades.has(unidad)) unidades.set(unidad, []);
        });
    }

    ordenarUnidades(Array.from(unidades.entries()), ([unidad]) => unidad).forEach(([unidad, empleadosUnidad]) => {
        const diapositiva = document.createElement("div");
        diapositiva.className = "diapositiva-unidad";
        diapositiva.dataset.unidad = unidad;
        const meses = agruparFechasPorMes(fechasPeriodo);
        meses.forEach((mes) => {
            const bloqueMes = document.createElement("section");
            bloqueMes.className = `bloque-mes-cuadrante mes-cuadrante-${mes.indice % 6}`;
            bloqueMes.dataset.mes = mes.fechas[0].fecha.valor.slice(0, 7);
            bloqueMes.style.setProperty("--color-mes", obtenerColorMesCuadrante(mes.indice));

            const tituloMes = document.createElement("h4");
            tituloMes.className = "titulo-mes-cuadrante";
            tituloMes.textContent = mes.nombre;
            bloqueMes.appendChild(tituloMes);

            const { tabla, cuerpo } = crearTablaUnidad();
            const filaUnidad = document.createElement("tr");
            filaUnidad.className = "fila-unidad";
            const celdaUnidad = document.createElement("th");
            celdaUnidad.colSpan = mes.fechas.length + 1;
            celdaUnidad.textContent = `Unidad: ${unidad}`;
            celdaUnidad.style.setProperty("--color-unidad", empleadosUnidad[0]?.color || obtenerConfiguracionUnidad(unidad)?.color || COLOR_UNIDAD_PREDETERMINADO);
            filaUnidad.appendChild(celdaUnidad);
            cuerpo.appendChild(filaUnidad);

            if (!empleadosUnidad.length) {
                const filaVacia = document.createElement("tr");
                const celdaVacia = document.createElement("td");
                celdaVacia.colSpan = mes.fechas.length + 1;
                celdaVacia.textContent = "Sin personal asignado a esta unidad.";
                filaVacia.appendChild(celdaVacia);
                cuerpo.appendChild(filaVacia);
            }

            if (grupo === "mañanas") {
                const rolesConfigurados = [...new Set((obtenerConfiguracionUnidad(unidad)?.turnos || []).filter((turno) =>
                    turno !== "Vacaciones" && ["mañanas", "tardes"].includes(clasificarTurno(turno))
                ))];
                const roles = cargoFiltroActual
                    ? rolesConfigurados.filter((turno) => turnoCompatibleConProfesion({ cargo: cargoFiltroActual }, turno))
                    : rolesConfigurados;
                const filaCobertura = document.createElement("tr");
                filaCobertura.className = "fila-cobertura-roles";
                const etiquetaCobertura = document.createElement("th");
                etiquetaCobertura.scope = "row";
                etiquetaCobertura.textContent = cargoFiltroActual ? `Cobertura ${cargoFiltroActual}` : "Cobertura general";
                filaCobertura.appendChild(etiquetaCobertura);
                mes.fechas.forEach(({ fecha, indiceFecha }) => {
                    const asignados = roles.map((rol) => ({
                        rol,
                        cantidad: asignacionesActuales.filter((asignacion) =>
                            (!cargoFiltroActual || cargoDeEmpleado(asignacion.empleado) === cargoFiltroActual) &&
                            asignacion.turnos[indiceFecha] === rol &&
                            unidadesSonIguales(asignacion.unidadesPorDia?.[indiceFecha] || asignacion.unidad, unidad)
                        ).length
                    }));
                    const faltantes = asignados.filter(({ cantidad }) => cantidad === 0).map(({ rol }) => rol);
                    const duplicados = asignados.filter(({ cantidad }) => cantidad > 1).map(({ rol }) => rol);
                    const completa = roles.length > 0 && faltantes.length === 0 && duplicados.length === 0;
                    const sinRoles = roles.length === 0;
                    const celda = document.createElement("td");
                    celda.className = completa ? "cobertura-completa" : sinRoles ? "cobertura-sin-roles" : "cobertura-incompleta";
                    const mensajes = [];
                    if (faltantes.length) mensajes.push(`${faltantes.length === 1 ? "Falta" : "Faltan"}: ${faltantes.join(", ")}`);
                    if (duplicados.length) mensajes.push(`Duplicado: ${duplicados.join(", ")}`);
                    const estadoSinRoles = rolesConfigurados.length
                        ? `Sin turnos compatibles para ${cargoFiltroActual}`
                        : "Sin roles configurados";
                    celda.textContent = mensajes.join(" · ") || (completa ? "Cobertura completa" : estadoSinRoles);
                    celda.title = `${fecha.etiqueta}: ${mensajes.join("; ") || (completa ? `${roles.length} roles compatibles cubiertos` : estadoSinRoles)}`;
                    filaCobertura.appendChild(celda);
                });
                cuerpo.appendChild(filaCobertura);
            }

            const encabezado = tabla.querySelector("thead tr");
            encabezado.innerHTML = "<th>Empleado</th>";
            mes.fechas.forEach(({ fecha }) => {
                const celdaFecha = document.createElement("th");
                celdaFecha.textContent = fecha.etiqueta;
                encabezado.appendChild(celdaFecha);
            });

            gruposMostrados.forEach((grupoMostrado) => {
                const empleadosTurno = empleadosUnidad.filter((asignacion) => {
                    if (grupoMostrado === "sin-turno") return sinTurnoAlguno(asignacion);
                    return asignacion.turnos.some((turno) => clasificarTurno(turno) === grupoMostrado) ||
                        (grupoMostrado === "mañanas" && asignacion.turnos.includes("Vacaciones")) ||
                        (asignacion.turnosOriginales || []).some((turnoOriginal, indice) => {
                            const claveDia = claveCambioTurno(asignacion.empleado, fechasPeriodo[indice]?.valor);
                            return clasificarTurno(turnoOriginal) === grupoMostrado && Boolean(detallesCambiosManuales[claveDia]);
                        });
                });
                if (!empleadosTurno.length) return;

                const filaGrupoTurno = document.createElement("tr");
                filaGrupoTurno.className = "fila-grupo-turno";
                const celdaGrupoTurno = document.createElement("th");
                celdaGrupoTurno.colSpan = mes.fechas.length + 1;
                celdaGrupoTurno.textContent = { mañanas: "Mañanas", tardes: "Tardes", "sin-turno": "Sin turno asignado (pulsa una celda para asignar)" }[grupoMostrado];
                filaGrupoTurno.appendChild(celdaGrupoTurno);
                cuerpo.appendChild(filaGrupoTurno);

                empleadosTurno.forEach((asignacion) => {
                    const fila = document.createElement("tr");
                    fila.className = "fila-empleado-cuadrante";
                    const empleado = document.createElement("td");
                    empleado.textContent = asignacion.empleado;
                    fila.appendChild(empleado);
                    mes.fechas.forEach(({ fecha, indiceFecha }) => {
                        const turno = asignacion.turnos[indiceFecha];
                        const celda = document.createElement("td");
                        celda.className = "celda-turno-editable";
                        celda.dataset.turno = turno;
                        celda.dataset.empleado = asignacion.empleado;
                        celda.dataset.fecha = fecha.valor;
                        celda.title = "Pulsa para editar · arrastra para copiar (Alt: intercambiar) · clic derecho para borrar";

                        const claveDia = claveCambioTurno(asignacion.empleado, fecha.valor);
                        const detalleCambio = detallesCambiosManuales[claveDia];

                        const turnoVisibleEnGrupo = turno === "Vacaciones" ||
                            (grupoMostrado === "sin-turno"
                                ? ["Descanso", "Libre"].includes(turno)
                                : clasificarTurno(turno) === grupoMostrado);
                        if (turnoVisibleEnGrupo) {
                            const datos = obtenerDatosTurno(turno, asignacion.unidad, asignacion.regla);
                            if (datos) {
                                celda.draggable = true;
                                const codigo = document.createElement("strong");
                                codigo.className = "codigo-turno-cuadrante";
                                codigo.textContent = datos.codigo;
                                const horario = document.createElement("small");
                                horario.className = "horario-turno-cuadrante";
                                const horarioManual = horarioManualAplicable(asignacion, fecha.valor);
                                horario.textContent = horarioManual || datos.horario;
                                celda.append(codigo, horario);
                                const unidadDelDia = asignacion.unidadesPorDia?.[indiceFecha] || asignacion.unidad;
                                const referenciaUnidad = document.createElement("small");
                                referenciaUnidad.className = "unidad-turno-cuadrante";
                                referenciaUnidad.textContent = unidadDelDia;
                                celda.appendChild(referenciaUnidad);
                                if (asignacion.porcentaje < 100) {
                                    const parcial = document.createElement("small");
                                    parcial.className = "jornada-parcial-cuadrante";
                                    parcial.textContent = `Jornada ${asignacion.porcentaje}%`;
                                    celda.appendChild(parcial);
                                }
                            } else {
                                celda.textContent = turno;
                            }
                            if (detalleCambio) {
                                celda.classList.add("celda-turno-modificado");
                            }
                        } else {
                            celda.textContent = "-";
                            celda.classList.add("celda-sin-turno");
                        }
                        fila.appendChild(celda);
                    });
                    cuerpo.appendChild(fila);
                });
            });

            tabla.appendChild(cuerpo);
            const tablaContenedor = document.createElement("div");
            tablaContenedor.className = "tabla-contenedor";
            tablaContenedor.appendChild(tabla);
            bloqueMes.appendChild(tablaContenedor);
            diapositiva.appendChild(bloqueMes);
        });
        contenedor.appendChild(diapositiva);
    });

    contenedor.classList.add("ventana-carrusel");

    const desplazar = (sentido) => {
        contenedor.scrollBy({ left: sentido * contenedor.clientWidth, behavior: "smooth" });
    };
    const controles = document.createElement("div");
    controles.className = "controles-carrusel";
    [["\u25c0", -1, "Unidad anterior"], ["\u25b6", 1, "Unidad siguiente"]].forEach(([texto, sentido, etiqueta]) => {
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "boton boton-secundario boton-carrusel";
        boton.textContent = texto;
        boton.title = etiqueta;
        boton.setAttribute("aria-label", etiqueta);
        boton.addEventListener("click", () => desplazar(sentido));
        controles.appendChild(boton);
    });
    bloque.appendChild(controles);
    bloque.appendChild(contenedor);
    cuadrosTurnos.appendChild(bloque);
}

// ---- Modo manual: guardar, imprimir, descargar e informe ----
const NO_TRABAJA = ["Descanso", "Libre", "Vacaciones"];

function calcularInformeCuadro() {
    const festivos = obtenerFestivos();
    const filas = obtenerAsignacionesVisibles().map((asignacion) => {
        const turnos = asignacion.turnos;
        const fila = { empleado: asignacion.empleado, unidad: asignacion.unidad, jornada: asignacion.porcentaje,
            horas: asignacion.horas, maximo: null, dias: 0, descansos: 0, vacaciones: 0, especiales: 0, mananas: 0, tardes: 0, cambios: 0 };
        const regla = obtenerReglasAplicables(asignacion.regla).maxHorasAnuales;
        if (regla.activa) fila.maximo = regla.valor * (asignacion.porcentaje / 100) * (fechasPeriodoActual.length / 365);
        turnos.forEach((turno, i) => {
            const fecha = fechasPeriodoActual[i];
            if (turno === "Vacaciones") fila.vacaciones++;
            else if (NO_TRABAJA.includes(turno)) fila.descansos++;
            else {
                fila.dias++;
                if (esDiaEspecial(fecha, festivos)) fila.especiales++;
                const grupo = clasificarTurno(turno);
                if (grupo === "mañanas") fila.mananas++;
                else if (grupo === "tardes") fila.tardes++;
            }
            if (cambiosTurnosManuales[claveCambioTurno(asignacion.empleado, fecha.valor)]) fila.cambios++;
        });
        return fila;
    });
    return filas;
}

let informeGenerado = false;

function obtenerAvisosVisibles() {
    if (!unidadFiltroCuadro) return Array.from(avisosCobertura.entries());
    const empleadosVisibles = new Set(obtenerAsignacionesVisibles().map((asignacion) => asignacion.empleado));
    return Array.from(avisosCobertura.entries()).filter(([clave]) => {
        if (clave.startsWith(`${unidadFiltroCuadro} (`) || clave.startsWith(`Turno duplicado corregido: ${unidadFiltroCuadro} `) ||
            (clave.startsWith("Cambio manual incompatible con profesión:") && clave.endsWith(` en ${unidadFiltroCuadro}`))) return true;
        return Array.from(empleadosVisibles).some((empleado) =>
            clave.startsWith(`${empleado}: `) || clave === `Horas ajustadas al contrato: ${empleado}` ||
            clave.startsWith(`Cambio manual incompatible con profesión: ${empleado} en `)
        );
    });
}

function mostrarVistaCuadro(vista) {
    const informe = vista === "informe";
    document.getElementById("informeCuadro").hidden = !informe;
    cuadrosTurnos.hidden = informe;
    [["pestanaVistaCuadro", !informe], ["pestanaVistaInforme", informe]].forEach(([id, activa]) => {
        const boton = document.getElementById(id);
        boton.classList.toggle("activa", activa);
        boton.setAttribute("aria-selected", String(activa));
    });
}

function actualizarEstadoInforme() {
    const hay = obtenerAsignacionesVisibles().length > 0;
    document.getElementById("botonGenerarInforme").disabled = !hay;
    document.getElementById("botonDescargarInforme").disabled = !hay || !informeGenerado;
    document.getElementById("resultadoInforme").hidden = !informeGenerado || !hay;
    document.getElementById("textoInformeVacio").hidden = informeGenerado && hay;
}

function renderizarInformeCuadro() {
    const tabla = document.getElementById("tablaInforme");
    if (!tabla) return;
    if (!asignacionesActuales.length) {
        informeGenerado = false;
        actualizarEstadoInforme();
        return;
    }
    informeGenerado = true;
    const filas = calcularInformeCuadro();
    const titulo = document.querySelector("#resultadoInforme h3");
    if (titulo) {
        const unidad = unidadFiltroCuadro ? ` - ${unidadFiltroCuadro}` : " - Todas las unidades";
        const profesion = cargoFiltroActual ? ` - ${cargoFiltroActual}` : "";
        titulo.textContent = `Informe del cuadrante${unidad}${profesion}`;
    }
    const formato = (valor) => (Number.isFinite(valor) ? (Math.round(valor * 10) / 10).toLocaleString("es-ES") : "-");
    const cabeceras = ["Empleado", "Unidad", "Jornada", "Horas trabajadas", "Máx. periodo", "Diferencia", "Días trabajados", "Descansos", "Vacaciones", "Fin de semana / festivo", "Mañanas", "Tardes", "Cambios manuales"];
    tabla.innerHTML = "";
    const cabecera = tabla.createTHead().insertRow();
    cabeceras.forEach((texto) => cabecera.appendChild(Object.assign(document.createElement("th"), { textContent: texto })));
    const cuerpo = tabla.createTBody();
    filas.forEach((f) => {
        const fila = cuerpo.insertRow();
        const diferencia = f.maximo === null ? null : f.maximo - f.horas;
        [f.empleado, f.unidad, `${f.jornada}%`, formato(f.horas), formato(f.maximo), formato(diferencia), f.dias, f.descansos, f.vacaciones, f.especiales, f.mananas, f.tardes, f.cambios]
            .forEach((valor) => fila.insertCell().textContent = valor);
        if (diferencia !== null && diferencia < 0) fila.classList.add("fila-excedida");
    });
    const total = filas.reduce((acc, f) => {
        ["horas", "dias", "descansos", "vacaciones", "especiales", "mananas", "tardes", "cambios"].forEach((k) => { acc[k] += f[k]; });
        return acc;
    }, { horas: 0, dias: 0, descansos: 0, vacaciones: 0, especiales: 0, mananas: 0, tardes: 0, cambios: 0 });
    const pie = tabla.createTFoot().insertRow();
    ["Total", "", "", formato(total.horas), "", "", total.dias, total.descansos, total.vacaciones, total.especiales, total.mananas, total.tardes, total.cambios]
        .forEach((valor) => pie.insertCell().textContent = valor);

    const avisos = document.getElementById("avisosInforme");
    avisos.innerHTML = "";
    filas.filter((f) => f.maximo !== null && f.horas > f.maximo)
        .forEach((f) => avisos.appendChild(Object.assign(document.createElement("li"), { textContent: `${f.empleado} supera el máximo de horas del periodo por ${formato(f.horas - f.maximo)} h.` })));
    obtenerAvisosVisibles().forEach(([clave, dias]) => avisos.appendChild(Object.assign(document.createElement("li"), { textContent: describirAvisoGeneracion(clave, dias) })));
    actualizarEstadoInforme();
}

function descargarInformeCsv() {
    if (!obtenerAsignacionesVisibles().length || !fechasPeriodoActual.length) return;
    const filas = [["Empleado", "Unidad", "Jornada %", "Horas trabajadas", "Máx. periodo", "Días trabajados", "Descansos", "Vacaciones", "Fin de semana / festivo", "Mañanas", "Tardes", "Cambios manuales"]];
    calcularInformeCuadro().forEach((f) => filas.push([f.empleado, f.unidad, f.jornada, f.horas, f.maximo === null ? "" : Math.round(f.maximo * 10) / 10, f.dias, f.descansos, f.vacaciones, f.especiales, f.mananas, f.tardes, f.cambios]));
    const contenido = filas.map((fila) => fila.map((valor) => `"${String(valor ?? "").replace(/"/g, '""')}"`).join(";")).join("\n");
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(new Blob(["\ufeff", contenido], { type: "text/csv;charset=utf-8" }));
    const profesion = cargoFiltroActual ? `-${cargoFiltroActual}` : "";
    const unidad = unidadFiltroCuadro ? `-${unidadFiltroCuadro.replace(/[\\/:*?"<>|]/g, "-")}` : "";
    enlace.download = `informe${unidad}${profesion}-${fechasPeriodoActual[0].valor}-${fechasPeriodoActual.at(-1).valor}.csv`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
}

function imprimirEnVentanaEmergente(elemento, titulo, individual = false) {
    document.querySelector(".vista-previa-impresion")?.remove();

    const vista = document.createElement("section");
    vista.className = "vista-previa-impresion";
    vista.setAttribute("role", "dialog");
    vista.setAttribute("aria-modal", "true");
    vista.setAttribute("aria-label", `Vista previa: ${titulo}`);
    vista.tabIndex = -1;

    const barra = document.createElement("div");
    barra.className = "barra-vista-previa-impresion";
    const encabezado = document.createElement("strong");
    encabezado.textContent = titulo;
    const botonImprimir = document.createElement("button");
    botonImprimir.type = "button";
    botonImprimir.className = "boton boton-primario";
    botonImprimir.textContent = "Imprimir";
    const botonCerrar = document.createElement("button");
    botonCerrar.type = "button";
    botonCerrar.className = "boton boton-secundario";
    botonCerrar.textContent = "Cerrar";
    barra.append(encabezado, botonImprimir, botonCerrar);

    const contenido = document.createElement("div");
    contenido.className = "contenido-vista-previa-impresion";
    if (!individual) {
        const encabezadoImpresion = document.createElement("div");
        encabezadoImpresion.className = "encabezado-impresion-cuadro";
        const tituloImpresion = document.createElement("h1");
        tituloImpresion.textContent = tituloCuadro?.textContent || titulo;
        const detalleImpresion = document.createElement("p");
        detalleImpresion.textContent = cargoFiltroActual
            ? `Cuadro de ${cargoFiltroActual}`
            : "Cuadro de todo el personal";
        encabezadoImpresion.append(tituloImpresion, detalleImpresion);
        contenido.appendChild(encabezadoImpresion);
    }
    contenido.appendChild(elemento.cloneNode(true));
    vista.append(barra, contenido);
    document.body.appendChild(vista);
    vista.focus();

    const limpiarModoImpresion = () => {
        document.body.classList.remove("imprimiendo-vista-previa", "imprimiendo-individual");
    };
    const imprimir = () => {
        document.body.classList.add("imprimiendo-vista-previa");
        if (individual) document.body.classList.add("imprimiendo-individual");
        window.addEventListener("afterprint", limpiarModoImpresion, { once: true });
        try {
            window.print();
        } catch (error) {
            window.removeEventListener("afterprint", limpiarModoImpresion);
            limpiarModoImpresion();
            throw error;
        }
    };
    const cerrar = () => {
        document.removeEventListener("keydown", imprimirConAtajo);
        limpiarModoImpresion();
        vista.remove();
    };
    const imprimirConAtajo = (evento) => {
        if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === "p") {
            evento.preventDefault();
            imprimir();
        } else if (evento.key === "Escape") {
            cerrar();
        }
    };

    botonImprimir.addEventListener("click", imprimir);
    botonCerrar.addEventListener("click", cerrar);
    document.addEventListener("keydown", imprimirConAtajo);
}

// Imprime siempre la vista del cuadro, sin el informe.
function imprimirSoloCuadro() {
    document.body.classList.remove("imprimiendo-individual");
    mostrarVistaCuadro("cuadro");
    imprimirEnVentanaEmergente(document.getElementById("seccionCuadro"), "Cuadrante de turnos");
}

document.getElementById("pestanaVistaCuadro")?.addEventListener("click", () => mostrarVistaCuadro("cuadro"));
document.getElementById("pestanaVistaInforme")?.addEventListener("click", () => mostrarVistaCuadro("informe"));
document.getElementById("botonGenerarInforme")?.addEventListener("click", renderizarInformeCuadro);
document.getElementById("botonDescargarInforme")?.addEventListener("click", descargarInformeCsv);

function cargarCuadrosGuardados() {
    try {
        const datos = JSON.parse(localStorage.getItem(STORAGE_CUADROS_GUARDADOS_KEY) || "[]");
        return Array.isArray(datos) ? datos : [];
    } catch (error) {
        return [];
    }
}

let cuadrosGuardados = cargarCuadrosGuardados();

function renderizarCuadrosGuardados() {
    const selector = document.getElementById("cuadrosGuardados");
    if (!selector) return;
    selector.innerHTML = "";
    if (!cuadrosGuardados.length) selector.appendChild(new Option("Sin cuadros guardados", ""));
    cuadrosGuardados.forEach((cuadro) => selector.appendChild(new Option(cuadro.nombre, cuadro.id)));
    document.getElementById("botonRecuperarCuadro").disabled = !cuadrosGuardados.length;
    document.getElementById("botonEliminarCuadro").disabled = !cuadrosGuardados.length;
    actualizarBotonContinuidadSemanal();
}

function formatearFechaLocal(fecha) {
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    const dia = String(fecha.getDate()).padStart(2, "0");
    return `${anio}-${mes}-${dia}`;
}

function sumarDiasAFecha(fechaValor, dias) {
    const fecha = new Date(`${fechaValor}T00:00:00`);
    fecha.setDate(fecha.getDate() + dias);
    return formatearFechaLocal(fecha);
}

function diferenciaDiasEntreFechas(inicio, fin) {
    return Math.round((new Date(`${fin}T00:00:00`) - new Date(`${inicio}T00:00:00`)) / 86400000);
}

function esCuadroSemanalCompleto(cuadro) {
    if (!cuadro?.inicio || !cuadro?.fin || !cuadro?.turnos || typeof cuadro.turnos !== "object") return false;
    const dias = diferenciaDiasEntreFechas(cuadro.inicio, cuadro.fin) + 1;
    const inicioSemana = new Date(`${cuadro.inicio}T00:00:00`).getDay();
    const finSemana = new Date(`${cuadro.fin}T00:00:00`).getDay();
    return dias === 7 && inicioSemana === 1 && finSemana === 0;
}

function obtenerCuadrosParaContinuidadSemanal() {
    const semanales = cuadrosGuardados
        .filter(esCuadroSemanalCompleto)
        .sort((cuadroA, cuadroB) => cuadroA.inicio.localeCompare(cuadroB.inicio));
    if (semanales.length < 2) return null;

    const anterior = semanales.at(-2);
    const reciente = semanales.at(-1);
    return diferenciaDiasEntreFechas(anterior.inicio, reciente.inicio) === 7 ? [anterior, reciente] : null;
}

function construirSecuenciasContinuas(cuadroA, cuadroB) {
    const empleadosConSecuencia = new Set([
        ...Object.keys(cuadroA.turnos),
        ...Object.keys(cuadroB.turnos)
    ]);
    const secuencias = new Map();

    empleadosConSecuencia.forEach((empleado) => {
        const semanaA = cuadroA.turnos[empleado];
        const semanaB = cuadroB.turnos[empleado];
        if (!Array.isArray(semanaA) || !Array.isArray(semanaB) || semanaA.length !== 7 || semanaB.length !== 7) return;
        secuencias.set(empleado, [...semanaA, ...semanaB]);
    });
    return secuencias;
}

function obtenerDatoSecuenciaSemanal(cuadroA, cuadroB, campo, empleado, indice) {
    const cuadro = indice < 7 ? cuadroA : cuadroB;
    const valores = cuadro[campo]?.[empleado];
    return Array.isArray(valores) ? valores[indice % 7] : "";
}

function crearBotonContinuidadSemanal() {
    const barraManual = document.querySelector("#panelManual .barra-manual");
    if (!barraManual || document.getElementById("botonContinuidadSemanal")) return;

    const boton = document.createElement("button");
    boton.id = "botonContinuidadSemanal";
    boton.type = "button";
    boton.className = "boton boton-primario";
    boton.textContent = "Continuidad desde 2 cuadros";
    boton.title = "Repite la secuencia de dos cuadros semanales guardados";
    boton.addEventListener("click", generarContinuidadSemanalDesdeCuadros);
    barraManual.insertBefore(boton, document.getElementById("botonGuardarCuadro"));
}

function actualizarBotonContinuidadSemanal() {
    const boton = document.getElementById("botonContinuidadSemanal");
    if (!boton) return;
    boton.disabled = !obtenerCuadrosParaContinuidadSemanal();
}

function generarContinuidadSemanalDesdeCuadros() {
    const empleadosObjetivo = new Set(obtenerAsignacionesVisibles().map((asignacion) => asignacion.empleado));
    if (!empleadosObjetivo.size) {
        alert("Genera primero el cuadro de la profesión que quieres continuar.");
        return;
    }

    const cuadrosOrigen = obtenerCuadrosParaContinuidadSemanal();
    if (!cuadrosOrigen) {
        alert("Guarda dos cuadros consecutivos de lunes a domingo para generar la continuidad semanal.");
        return;
    }

    const [cuadroA, cuadroB] = cuadrosOrigen;
    const secuencias = construirSecuenciasContinuas(cuadroA, cuadroB);
    if (!secuencias.size) {
        alert("Los cuadros guardados no contienen secuencias completas de lunes a domingo.");
        return;
    }

    const inicioActual = fechasPeriodoActual[0]?.valor;
    const finReferencia = fechasPeriodoActual.at(-1)?.valor;
    const cuadroActualEsPosterior = fechasPeriodoActual.length === 7 &&
        inicioActual > cuadroB.fin &&
        new Date(`${inicioActual}T00:00:00`).getDay() === 1;
    const ultimoDia = cuadroActualEsPosterior && finReferencia ? finReferencia : cuadroB.fin;
    const inicio = sumarDiasAFecha(ultimoDia, 1);
    const fin = sumarDiasAFecha(inicio, 6);
    if (!confirm(`Se generará la semana continua del ${inicio} al ${fin} repitiendo la secuencia de «${cuadroA.nombre}» y «${cuadroB.nombre}». ¿Continuar?`)) return;

    const fechasDestino = obtenerFechasPeriodo(inicio, fin);
    const desplazamientoInicial = ((diferenciaDiasEntreFechas(cuadroA.inicio, inicio) % 14) + 14) % 14;
    registrarHistorialCambios();
    empleadosObjetivo.forEach((empleado) => fechasDestino.forEach((fecha) => {
        const clave = claveCambioTurno(empleado, fecha.valor);
        delete cambiosTurnosManuales[clave];
        delete horariosManualesTurnos[clave];
        delete detallesCambiosManuales[clave];
    }));
    guardarCambiosManuales();
    guardarHorariosManuales();
    guardarDetallesCambiosManuales();

    fechaInicioTurnos.value = inicio;

    fechasPeriodoManuales = true;
    fechaFinTurnos.value = fin;
    generarTurnos(() => {
        const empleadosSinSecuencia = [];
        obtenerAsignacionesVisibles().forEach((asignacion) => {
            const secuencia = secuencias.get(asignacion.empleado);
            if (!secuencia) {
                empleadosSinSecuencia.push(asignacion.empleado);
                return;
            }
            fechasDestino.forEach((fecha, indice) => {
                const indiceSecuencia = (desplazamientoInicial + indice) % secuencia.length;
                const turno = secuencia[indiceSecuencia];
                const clave = claveCambioTurno(asignacion.empleado, fecha.valor);
                const unidad = obtenerDatoSecuenciaSemanal(cuadroA, cuadroB, "unidades", asignacion.empleado, indiceSecuencia) || asignacion.unidad;
                const horario = obtenerDatoSecuenciaSemanal(cuadroA, cuadroB, "horarios", asignacion.empleado, indiceSecuencia);
                cambiosTurnosManuales[clave] = turno;
                if (horario) horariosManualesTurnos[clave] = horario;
                detallesCambiosManuales[clave] = {
                    turnoAnterior: asignacion.turnos[indice],
                    unidadAnterior: asignacion.unidadesPorDia?.[indice] || asignacion.unidad,
                    turnoNuevo: turno,
                    unidadNueva: ["Descanso", "Libre"].includes(turno) ? asignacion.unidad : unidad,
                    observacion: "",
                    ordenadoPor: "",
                    origen: "continuidad-semanal",
                    registradoEl: new Date().toISOString()
                };
            });
        });
        guardarCambiosManuales();
        guardarHorariosManuales();
        guardarDetallesCambiosManuales();
        generarTurnos(() => {
            if (empleadosSinSecuencia.length) {
                alert(`La continuidad se aplicó. Sin secuencia guardada para: ${empleadosSinSecuencia.join(", ")}; se mantiene la propuesta automática para esas personas.`);
            }
        });
    });
}

function guardarCuadroActual() {
    const asignacionesVisibles = obtenerAsignacionesVisibles();
    if (!asignacionesVisibles.length || !fechasPeriodoActual.length) return;
    const campoNombre = document.getElementById("nombreCuadroGuardar");
    const alcance = cargoFiltroActual ? ` ${cargoFiltroActual}` : "";
    const nombre = campoNombre.value.trim() || `Cuadrante${alcance} ${fechasPeriodoActual[0].valor} a ${fechasPeriodoActual.at(-1).valor}`;
    campoNombre.value = "";
    const cuadro = {
        id: String(Date.now()),
        nombre: nombre.trim(),
        inicio: fechasPeriodoActual[0].valor,
        fin: fechasPeriodoActual.at(-1).valor,
        cargo: cargoFiltroActual,
        unidad: "todas",
        turnos: Object.fromEntries(asignacionesVisibles.map((asignacion) => [asignacion.empleado, asignacion.turnos])),
        unidades: Object.fromEntries(asignacionesVisibles.map((asignacion) => [
            asignacion.empleado,
            fechasPeriodoActual.map((_, indice) => asignacion.unidadesPorDia?.[indice] || asignacion.unidad)
        ])),
        horarios: Object.fromEntries(asignacionesVisibles.map((asignacion) => [
            asignacion.empleado,
            fechasPeriodoActual.map((fecha) => horarioManualAplicable(asignacion, fecha.valor))
        ]))
    };
    cuadrosGuardados.push(cuadro);
    try {
        localStorage.setItem(STORAGE_CUADROS_GUARDADOS_KEY, JSON.stringify(cuadrosGuardados));
    } catch (error) {
        cuadrosGuardados.pop();
        alert("No se pudo guardar el cuadro: el almacenamiento del navegador está lleno.");
        return;
    }
    renderizarCuadrosGuardados();
    document.getElementById("cuadrosGuardados").value = cuadro.id;
    alert(`Cuadro «${cuadro.nombre}» guardado`);
}

// Recupera un cuadro guardado: genera la base automática y registra como cambios manuales las diferencias.
function recuperarCuadroGuardado() {
    const cuadro = cuadrosGuardados.find((item) => item.id === document.getElementById("cuadrosGuardados").value);
    if (!cuadro) return;
    aplicarCuadroGuardado(cuadro);
}

function aplicarCuadroGuardado(cuadro) {
    establecerFiltroProfesion(cuadro.cargo || "");
    if (fechaInicioTurnos) fechaInicioTurnos.value = cuadro.inicio;
    fechasPeriodoManuales = true;
    if (fechaFinTurnos) fechaFinTurnos.value = cuadro.fin;
    registrarHistorialCambios();
    const fechas = obtenerFechasPeriodo(cuadro.inicio, cuadro.fin);
    const empleadosGuardados = Object.keys(cuadro.turnos || {});
    empleadosGuardados.forEach((empleado) => fechas.forEach((fecha) => {
        const clave = claveCambioTurno(empleado, fecha.valor);
        delete cambiosTurnosManuales[clave];
        delete horariosManualesTurnos[clave];
        delete detallesCambiosManuales[clave];
    }));
    generarTurnos(() => {
        asignacionesActuales.forEach((asignacion) => {
            const turnosGuardados = cuadro.turnos[asignacion.empleado];
            if (!Array.isArray(turnosGuardados)) return;
            turnosGuardados.forEach((turno, indice) => {
                const fecha = fechas[indice];
                if (!fecha || typeof turno !== "string") return;
                const clave = claveCambioTurno(asignacion.empleado, fecha.valor);
                const unidadAnterior = asignacion.unidadesPorDia?.[indice] || asignacion.unidad;
                const unidadesGuardadas = cuadro.unidades?.[asignacion.empleado];
                const unidadNueva = unidadesGuardadas?.[indice] || asignacion.unidad;
                const turnoAnterior = asignacion.turnos[indice];
                if (turno !== turnoAnterior || !unidadesSonIguales(unidadNueva, unidadAnterior)) {
                    cambiosTurnosManuales[clave] = turno;
                    detallesCambiosManuales[clave] = {
                        turnoAnterior,
                        unidadAnterior,
                        turnoNuevo: turno,
                        unidadNueva,
                        observacion: "",
                        ordenadoPor: "",
                        origen: "cuadro-guardado",
                        registradoEl: new Date().toISOString()
                    };
                }

                const horarioGuardado = cuadro.horarios?.[asignacion.empleado]?.[indice] || "";
                if (horarioGuardado) horariosManualesTurnos[clave] = horarioGuardado;
            });
        });
        guardarCambiosManuales();
        guardarHorariosManuales();
        guardarDetallesCambiosManuales();
        generarTurnos();
    });
}

// Deja todas las celdas del cuadro en "Descanso" para asignar los turnos a mano (las vacaciones se respetan).
function limpiarCuadro() {
    if (!asignacionesActuales.length) {
        generarTurnos(() => limpiarCuadro());
        return;
    }
    const asignacionesVisibles = obtenerAsignacionesVisibles();
    if (!asignacionesVisibles.length || !fechasPeriodoActual.length) return;
    const alcance = cargoFiltroActual ? ` de ${cargoFiltroActual}` : "";
    if (!confirm(`¿Limpiar el cuadro${alcance}? Sus celdas quedarán libres para asignarlas manualmente (se puede deshacer).`)) return;
    registrarHistorialCambios();
    asignacionesVisibles.forEach((asignacion) => {
        fechasPeriodoActual.forEach((fecha, indice) => {
            if (asignacion.turnos[indice] === "Vacaciones") return;
            const clave = claveCambioTurno(asignacion.empleado, fecha.valor);
            cambiosTurnosManuales[clave] = "Descanso";
            delete horariosManualesTurnos[clave];
            delete detallesCambiosManuales[clave];
        });
    });
    guardarCambiosManuales();
    guardarHorariosManuales();
    guardarDetallesCambiosManuales();
    generarTurnos();
}

function generarContinuidadTurnos() {
    const asignacionesVisibles = obtenerAsignacionesVisibles();
    if (!asignacionesVisibles.length || !fechasPeriodoActual.length) {
        alert("Genera o carga primero el cuadro manual que quieres continuar.");
        return;
    }

    const ultimoDia = fechasPeriodoActual.at(-1);
    const cantidadDias = fechasPeriodoActual.length;
    const siguienteInicio = new Date(`${ultimoDia.valor}T00:00:00`);
    siguienteInicio.setDate(siguienteInicio.getDate() + 1);
    const formatearFecha = (fecha) => {
        const anio = fecha.getFullYear();
        const mes = String(fecha.getMonth() + 1).padStart(2, "0");
        const dia = String(fecha.getDate()).padStart(2, "0");
        return `${anio}-${mes}-${dia}`;
    };
    const siguienteFin = new Date(siguienteInicio);
    siguienteFin.setDate(siguienteFin.getDate() + cantidadDias - 1);
    const inicio = formatearFecha(siguienteInicio);
    const fin = formatearFecha(siguienteFin);

    const alcance = cargoFiltroActual ? ` de ${cargoFiltroActual}` : " de todo el personal";
    if (!confirm(`Se generará la continuidad${alcance} del ${inicio} al ${fin} usando el último turno de cada trabajador. ¿Continuar?`)) return;

    const semillas = {};
    asignacionesVisibles.forEach((asignacion) => {
        const turnosPermitidos = obtenerTurnosResponsabilidad(asignacion.unidad, asignacion.regla)
            .filter((turno) => !["Vacaciones", "Descanso", "Libre"].includes(turno));
        if (!turnosPermitidos.length) return;

        const ultimoTurno = [...asignacion.turnos].reverse()
            .find((turno) => turnosPermitidos.includes(turno));
        const posicion = turnosPermitidos.indexOf(ultimoTurno);
        if (posicion >= 0) semillas[asignacion.empleado] = (posicion + 1) % turnosPermitidos.length;
    });

    const fechasSiguientes = obtenerFechasPeriodo(inicio, fin);
    registrarHistorialCambios();
    asignacionesVisibles.forEach(({ empleado }) => fechasSiguientes.forEach((fecha) => {
        const clave = claveCambioTurno(empleado, fecha.valor);
        delete cambiosTurnosManuales[clave];
        delete horariosManualesTurnos[clave];
        delete detallesCambiosManuales[clave];
    }));
    guardarCambiosManuales();
    guardarHorariosManuales();
    guardarDetallesCambiosManuales();

    fechaInicioTurnos.value = inicio;

    fechasPeriodoManuales = true;
    fechaFinTurnos.value = fin;
    semillasContinuidad = semillas;
    generarTurnos();
}

function eliminarCuadroGuardado() {
    const id = document.getElementById("cuadrosGuardados").value;
    const cuadro = cuadrosGuardados.find((item) => item.id === id);
    if (!cuadro || !confirm(`¿Eliminar el cuadro «${cuadro.nombre}»?`)) return;
    cuadrosGuardados = cuadrosGuardados.filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_CUADROS_GUARDADOS_KEY, JSON.stringify(cuadrosGuardados));
    renderizarCuadrosGuardados();
}

function aplicarEstadoMapaAsignacion(activo) {
    const bloque = document.getElementById("bloqueMapaAsignacion");
    const boton = document.getElementById("alternarMapaAsignacion");
    if (!bloque || !boton) return;
    localStorage.setItem(STORAGE_MAPA_ASIGNACION_KEY, activo ? "1" : "0");
    bloque.hidden = !activo;
    boton.textContent = activo ? "Desactivar bloque" : "Activar bloque";
    boton.setAttribute("aria-expanded", String(activo));
    boton.classList.toggle("boton-activo", activo);
}

document.getElementById("alternarMapaAsignacion")?.addEventListener("click", () => {
    const bloque = document.getElementById("bloqueMapaAsignacion");
    aplicarEstadoMapaAsignacion(Boolean(bloque?.hidden));
});

function aplicarModoManual(activo) {
    localStorage.setItem(STORAGE_MODO_MANUAL_KEY, activo ? "1" : "0");
    const boton = document.getElementById("botonModoManual");
    boton.textContent = `Modo manual: ${activo ? "activado" : "desactivado"}`;
    boton.setAttribute("aria-pressed", String(activo));
    boton.classList.toggle("boton-activo", activo);
    document.getElementById("panelManual").hidden = !activo;
    [botonGenerar, botonActualizarCuadro].forEach((item) => { if (item) item.hidden = activo; });
}

function actualizarBotonesModoManual() {
    const hayCuadro = asignacionesActuales.length > 0;
    const hayCuadroVisible = obtenerAsignacionesVisibles().length > 0;
    const botonGuardar = document.getElementById("botonGuardarCuadro");
    const botonImprimir = document.getElementById("botonImprimirManual");
    const botonDescargar = document.getElementById("botonDescargarManual");
    const botonContinuidad = document.getElementById("botonContinuidadTurnos");
    if (botonGuardar) botonGuardar.disabled = !hayCuadroVisible;
    if (botonImprimir) botonImprimir.disabled = !hayCuadroVisible;
    if (botonDescargar) botonDescargar.disabled = !hayCuadroVisible;
    if (botonContinuidad) botonContinuidad.disabled = !hayCuadro;
    actualizarBotonContinuidadSemanal();
}

document.getElementById("botonModoManual")?.addEventListener("click", () => {
    const activar = document.getElementById("panelManual").hidden;
    aplicarModoManual(activar);
    // Al entrar en modo manual se parte de un cuadro generado si todavía no hay ninguno.
    if (activar && !asignacionesActuales.length && empleados.length) generarTurnosDesdeBoton();
});
// Vuelve a la propuesta automática del periodo descartando los cambios manuales de ese periodo.
function cargarCuadroBase() {
    const inicio = fechaInicioTurnos?.value || obtenerFechaInicioSemana();
    const fin = fechaFinTurnos?.value || obtenerFechaFinSemana();
    if (fin >= inicio) {
        const fechas = obtenerFechasPeriodo(inicio, fin);
        const empleadosVisibles = new Set(obtenerAsignacionesVisibles().map((asignacion) => asignacion.empleado));
        const claves = Array.from(empleadosVisibles).flatMap((empleado) => fechas.map((fecha) => claveCambioTurno(empleado, fecha.valor)))
            .filter((clave) => cambiosTurnosManuales[clave] !== undefined);
        if (claves.length) {
            if (!confirm("Se cargará la propuesta automática y se descartarán los cambios manuales del periodo (se puede deshacer). ¿Continuar?")) return;
            registrarHistorialCambios();
            claves.forEach((clave) => {
                delete cambiosTurnosManuales[clave];
                delete horariosManualesTurnos[clave];
                delete detallesCambiosManuales[clave];
            });
            guardarCambiosManuales();
            guardarHorariosManuales();
            guardarDetallesCambiosManuales();
        }
    }
    generarTurnos();
}
document.getElementById("botonCuadroBase")?.addEventListener("click", cargarCuadroBase);
document.getElementById("botonLimpiarCuadro")?.addEventListener("click", limpiarCuadro);
document.getElementById("botonContinuidadTurnos")?.addEventListener("click", generarContinuidadTurnos);
document.getElementById("botonGuardarCuadro")?.addEventListener("click", guardarCuadroActual);
document.getElementById("botonImprimirManual")?.addEventListener("click", imprimirSoloCuadro);
document.getElementById("botonDescargarManual")?.addEventListener("click", descargarCuadroCsv);
document.getElementById("botonRecuperarCuadro")?.addEventListener("click", recuperarCuadroGuardado);
document.getElementById("botonEliminarCuadro")?.addEventListener("click", eliminarCuadroGuardado);
crearBotonContinuidadSemanal();
renderizarCuadrosGuardados();
aplicarEstadoMapaAsignacion(localStorage.getItem(STORAGE_MAPA_ASIGNACION_KEY) !== "0");
aplicarModoManual(localStorage.getItem(STORAGE_MODO_MANUAL_KEY) === "1");

function establecerDetalleTresLineas(lineas) {
    if (!detalleCuadro) return;
    detalleCuadro.replaceChildren();
    lineas.forEach((texto, indice) => {
        const linea = document.createElement("span");
        linea.className = "cuadro-detalle-linea";
        linea.textContent = texto;
        detalleCuadro.appendChild(linea);
    });
}

function construirResumenTresLineas(asignaciones, fechasPeriodo, filtroUnidad, excedidos, cambiosEnPeriodo, avisosVisibles) {
    const etiquetaUnidad = filtroUnidad === "todas" ? "Todas las unidades" : filtroUnidad;
    const lineaPeriodo = `1. Periodo: ${fechasPeriodo[0]?.etiqueta || "-"} a ${fechasPeriodo[fechasPeriodo.length - 1]?.etiqueta || "-"} · ${asignaciones.length} empleados · ${new Set(asignaciones.map((asignacion) => asignacion.unidad)).size} unidades · ${fechasPeriodo.length} días.`;

    const coberturaPorUnidad = new Map();
    asignaciones.forEach((asignacion) => {
        fechasPeriodo.forEach((fecha, indiceFecha) => {
            const turno = asignacion.turnos[indiceFecha];
            if (!turno || ["Descanso", "Libre", "Vacaciones"].includes(turno)) return;
            const unidadDia = asignacion.unidadesPorDia?.[indiceFecha] || asignacion.unidad;
            if (!coberturaPorUnidad.has(unidadDia)) coberturaPorUnidad.set(unidadDia, new Map());
            const coberturaRol = coberturaPorUnidad.get(unidadDia);
            if (!coberturaRol.has(turno)) coberturaRol.set(turno, new Set());
            coberturaRol.get(turno).add(asignacion.empleado);
        });
    });

    const resumenUnidades = Array.from(coberturaPorUnidad.entries()).slice(0, 5).map(([unidad, coberturaRol]) => {
        const roles = Array.from(coberturaRol.entries()).slice(0, 6).map(([rol, empleados]) => {
            const nombres = Array.from(empleados).slice(0, 4);
            const extra = empleados.size > nombres.length ? ` +${empleados.size - nombres.length}` : "";
            return `${rol}: ${nombres.join(", ")}${extra}`;
        });
        return `${unidad} — ${roles.join("; ") || "sin roles laborales asignados"}`;
    });
    const lineaCobertura = `2. ${etiquetaUnidad} · Cobertura por unidad y rol: ${resumenUnidades.join(" · ") || "sin asignaciones laborales registradas"}.`;

    const incidencias = [];
    if (avisosVisibles.length) incidencias.push(`${avisosVisibles.length} avisos del generador`);
    if (cambiosEnPeriodo) incidencias.push(`${cambiosEnPeriodo} cambios manuales`);
    if (excedidos.length) incidencias.push(`${excedidos.length} excedidos de horas`);
    if (!incidencias.length) incidencias.push("sin incidencias");
    const lineaIncidencias = `3. Incidencias: ${incidencias.join(" · ")}.`;

    return [lineaPeriodo, lineaCobertura, lineaIncidencias];
}

function actualizarResumenCuadro(asignaciones, fechasPeriodo, filtroUnidad) {
    const hayCuadroVisible = asignaciones.length > 0 && fechasPeriodo.length > 0;
    const unidades = new Set(asignaciones.map((asignacion) => asignacion.unidad));
    const cambiosEnPeriodo = asignaciones.reduce((total, asignacion) => {
        return total + fechasPeriodo.filter((fecha, indice) => {
            return cambiosTurnosManuales[claveCambioTurno(asignacion.empleado, fecha.valor)] &&
                cambiosTurnosManuales[claveCambioTurno(asignacion.empleado, fecha.valor)] !== asignacion.turnos[indice];
        }).length;
    }, 0);
    const etiquetaUnidad = filtroUnidad === "todas" ? "todas las unidades" : filtroUnidad;
    const inicio = fechasPeriodo[0]?.etiqueta || "";
    const fin = fechasPeriodo[fechasPeriodo.length - 1]?.etiqueta || "";

    if (tituloCuadro) {
        const profesion = cargoFiltroActual ? ` de ${cargoFiltroActual}` : "";
        tituloCuadro.textContent = `Cuadrante${profesion} del ${inicio} al ${fin}`;
    }
    const excedidos = asignaciones.filter((asignacion) => asignacion.superaHoras).map((asignacion) => asignacion.empleado);
    const avisoHoras = excedidos.length ? ` · Aviso: superan el máximo de horas anuales (proporcional al periodo): ${excedidos.join(", ")}.` : "";
    const avisosVisibles = obtenerAvisosVisibles();
    const avisoCobertura = avisosVisibles.length
        ? ` · Avisos del generador: ${avisosVisibles.map(([clave, dias]) => describirAvisoGeneracion(clave, dias)).join(" ")}`
        : "";
    if (detalleCuadro) {
        establecerDetalleTresLineas(construirResumenTresLineas(
            asignaciones,
            fechasPeriodo,
            filtroUnidad,
            excedidos,
            cambiosEnPeriodo,
            avisosVisibles
        ));
        detalleCuadro.title = `${etiquetaUnidad}.${avisoHoras}${avisoCobertura}`;
    }
    if (estadoCuadro) {
        estadoCuadro.textContent = "Generado";
        estadoCuadro.className = "estado-cuadro estado-generado";
    }
    if (botonImprimirCuadro) botonImprimirCuadro.disabled = !hayCuadroVisible;
    if (botonDescargarCuadro) botonDescargarCuadro.disabled = !hayCuadroVisible;
    if (botonImagenCuadro) botonImagenCuadro.disabled = !hayCuadroVisible;
    if (informeGenerado) renderizarInformeCuadro(); else actualizarEstadoInforme();
    actualizarBotonesModoManual();
    if (metricaEmpleados) metricaEmpleados.textContent = asignaciones.length;
    if (metricaUnidades) metricaUnidades.textContent = unidades.size;
    if (metricaDias) metricaDias.textContent = fechasPeriodo.length;
    if (metricaCambios) metricaCambios.textContent = cambiosEnPeriodo;
}

function descargarCuadroCsv() {
    const asignacionesVisibles = obtenerAsignacionesVisibles();
    if (!asignacionesVisibles.length || !fechasPeriodoActual.length) return;

    const filas = [["Empleado", "Unidad", ...fechasPeriodoActual.map((fecha) => fecha.etiqueta)]];
    asignacionesVisibles.forEach((asignacion) => {
        filas.push([asignacion.empleado, asignacion.unidad, ...asignacion.turnos]);
    });

    const contenido = filas.map((fila) => fila.map((valor) => {
        const texto = String(valor ?? "").replace(/"/g, '""');
        return `"${texto}"`;
    }).join(";")).join("\n");
    const blob = new Blob(["\ufeff", contenido], { type: "text/csv;charset=utf-8" });
    const enlace = document.createElement("a");
    enlace.href = URL.createObjectURL(blob);
    const profesion = cargoFiltroActual ? `-${cargoFiltroActual}` : "";
    enlace.download = `cuadrante${profesion}-${fechasPeriodoActual[0].valor}-${fechasPeriodoActual.at(-1).valor}.csv`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
}

async function descargarCuadroImagen() {
    if (!obtenerAsignacionesVisibles().length || !fechasPeriodoActual.length) return;
    if (typeof html2canvas !== "function") {
        alert("No se pudo preparar la imagen. Comprueba la conexión a internet y vuelve a intentarlo.");
        return;
    }

    const textoOriginal = botonImagenCuadro?.textContent;
    const informeEstabaVisible = !document.getElementById("informeCuadro").hidden;
    if (botonImagenCuadro) {
        botonImagenCuadro.disabled = true;
        botonImagenCuadro.textContent = "Preparando...";
    }

    try {
        if (informeEstabaVisible) {
            mostrarVistaCuadro("cuadro");
            await new Promise((resolver) => requestAnimationFrame(resolver));
        }
        const canvas = await html2canvas(cuadrosTurnos, {
            backgroundColor: "#f7f9fc",
            scale: 2,
            useCORS: true
        });
        if (!canvas.width || !canvas.height) {
            throw new Error("La captura del cuadro no generó una imagen válida.");
        }
        const enlace = document.createElement("a");
        enlace.href = canvas.toDataURL("image/jpeg", 0.92);
        const profesion = cargoFiltroActual ? `-${cargoFiltroActual}` : "";
        enlace.download = `cuadrante${profesion}-${fechasPeriodoActual[0].valor}-${fechasPeriodoActual.at(-1).valor}.jpg`;
        enlace.click();
    } catch (error) {
        console.error("No se pudo descargar la imagen del cuadrante", error);
        alert("No se pudo preparar la imagen del cuadrante. Inténtalo de nuevo.");
    } finally {
        if (informeEstabaVisible) mostrarVistaCuadro("informe");
        if (botonImagenCuadro) {
            botonImagenCuadro.disabled = false;
            botonImagenCuadro.textContent = textoOriginal;
        }
    }
}

function iniciarArrastreCuadro(event) {
    const celdaOrigen = event.target.closest?.(".celda-turno-editable");
    if (celdaOrigen?.draggable) {
        arrastreTurno = { empleado: celdaOrigen.dataset.empleado, fecha: celdaOrigen.dataset.fecha };
        celdaOrigen.classList.add("celda-arrastrada");
        event.dataTransfer.effectAllowed = "copyMove";
        event.dataTransfer.setData("text/plain", "turno");
        return;
    }
    const bloque = event.target.closest(".bloque-turnos");
    if (!bloque) return;
    bloque.classList.add("arrastrando-cuadro");
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", bloque.dataset.grupoTurnos);
}

function permitirSoltarCuadro(event) {
    if (arrastreTurno) {
        const celda = event.target.closest(".celda-turno-editable");
        if (!celda) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = event.altKey ? "move" : "copy";
        cuadrosTurnos.querySelectorAll(".celda-destino").forEach((item) => item.classList.remove("celda-destino"));
        celda.classList.add("celda-destino");
        return;
    }
    const bloque = event.target.closest(".bloque-turnos");
    if (!bloque) return;
    event.preventDefault();
    bloque.classList.add("destino-cuadro");
    event.dataTransfer.dropEffect = "move";
}

function intercambiarTurnos(origen, destino) {
    const asignacionA = asignacionesActuales.find((item) => item.empleado === origen.empleado);
    const asignacionB = asignacionesActuales.find((item) => item.empleado === destino.empleado);
    const indiceA = fechasPeriodoActual.findIndex((fecha) => fecha.valor === origen.fecha);
    const indiceB = fechasPeriodoActual.findIndex((fecha) => fecha.valor === destino.fecha);
    if (!asignacionA || !asignacionB || indiceA < 0 || indiceB < 0) return;
    if (origen.empleado === destino.empleado && origen.fecha === destino.fecha) return;

    const turnoA = asignacionA.turnos[indiceA];
    const turnoB = asignacionB.turnos[indiceB];
    if (turnoA === turnoB) return;
    const unidadDia = (asignacion, indice) => asignacion.unidadesPorDia?.[indice] || asignacion.unidad;
    const unidadA = unidadDia(asignacionA, indiceA);
    const unidadB = unidadDia(asignacionB, indiceB);
    const trabaja = (turno) => !["Descanso", "Libre", "Vacaciones"].includes(turno);
    if ((trabaja(turnoB) && !profesionPermitidaEnUnidad(unidadB, asignacionA.regla)) ||
        (trabaja(turnoA) && !profesionPermitidaEnUnidad(unidadA, asignacionB.regla))) {
        alert("El intercambio no es posible: la profesión no está permitida en la unidad de destino.");
        return;
    }

    if ((obtenerProfesionExclusivaPorTurno(turnoB) && !turnoCompatibleConProfesion(asignacionA.regla, turnoB)) ||
        (obtenerProfesionExclusivaPorTurno(turnoA) && !turnoCompatibleConProfesion(asignacionB.regla, turnoA))) {
        alert("El intercambio no es posible: algún turno no corresponde a la profesión del empleado.");
        return;
    }
    if ((obtenerReglasAplicables(asignacionA.regla).vacacionesImpidenTurno.activa ||
        obtenerReglasAplicables(asignacionB.regla).vacacionesImpidenTurno.activa) &&
        (turnoA === "Vacaciones" || turnoB === "Vacaciones")) {
        alert("No se puede mover un día de vacaciones. Puedes desactivar la regla en Configuración de reglas.");
        return;
    }
    if (obtenerReglasAplicables(asignacionA.regla).respetarPuesto.activa ||
        obtenerReglasAplicables(asignacionB.regla).respetarPuesto.activa) {
        const permitido = (asignacion, turno, indiceDia) => turnoPermitidoParaEmpleado(asignacion.unidad, asignacion.regla, turno, asignacion.turnos[indiceDia]);
        if (!permitido(asignacionA, turnoB, indiceA) || !permitido(asignacionB, turnoA, indiceB)) {
            alert("El intercambio no es posible: algún turno no corresponde al puesto/cualificación del empleado.");
            return;
        }
    }

    registrarHistorialCambios();
    // Cada celda recibe el turno y la unidad de la otra; sus horarios manuales anteriores dejan de aplicar.
    [[origen, asignacionA, turnoA, turnoB, unidadA, unidadB], [destino, asignacionB, turnoB, turnoA, unidadB, unidadA]]
        .forEach(([celda, asignacion, anterior, nuevo, unidadAnterior, unidadNueva]) => {
            const clave = claveCambioTurno(celda.empleado, celda.fecha);
            cambiosTurnosManuales[clave] = nuevo;
            delete horariosManualesTurnos[clave];
            detallesCambiosManuales[clave] = {
                turnoAnterior: anterior,
                unidadAnterior,
                turnoNuevo: nuevo,
                unidadNueva: ["Descanso", "Libre"].includes(nuevo) ? asignacion.unidad : unidadNueva,
                observacion: "",
                ordenadoPor: "",
                registradoEl: new Date().toISOString()
            };
        });
    guardarCambiosManuales();
    guardarHorariosManuales();
    guardarDetallesCambiosManuales();

    generarTurnos();
}

function aplicarCambioCelda(empleado, fecha, turno, unidad, observacion) {
    const asignacion = asignacionesActuales.find((item) => item.empleado === empleado);
    const indice = fechasPeriodoActual.findIndex((item) => item.valor === fecha);
    if (!asignacion || indice < 0) return;
    const clave = claveCambioTurno(empleado, fecha);
    detallesCambiosManuales[clave] = {
        turnoAnterior: asignacion.turnos[indice],
        unidadAnterior: asignacion.unidadesPorDia?.[indice] || asignacion.unidad,
        turnoNuevo: turno,
        unidadNueva: ["Descanso", "Libre"].includes(turno) ? asignacion.unidad : unidad,
        observacion,
        ordenadoPor: "",
        registradoEl: new Date().toISOString()
    };
    cambiosTurnosManuales[clave] = turno;
    delete horariosManualesTurnos[clave];
}

function guardarYRegenerarManual() {
    guardarCambiosManuales();
    guardarHorariosManuales();
    guardarDetallesCambiosManuales();
    generarTurnos();
}

// Copia el turno (y la unidad del día) de la celda origen a la de destino; el origen se mantiene.
function copiarTurno(origen, destino) {
    const asignacionA = asignacionesActuales.find((item) => item.empleado === origen.empleado);
    const asignacionB = asignacionesActuales.find((item) => item.empleado === destino.empleado);
    const indiceA = fechasPeriodoActual.findIndex((fecha) => fecha.valor === origen.fecha);
    const indiceB = fechasPeriodoActual.findIndex((fecha) => fecha.valor === destino.fecha);
    if (!asignacionA || !asignacionB || indiceA < 0 || indiceB < 0) return;
    if (origen.empleado === destino.empleado && origen.fecha === destino.fecha) return;

    const turno = asignacionA.turnos[indiceA];
    if (turno === asignacionB.turnos[indiceB]) return;
    if (obtenerProfesionExclusivaPorTurno(turno) && !turnoCompatibleConProfesion(asignacionB.regla, turno)) {
        alert("La copia no es posible: el turno no corresponde a la profesión del empleado de destino.");
        return;
    }
    if (obtenerReglasAplicables(asignacionB.regla).vacacionesImpidenTurno.activa &&
        asignacionB.turnos[indiceB] === "Vacaciones") {
        alert("No se puede sobrescribir un día de vacaciones. Puedes desactivar la regla en Configuración de reglas.");
        return;
    }
    const unidad = asignacionA.unidadesPorDia?.[indiceA] || asignacionA.unidad;
    if (!["Descanso", "Libre", "Vacaciones"].includes(turno) && !profesionPermitidaEnUnidad(unidad, asignacionB.regla)) {
        alert("La copia no es posible: la profesión no está permitida en la unidad de destino.");
        return;
    }
    if (obtenerReglasAplicables(asignacionB.regla).respetarPuesto.activa &&
        !turnoPermitidoParaEmpleado(unidad, asignacionB.regla, turno, asignacionB.turnos[indiceB])) {
        alert("La copia no es posible: el turno no corresponde al puesto/cualificación del empleado de destino.");
        return;
    }
    const ocupante = obtenerOcupanteRolUnidad(unidad, turno, indiceB, [destino.empleado]);
    if (ocupante && !confirm(`${ocupante} ya tiene ${turno} en ${unidad} ese día. ¿Copiarlo igualmente a ${destino.empleado}?`)) return;

    registrarHistorialCambios();
    aplicarCambioCelda(destino.empleado, destino.fecha, turno, unidad, "");
    guardarYRegenerarManual();
}

// Borra el turno de una celda dejándola libre sin tocar al resto.
function borrarTurnoCelda(empleado, fecha) {
    const asignacion = asignacionesActuales.find((item) => item.empleado === empleado);
    const indice = fechasPeriodoActual.findIndex((item) => item.valor === fecha);
    if (!asignacion || indice < 0) return;
    const actual = asignacion.turnos[indice];
    if (["Libre", "Descanso"].includes(actual)) return;
    // "Libre" ya no es asignable: se borra dejando "Descanso".
    if (obtenerReglasAplicables(asignacion.regla).vacacionesImpidenTurno.activa && actual === "Vacaciones") {
        alert("No se puede borrar un día de vacaciones. Puedes desactivar la regla en Configuración de reglas.");
        return;
    }
    registrarHistorialCambios();
    aplicarCambioCelda(empleado, fecha, "Descanso", asignacion.unidad, "Turno borrado");
    delete detallesCambiosManuales[claveCambioTurno(empleado, fecha)];
    guardarYRegenerarManual();
}

function soltarCuadro(event) {
    event.preventDefault();
    if (arrastreTurno) {
        const origen = arrastreTurno;
        const celda = event.target.closest(".celda-turno-editable");
        arrastreTurno = null;
        if (celda) {
            const destino = { empleado: celda.dataset.empleado, fecha: celda.dataset.fecha };
            // Por defecto se copia; con Alt se intercambian las dos celdas.
            if (event.altKey) intercambiarTurnos(origen, destino);
            else copiarTurno(origen, destino);
        }
        limpiarEstadoArrastreCuadros();
        return;
    }
    const origen = event.dataTransfer.getData("text/plain");
    const destino = event.target.closest(".bloque-turnos");
    if (!origen || !destino || origen === destino.dataset.grupoTurnos) {
        limpiarEstadoArrastreCuadros();
        return;
    }

    const indiceOrigen = ordenCuadros.indexOf(origen);
    const indiceDestino = ordenCuadros.indexOf(destino.dataset.grupoTurnos);
    if (indiceOrigen < 0 || indiceDestino < 0) return;

    ordenCuadros.splice(indiceOrigen, 1);
    ordenCuadros.splice(indiceDestino, 0, origen);
    guardarOrdenCuadros();

    const bloqueOrigen = cuadrosTurnos.querySelector(`[data-grupo-turnos="${origen}"]`);
    if (indiceOrigen < indiceDestino) {
        destino.after(bloqueOrigen);
    } else {
        destino.before(bloqueOrigen);
    }
    limpiarEstadoArrastreCuadros();
}

function limpiarEstadoArrastreCuadros() {
    arrastreTurno = null;
    cuadrosTurnos?.querySelectorAll(".celda-arrastrada, .celda-destino").forEach((celda) => {
        celda.classList.remove("celda-arrastrada", "celda-destino");
    });
    cuadrosTurnos?.querySelectorAll(".bloque-turnos").forEach((bloque) => {
        bloque.classList.remove("arrastrando-cuadro", "destino-cuadro");
    });
}

function manejarClickCuadroTurnos(event) {
    const celda = event.target.closest(".celda-turno-editable");
    if (!celda) return;
    abrirEditorCambioTurno(celda.dataset.empleado, celda.dataset.fecha);
}

const FRANJAS_ACTIVIDAD = [
    { clave: "manana", turno: "mañanas", titulo: "Mañana", icono: "☀️", color: "#f59e0b", fondo: "#fffbeb", desde: "00:00", hasta: "15:00", inicioTurno: "07:00" },
    { clave: "tarde", turno: "tardes", titulo: "Tarde", icono: "🌤️", color: "#2563eb", fondo: "#eff6ff", desde: "15:00", hasta: "22:00", inicioTurno: "15:00" },
    { clave: "noche", turno: "noches", titulo: "Noche", icono: "🌙", color: "#6d28d9", fondo: "#f5f3ff", desde: "22:00", hasta: "24:00", inicioTurno: "22:00" }
];

// Las funciones con hora van a su franja; las que no tienen hora se anclan al inicio del turno seleccionado.
function agruparResponsabilidadesPorFranja(cargo, rol, turno = "") {
    const grupos = FRANJAS_ACTIVIDAD.map((franja) => ({ ...franja, items: [] }));
    const sinHora = { clave: "sinhora", titulo: "Sin hora asignada", icono: "🕒", color: "#64748b", fondo: "#f8fafc", items: [] };
    const franjaTurno = grupos.find((g) => g.turno === clasificarTurno(turno));
    obtenerResponsabilidadesActivas(cargo, rol).forEach((texto) => {
        const horario = obtenerHorarioResponsabilidad(cargo, rol, texto);
        const item = { texto, inicio: horario.inicio || "", fin: horario.fin || "", sugerida: false };
        let grupo = item.inicio ? grupos.find((g) => item.inicio >= g.desde && item.inicio < g.hasta) : null;
        if (!grupo && franjaTurno) {
            grupo = franjaTurno;
            item.inicio = franjaTurno.inicioTurno;
            item.sugerida = true;
        }
        (grupo || sinHora).items.push(item);
    });
    grupos.forEach((g) => g.items.sort((x, y) => x.inicio.localeCompare(y.inicio) || Number(x.sugerida) - Number(y.sugerida)));
    return [...grupos, sinHora].filter((g) => g.items.length);
}

function renderizarResponsabilidadesFicha() {
    const lista = document.getElementById("listaResponsabilidadesFicha");
    const titulo = document.getElementById("tituloResponsabilidadesFicha");
    if (!lista || !titulo) return;
    const cargo = reglasPorEmpleado[cambioTurnoActivo?.empleado]?.cargo || "Otros";
    const rol = document.getElementById("nuevoTurnoIndividual")?.value || "";
    titulo.textContent = `Funciones sugeridas para ${cargo}${rol ? ` · ${rol}` : ""}`;
    lista.innerHTML = "";
    const grupos = agruparResponsabilidadesPorFranja(cargo, rol, rol);
    if (!grupos.length) {
        const vacio = document.createElement("li");
        vacio.textContent = "Sin funciones definidas para este rol.";
        lista.appendChild(vacio);
    }
    grupos.forEach((grupo) => {
        const cabecera = document.createElement("li");
        cabecera.className = "franja-actividad";
        cabecera.style.borderLeftColor = grupo.color;
        cabecera.textContent = `${grupo.icono} ${grupo.titulo}`;
        lista.appendChild(cabecera);
        grupo.items.forEach((actividad) => {
            const item = document.createElement("li");
            item.textContent = `${actividad.inicio || actividad.fin ? `${actividad.inicio || "--:--"} - ${actividad.fin || "--:--"} · ` : ""}${actividad.texto}`;
            lista.appendChild(item);
        });
    });
}

function imprimirFichaTurno() {
    if (!cambioTurnoActivo) return;
    const escapar = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    const usuarios = [...document.querySelectorAll("#listaFichaAtencion .tarjeta-atencion")]
        .map((el) => `<div class="usuario"><strong>${escapar(el.children[0]?.textContent)}</strong><span>${escapar(el.children[1]?.textContent)}</span></div>`).join("")
        || '<p class="vacio">Sin usuarios asignados.</p>';
    const cargoFicha = reglasPorEmpleado[cambioTurnoActivo.empleado]?.cargo || "Otros";
    const rolFicha = document.getElementById("nuevoTurnoIndividual")?.value || "";
    const bloquesActividades = agruparResponsabilidadesPorFranja(cargoFicha, rolFicha, rolFicha).map((grupo) => `
<div class="franja" style="border-color:${grupo.color};background:${grupo.fondo}">
<div class="franja-titulo" style="background:${grupo.color}">${grupo.icono} ${escapar(grupo.titulo)}</div>
${grupo.items.map((a) => `<div class="actividad"><span class="hora" style="color:${grupo.color}">${escapar(a.inicio) || "--:--"} – ${escapar(a.fin) || "--:--"}</span><span>${escapar(a.texto)}</span></div>`).join("")}
</div>`).join("") || '<p class="vacio">Sin funciones definidas para este rol.</p>';
    const campo = (id) => document.getElementById(id);
    const opcion = (id) => campo(id)?.selectedOptions?.[0]?.textContent || campo(id)?.value || "";
    const ventana = window.open("", "_blank", "width=800,height=900");
    if (!ventana) {
        alert("El navegador ha bloqueado la ventana de impresión. Permite las ventanas emergentes.");
        return;
    }
    ventana.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Ficha de turno</title>
<style>
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:"Segoe UI",Arial,sans-serif;margin:0;padding:24px;color:#0f172a;font-size:13px}
.cabecera{background:linear-gradient(135deg,#1d4ed8,#0891b2);color:#fff;border-radius:14px;padding:16px 20px;margin-bottom:16px}
.cabecera h1{margin:0 0 4px;font-size:22px}.cabecera p{margin:0;opacity:.92}
h2{font-size:14px;margin:18px 0 8px;color:#1d4ed8;border-bottom:2px solid #dbeafe;padding-bottom:4px}
.datos{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.datos div{background:#f8fafc;border:1px solid #dbeafe;border-radius:10px;padding:8px 10px;font-weight:600}
.datos small{display:block;color:#64748b;font-weight:400;font-size:11px;margin-bottom:2px}
.nota{margin:8px 0 0}
.usuario{display:flex;flex-direction:column;gap:2px;padding:6px 10px;margin-bottom:5px;border-left:4px solid #2563eb;background:#f8fafc;border-radius:0 8px 8px 0}
.usuario span{color:#475569}
.franja{border:1px solid;border-radius:12px;margin-bottom:10px;overflow:hidden;page-break-inside:avoid}
.franja-titulo{color:#fff;font-weight:700;padding:5px 12px}
.actividad{display:flex;gap:12px;padding:6px 12px;border-top:1px solid rgba(15,23,42,.08)}
.hora{font-weight:700;min-width:110px;font-variant-numeric:tabular-nums}
.vacio{color:#64748b;font-style:italic}
.pie{margin-top:20px;display:flex;justify-content:space-between;color:#64748b;font-size:11px}
</style></head><body>
<div class="cabecera"><h1>Ficha de turno</h1><p>${escapar(campo("detalleCambioTurno")?.textContent)}</p></div>
<h2>Asignación</h2><div class="datos"><div><small>Turno</small>${escapar(opcion("nuevoTurnoIndividual"))}</div><div><small>Unidad</small>${escapar(opcion("unidadCambioTurno"))}</div><div><small>Horario</small>${escapar(campo("horarioManualCambioTurno")?.value) || "—"}</div></div>
<p class="nota"><strong>Observación:</strong> ${escapar(campo("observacionCambioTurno")?.value) || "—"}</p><p class="nota"><strong>Ordenado por:</strong> ${escapar(campo("ordenadoPorCambioTurno")?.value) || "—"}</p>
<h2>${escapar(campo("resumenFichaAtencion")?.textContent)}</h2>${usuarios}
<h2>Funciones por franja horaria · ${escapar(cargoFicha)} · ${escapar(rolFicha)}</h2>${bloquesActividades || '<p class="vacio">Sin funciones definidas para este rol.</p>'}
<div class="pie"><span>Organizador de Turnos</span><span>Impreso el ${escapar(new Date().toLocaleString("es-ES"))}</span></div>
</body></html>`);
    ventana.document.close();
    ventana.focus();
    ventana.print();
}
document.getElementById("imprimirFichaTurno")?.addEventListener("click", imprimirFichaTurno);

function renderizarFichaAtencion(unidad, turno) {
    renderizarResponsabilidadesFicha();
    const lista = document.getElementById("listaFichaAtencion");
    const resumen = document.getElementById("resumenFichaAtencion");
    if (!lista || !resumen) return;
    lista.innerHTML = "";
    const claveUnidad = Object.keys(usuariosPorUnidad).find((item) => unidadesSonIguales(item, unidad));
    const usuarios = (claveUnidad ? usuariosPorUnidad[claveUnidad] : []).filter((usuario) =>
        Object.values(obtenerRolesUsuario(usuario)).includes(turno)
    );
    resumen.textContent = `${unidad || "Sin unidad"} · Rol ${turno}: ${usuarios.length} usuario${usuarios.length === 1 ? "" : "s"}`;
    if (!usuarios.length) {
        const vacio = document.createElement("small");
        vacio.textContent = "No hay usuarios asignados a este rol en esta unidad.";
        lista.appendChild(vacio);
        return;
    }
    usuarios.forEach((usuario) => {
        const tarjeta = document.createElement("div");
        tarjeta.className = "tarjeta-atencion";
        const cabecera = document.createElement("strong");
        cabecera.textContent = `Hab. ${usuario.habitacion} · ${usuario.nombre} · ${usuario.sexo}`;
        const cuidados = document.createElement("span");
        cuidados.textContent = usuario.cuidados || "Sin cuidados indicados";
        tarjeta.append(cabecera, cuidados);
        lista.appendChild(tarjeta);
    });
}

function abrirEditorCambioTurno(empleado, fecha) {
    if (!modalCambioTurno || !nuevoTurnoIndividual) return;

    const asignacion = asignacionesActuales.find((item) => item.empleado === empleado);
    const indiceFecha = fechasPeriodoActual.findIndex((item) => item.valor === fecha);
    if (!asignacion || indiceFecha < 0) return;

    cambioTurnoActivo = { empleado, fecha, indiceFecha };
    const fechaTexto = fechasPeriodoActual[indiceFecha].etiqueta;
    detalleCambioTurno.textContent = `${empleado} · ${fechaTexto} · Turno actual: ${asignacion.turnos[indiceFecha]}`;
    nuevoTurnoIndividual.innerHTML = "";

    const reglaAsignacion = reglasPorEmpleado[empleado];
    [
        ...obtenerCatalogoTurnosEmpleado(reglaAsignacion)
            .filter((turno) => turnoCompatibleConProfesion(reglaAsignacion, turno.codigo))
            .map((turno) => turno.codigo),
        "Descanso"
    ].forEach((turno) => {
        const opcion = document.createElement("option");
        opcion.value = turno;
        opcion.textContent = turno;
        opcion.selected = turno === asignacion.turnos[indiceFecha];
        nuevoTurnoIndividual.appendChild(opcion);
    });

    if (unidadCambioTurno) {
        unidadCambioTurno.innerHTML = "";
        const unidadDelDia = asignacion.unidadesPorDia?.[indiceFecha] || asignacion.unidad;
        obtenerUnidadesTrabajoDisponibles(asignacion.unidad).forEach((unidad) => {
            const opcion = document.createElement("option");
            opcion.value = unidad;
            opcion.textContent = unidad;
            opcion.selected = unidadesSonIguales(unidad, unidadDelDia);
            unidadCambioTurno.appendChild(opcion);
        });
    }

    if (horarioManualCambioTurno) {
        horarioManualCambioTurno.value = horarioManualAplicable(asignacion, fecha) || obtenerHorarioFormatoTurno(asignacion.turnos[indiceFecha]);
    }

    const detalleExistente = detallesCambiosManuales[claveCambioTurno(empleado, fecha)];
    if (observacionCambioTurno) observacionCambioTurno.value = detalleExistente?.observacion || "";
    if (ordenadoPorCambioTurno) ordenadoPorCambioTurno.value = detalleExistente?.ordenadoPor || "";

    renderizarSugerenciasCobertura(empleado, fecha, indiceFecha, nuevoTurnoIndividual.value);
    const actualizarFichaAtencion = () => renderizarFichaAtencion(unidadCambioTurno?.value, nuevoTurnoIndividual.value);
    actualizarFichaAtencion();
    if (unidadCambioTurno) unidadCambioTurno.onchange = actualizarFichaAtencion;
    nuevoTurnoIndividual.onchange = () => {
        actualizarFichaAtencion();
        renderizarSugerenciasCobertura(empleado, fecha, indiceFecha, nuevoTurnoIndividual.value);
        if (horarioManualCambioTurno) {
            horarioManualCambioTurno.value = obtenerHorarioFormatoTurno(nuevoTurnoIndividual.value);
        }
    };
    modalCambioTurno.classList.remove("oculto");
    modalCambioTurno.setAttribute("aria-hidden", "false");
}

function cerrarEditorCambioTurno() {
    if (!modalCambioTurno) return;
    modalCambioTurno.classList.add("oculto");
    modalCambioTurno.setAttribute("aria-hidden", "true");
    cambioTurnoActivo = null;
}

function obtenerHorarioFormatoTurno(codigo) {
    if (codigo === "Descanso" || codigo === "Libre") return "No trabaja";
    const datos = obtenerCatalogoTurnosEmpleado(reglasPorEmpleado[cambioTurnoActivo?.empleado] || {}).find((item) => item.codigo === codigo);
    return datos?.horario || "";
}

function renderizarSugerenciasCobertura(empleadoObjetivo, fecha, indiceFecha, turnoSolicitado) {
    if (!listaSugerenciasCobertura) return;
    listaSugerenciasCobertura.innerHTML = "";

    const objetivo = asignacionesActuales.find((item) => item.empleado === empleadoObjetivo);
    const salidaSolicitada = obtenerHoraSalida(turnoSolicitado);
    const candidatos = asignacionesActuales
        .filter((item) => item.empleado !== empleadoObjetivo)
        .filter((item) => profesionPermitidaEnUnidad(item.unidad, item.regla))
        .filter((item) => (!obtenerProfesionExclusivaPorTurno(turnoSolicitado) || turnoCompatibleConProfesion(item.regla, turnoSolicitado)) &&
            (!obtenerReglasAplicables(item.regla).respetarPuesto.activa ||
                turnoPermitidoParaEmpleado(item.unidad, item.regla, turnoSolicitado)))
        .map((item) => {
            const turnoActual = item.turnos[indiceFecha];
            const libre = ["Descanso", "Vacaciones", "Libre"].includes(turnoActual);
            const mismaUnidad = objetivo && item.unidad === objetivo.unidad;
            const mismaFranja = clasificarTurno(turnoActual) === clasificarTurno(turnoSolicitado);
            const mismaHoraSalida = salidaSolicitada && salidaSolicitada === obtenerHoraSalida(turnoActual);
            const conflicto = !libre && (mismaFranja || turnoActual === turnoSolicitado);
            const capacidadSuficiente = item.porcentaje >= (objetivo?.porcentaje || 100);
            return { item, turnoActual, libre, mismaUnidad, mismaHoraSalida, capacidadSuficiente, conflicto };
        })
        .filter((candidato) => candidato.libre && !candidato.conflicto)
        .sort((a, b) => Number(b.libre) - Number(a.libre) || Number(b.mismaHoraSalida) - Number(a.mismaHoraSalida) || Number(b.mismaUnidad) - Number(a.mismaUnidad) || Number(b.capacidadSuficiente) - Number(a.capacidadSuficiente));

    if (!candidatos.length) {
        listaSugerenciasCobertura.textContent = "No hay personal libre disponible para este día.";
        return;
    }

    candidatos.slice(0, 3).forEach(({ item, turnoActual, libre, mismaUnidad, mismaHoraSalida }) => {
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "sugerencia-cobertura";
        boton.textContent = `${item.empleado} · ${libre ? "Libre" : turnoActual}${mismaHoraSalida ? " · misma salida" : ""}${mismaUnidad ? " · misma unidad" : ""}`;
        boton.addEventListener("click", () => {
            registrarHistorialCambios();
            cambiosTurnosManuales[claveCambioTurno(item.empleado, fecha)] = turnoSolicitado;
            guardarCambiosManuales();
            alert(`${item.empleado} ha sido propuesto para cubrir ${turnoSolicitado}.`);
        });
        listaSugerenciasCobertura.appendChild(boton);
    });
}

function obtenerIntervaloTurno(turno, regla, dia) {
    const entrada = (obtenerCatalogoTurnosEmpleado(regla), cacheGeneracion?.catalogos.get(regla || SIN_REGLA));
    let horas = entrada?.intervalos.get(turno);
    if (horas === undefined) {
        const datos = obtenerCatalogoTurnosEmpleado(regla).find((item) => item.codigo === turno);
        const m = datos?.horario?.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
        horas = m ? [Number(m[1]) * 60 + Number(m[2]), Number(m[3]) * 60 + Number(m[4])] : null;
        entrada?.intervalos.set(turno, horas);
    }
    if (!horas) return null;
    const inicio = dia * 1440 + horas[0];
    let fin = dia * 1440 + horas[1];
    if (fin <= inicio) fin += 1440;
    return { inicio, fin };
}

function calcularHorasTurnos(turnos, regla) {
    const minutos = turnos.reduce((total, turno, dia) => {
        const intervalo = obtenerIntervaloTurno(turno, regla, dia);
        return total + (intervalo ? intervalo.fin - intervalo.inicio : 0);
    }, 0);
    return minutos / 60;
}

function obtenerIniciosSemanasCompletas(fechasPeriodo) {
    return Array.from(
        { length: Math.floor(fechasPeriodo.length / 7) },
        (_, indice) => indice * 7
    );
}

function ordenarIndicesParaDescanso(indices, fechasPeriodo, indiceRotacion) {
    // Prioriza mover el descanso a días laborables y rota la elección entre empleados.
    const entreSemana = [];
    const finDeSemana = [];
    indices.forEach((indice) => {
        const dia = obtenerDiaSemanaFecha(fechasPeriodo[indice].valor);
        (dia === 0 || dia === 6 ? finDeSemana : entreSemana).push(indice);
    });
    const rotar = (lista) => {
        if (!lista.length) return lista;
        const desplazamiento = Math.abs(indiceRotacion) % lista.length;
        return lista.map((_, indice) => lista[(indice + desplazamiento) % lista.length]);
    };
    return [...rotar(entreSemana), ...rotar(finDeSemana)];
}

function aplicarReglasDescanso(turnos, regla, limiteHoras, fechasPeriodo, porcentaje, indiceRotacion = 0, reglasAplicables = obtenerReglasAplicables(regla)) {
    const { descansoEntreTurnos, descansoSemanal, maxHorasAnuales, maxHorasSemanales, maxHorasMensuales } = reglasAplicables;
    const iniciosSemanas = obtenerIniciosSemanasCompletas(fechasPeriodo);

    if (descansoEntreTurnos.activa) {
        const minimo = descansoEntreTurnos.valor * 60;
        let finPrevio = null;
        turnos.forEach((turno, dia) => {
            const intervalo = obtenerIntervaloTurno(turno, regla, dia);
            if (!intervalo) return;
            if (finPrevio !== null && intervalo.inicio - finPrevio < minimo) {
                turnos[dia] = "Descanso";
                return;
            }
            finPrevio = intervalo.fin;
        });
    }

    if (descansoSemanal.activa) {
        const minimo = descansoSemanal.valor * 60;
        iniciosSemanas.forEach((inicio, indiceSemana) => {
            for (let intento = 0; intento < 7; intento++) {
                let cursor = inicio * 1440;
                let mejorDescanso = 0;
                for (let dia = inicio; dia < inicio + 7; dia++) {
                    const intervalo = obtenerIntervaloTurno(turnos[dia], regla, dia);
                    if (!intervalo) continue;
                    mejorDescanso = Math.max(mejorDescanso, intervalo.inicio - cursor);
                    cursor = intervalo.fin;
                }
                mejorDescanso = Math.max(mejorDescanso, (inicio + 7) * 1440 - cursor);
                if (mejorDescanso >= minimo) break;

                const diasSemana = Array.from({ length: 7 }, (_, indice) => inicio + indice);
                const candidato = ordenarIndicesParaDescanso(diasSemana, fechasPeriodo, indiceRotacion + indiceSemana)
                    .find((dia) => obtenerIntervaloTurno(turnos[dia], regla, dia));
                if (candidato === undefined) break;
                turnos[candidato] = "Descanso";
            }
        });
    }

    const horasEnDias = (indices) => indices.reduce((total, dia) => {
        const intervalo = obtenerIntervaloTurno(turnos[dia], regla, dia);
        return total + (intervalo ? intervalo.fin - intervalo.inicio : 0);
    }, 0) / 60;
    // Quita un día trabajado por bloque de 7 días, de forma rotatoria, hasta cumplir el límite.
    const recortarHoras = (indices, limite) => {
        for (let ronda = 0; horasEnDias(indices) > limite && ronda < indices.length; ronda++) {
            let huboCambio = false;
            for (let inicio = 0; inicio < indices.length; inicio += 7) {
                if (horasEnDias(indices) <= limite) break;
                const bloque = indices.slice(inicio, inicio + 7);
                const candidato = ordenarIndicesParaDescanso(bloque, fechasPeriodo, indiceRotacion + ronda + inicio / 7)
                    .find((dia) => obtenerIntervaloTurno(turnos[dia], regla, dia));
                if (candidato === undefined) continue;
                turnos[candidato] = "Descanso";
                huboCambio = true;
            }
            if (!huboCambio) break;
        }
    };
    const proporcion = (porcentaje ?? 100) / 100;

    if (maxHorasSemanales.activa) {
        iniciosSemanas.forEach((inicio) => {
            recortarHoras(Array.from({ length: 7 }, (_, k) => inicio + k), maxHorasSemanales.valor * proporcion);
        });
    }

    if (maxHorasMensuales.activa && fechasPeriodo) {
        const diasPorMes = new Map();
        fechasPeriodo.forEach((fecha, dia) => {
            const mes = fecha.valor.slice(0, 7);
            if (!diasPorMes.has(mes)) diasPorMes.set(mes, []);
            diasPorMes.get(mes).push(dia);
        });
        diasPorMes.forEach((indices, mes) => {
            const [anio, numeroMes] = mes.split("-").map(Number);
            const diasDelMes = new Date(anio, numeroMes, 0).getDate();
            recortarHoras(indices, maxHorasMensuales.valor * proporcion * (indices.length / diasDelMes));
        });
    }

    if (maxHorasAnuales.activa && Number.isFinite(limiteHoras)) {
        recortarHoras(turnos.map((_, dia) => dia), limiteHoras);
    }
}

function obtenerPorcentajeJornada(regla) {
    const porcentaje = Number(regla?.porcentajeHorasMes);
    return Number.isFinite(porcentaje) ? Math.min(Math.max(porcentaje, 0), 100) : 100;
}

function obtenerHoraSalida(turno) {
    const datos = obtenerCatalogoTurnosEmpleado({}).find((item) => item.codigo === turno);
    if (!datos || !datos.horario.includes("-")) return "";
    return datos.horario.split("-")[1].trim();
}

// Devuelve quién ocupa ya el rol (único por unidad y día) en la unidad indicada, si lo hay.
function obtenerOcupanteRolUnidad(unidad, turno, indiceDia, excluidos = []) {
    const turnosUnidad = obtenerConfiguracionUnidad(unidad)?.turnos || [];
    if (!turnosUnidad.includes(turno) || !["mañanas", "tardes"].includes(clasificarTurno(turno))) return null;
    const ocupante = asignacionesActuales.find((item) =>
        !excluidos.includes(item.empleado) &&
        item.turnos[indiceDia] === turno &&
        unidadesSonIguales(item.unidadesPorDia?.[indiceDia] || item.unidad, unidad)
    );
    return ocupante?.empleado || null;
}

function guardarCambioTurnoIndividual() {
    if (!cambioTurnoActivo || !nuevoTurnoIndividual) return;
    const { empleado, fecha, indiceFecha } = cambioTurnoActivo;
    const asignacion = asignacionesActuales.find((item) => item.empleado === empleado);
    const turnoAnterior = asignacion?.turnos[indiceFecha] || "";
    const unidadAnterior = asignacion?.unidadesPorDia?.[indiceFecha] || asignacion?.unidad || "";

    if (asignacion && !turnoCompatibleConProfesion(asignacion.regla, nuevoTurnoIndividual.value)) {
        const profesionExclusiva = obtenerProfesionExclusivaPorTurno(nuevoTurnoIndividual.value);
        alert(profesionExclusiva
            ? `${nuevoTurnoIndividual.value} es exclusivo de ${profesionExclusiva} y no se puede asignar a ${empleado} (${asignacion.regla.cargo || "Otros"}).`
            : `${nuevoTurnoIndividual.value} no corresponde a la profesión de ${empleado} (${asignacion.regla.cargo || "Otros"}).`);
        return;
    }

    const unidadSeleccionada = unidadCambioTurno?.value.trim();
    if (obtenerReglasAplicables(asignacion?.regla).respetarPuesto.activa && asignacion) {
        const unidadDestino = unidadSeleccionada || asignacion.unidad;
        if (!turnoPermitidoParaEmpleado(unidadDestino, asignacion.regla, nuevoTurnoIndividual.value, turnoAnterior)) {
            alert(`El turno ${nuevoTurnoIndividual.value} no corresponde al puesto/cualificación de ${empleado}. Puedes desactivar la regla en Configuración de reglas.`);
            return;
        }
    }

    const unidadFinal = unidadSeleccionada || asignacion?.unidadesPorDia?.[indiceFecha] || asignacion?.unidad;
    if (asignacion && !["Descanso", "Libre", "Vacaciones"].includes(nuevoTurnoIndividual.value) &&
        !profesionPermitidaEnUnidad(unidadFinal, asignacion.regla)) {
        alert(`La profesión de ${empleado} no está permitida en ${unidadFinal}.`);
        return;
    }
    if (asignacion && !["Descanso", "Libre", "Vacaciones"].includes(nuevoTurnoIndividual.value)) {
        const turnosPropuestos = [...asignacion.turnos];
        turnosPropuestos[indiceFecha] = nuevoTurnoIndividual.value;
        const incumplimientosActuales = new Set(obtenerIncumplimientosReglasRol(asignacion.turnos)
            .map(({ indice, rol }) => `${indice}:${rol}`));
        const nuevoIncumplimiento = obtenerIncumplimientosReglasRol(turnosPropuestos)
            .find(({ indice, rol }) => !incumplimientosActuales.has(`${indice}:${rol}`));
        if (nuevoIncumplimiento) {
            alert(`La regla del rol ${nuevoIncumplimiento.rol} permite un máximo de ${nuevoIncumplimiento.limite} días consecutivos.`);
            return;
        }
    }
    const ocupante = obtenerOcupanteRolUnidad(unidadFinal, nuevoTurnoIndividual.value, indiceFecha, [empleado]);
    if (ocupante && !confirm(`${ocupante} ya tiene ${nuevoTurnoIndividual.value} en ${unidadFinal} ese día. ¿Asignarlo igualmente a ${empleado}?`)) return;

    registrarHistorialCambios();
    cambiosTurnosManuales[claveCambioTurno(empleado, fecha)] = nuevoTurnoIndividual.value;
    guardarCambiosManuales();

    const claveHorario = claveCambioTurno(empleado, fecha);
    const horarioTexto = horarioManualCambioTurno?.value.trim() || "";
    const horarioPredeterminado = obtenerHorarioFormatoTurno(nuevoTurnoIndividual.value);
    if (horarioTexto && horarioTexto !== horarioPredeterminado) {
        horariosManualesTurnos[claveHorario] = horarioTexto;
    } else {
        delete horariosManualesTurnos[claveHorario];
    }
    guardarHorariosManuales();

    const claveDetalle = claveCambioTurno(empleado, fecha);
    const observacion = observacionCambioTurno?.value.trim() || "";
    const ordenadoPor = ordenadoPorCambioTurno?.value.trim() || "";
    // La unidad elegida vale solo para este día; la unidad base del empleado no cambia.
    const unidadNueva = unidadSeleccionada || unidadAnterior;
    const huboCambio = nuevoTurnoIndividual.value !== turnoAnterior || !unidadesSonIguales(unidadNueva, unidadAnterior);
    if (observacion || ordenadoPor || huboCambio) {
        detallesCambiosManuales[claveDetalle] = {
            turnoAnterior,
            unidadAnterior,
            turnoNuevo: nuevoTurnoIndividual.value,
            unidadNueva,
            observacion,
            ordenadoPor,
            registradoEl: new Date().toISOString()
        };
    } else {
        delete detallesCambiosManuales[claveDetalle];
    }
    guardarDetallesCambiosManuales();

    cerrarEditorCambioTurno();
    generarTurnos();
}

function clasificarTurno(turno) {
    const codigo = String(turno || "").trim().toUpperCase();
    if (codigo === "ENF.M") return "mañanas";
    if (codigo === "ENF-T") return "tardes";
    if (/^M|^CM$|^CD|^RF/.test(turno)) return "mañanas";
    if (/^T|^CT$/.test(turno)) return "tardes";
    if (/^N/.test(turno)) return "noches";
    return "otros";
}

// Los turnos preferidos nunca incluyen códigos que no correspondan a la profesión; si no queda ninguno se busca uno válido.
function obtenerTurnosPreferidos(regla) {
    const turnos = obtenerTurnosPreferidosBase(regla);
    if (regla?.perfilProfesionActivo === false) {
        return turnos.filter((turno) => turnoCompatibleConProfesion(regla, turno));
    }
    const validos = turnos.filter((turno) => turnoCompatibleConProfesion(regla, turno));
    if (validos.length) return validos;
    const perfil = obtenerPerfilProfesion(regla?.cargo);
    const alternativo = [...perfil.preferidos, ...obtenerCatalogoTurnosEmpleado(regla).map((turno) => turno.codigo)]
        .find((codigo) => codigo !== "Vacaciones" && turnoCompatibleConProfesion(regla, codigo));
    return alternativo ? [alternativo] : validos;
}

function obtenerTurnosPreferidosBase(regla) {
    if (Array.isArray(regla.turnosPreferidos) && regla.turnosPreferidos.length) {
        const catalogoEmpleado = obtenerCatalogoTurnosEmpleado(regla);
        const turnosValidos = expandirTurnosAgrupados(regla.turnosPreferidos).filter((turno) =>
            catalogoEmpleado.some((item) => item.codigo === turno)
        );
        if (turnosValidos.length) return turnosValidos;
    }

    if (regla.turnoPreferido) {
        if (regla.turnoPreferido === "Mañana") return ["M1"];
        if (regla.turnoPreferido === "Tarde") return ["T1"];
        if (regla.turnoPreferido === "M1 / M2") return ["M1", "M2"];
        if (regla.turnoPreferido === "M4 / M5") return ["M4", "M5"];
        if (regla.turnoPreferido === "T1 / T2") return ["T1", "T2"];
        if (obtenerCatalogoTurnosEmpleado(regla).some((item) => item.codigo === regla.turnoPreferido)) {
            return [regla.turnoPreferido];
        }
    }

    return ["M1"];
}

function ordenarCodigosTurno(codigoA, codigoB) {
    const grupoA = String(codigoA).match(/^[A-Za-z]+/)?.[0] || "";
    const grupoB = String(codigoB).match(/^[A-Za-z]+/)?.[0] || "";
    const numeroA = Number(String(codigoA).match(/\d+/)?.[0] || 0);
    const numeroB = Number(String(codigoB).match(/\d+/)?.[0] || 0);
    return grupoA.localeCompare(grupoB, "es") || numeroA - numeroB || String(codigoA).localeCompare(String(codigoB), "es");
}

function obtenerCatalogoTurnosEmpleado(regla) {
    const cache = cacheGeneracion?.catalogos;
    const clave = regla || SIN_REGLA;
    const guardado = cache?.get(clave);
    if (guardado) return guardado.lista;

    const personalizados = Array.isArray(regla?.reglasPersonalizadas) ? regla.reglasPersonalizadas : [];
    const vistos = new Set();
    const lista = [...catalogoTurnos, ...rolesPersonalizadosGuardados, ...personalizados].filter((turno) => {
        if (vistos.has(turno.codigo)) return false;
        vistos.add(turno.codigo);
        return true;
    });
    cache?.set(clave, { lista, intervalos: new Map() });
    return lista;
}

const SIN_REGLA = {};

function normalizarTurnosParaUnidad(unidad, turnos) {
    const grupos = obtenerGruposTurnosUnidad(unidad, {
        reglaResponsableUnidad4: true,
        reglaResponsableUnidad5: true
    });
    if (!grupos) return turnos;

    const reglasEmpleado = empleadoActivo.nombre ? reglasPorEmpleado[empleadoActivo.nombre] : {};
    const personalizados = Array.isArray(reglasEmpleado?.reglasPersonalizadas)
        ? reglasEmpleado.reglasPersonalizadas.map((turno) => turno.codigo)
        : [];
    const permitidos = new Set([...grupos.manana, ...grupos.tarde, ...personalizados, "Vacaciones"]);
    const compatibles = turnos.filter((turno) => permitidos.has(turno));
    if (compatibles.length) return compatibles;

    return [grupos.manana[0]];
}

function turnoPermitidoParaEmpleado(unidad, regla, turno, turnoActual = "") {
    if (["Descanso", "Libre", "Vacaciones"].includes(turno)) return true;
    if (!turnoCompatibleConProfesion(regla, turno)) return false;
    if (turno === turnoActual) return true;
    if (!turnoAsignableEnUnidad(unidad, turno)) return false;
    if (obtenerTurnosResponsabilidad(unidad, regla).includes(turno)) return true;
    if (diasPorRol.some((item) => item.codigo === turno && reglasPorEmpleado[item.empleado] === regla)) return true;
    // Los empleados de la unidad pueden cubrir cualquier turno configurado en ella.
    const grupos = obtenerGruposTurnosUnidad(unidad, regla);
    return Boolean(grupos && [...grupos.manana, ...grupos.tarde].includes(turno));
}

function turnoAsignableEnUnidad(unidad, turno) {
    if (["Descanso", "Libre", "Vacaciones"].includes(turno)) return true;
    const configuracion = obtenerConfiguracionUnidad(unidad);
    if (!configuracion || !Array.isArray(configuracion.turnos)) return true;
    return configuracion.turnos.includes(turno);
}

function obtenerTurnosResponsabilidad(unidad, regla) {
    const grupos = obtenerGruposTurnosUnidad(unidad, regla);
    const preferidos = obtenerTurnosPreferidos(regla);
    if (!grupos) return preferidos;

    const rolesPersonalizados = Array.isArray(regla?.reglasPersonalizadas)
        ? regla.reglasPersonalizadas
            .map((turno) => turno.codigo)
            .filter((codigo) => turnoAsignableEnUnidad(unidad, codigo))
        : [];
    const turnosPermitidos = new Set([...grupos.manana, ...grupos.tarde, ...rolesPersonalizados, "Vacaciones"]);
    const preferidosCompatibles = preferidos.filter((turno) => turnosPermitidos.has(turno));
    if (preferidosCompatibles.length) return preferidosCompatibles;

    return [...new Set([...preferidos, ...grupos.manana, ...grupos.tarde])]
        .filter((turno) => turnosPermitidos.has(turno));
}

function obtenerTurnoResponsabilidad(unidad, regla, fechaValor, indiceDia, indiceEmpleado) {
    const grupos = obtenerGruposTurnosUnidad(unidad, regla);
    const turnosAsignados = obtenerTurnosResponsabilidad(unidad, regla);
    const preferidosCompatibles = grupos
        ? obtenerTurnosPreferidos(regla).filter((turno) => turnosAsignados.includes(turno))
        : turnosAsignados;
    if (preferidosCompatibles.length) {
        return preferidosCompatibles[indiceDia % preferidosCompatibles.length];
    }
    if (!grupos) return null;

    const fecha = new Date(`${fechaValor}T00:00:00`);
    const primerDia = new Date(fecha.getFullYear(), 0, 1);
    const diasTranscurridos = Math.floor((fecha - primerDia) / 86400000);
    const semana = Math.floor((diasTranscurridos + primerDia.getDay()) / 7);
    const trabajaManana = (semana + indiceEmpleado) % 2 === 0;
    const grupo = trabajaManana ? grupos.manana : grupos.tarde;
    return grupo[(indiceDia + indiceEmpleado) % grupo.length];
}

function obtenerGruposTurnosUnidad(unidad, regla) {
    const configuracion = obtenerConfiguracionUnidad(unidad);
    if (Array.isArray(configuracion?.turnos)) {
        const manana = configuracion.turnos.filter((turno) => clasificarTurno(turno) === "mañanas");
        const tarde = configuracion.turnos.filter((turno) => clasificarTurno(turno) === "tardes");
        return { manana, tarde };
    }

    if (unidadCoincide(unidad, 5) && regla.reglaResponsableUnidad5 !== false) {
        return {
            manana: ["M4", "M5", "M6"],
            tarde: ["T3", "T4"]
        };
    }

    if (unidadCoincide(unidad, 4) && regla.reglaResponsableUnidad4 !== false) {
        return {
            manana: ["M1", "M2", "M3"],
            tarde: ["T1", "T2"]
        };
    }

    return null;
}

function obtenerConfiguracionUnidad(unidad) {
    for (const unidadIndividual of obtenerUnidadesIndividuales(unidad)) {
        const texto = unidadIndividual.toLowerCase();
        const entrada = Object.entries(configuracionUnidades).find(([nombre]) => {
            const clave = nombre.toLowerCase();
            const numero = clave.match(/\d+/)?.[0];
            return clave === texto || (numero && unidadCoincide(unidadIndividual, numero));
        });
        if (entrada) return entrada[1];
    }
    return null;
}

function obtenerUnidadesIndividuales(unidad) {
    return String(unidad || "")
        .split(/[,;]+/)
        .map((item) => item.trim())
        .filter(Boolean);
}

function obtenerUnidadAsignada(regla, porDefecto = "Sin unidad") {
    const total = String(regla?.rotacionUnidades || "").trim();
    const activa = obtenerUnidadesIndividuales(total).find((unidad) => unidadesSonIguales(unidad, regla?.unidadActiva));
    return activa || total || porDefecto;
}

function obtenerColorUnidad(unidad, colorIndividual) {
    const configuracion = obtenerConfiguracionUnidad(unidad);
    return normalizarColor(configuracion?.color || colorIndividual);
}

function obtenerDatosTurno(codigo) {
    const asignacion = asignacionesActuales.find((item) => item.turnos.includes(codigo));
    const datosTurno = obtenerCatalogoTurnosEmpleado(asignacion?.regla || {}).find((item) => item.codigo === codigo);
    if (!datosTurno) return null;
    return datosTurno;
}

function unidadCoincide(unidad, numero) {
    return obtenerUnidadesIndividuales(unidad).some((unidadIndividual) => {
        const texto = unidadIndividual.trim();
        return texto === String(numero) || new RegExp(`^(?:unidad|u)\\s*${numero}$`, "i").test(texto);
    });
}

function expandirTurnosAgrupados(turnos) {
    const turnosExpandidos = [];
    const equivalencias = {
        "M1 / M2": ["M1", "M2"],
        "M4 / M5": ["M4", "M5"],
        "T1 / T2": ["T1", "T2"]
    };

    turnos.forEach((turno) => {
        const equivalentes = equivalencias[turno] || [turno];
        equivalentes.forEach((equivalente) => {
            if (!turnosExpandidos.includes(equivalente)) turnosExpandidos.push(equivalente);
        });
    });

    return turnosExpandidos;
}

function obtenerFechaDia(indiceDia) {
    const fecha = new Date();
    const diaActual = fecha.getDay() === 0 ? 6 : fecha.getDay() - 1;
    fecha.setDate(fecha.getDate() + indiceDia - diaActual);
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    const dia = String(fecha.getDate()).padStart(2, "0");
    return `${fecha.getFullYear()}-${mes}-${dia}`;
}

function prepararTurnosIndividuales() {
    const selector = document.getElementById("empleadoIndividual");
    if (!selector) return;
    const seleccionado = selector.value;
    selector.innerHTML = "";
    const nombres = asignacionesActuales.map((asignacion) => asignacion.empleado).sort((a, b) => a.localeCompare(b, "es"));
    nombres.forEach((nombre) => {
        const opcion = document.createElement("option");
        opcion.value = nombre;
        opcion.textContent = nombre;
        selector.appendChild(opcion);
    });
    if (nombres.includes(seleccionado)) selector.value = seleccionado;

    const inicio = document.getElementById("fechaInicioIndividual");
    const fin = document.getElementById("fechaFinIndividual");
    const primera = fechasPeriodoActual[0]?.valor || "";
    const ultima = fechasPeriodoActual[fechasPeriodoActual.length - 1]?.valor || "";
    [inicio, fin].forEach((campo) => {
        if (!campo) return;
        campo.min = primera;
        campo.max = ultima;
    });
    if (inicio && (!inicio.value || inicio.value < primera || inicio.value > ultima)) inicio.value = primera;
    if (fin && (!fin.value || fin.value < primera || fin.value > ultima)) fin.value = ultima;
}

function mostrarTurnosIndividuales() {
    const resultado = document.getElementById("resultadoIndividual");
    const empleado = document.getElementById("empleadoIndividual")?.value;
    const inicio = document.getElementById("fechaInicioIndividual")?.value;
    const fin = document.getElementById("fechaFinIndividual")?.value;
    if (!resultado) return;
    resultado.innerHTML = "";

    if (!empleado || !inicio || !fin) {
        resultado.textContent = "Selecciona un empleado y un periodo.";
        return;
    }
    if (fin < inicio) {
        resultado.textContent = "La fecha final no puede ser anterior a la fecha inicial.";
        return;
    }

    const asignacion = asignacionesActuales.find((item) => item.empleado === empleado);
    if (!asignacion) {
        resultado.textContent = "Genera primero el cuadrante para ver los turnos de un empleado.";
        return;
    }

    const catalogo = obtenerCatalogoTurnosEmpleado(asignacion.regla);
    const indices = fechasPeriodoActual
        .map((fecha, indice) => (fecha.valor >= inicio && fecha.valor <= fin ? indice : -1))
        .filter((indice) => indice >= 0);
    if (!indices.length) {
        resultado.textContent = "El periodo elegido queda fuera del cuadrante generado.";
        return;
    }

    const diaSemana = (valor) => (new Date(`${valor}T00:00:00`).getDay() + 6) % 7;
    const tabla = document.createElement("table");
    tabla.className = "calendario-individual";
    tabla.setAttribute("aria-label", `Calendario de turnos de ${empleado}`);
    tabla.innerHTML = `<thead><tr>${["Lun", "Mar", "Mi\u00e9", "Jue", "Vie", "S\u00e1b", "Dom"].map((dia) => `<th>${dia}</th>`).join("")}</tr></thead>`;
    const cuerpo = document.createElement("tbody");
    let fila = null;
    let diasTrabajados = 0;
    let minutos = 0;

    indices.forEach((indice, posicion) => {
        const fecha = fechasPeriodoActual[indice];
        const columna = diaSemana(fecha.valor);
        if (!fila || (columna === 0 && posicion > 0)) {
            fila = document.createElement("tr");
            for (let vacias = 0; vacias < (posicion === 0 ? columna : 0); vacias++) fila.appendChild(document.createElement("td"));
            cuerpo.appendChild(fila);
        }

        const turno = asignacion.turnos[indice];
        const datos = catalogo.find((item) => item.codigo === turno);
        const horario = horarioManualAplicable(asignacion, fecha.valor) || datos?.horario || "";
        const intervalo = obtenerIntervaloTurno(turno, asignacion.regla, 0);
        if (datos && turno !== "Vacaciones") diasTrabajados++;
        if (intervalo) minutos += intervalo.fin - intervalo.inicio;

        const celda = document.createElement("td");
        const numero = document.createElement("small");
        numero.textContent = fecha.valor.slice(8) + "/" + fecha.valor.slice(5, 7);
        const codigo = document.createElement("strong");
        codigo.textContent = turno;
        celda.append(numero, codigo);
        if (horario) {
            const detalle = document.createElement("small");
            detalle.textContent = horario;
            celda.appendChild(detalle);
        }
        fila.appendChild(celda);
    });
    tabla.appendChild(cuerpo);

    const resumen = document.createElement("p");
    resumen.className = "resumen-grupo-turnos";
    const formatearFecha = (valor) => new Date(`${valor}T00:00:00`).toLocaleDateString("es-ES", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
    resumen.textContent = `${empleado} \u00b7 ${asignacion.unidad} \u00b7 ${formatearFecha(inicio)} - ${formatearFecha(fin)} \u00b7 ${diasTrabajados} d\u00edas trabajados \u00b7 ${(minutos / 60).toFixed(1)} h`;
    const contenedor = document.createElement("div");
    contenedor.className = "tabla-contenedor";
    contenedor.appendChild(tabla);
    const calendarioImpresion = document.createElement("div");
    calendarioImpresion.className = "calendario-impresion";
    calendarioImpresion.setAttribute("aria-label", `Cuadro de turnos de ${empleado}`);
    const cabeceraImpresion = document.createElement("div");
    cabeceraImpresion.className = "cabecera-calendario-impresion";
    const tituloImpresion = document.createElement("strong");
    tituloImpresion.textContent = empleado;
    const datosImpresion = document.createElement("span");
    datosImpresion.textContent = `${asignacion.regla?.cargo || "Otros"} \u00b7 ${asignacion.unidad} \u00b7 ${formatearFecha(inicio)} - ${formatearFecha(fin)} \u00b7 ${diasTrabajados} d\u00edas trabajados \u00b7 ${(minutos / 60).toFixed(1)} h`;
    cabeceraImpresion.append(tituloImpresion, datosImpresion);
    calendarioImpresion.appendChild(cabeceraImpresion);
    const columnasImpresion = Math.min(indices.length, Math.ceil(Math.sqrt(indices.length * (297 / 210))));
    for (let inicioFila = 0; inicioFila < indices.length; inicioFila += columnasImpresion) {
        const indicesFila = indices.slice(inicioFila, inicioFila + columnasImpresion);
        const filaImpresion = document.createElement("div");
        filaImpresion.className = "fila-calendario-impresion";
        filaImpresion.style.gridTemplateColumns = `repeat(${indicesFila.length}, minmax(0, 1fr))`;
        indicesFila.forEach((indice) => {
            const fecha = fechasPeriodoActual[indice];
            const turno = asignacion.turnos[indice];
            const datos = catalogo.find((item) => item.codigo === turno);
            const horario = horarioManualAplicable(asignacion, fecha.valor) || datos?.horario || "";
            const celda = document.createElement("div");
            celda.className = "celda-calendario-impresion";
            const dia = document.createElement("small");
            dia.textContent = fecha.valor.slice(8) + "/" + fecha.valor.slice(5, 7);
            const codigo = document.createElement("strong");
            codigo.textContent = turno;
            celda.append(dia, codigo);
            if (horario) {
                const detalle = document.createElement("small");
                detalle.textContent = horario;
                celda.appendChild(detalle);
            }
            filaImpresion.appendChild(celda);
        });
        calendarioImpresion.appendChild(filaImpresion);
    }
    resultado.append(resumen, contenedor, calendarioImpresion);
}

function imprimirTurnosIndividuales() {
    mostrarTurnosIndividuales();
    if (!document.querySelector("#resultadoIndividual .calendario-individual")) return;

    imprimirEnVentanaEmergente(document.getElementById("resultadoIndividual"), "Calendario de turnos individual", true);
}

document.getElementById("botonMostrarIndividual")?.addEventListener("click", mostrarTurnosIndividuales);
document.getElementById("botonImprimirIndividual")?.addEventListener("click", imprimirTurnosIndividuales);

function obtenerFechasPeriodo(fechaInicio, fechaFin) {
    const fechas = [];
    const inicio = new Date(`${fechaInicio}T00:00:00`);
    const fin = new Date(`${fechaFin}T00:00:00`);

    for (const fecha = new Date(inicio); fecha <= fin; fecha.setDate(fecha.getDate() + 1)) {
        fechas.push({
            valor: convertirFechaLocal(fecha),
            nombre: fecha.toLocaleDateString("es-ES", { weekday: "long" }),
            etiqueta: fecha.toLocaleDateString("es-ES", { weekday: "short", day: "2-digit", month: "2-digit" })
        });
    }

    return fechas;
}

function convertirFechaLocal(fecha) {
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    const dia = String(fecha.getDate()).padStart(2, "0");
    return `${fecha.getFullYear()}-${mes}-${dia}`;
}

let fechasPeriodoManuales = false;

// Si el usuario no ha elegido fechas propias (o están vacías o son inválidas), se sitúan en la semana del calendario actual.
function sincronizarFechasConCalendario() {
    if (!fechaInicioTurnos || !fechaFinTurnos) return;
    const incompletas = !fechaInicioTurnos.value || !fechaFinTurnos.value || fechaFinTurnos.value < fechaInicioTurnos.value;
    if (fechasPeriodoManuales && !incompletas) return;
    establecerPeriodoActual();
}

// El período arranca en la fecha de hoy y cubre 7 días.
function establecerPeriodoActual() {
    if (!fechaInicioTurnos || !fechaFinTurnos) return;
    const hoy = new Date();
    const fin = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 6);
    fechaInicioTurnos.value = convertirFechaLocal(hoy);
    fechaFinTurnos.value = convertirFechaLocal(fin);
    fechasPeriodoManuales = false;
}

// Evita que el navegador restaure fechas antiguas al recargar o volver a la pestaña.
window.addEventListener("pageshow", () => {
    if (!fechasPeriodoManuales && !asignacionesActuales.length) establecerPeriodoActual();
});
document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !fechasPeriodoManuales && !asignacionesActuales.length) establecerPeriodoActual();
});

function generarTurnosDesdeBoton(profesionSolicitada = cargoFiltroActual, alCompletar = null) {
    sincronizarFechasConCalendario();
    const profesion = Object.hasOwn(PERFILES_PROFESION, profesionSolicitada)
        ? profesionSolicitada
        : Object.keys(PERFILES_PROFESION).find((cargo) => empleados.some((nombre) =>
            cargoDeEmpleado(nombre) === cargo &&
            reglasPorEmpleado[nombre]?.participaRotacion !== false
        ));
    if (!profesion) {
        alert("Añade y activa al menos un empleado con una profesión para generar el cuadrante.");
        return;
    }
    if (cargoFiltroActual !== profesion) establecerFiltroProfesion(profesion);
    generarTurnos(alCompletar, profesion);
}

function obtenerFechaInicioSemana() {
    const fecha = new Date();
    const diaActual = fecha.getDay() === 0 ? 6 : fecha.getDay() - 1;
    fecha.setDate(fecha.getDate() - diaActual);
    return convertirFechaLocal(fecha);
}

function obtenerFechaFinSemana() {
    const fecha = new Date(`${obtenerFechaInicioSemana()}T00:00:00`);
    fecha.setDate(fecha.getDate() + 6);
    return convertirFechaLocal(fecha);
}

function normalizarColor(color) {
    return /^#[0-9a-f]{6}$/i.test(color || "") ? color : COLOR_UNIDAD_PREDETERMINADO;
}

function inicializarValores() {
    if (fechaInicioTurnos) fechaInicioTurnos.autocomplete = "off";
    if (fechaFinTurnos) fechaFinTurnos.autocomplete = "off";
    establecerPeriodoActual();
    renderizarConfiguracionUnidades();
    actualizarSelectorUnidades();
    mostrarEmpleados();
}

inicializarValores();


const STORAGE_REGLAS_ROL_KEY = "reglasGeneralesPorRol";

function cargarReglasPorRol() {
    try {
        const datos = JSON.parse(localStorage.getItem(STORAGE_REGLAS_ROL_KEY) || "[]");
        return Array.isArray(datos) ? datos : [];
    } catch (error) {
        return [];
    }
}

let reglasPorRol = cargarReglasPorRol();

// "Mañana y tarde" (o sin franja elegida) abarca todo; una franja concreta solo muestra lo suyo y lo de ambas.
function franjaCoincide(franjaRegla, franjaVista) {
    if (!franjaVista || franjaVista === "Mañana y tarde" || franjaRegla === "Mañana y tarde") return true;
    return franjaRegla === franjaVista;
}

function franjaDeRol(rol) {
    const tipo = clasificarTurno(rol);
    if (tipo === "mañanas") return "Mañana";
    if (tipo === "tardes") return "Tarde";
    if (tipo === "noches") return "Noche";
    return "";
}

function limiteConsecutivosParaRol(rol) {
    const franja = franjaDeRol(rol);
    return reglasPorRol
        .filter((regla) => regla.tipo === "max-consecutivos" && regla.rol === rol &&
            (regla.franja === "Mañana y tarde" || regla.franja === franja))
        .reduce((limite, regla) => Math.min(limite, Number(regla.maxConsecutivos)), Infinity);
}

function obtenerIncumplimientosReglasRol(turnos) {
    const incumplimientos = [];
    let rolPrevio = "";
    let consecutivos = 0;
    turnos.forEach((rol, indice) => {
        if (["Descanso", "Vacaciones", "Libre", ""].includes(rol)) {
            rolPrevio = "";
            consecutivos = 0;
            return;
        }
        consecutivos = rol === rolPrevio ? consecutivos + 1 : 1;
        rolPrevio = rol;
        const limite = limiteConsecutivosParaRol(rol);
        if (consecutivos > limite) incumplimientos.push({ indice, rol, limite });
    });
    return incumplimientos;
}

function aplicarRestriccionesConsecutividadPorRol(turnos) {
    const ajustes = [];
    let rolPrevio = "";
    let consecutivos = 0;
    turnos.forEach((rol, indice) => {
        if (["Descanso", "Vacaciones", "Libre", ""].includes(rol)) {
            rolPrevio = "";
            consecutivos = 0;
            return;
        }
        consecutivos = rol === rolPrevio ? consecutivos + 1 : 1;
        rolPrevio = rol;
        const limite = limiteConsecutivosParaRol(rol);
        if (consecutivos > limite) {
            ajustes.push({ indice, rol, limite });
            turnos[indice] = "Descanso";
            rolPrevio = "";
            consecutivos = 0;
        }
    });
    return ajustes;
}

function actualizarCamposTipoReglaRol() {
    const tipo = document.getElementById("reglaRolTipo")?.value;
    const limite = document.getElementById("limiteConsecutivosRegla");
    if (limite) limite.hidden = tipo !== "max-consecutivos";
}

document.getElementById("reglaRolTipo")?.addEventListener("change", actualizarCamposTipoReglaRol);
actualizarCamposTipoReglaRol();

let indiceEdicionReglaRol = null;

function terminarEdicionReglaRol() {
    indiceEdicionReglaRol = null;
    ["reglaRolTexto", "reglaRolInicio", "reglaRolFin"].forEach((id) => { document.getElementById(id).value = ""; });
    document.getElementById("reglaRolTipo").value = "nota";
    document.getElementById("reglaRolMaxConsecutivos").value = "3";
    actualizarCamposTipoReglaRol();
    document.getElementById("guardarReglaRol").textContent = "Añadir regla";
    document.getElementById("cancelarEdicionReglaRol").hidden = true;
}

function iniciarEdicionReglaRol(indice) {
    const regla = reglasPorRol[indice];
    if (!regla) return;
    indiceEdicionReglaRol = indice;
    const selector = document.getElementById("reglaRolCodigo");
    if (![...selector.options].some((o) => o.value === regla.rol)) {
        const opcion = document.createElement("option");
        opcion.value = regla.rol;
        opcion.textContent = regla.rol;
        selector.appendChild(opcion);
    }
    selector.value = regla.rol;
    document.getElementById("reglaRolFranja").value = regla.franja;
    document.getElementById("reglaRolTipo").value = regla.tipo || "nota";
    document.getElementById("reglaRolMaxConsecutivos").value = regla.maxConsecutivos || 3;
    actualizarCamposTipoReglaRol();
    document.getElementById("reglaRolTexto").value = regla.texto;
    document.getElementById("reglaRolInicio").value = regla.inicio || "";
    document.getElementById("reglaRolFin").value = regla.fin || "";
    document.getElementById("guardarReglaRol").textContent = "Guardar corrección";
    document.getElementById("cancelarEdicionReglaRol").hidden = false;
    document.getElementById("reglaRolTexto").focus();
    refrescarResponsabilidadesDeRol?.();
    renderizarReglasPorRol();
}

function renderizarReglasPorRol() {
    const selector = document.getElementById("reglaRolCodigo");
    const lista = document.getElementById("listaReglasRol");
    if (!selector || !lista) return;
    const seleccionado = selector.value;
    const selectorCargo = document.getElementById("reglaRolProfesion");
    if (selectorCargo && !selectorCargo.options.length) {
        CARGOS_PROFESIONALES.forEach((cargo) => {
            const opcion = document.createElement("option");
            opcion.value = cargo;
            opcion.textContent = cargo;
            selectorCargo.appendChild(opcion);
        });
    }
    const codigos = [...new Set([...catalogoTurnos, ...rolesPersonalizadosGuardados].map((turno) => turno.codigo))]
        .filter((codigo) => codigo && !["Descanso", "Vacaciones", "Libre"].includes(codigo));
    selector.innerHTML = "";
    codigos.forEach((codigo) => {
        const opcion = document.createElement("option");
        opcion.value = codigo;
        opcion.textContent = codigo;
        selector.appendChild(opcion);
    });
    if (codigos.includes(seleccionado)) selector.value = seleccionado;
    const cargoExclusivo = obtenerProfesionExclusivaPorTurno(selector.value);
    if (cargoExclusivo && selectorCargo) selectorCargo.value = cargoExclusivo;

    lista.innerHTML = "";
    if (!reglasPorRol.length) {
        const vacio = document.createElement("li");
        vacio.className = "responsabilidad-vacia";
        vacio.textContent = "Aún no hay reglas por rol.";
        lista.appendChild(vacio);
    }
    const franjaVista = document.getElementById("reglaRolFranja")?.value || "";
    const visibles = reglasPorRol.filter((regla) => franjaCoincide(regla.franja, franjaVista));
    if (reglasPorRol.length && !visibles.length) {
        const vacio = document.createElement("li");
        vacio.className = "responsabilidad-vacia";
        vacio.textContent = `No hay reglas para la franja ${franjaVista.toLowerCase()}.`;
        lista.appendChild(vacio);
    }
    reglasPorRol.forEach((regla, indice) => {
        if (!franjaCoincide(regla.franja, franjaVista)) return;
        const item = document.createElement("li");
        const etiqueta = document.createElement("strong");
        etiqueta.textContent = `${regla.rol} · ${regla.franja}${regla.inicio || regla.fin ? ` · ${regla.inicio || "--:--"} - ${regla.fin || "--:--"}` : ""}`;
        const aplicacion = document.createElement("small");
        aplicacion.className = "regla-rol-aplicacion";
        aplicacion.textContent = regla.tipo === "max-consecutivos"
            ? `Restricción activa: máximo ${regla.maxConsecutivos} días consecutivos`
            : "Nota informativa; no modifica la generación";
        const texto = document.createElement("span");
        texto.textContent = regla.texto;
        const eliminar = document.createElement("button");
        eliminar.type = "button";
        eliminar.className = "boton boton-peligro boton-actividad";
        eliminar.textContent = "Eliminar";
        eliminar.setAttribute("aria-label", `Eliminar regla de ${regla.rol}`);
        const editar = document.createElement("button");
        editar.type = "button";
        editar.className = "boton boton-secundario boton-actividad";
        editar.textContent = "Corregir";
        editar.setAttribute("aria-label", `Corregir regla de ${regla.rol}`);
        editar.addEventListener("click", () => iniciarEdicionReglaRol(indice));
        eliminar.addEventListener("click", () => {
            if (indiceEdicionReglaRol === indice) terminarEdicionReglaRol();
            else if (indiceEdicionReglaRol !== null && indiceEdicionReglaRol > indice) indiceEdicionReglaRol--;
            reglasPorRol.splice(indice, 1);
            localStorage.setItem(STORAGE_REGLAS_ROL_KEY, JSON.stringify(reglasPorRol));
            renderizarReglasPorRol();
        });
        item.classList.toggle("regla-en-edicion", indiceEdicionReglaRol === indice);
        item.append(etiqueta, aplicacion, texto, editar, eliminar);
        lista.appendChild(item);
    });
}

document.getElementById("formReglaRol")?.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const rol = document.getElementById("reglaRolCodigo").value;
    const franja = document.getElementById("reglaRolFranja").value;
    const entrada = document.getElementById("reglaRolTexto");
    const tipo = document.getElementById("reglaRolTipo").value;
    let texto = entrada.value.trim();
    const maxConsecutivos = Number(document.getElementById("reglaRolMaxConsecutivos").value);
    const inicio = document.getElementById("reglaRolInicio");
    const fin = document.getElementById("reglaRolFin");
    if (tipo === "max-consecutivos" && (!Number.isInteger(maxConsecutivos) || maxConsecutivos < 1)) {
        document.getElementById("reglaRolMaxConsecutivos").focus();
        return;
    }
    const franjaRol = franjaDeRol(rol);
    if (tipo === "max-consecutivos" && franja !== "Mañana y tarde" && franja !== franjaRol) {
        alert("La franja debe coincidir con el horario del rol, o usar «Mañana y tarde».");
        return;
    }
    if (tipo === "max-consecutivos" && !texto) texto = `Máximo ${maxConsecutivos} días consecutivos`;
    if (!rol || (tipo === "nota" && !texto)) return;
    if (inicio.value && fin.value && fin.value <= inicio.value && !confirm("La hora de fin es anterior o igual al inicio. ¿Registrar de todos modos?")) return;
    const reglaDuplicada = reglasPorRol.some((regla, indice) => indice !== indiceEdicionReglaRol &&
        tipo === "max-consecutivos" && regla.tipo === tipo && regla.rol === rol && regla.franja === franja);
    if (reglaDuplicada) {
        alert("Ya existe una restricción de días consecutivos para este rol y franja.");
        return;
    }
    const datosRegla = { rol, franja, tipo, maxConsecutivos: tipo === "max-consecutivos" ? maxConsecutivos : null, texto, inicio: inicio.value, fin: fin.value };
    if (indiceEdicionReglaRol !== null) {
        reglasPorRol[indiceEdicionReglaRol] = datosRegla;
        localStorage.setItem(STORAGE_REGLAS_ROL_KEY, JSON.stringify(reglasPorRol));
        terminarEdicionReglaRol();
        renderizarReglasPorRol();
        return;
    }
    if (reglasPorRol.some((r) => r.rol === rol && r.franja === franja && r.texto.toLowerCase() === texto.toLowerCase() && (r.inicio || "") === inicio.value && (r.fin || "") === fin.value)) {
        entrada.value = "";
        return;
    }
    reglasPorRol.push(datosRegla);
    inicio.value = "";
    fin.value = "";
    localStorage.setItem(STORAGE_REGLAS_ROL_KEY, JSON.stringify(reglasPorRol));
    entrada.value = "";
    renderizarReglasPorRol();
});
document.getElementById("cancelarEdicionReglaRol")?.addEventListener("click", () => {
    terminarEdicionReglaRol();
    renderizarReglasPorRol();
});
document.getElementById("principal-tab-reglas")?.addEventListener("click", renderizarReglasPorRol);
renderizarReglasPorRol();


const STORAGE_PALABRAS_CLAVE_KEY = "palabrasClaveRoles";

function cargarPalabrasClave() {
    try {
        const datos = JSON.parse(localStorage.getItem(STORAGE_PALABRAS_CLAVE_KEY) || "[]");
        return Array.isArray(datos) ? datos : [];
    } catch (error) {
        return [];
    }
}

let palabrasClaveRoles = cargarPalabrasClave();

function renderizarPalabrasClave() {
    const selector = document.getElementById("palabraClaveRol");
    const lista = document.getElementById("listaPalabrasClave");
    if (!selector || !lista) return;
    const seleccionado = selector.value;
    const codigos = [...new Set([...catalogoTurnos, ...rolesPersonalizadosGuardados].map((turno) => turno.codigo))]
        .filter((codigo) => codigo && !["Descanso", "Vacaciones", "Libre"].includes(codigo));
    selector.innerHTML = "";
    codigos.forEach((codigo) => {
        const opcion = document.createElement("option");
        opcion.value = codigo;
        opcion.textContent = codigo;
        selector.appendChild(opcion);
    });
    if (codigos.includes(seleccionado)) selector.value = seleccionado;

    lista.innerHTML = "";
    if (!palabrasClaveRoles.length) {
        const vacio = document.createElement("li");
        vacio.className = "responsabilidad-vacia";
        vacio.textContent = "Aún no hay palabras clave.";
        lista.appendChild(vacio);
    }
    palabrasClaveRoles.forEach((par, indice) => {
        const item = document.createElement("li");
        const etiqueta = document.createElement("strong");
        etiqueta.textContent = `${par.a} ↔ ${par.b}`;
        const detalle = document.createElement("span");
        detalle.textContent = `${par.rol}${par.inicio || par.fin ? ` · ${par.inicio || "--:--"} - ${par.fin || "--:--"}` : ""}`;
        const eliminar = document.createElement("button");
        eliminar.type = "button";
        eliminar.className = "boton boton-peligro boton-actividad";
        eliminar.textContent = "Eliminar";
        eliminar.setAttribute("aria-label", `Eliminar ${par.a} y ${par.b}`);
        eliminar.addEventListener("click", () => {
            palabrasClaveRoles.splice(indice, 1);
            localStorage.setItem(STORAGE_PALABRAS_CLAVE_KEY, JSON.stringify(palabrasClaveRoles));
            renderizarPalabrasClave();
        });
        item.append(etiqueta, detalle, eliminar);
        lista.appendChild(item);
    });
}

document.getElementById("formPalabraClave")?.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const a = document.getElementById("palabraClaveA");
    const b = document.getElementById("palabraClaveB");
    const rol = document.getElementById("palabraClaveRol").value;
    const inicio = document.getElementById("palabraClaveInicio");
    const fin = document.getElementById("palabraClaveFin");
    const valorA = a.value.trim();
    const valorB = b.value.trim();
    if (!valorA || !valorB || !rol) return;
    if (inicio.value && fin.value && fin.value <= inicio.value && !confirm("La hora de fin es anterior o igual al inicio. ¿Registrar de todos modos?")) return;
    const igual = (x, y) => x.toLowerCase() === y.toLowerCase();
    if (!palabrasClaveRoles.some((p) => igual(p.a, valorA) && igual(p.b, valorB) && p.rol === rol && (p.inicio || "") === inicio.value && (p.fin || "") === fin.value)) {
        palabrasClaveRoles.push({ a: valorA, b: valorB, rol, inicio: inicio.value, fin: fin.value });
        localStorage.setItem(STORAGE_PALABRAS_CLAVE_KEY, JSON.stringify(palabrasClaveRoles));
    }
    [a, b, inicio, fin].forEach((campo) => { campo.value = ""; });
    renderizarPalabrasClave();
});
document.getElementById("principal-tab-reglas")?.addEventListener("click", renderizarPalabrasClave);
renderizarPalabrasClave();


let funcionReglaEnEdicion = null;

function cancelarEdicionFuncionEnReglas() {
    funcionReglaEnEdicion = null;
    ["textoFuncionRol", "inicioFuncionRol", "finFuncionRol"].forEach((id) => {
        const campo = document.getElementById(id);
        if (campo) campo.value = "";
    });
    const boton = document.querySelector("#formFuncionRol button[type='submit']");
    if (boton) boton.textContent = "Añadir función";
    const cancelar = document.getElementById("cancelarEdicionFuncionRol");
    if (cancelar) cancelar.hidden = true;
}

function renderizarFuncionesRolEnReglas() {
    const contenedor = document.getElementById("responsabilidadesRolRegla");
    const cargo = document.getElementById("reglaRolProfesion")?.value;
    const rol = document.getElementById("reglaRolCodigo")?.value;
    const franja = document.getElementById("reglaRolFranja")?.value;
    if (!contenedor || !cargo || !rol) return;
    contenedor.replaceChildren();
    const encabezado = document.createElement("small");
    encabezado.textContent = `Funciones para ${cargo} · ${rol}${franja ? ` · ${franja.toLowerCase()}` : ""}`;
    contenedor.appendChild(encabezado);
    const lista = document.createElement("ul");
    const franjaActiva = FRANJAS_ACTIVIDAD.find((item) => item.titulo === franja);
    const funciones = obtenerResponsabilidadesCargo(cargo, rol)
        .map((texto) => ({ texto, horario: obtenerHorarioResponsabilidad(cargo, rol, texto) }))
        .filter(({ horario }) => !franjaActiva || !horario.inicio || (horario.inicio >= franjaActiva.desde && horario.inicio < franjaActiva.hasta));
    if (!funciones.length) {
        const vacio = document.createElement("li");
        vacio.className = "responsabilidad-vacia";
        vacio.textContent = "Sin funciones definidas para esta profesión y rol.";
        lista.appendChild(vacio);
    }
    funciones.forEach(({ texto, horario }) => {
        const item = document.createElement("li");
        const deshabilitada = responsabilidadDeshabilitada(cargo, rol, texto);
        const contenido = document.createElement("span");
        contenido.textContent = `${horario.inicio || horario.fin ? `${horario.inicio || "--:--"} - ${horario.fin || "--:--"} · ` : ""}${texto}${deshabilitada ? " (deshabilitada)" : ""}`;
        item.classList.toggle("responsabilidad-deshabilitada", deshabilitada);
        const acciones = document.createElement("div");
        acciones.className = "acciones-responsabilidad";
        const alternar = document.createElement("button");
        alternar.type = "button";
        alternar.className = "boton boton-secundario boton-actividad";
        alternar.textContent = deshabilitada ? "Habilitar" : "Deshabilitar";
        alternar.setAttribute("aria-label", `${deshabilitada ? "Habilitar" : "Deshabilitar"} función ${texto} de ${cargo} en ${rol}`);
        alternar.addEventListener("click", () => {
            alternarEstadoResponsabilidad(cargo, rol, texto);
            renderizarFuncionesRolEnReglas();
            mostrarResponsabilidadesCargo(cargoEmpleadoModal?.value || cargo);
        });
        const corregir = document.createElement("button");
        corregir.type = "button";
        corregir.className = "boton boton-secundario boton-actividad";
        corregir.textContent = "Corregir";
        corregir.setAttribute("aria-label", `Corregir función ${texto} de ${cargo} en ${rol}`);
        corregir.addEventListener("click", () => {
            const entrada = document.getElementById("textoFuncionRol");
            const inicio = document.getElementById("inicioFuncionRol");
            const fin = document.getElementById("finFuncionRol");
            if (!entrada || !inicio || !fin) return;
            funcionReglaEnEdicion = { cargo, rol, texto };
            entrada.value = texto;
            inicio.value = horario.inicio || "";
            fin.value = horario.fin || "";
            document.querySelector("#formFuncionRol button[type='submit']").textContent = "Guardar función";
            document.getElementById("cancelarEdicionFuncionRol").hidden = false;
            entrada.focus();
        });
        const eliminar = document.createElement("button");
        eliminar.type = "button";
        eliminar.className = "boton boton-peligro boton-actividad";
        eliminar.textContent = "Eliminar";
        eliminar.setAttribute("aria-label", `Eliminar función ${texto} de ${cargo} en ${rol}`);
        eliminar.addEventListener("click", () => {
            if (!confirm(`¿Eliminar la función "${texto}" de ${cargo} · ${rol}?`)) return;
            if (funcionReglaEnEdicion?.cargo === cargo && funcionReglaEnEdicion.rol === rol &&
                funcionReglaEnEdicion.texto === texto) cancelarEdicionFuncionEnReglas();
            eliminarFuncionProfesional(cargo, rol, texto);
            renderizarFuncionesRolEnReglas();
            mostrarResponsabilidadesCargo(cargoEmpleadoModal?.value || cargo);
        });
        acciones.append(alternar, corregir, eliminar);
        item.append(contenido, acciones);
        lista.appendChild(item);
    });
    contenedor.appendChild(lista);
}

document.getElementById("formFuncionRol")?.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const cargo = document.getElementById("reglaRolProfesion")?.value;
    const rol = document.getElementById("reglaRolCodigo")?.value;
    const entrada = document.getElementById("textoFuncionRol");
    const texto = entrada?.value.trim();
    const inicio = document.getElementById("inicioFuncionRol");
    const fin = document.getElementById("finFuncionRol");
    if (!cargo || !rol || !texto) return;
    if (inicio.value && fin.value && fin.value <= inicio.value && !confirm("La hora de fin es anterior o igual al inicio. ¿Registrar de todos modos?")) return;
    if (funcionReglaEnEdicion) {
        const { cargo: cargoAnterior, rol: rolAnterior, texto: textoAnterior } = funcionReglaEnEdicion;
        if (cargo !== cargoAnterior || rol !== rolAnterior || !corregirFuncionProfesional(cargo, rol, textoAnterior, texto)) {
            alert("Ya existe esa función para este rol o la edición quedó desactualizada.");
            return;
        }
        guardarHorarioResponsabilidad(cargo, rol, texto, { inicio: inicio.value, fin: fin.value });
        cancelarEdicionFuncionEnReglas();
        renderizarFuncionesRolEnReglas();
        mostrarResponsabilidadesCargo(cargoEmpleadoModal?.value || cargo);
        return;
    }
    const funciones = obtenerResponsabilidadesCargo(cargo, rol);
    if (funciones.some((funcion) => funcion.toLocaleLowerCase("es-ES") === texto.toLocaleLowerCase("es-ES"))) {
        alert("Esa función ya existe para esta profesión y rol.");
        return;
    }
    funciones.push(texto);
    guardarResponsabilidadesCargo(cargo, rol, funciones);
    guardarHorarioResponsabilidad(cargo, rol, texto, { inicio: inicio.value, fin: fin.value });
    cancelarEdicionFuncionEnReglas();
    renderizarFuncionesRolEnReglas();
    mostrarResponsabilidadesCargo(cargoEmpleadoModal?.value || cargo);
});
document.getElementById("cancelarEdicionFuncionRol")?.addEventListener("click", cancelarEdicionFuncionEnReglas);


function mostrarResponsabilidadesDeRol(selectorId, contenedorId, franja = "") {
    const selector = document.getElementById(selectorId);
    const contenedor = document.getElementById(contenedorId);
    if (!selector || !contenedor) return;
    if (selectorId === "reglaRolCodigo") {
        renderizarFuncionesRolEnReglas();
        return;
    }
    contenedor.innerHTML = "";
    const rol = selector.value;
    if (!rol) return;
    const cargoSelector = selectorId === "reglaRolCodigo" ? document.getElementById("reglaRolProfesion") : null;
    const cargoExclusivo = obtenerProfesionExclusivaPorTurno(rol);
    const cargos = cargoSelector?.value
        ? [cargoSelector.value]
        : cargoExclusivo ? [cargoExclusivo] : CARGOS_PROFESIONALES;
    const franjaActiva = FRANJAS_ACTIVIDAD.find((f) => f.titulo === franja);
    const titulo = document.createElement("small");
    const sufijo = franjaActiva ? ` · ${franjaActiva.titulo.toLowerCase()}` : "";
    titulo.textContent = `Funciones para ${cargos.join(", ")} · ${rol}${sufijo}`;
    contenedor.appendChild(titulo);
    cargos.forEach((cargo) => {
        const responsabilidades = obtenerResponsabilidadesActivas(cargo, rol)
            .map((texto) => ({ texto, horario: obtenerHorarioResponsabilidad(cargo, rol, texto) }))
            .filter(({ horario }) => !franjaActiva || !horario.inicio || (horario.inicio >= franjaActiva.desde && horario.inicio < franjaActiva.hasta))
            .sort((x, y) => (x.horario.inicio || franjaActiva?.inicioTurno || "").localeCompare(y.horario.inicio || franjaActiva?.inicioTurno || ""));
        if (!responsabilidades.length && !cargoSelector?.value && !cargoExclusivo) return;
        if (!cargoSelector?.value && !cargoExclusivo) {
            const subtitulo = document.createElement("strong");
            subtitulo.textContent = cargo;
            contenedor.appendChild(subtitulo);
        }
        const lista = document.createElement("ul");
        if (!responsabilidades.length) {
            const vacio = document.createElement("li");
            vacio.textContent = "Sin funciones definidas.";
            lista.appendChild(vacio);
        }
        responsabilidades.forEach(({ texto, horario }) => {
            const item = document.createElement("li");
            const inicio = horario.inicio || franjaActiva?.inicioTurno || "";
            item.textContent = `${inicio || horario.fin ? `${inicio || "--:--"} - ${horario.fin || "--:--"} · ` : ""}${texto}`;
            lista.appendChild(item);
        });
        contenedor.appendChild(lista);
    });
}

function refrescarResponsabilidadesDeRol() {
    mostrarResponsabilidadesDeRol("reglaRolCodigo", "responsabilidadesRolRegla", document.getElementById("reglaRolFranja")?.value);
    mostrarResponsabilidadesDeRol("palabraClaveRol", "responsabilidadesRolPalabra");
}

// Al elegir el rol (M1, T1…) la franja se ajusta sola y la vista muestra solo esa franja.
document.getElementById("reglaRolCodigo")?.addEventListener("change", (evento) => {
    cancelarEdicionFuncionEnReglas();
    const franja = franjaDeRol(evento.target.value);
    const selectorFranja = document.getElementById("reglaRolFranja");
    const cargoExclusivo = obtenerProfesionExclusivaPorTurno(evento.target.value);
    const selectorCargo = document.getElementById("reglaRolProfesion");
    if (cargoExclusivo && selectorCargo) selectorCargo.value = cargoExclusivo;
    if (franja && selectorFranja) selectorFranja.value = franja;
    renderizarReglasPorRol();
    refrescarResponsabilidadesDeRol();
});
document.getElementById("reglaRolProfesion")?.addEventListener("change", () => {
    cancelarEdicionFuncionEnReglas();
    const selectorRol = document.getElementById("reglaRolCodigo");
    const roles = obtenerRolesDeProfesion(document.getElementById("reglaRolProfesion").value);
    if (selectorRol && roles.length && !roles.includes(selectorRol.value)) {
        selectorRol.value = roles[0];
        const franja = franjaDeRol(selectorRol.value);
        if (franja) document.getElementById("reglaRolFranja").value = franja;
    }
    renderizarReglasPorRol();
    refrescarResponsabilidadesDeRol();
});
document.getElementById("reglaRolFranja")?.addEventListener("change", () => {
    cancelarEdicionFuncionEnReglas();
    renderizarReglasPorRol();
    refrescarResponsabilidadesDeRol();
});
document.getElementById("palabraClaveRol")?.addEventListener("change", refrescarResponsabilidadesDeRol);
document.getElementById("principal-tab-reglas")?.addEventListener("click", refrescarResponsabilidadesDeRol);
refrescarResponsabilidadesDeRol();


let modoDialogoResponsabilidades = "habilitar";

function renderizarDialogoResponsabilidades() {
    const contenedor = document.getElementById("listadoDlgResponsabilidades");
    if (!contenedor) return;
    const eliminar = modoDialogoResponsabilidades === "eliminar";
    document.getElementById("eliminarDlgSeleccionadas").hidden = !eliminar;
    document.querySelectorAll(".subpestana-dlg").forEach((p) => p.classList.toggle("active", p.dataset.dlg === modoDialogoResponsabilidades));
    contenedor.innerHTML = "";
    let hay = false;
    CARGOS_PROFESIONALES.forEach((cargo) => {
        obtenerRolesDeProfesion(cargo).forEach((rol) => {
            const lista = obtenerResponsabilidadesCargo(cargo, rol);
            if (!lista.length) return;
            hay = true;
            const titulo = document.createElement("h4");
            titulo.textContent = `${cargo} · ${rol}`;
            const ul = document.createElement("ul");
            ul.className = "lista-responsabilidades";
            lista.forEach((texto) => {
                const item = document.createElement("li");
                const label = document.createElement("label");
                const check = document.createElement("input");
                check.type = "checkbox";
                if (eliminar) {
                    check.dataset.cargo = cargo;
                    check.dataset.rol = rol;
                    check.value = texto;
                    label.append(check, ` ${texto}`);
                } else {
                    check.checked = !responsabilidadDeshabilitada(cargo, rol, texto);
                    check.setAttribute("aria-label", `Habilitar ${texto} (${cargo}, ${rol})`);
                    check.addEventListener("change", () => {
                        establecerResponsabilidadDeshabilitada(cargo, rol, texto, !check.checked);
                        item.classList.toggle("responsabilidad-deshabilitada", !check.checked);
                        refrescarResponsabilidades();
                    });
                    item.classList.toggle("responsabilidad-deshabilitada", !check.checked);
                    label.append(check, ` ${texto}${textoHorarioResponsabilidad(obtenerHorarioResponsabilidad(cargo, rol, texto))}`);
                }
                item.appendChild(label);
                ul.appendChild(item);
            });
            contenedor.append(titulo, ul);
        });
    });
    if (!hay) {
        const vacio = document.createElement("p");
        vacio.className = "responsabilidad-vacia";
        vacio.textContent = "No hay funciones creadas.";
        contenedor.appendChild(vacio);
    }
}

document.getElementById("abrirListadoResponsabilidades")?.addEventListener("click", () => {
    modoDialogoResponsabilidades = "habilitar";
    renderizarDialogoResponsabilidades();
    document.getElementById("dialogoResponsabilidades")?.showModal();
});
document.querySelectorAll(".subpestana-dlg").forEach((pestana) => {
    pestana.addEventListener("click", () => {
        modoDialogoResponsabilidades = pestana.dataset.dlg;
        renderizarDialogoResponsabilidades();
    });
});
document.getElementById("cerrarDlgResponsabilidades")?.addEventListener("click", () => document.getElementById("dialogoResponsabilidades")?.close());
document.getElementById("eliminarDlgSeleccionadas")?.addEventListener("click", () => {
    const marcadas = [...document.querySelectorAll("#listadoDlgResponsabilidades input:checked")];
    if (!marcadas.length) return alert("Marca al menos una función.");
    if (!confirm(`¿Eliminar ${marcadas.length} función(es)?`)) return;
    const porCargoYRol = new Map();
    marcadas.forEach((check) => {
        const clave = `${check.dataset.cargo}|${check.dataset.rol}`;
        if (!porCargoYRol.has(clave)) porCargoYRol.set(clave, { cargo: check.dataset.cargo, rol: check.dataset.rol, textos: [] });
        porCargoYRol.get(clave).textos.push(check.value);
    });
    porCargoYRol.forEach(({ cargo, rol, textos }) => {
        textos.forEach((texto) => {
            guardarHorarioResponsabilidad(cargo, rol, texto, null);
            establecerResponsabilidadDeshabilitada(cargo, rol, texto, false);
        });
        guardarResponsabilidadesCargo(cargo, rol, obtenerResponsabilidadesCargo(cargo, rol).filter((texto) => !textos.includes(texto)));
    });
    refrescarResponsabilidades();
    renderizarDialogoResponsabilidades();
});


const STORAGE_APARTADO_REGLAS_ACTIVO_KEY = "apartadoReglasActivo";
const APARTADOS_REGLAS = [
    { id: "base", titulo: "Reglas base", selectores: ["#introReglasBase", "#tablaReglasBase"], operativa: false },
    { id: "contratos", titulo: "Contratos", selectores: [".selector-contrato-reglas"], operativa: false },
    { id: "rol", titulo: "Roles", selectores: ["#bloqueReglasPorRol"], operativa: false },
    { id: "cobertura", titulo: "Cobertura", selectores: ["#bloquePuestosRequeridos"], operativa: true, panel: "puestos" },
    { id: "planificacion", titulo: "Planificación", selectores: ["#bloqueParejas", "#bloqueDiasRol"], operativa: true, panel: "puestos" },
    { id: "unidades", titulo: "Unidades y turnos", selectores: [".configuracion-unidades"], operativa: true, panel: "turnos" },
    { id: "usuarios", titulo: "Usuarios", selectores: ["#bloqueIngresoUsuarios"], operativa: true, panel: "turnos" }
];

function iniciarApartadosReglas() {
    const barra = document.getElementById("barraApartadosReglas");
    if (!barra) return;
    let activo;
    try {
        activo = localStorage.getItem(STORAGE_APARTADO_REGLAS_ACTIVO_KEY) || "base";
    } catch (error) {
        activo = "base";
    }
    if (!APARTADOS_REGLAS.some((apartado) => apartado.id === activo)) activo = "base";

    const seleccionar = (id) => {
        const apartadoActivo = APARTADOS_REGLAS.find((apartado) => apartado.id === id);
        if (!apartadoActivo) return;
        activo = id;
        document.getElementById("panelReglasGenerales").hidden = apartadoActivo.operativa;
        document.getElementById("panelConfiguracionOperativa").hidden = !apartadoActivo.operativa;
        if (apartadoActivo.operativa) cambiarPestanaReglas(apartadoActivo.panel);
        APARTADOS_REGLAS.forEach((apartado) => {
            const visible = apartado.id === activo;
            apartado.selectores.forEach((selector) => {
                document.querySelectorAll(`#principal-reglas ${selector}`).forEach((el) => el.classList.toggle("apartado-oculto", !visible));
            });
        });
        barra.querySelectorAll("button[data-apartado-reglas]").forEach((boton) => {
            const seleccionado = boton.dataset.apartadoReglas === activo;
            boton.classList.toggle("active", seleccionado);
            boton.setAttribute("aria-pressed", String(seleccionado));
        });
        try {
            localStorage.setItem(STORAGE_APARTADO_REGLAS_ACTIVO_KEY, activo);
        } catch (error) {
            console.error("No se pudo guardar la sección de reglas", error);
        }
    };

    APARTADOS_REGLAS.forEach((apartado) => {
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "pestana-reglas";
        boton.textContent = apartado.titulo;
        boton.dataset.apartadoReglas = apartado.id;
        boton.addEventListener("click", () => {
            seleccionar(apartado.id);
        });
        barra.appendChild(boton);
    });
    seleccionar(activo);
}
iniciarApartadosReglas();
