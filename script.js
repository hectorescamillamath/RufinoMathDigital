/* RufinoMathDigital — versión unificada de RufinoMathDigital, mathdigital2, MathDigital3 y md3 */
const $ = id => document.getElementById(id);
const azar = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

const ACIERTOS_POR_NIVEL = 10;
const BONO = 2, CASTIGO = 1;            // segundos
const MAXIMOS = [10, 20, 35, 50, 75, 100]; // número máximo por nivel en sumas y restas

const juego = { nombre: '', modo: 'all', total: 60, activo: false };
let tic = null, cuenta = null, espera = null;

/* ---------- Ranking (en este dispositivo) ---------- */
const CLAVE = 'rufinoRankingUnificado';
function leer(clave) {
  try { const v = JSON.parse(localStorage.getItem(clave)); return Array.isArray(v) ? v : null; } catch { return null; }
}
let ranking = leer(CLAVE);
if (!ranking) { // primera vez: recupera los puntajes de las versiones anteriores
  ranking = [
    ...(leer('mathRanking') || []).map(r => ({ nombre: r.name, puntos: r.score })),
    ...(leer('rufinoRanking') || []).map(r => ({ nombre: r.name, puntos: r.score * 10 })) // guardaba aciertos
  ].filter(r => r.nombre && r.puntos > 0);
  ordenar();
}
function ordenar() { ranking = ranking.sort((a, b) => b.puntos - a.puntos).slice(0, 10); }
function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(ranking)); } catch { /* sin almacenamiento */ } }
function pintarRanking(id, actual) {
  $(id).replaceChildren(...(ranking.length ? ranking.map((r, i) => {
    const li = document.createElement('li');
    if (r === actual) li.className = 'actual';
    const n = document.createElement('i'), s = document.createElement('span'), b = document.createElement('b');
    n.textContent = i + 1; s.textContent = r.nombre; b.textContent = r.puntos;
    li.append(n, s, b);
    return li;
  }) : [Object.assign(document.createElement('li'), { className: 'vacio', textContent: 'Aún no hay puntajes. ¡Sé el primero!' })]));
}

/* ---------- Pantallas ---------- */
function mostrar(id) {
  ['inicio', 'cuenta', 'juego', 'resultados'].forEach(p => { $(p).hidden = p !== id; });
  document.body.classList.toggle('jugando', id === 'juego');
  window.scrollTo(0, 0);
}

/* ---------- Operaciones ---------- */
function crearOperacion() {
  const nivel = juego.nivel;
  const max = MAXIMOS[Math.min(nivel, MAXIMOS.length) - 1];
  const factor = Math.min(8 + nivel * 2, 15);
  // En «Todas», desde el nivel 4 aparecen cuadrados y raíces exactas
  if (juego.modo === 'all' && nivel >= 4 && Math.random() < 0.25) {
    const n = azar(2, 12);
    return Math.random() < 0.5 ? { texto: `${n}²`, valor: n * n } : { texto: `√${n * n}`, valor: n };
  }
  const tipo = juego.modo === 'all' ? ['add', 'sub', 'mul', 'div'][azar(0, 3)] : juego.modo;
  if (tipo === 'add') { const a = azar(1, max), b = azar(1, max); return { texto: `${a} + ${b}`, valor: a + b }; }
  if (tipo === 'sub') { const a = azar(3, max + 4), b = azar(1, a - 1); return { texto: `${a} − ${b}`, valor: a - b }; }
  if (tipo === 'mul') { const a = azar(2, factor), b = azar(2, factor); return { texto: `${a} × ${b}`, valor: a * b }; }
  const b = azar(2, Math.min(factor, 12)), c = azar(2, factor);
  return { texto: `${b * c} ÷ ${b}`, valor: c };
}
function nuevaOperacion() {
  let op;
  do { op = crearOperacion(); } while (juego.op && op.texto === juego.op.texto);
  juego.op = op; juego.bloqueado = false;
  $('operacion').textContent = op.texto;
  $('respuesta').value = ''; $('respuesta').className = '';
  $('mensaje').textContent = ''; $('mensaje').className = 'mensaje';
  $('respuesta').focus({ preventScroll: true });
}

