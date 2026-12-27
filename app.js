const CLAVE = 'caso-progreso-v2';
const $ = s => document.querySelector(s);
let estado = { saldo: 0, completadas: [], compradas: [] };
try { estado = { ...estado, ...JSON.parse(localStorage.getItem(CLAVE)) }; } catch {}
let misiones = [], pistas = [], casos = [], final = '';
const prueba = new URLSearchParams(location.search).get('fecha');
const hoy = () => {
  if (prueba) return prueba;
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(v => String(v).padStart(2, '0')).join('-');
};
const pendientes = () => misiones.filter(m => !estado.completadas.includes(m.id));
const casoActivo = () => Math.min(4, ...pendientes().map(m => m.caso));
const cerrado = () => misiones.length > 0 && !pendientes().length;

const guardar = () => {
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); }
  catch { $('#aviso').textContent = 'No se puede guardar el progreso. Salga del modo privado.'; }
};
// Traslada el progreso guardado a los id nuevos (solo una vez)
if (!estado.idsSeguidos) {
  const nuevos = {"m29": "m3", "m3": "m4", "m4": "m5", "m23": "m6", "m5": "m7", "m6": "m8", "m24": "m9", "m30": "m10", "m7": "m11", "m8": "m12", "m25": "m13", "m9": "m14", "m10": "m15", "m26": "m16", "m11": "m17", "m12": "m18", "m27": "m19", "m13": "m20", "m14": "m21", "m28": "m22", "m15": "m23", "m16": "m24", "m17": "m25", "m18": "m26", "m19": "m27", "m20": "m28", "m21": "m29", "m22": "m30"};
  const r = id => nuevos[id] || id;
  estado.completadas = estado.completadas.map(r);
  estado.compradas = estado.compradas.map(c => c.startsWith('t-') ? 't-' + r(c.slice(2)) : c);
  estado.respuestas = Object.fromEntries(Object.entries(estado.respuestas || {}).map(([k, v]) => [r(k), v]));
  estado.idsSeguidos = true;
  guardar();
}
const admin = new URLSearchParams(location.search).has('admin');
const abierto = (d = new Date()) => admin || d.getHours() >= 20 || d.getHours() < 6;
const normalizar = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

function el(tag, props = {}, ...hijos) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos);
  return n;
}