/* ---------- Partida ---------- */
function comenzar() {
  mostrar('cuenta');
  let n = 3;
  const paso = () => {
    if (n === 0) { clearInterval(cuenta); return jugar(); }
    const e = $('numeroCuenta'); e.textContent = n--;
    e.classList.remove('late'); void e.offsetWidth; e.classList.add('late');
  };
  clearInterval(cuenta); paso(); cuenta = setInterval(paso, 800);
}
function jugar() {
  Object.assign(juego, { aciertos: 0, errores: 0, nivel: 1, racha: 0, mejorRacha: 0, op: null, activo: true, fin: Date.now() + juego.total * 1000 });
  mostrar('juego'); marcador(); nuevaOperacion(); reloj();
  clearInterval(tic); tic = setInterval(reloj, 200);
}
function reloj() {
  const s = Math.max(0, (juego.fin - Date.now()) / 1000);
  $('segundos').textContent = Math.ceil(s);
  $('arco').style.strokeDashoffset = 100 - Math.min(100, s / juego.total * 100);
  document.querySelector('.marco').classList.toggle('urgente', s <= 10);
  if (s <= 0) terminar();
}
function marcador() {
  $('aciertos').textContent = juego.aciertos; $('errores').textContent = juego.errores; $('nivel').textContent = juego.nivel;
  $('barraNivel').style.width = (juego.aciertos % ACIERTOS_POR_NIVEL) / ACIERTOS_POR_NIVEL * 100 + '%';
  $('racha').textContent = juego.racha >= 3 ? `Racha ${juego.racha}` : '';
}
function responder() {
  if (!juego.activo || juego.bloqueado) return;
  const t = $('respuesta').value.trim();
  if (!/^\d+$/.test(t)) { $('mensaje').textContent = 'Escribe un número'; $('mensaje').className = 'mensaje mal'; return; }
  juego.bloqueado = true;
  const bien = Number(t) === juego.op.valor;
  let msg;
  if (bien) {
    juego.aciertos++; juego.racha++; juego.mejorRacha = Math.max(juego.mejorRacha, juego.racha); juego.fin += BONO * 1000;
    const nivel = Math.floor(juego.aciertos / ACIERTOS_POR_NIVEL) + 1;
    msg = nivel > juego.nivel ? `¡Subiste al nivel ${nivel}!` : `¡Correcto! +${BONO} s`;
    juego.nivel = nivel;
  } else {
    juego.errores++; juego.racha = 0; juego.fin -= CASTIGO * 1000;
    msg = `${juego.op.texto} = ${juego.op.valor}`;
  }
  const c = bien ? 'bien' : 'mal';
  $('respuesta').className = c; $('mensaje').className = 'mensaje ' + c; $('mensaje').textContent = msg;
  marcador();
  espera = setTimeout(() => { if (juego.activo) nuevaOperacion(); }, bien ? 500 : 1300);
}
function terminar() {
  if (!juego.activo) return;
  juego.activo = false; clearInterval(tic); clearTimeout(espera);
  const puntos = Math.max(0, juego.aciertos * 10 - juego.errores * 5);
  const registro = { nombre: juego.nombre, puntos };
  if (puntos > 0) { ranking.push(registro); ordenar(); guardar(); }
  const a = juego.aciertos;
  const frase = a === 0 ? 'La próxima vez irá mejor' : a < 10 ? 'Buen intento' : a < 20 ? 'Muy bien' : a < 30 ? 'Excelente' : 'Increíble';
  $('tituloFinal').textContent = `¡${frase}, ${juego.nombre}!`;
  $('puntos').textContent = puntos; $('fAciertos').textContent = a; $('fErrores').textContent = juego.errores;
  $('fNivel').textContent = juego.nivel; $('fRacha').textContent = juego.mejorRacha;
  pintarRanking('rankingFinal', registro);
  mostrar('resultados');
}

/* ---------- Eventos ---------- */
$('formInicio').addEventListener('submit', e => {
  e.preventDefault();
  const nombre = $('nombre').value.trim();
  if (!nombre) { $('avisoNombre').textContent = 'Escribe tu nombre para empezar.'; $('nombre').focus(); return; }
  $('avisoNombre').textContent = '';
  juego.nombre = nombre;
  juego.modo = document.querySelector('input[name=modo]:checked').value;
  juego.total = Number(document.querySelector('input[name=tiempo]:checked').value);
  comenzar();
});
$('formRespuesta').addEventListener('submit', e => { e.preventDefault(); responder(); });
$('respuesta').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, ''); });
$('teclado').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !juego.activo || juego.bloqueado) return;
  const r = $('respuesta');
  if (b.dataset.t === 'ok') responder();
  else if (b.dataset.t === 'borrar') r.value = r.value.slice(0, -1);
  else if (r.value.length < 6) r.value += b.textContent;
});
$('salir').addEventListener('click', terminar);
$('otraVez').addEventListener('click', comenzar);
$('volver').addEventListener('click', () => { $('nombre').value = ''; pintarRanking('rankingInicio'); mostrar('inicio'); });

// En pantallas táctiles se usa el teclado propio en lugar del teclado del sistema
if (matchMedia('(pointer: coarse)').matches) { document.body.classList.add('tactil'); $('respuesta').inputMode = 'none'; }

pintarRanking('rankingInicio');
mostrar('inicio');