async function cargar(ruta) {
  const r = await fetch(`${ruta}?t=${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) throw new Error(ruta);
  return r.json();
}

async function cargarDatos() {
  try {
    let f;
    [misiones, pistas, casos, f] = await Promise.all(['misiones', 'mercado', 'casos', 'final'].map(n => cargar(`./${n}.json`)));
    final = f.final;
    $('#aviso').textContent = '';
    pintar();
  } catch {
    $('#casos').replaceChildren(el('li', { className: 'ficha', textContent: location.protocol === 'file:'
      ? 'Abierta como archivo, la app no puede leer el expediente. Ábrala desde GitHub Pages o un servidor local.'
      : 'No se ha podido leer el expediente. Compruebe que están subidos casos.json, final.json, misiones.json y mercado.json.' }));
    $('#aviso').textContent = 'No se han podido cargar los archivos del caso. Revise la conexión y vuelva a abrir la app.';
  }
}

const hackeados = new Set();
function cortafuegos(caja, alEntrar) {
  const matriz = ['E9 1C 55 BD 5A', '55 5A BD 1C E9', 'BD E9 1C 55 55', '5A BD E9 5A 55', '1C 55 5A E9 BD'].map(f => f.split(' '));
  const meta = '1C BD 55 E9', huecos = 6;
  let buffer, usadas, fila, col;
  const estadoHack = el('output'), ayuda = el('p');
  const celdas = matriz.flatMap((f, i) => f.map((v, j) => el('button', { type: 'button', textContent: v, onclick: () => {
    buffer.push(v);
    usadas.add(i * 5 + j);
    if (buffer.join(' ').includes(meta)) return alEntrar();
    if (fila !== null) { col = j; fila = null; } else { fila = i; col = null; }
    if (buffer.length === huecos) reiniciar('ACCESO DENEGADO. Reiniciando…');
    else pintarMatriz();
  } })));
  function pintarMatriz(aviso) {
    celdas.forEach((b, n) => b.disabled = usadas.has(n) || (fila !== null ? Math.floor(n / 5) !== fila : n % 5 !== col));
    estadoHack.textContent = `BUFFER: ${[...buffer, ...Array(huecos - buffer.length).fill('__')].join(' ')}`;
    ayuda.textContent = aviso || (fila !== null ? 'Elija en la fila iluminada.' : 'Elija en la columna iluminada.');
  }
  function reiniciar(aviso) { buffer = []; usadas = new Set(); fila = 0; col = null; pintarMatriz(aviso); }
  caja.className = 'hack';
  caja.replaceChildren(el('p', { textContent: `SECUENCIA: ${meta}` }), estadoHack, ...celdas, ayuda,
    el('button', { type: 'button', className: 'reset', textContent: 'Reiniciar', onclick: () => reiniciar() }));
  reiniciar();
}

function fichaMision(m) {
  const li = el('li', { className: 'ficha' },
    el('h3', { textContent: m.titulo }),
    el('p', { textContent: m.descripcion }),
    el('p', { textContent: `Recompensa: ${m.recompensa} Créditos` }));
  if (estado.completadas.includes(m.id)) {
    li.append(el('span', { className: 'sello', textContent: 'Resuelta' }));
    if (m.mensajes) li.append(...m.mensajes.map(t => el('p', { className: 'sms', textContent: t })));
    const r = estado.respuestas?.[m.id];
    if (m.reaccion && r) li.append(el('p', { textContent: m.reaccion.replace('{r}', () => r) }));
    return li;
  }
  const campo = el('input', { placeholder: m.libre ? 'Su respuesta' : 'Código secreto', autocomplete: 'off', autocapitalize: 'none' });
  campo.setAttribute('aria-label', `Código de ${m.titulo}`);
  const error = el('p', { className: 'error' });
  const form = el('form', {}, ...(m.opciones
    ? m.opciones.map(o => el('button', { textContent: o, value: o }))
    : [...(m.codigo || m.libre ? [campo] : []), el('button', { textContent: m.codigo ? 'Validar código' : m.libre ? 'Declarar' : 'Completar misión' })]));
  form.onsubmit = e => {
    e.preventDefault();
    if (estado.completadas.includes(m.id)) return;
    const respuesta = m.opciones ? e.submitter.value : campo.value;
    if (m.codigo && normalizar(respuesta) !== normalizar(m.codigo)) {
      error.textContent = 'Eso no encaja. Revise las pruebas.';
      return;
    }
    if (m.libre) {
      if (!campo.value.trim()) { error.textContent = 'Escriba algo, inspectora.'; return; }
      estado.respuestas = { ...estado.respuestas, [m.id]: campo.value.trim() };
    }
    const antes = casoActivo();
    estado.completadas.push(m.id);
    estado.saldo += Number(m.recompensa) || 0;
    guardar(); pintar();
    if (cerrado()) { decir(final); $('#informe').showModal(); }
    else if (casoActivo() !== antes) { decir(casos.find(c => c.caso === casoActivo()).aviso); $('#informe').showModal(); }
    else decir(`Buen trabajo, inspectora. ${m.recompensa} Créditos más.`);
  };
  if (m.tipo === 'caja') {
    const ruedas = ['1', '2', '5', '10'].map(c => {
      const s = el('select', {}, ...Array.from({ length: 10 }, (_, n) => el('option', { textContent: n })));
      s.setAttribute('aria-label', `Monedas de ${c} céntimos`);
      return el('label', {}, s, `${c} cts`);
    });
    form.className = 'caja';
    form.replaceChildren(...ruedas, el('button', { textContent: 'Abrir la caja' }));
    form.addEventListener('change', () => campo.value = ruedas.map(r => r.firstChild.value).join(''));
  }
  if (m.tipo === 'movil') {
    const visor = el('output', { textContent: '○○○○' });
    let pin = '';
    const teclas = [1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0].map(t => el('button', { type: 'button', textContent: t, onclick: () => {
      pin = t === '⌫' ? pin.slice(0, -1) : pin + t;
      error.textContent = '';
      visor.textContent = '●'.repeat(pin.length) + '○'.repeat(4 - pin.length);
      if (pin.length === 4) { campo.value = pin; pin = ''; visor.textContent = '○○○○'; form.onsubmit(new Event('submit')); }
    } }));
    form.className = 'movil';
    form.replaceChildren(visor, ...teclas);
    if (m.hack && !hackeados.has(m.id)) cortafuegos(form, () => {
      hackeados.add(m.id);
      form.className = 'movil';
      form.replaceChildren(visor, ...teclas);
    });
  }
  li.append(form, error);
  return li;
}

function fichaPista(p) {
  const li = el('li', { className: 'ficha' }, el('h3', { textContent: p.titulo }));
  if (estado.compradas.includes(p.id)) {
    li.append(el('p', { textContent: p.contenido }));
    return li;
  }
  if (p.resuelta) li.prepend(el('span', { className: 'marca', textContent: 'Misión ya resuelta' }));
  const boton = el('button', { textContent: `Canjear por ${p.coste} Créditos` });
  const error = el('p', { className: 'error' });
  boton.onclick = () => {
    if (!abierto()) return actualizarReloj();
    const falta = p.coste - estado.saldo;
    if (falta > 0) { error.textContent = `Te faltan ${falta} Créditos.`; return; }
    estado.saldo -= p.coste;
    estado.compradas.push(p.id);
    guardar(); pintar();
  };
  li.append(boton, error);
  return li;
}

function pintar() {
  document.querySelectorAll('.js-saldo').forEach(n => n.textContent = estado.saldo);
  const activo = casoActivo();
  const visibles = misiones.filter(m => m.caso <= activo && m.fecha <= hoy())
    .sort((x, y) => estado.completadas.includes(x.id) - estado.completadas.includes(y.id));
  const lista = visibles.map(fichaMision);
  if (misiones.length && !cerrado() && !visibles.some(m => !estado.completadas.includes(m.id)))
    lista.unshift(el('li', { className: 'ficha', textContent: 'Todo al día, inspectora. Vuelva mañana: el ladrón no descansa.' }));
  $('#misiones').replaceChildren(...lista);
  const delDia = visibles.filter(m => m.chivatazo)
    .map(m => ({ id: `t-${m.id}`, titulo: `Sobre «${m.titulo}»`, coste: 5, contenido: m.chivatazo, resuelta: estado.completadas.includes(m.id) }));
  const alDia = delDia.every(d => estado.compradas.includes(d.id) || estado.completadas.includes(d.id.slice(2)));
  const chivatazos = [...delDia, ...pistas.filter(p => p.caso <= Math.min(activo, 3)
    && (!p.extra || alDia || estado.compradas.includes(p.id)))].map(fichaPista);
  if (!chivatazos.length) chivatazos.push(el('li', { className: 'ficha', textContent: 'Ahora mismo no tengo nada para ti, inspectora. Vuelve luego.' }));
  $('#pistas').replaceChildren(...chivatazos);
  const textos = casos.filter(c => c.caso <= activo);
  if (cerrado()) textos.push({ titulo: 'Caso cerrado', texto: final });
  $('#casos').replaceChildren(...textos.reverse().map(c =>
    el('li', { className: 'ficha' }, el('h3', { textContent: c.titulo }), el('p', { textContent: c.texto }))));
}

function decir(texto) { $('#bocadillo').textContent = texto; }

function fraseDelMomento() {
  const h = new Date().getHours();
  let frases;
  if (abierto()) frases = ['Akrii ya ha abierto el puesto. Vaya con cuidado, inspectora.', 'De noche las pistas salen solas, inspectora.'];
  else if (h < 12) frases = ['Buenos días, inspectora. El café está frío y el caso, caliente.', '¿Preparada, inspectora? El ladrón madruga.'];
  else frases = ['Siga las migas, inspectora.', 'Concentrada, inspectora. Alguien sabe algo.'];
  decir(frases[Math.floor(Math.random() * frases.length)]);
}

let estabaAbierto = abierto();
function actualizarReloj() {
  const ahora = new Date(), ok = abierto(ahora), boton = $('#btnMercado');
  boton.disabled = !ok;
  if (ok) boton.textContent = 'Mercado Nocturno';
  else {
    const apertura = new Date(ahora);
    apertura.setHours(20, 0, 0, 0);
    const s = Math.ceil((apertura - ahora) / 1000);
    const hms = [s / 3600, s / 60 % 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':');
    boton.textContent = `🔒 Abre en ${hms}`;
    if ($('#mercado').open) $('#mercado').close();
  }
  if (ok !== estabaAbierto) { estabaAbierto = ok; fraseDelMomento(); }
}

$('#btnMercado').onclick = () => { if (abierto()) $('#mercado').showModal(); };
$('#btnInforme').onclick = () => $('#informe').showModal();
$('#cerrarInforme').onclick = () => $('#informe').close();
$('#cerrar').onclick = () => $('#mercado').close();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { actualizarReloj(); fraseDelMomento(); cargarDatos(); }
});

pintar(); fraseDelMomento(); actualizarReloj(); cargarDatos();
setInterval(actualizarReloj, 1000);
