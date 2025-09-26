/*
===============================================================================
Lógica del Panel de Administración (extraída de admin.html)
- Manejo de sesión de administrador (localStorage)
- CRUD para Libros y Usuarios
- Gestión de estado de Préstamos
- Métricas de Dashboard e Informes
===============================================================================
*/
(function () {
  'use strict';

  // 1) Utilidades y persistencia -----------------------------------------
  // Genera un id simple único (timestamp + random) para entidades
  function uid() {
    return 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // Lee colección de localStorage de forma segura
  function read(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  // Escribe colección en localStorage (silencia errores de cuota)
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  // Claves de almacenamiento por módulo
  const LS = {
    admin: 'adminSession',
    libros: 'libros',
    usuarios: 'usuarios',
    prestamos: 'prestamos' // compartido con el panel de usuario
  };

  // 2) Control de acceso --------------------------------------------------
  function isLogged() {
    return localStorage.getItem(LS.admin) === '1';
  }
  function login() { localStorage.setItem(LS.admin, '1'); }
  function logout() { localStorage.removeItem(LS.admin); }

  // Habilita/Deshabilita tabs según sesión
  function gateTabs() {
    const needsAuth = ['tab-dashboard', 'tab-libros', 'tab-usuarios', 'tab-prestamos', 'tab-informes'];
    const logged = isLogged();
    needsAuth.forEach(id => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.disabled = !logged;
      btn.classList.toggle('disabled', !logged);
    });
    // Si no está logueado, llevar a Acceso
    if (!logged) {
      const tab = new bootstrap.Tab(document.querySelector('#tab-acceso'));
      tab.show();
    }
  }

  // 3) Render de Dashboard -----------------------------------------------
  function renderDashboard() {
    const libros = read(LS.libros);
    const usuarios = read(LS.usuarios);
    const prestamos = normalizePrestamos(read(LS.prestamos));
    const pendientes = prestamos.filter(p => p.estado === 'pendiente').length;
    setText('metric-libros', libros.length);
    setText('metric-usuarios', usuarios.length);
    setText('metric-prestamos', prestamos.length);
    setText('metric-pendientes', pendientes);
  }

  // 4) Gestión de Libros --------------------------------------------------
  function renderLibros() {
    const tbody = document.querySelector('#tabla-libros tbody');
    if (!tbody) return;
    const libros = read(LS.libros);
    tbody.innerHTML = '';
    libros.forEach(libro => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(libro.titulo)}</td>
        <td>${escapeHtml(libro.autor)}</td>
        <td>${escapeHtml(libro.categoria)}</td>
        <td>${badgeEstado(libro.estado)}</td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-primary me-2" data-action="edit" data-id="${libro.id}">Editar</button>
          <button class="btn btn-sm btn-outline-danger" data-action="del" data-id="${libro.id}">Eliminar</button>
        </td>`;
      tbody.appendChild(tr);
    });
  }

  function onLibroFormSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      e.stopPropagation();
      form.classList.add('was-validated');
      return;
    }
    const id = value('#libro-id') || uid();
    const libro = {
      id,
      titulo: value('#libro-titulo').trim(),
      autor: value('#libro-autor').trim(),
      categoria: value('#libro-categoria').trim(),
      estado: value('#libro-estado')
    };
    const libros = read(LS.libros);
    const idx = libros.findIndex(l => l.id === id);
    if (idx >= 0) libros[idx] = libro; else libros.push(libro);
    write(LS.libros, libros);
    formResetLibro();
    renderLibros();
    renderDashboard();
  }

  function onLibrosTableClick(e) {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.getAttribute('data-id');
    const libros = read(LS.libros);
    if (btn.getAttribute('data-action') === 'edit') {
      const l = libros.find(x => x.id === id);
      if (!l) return;
      setValue('#libro-id', l.id);
      setValue('#libro-titulo', l.titulo);
      setValue('#libro-autor', l.autor);
      setValue('#libro-categoria', l.categoria);
      setValue('#libro-estado', l.estado);
      document.getElementById('tab-libros').scrollIntoView({ behavior: 'smooth' });
    } else if (btn.getAttribute('data-action') === 'del') {
      const filtered = libros.filter(x => x.id !== id);
      write(LS.libros, filtered);
      renderLibros();
      renderDashboard();
    }
  }

  function formResetLibro() {
    const form = document.getElementById('form-libro');
    form.reset();
    form.classList.remove('was-validated');
    setValue('#libro-id', '');
  }

  // 5) Gestión de Usuarios ------------------------------------------------
  function renderUsuarios() {
    const tbody = document.querySelector('#tabla-usuarios tbody');
    if (!tbody) return;
    const usuarios = read(LS.usuarios);
    tbody.innerHTML = '';
    usuarios.forEach(u => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(u.nombre)}</td>
        <td>${escapeHtml(u.email)}</td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-primary me-2" data-action="edit" data-id="${u.id}">Editar</button>
          <button class="btn btn-sm btn-outline-danger" data-action="del" data-id="${u.id}">Eliminar</button>
        </td>`;
      tbody.appendChild(tr);
    });
  }

  function onUsuarioFormSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      e.stopPropagation();
      form.classList.add('was-validated');
      return;
    }
    const id = value('#usuario-id') || uid();
    const usuario = {
      id,
      nombre: value('#usuario-nombre').trim(),
      email: value('#usuario-email').trim()
    };
    const usuarios = read(LS.usuarios);
    const idx = usuarios.findIndex(x => x.id === id);
    if (idx >= 0) usuarios[idx] = usuario; else usuarios.push(usuario);
    write(LS.usuarios, usuarios);
    formResetUsuario();
    renderUsuarios();
    renderDashboard();
  }

  function onUsuariosTableClick(e) {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.getAttribute('data-id');
    const usuarios = read(LS.usuarios);
    if (btn.getAttribute('data-action') === 'edit') {
      const u = usuarios.find(x => x.id === id);
      if (!u) return;
      setValue('#usuario-id', u.id);
      setValue('#usuario-nombre', u.nombre);
      setValue('#usuario-email', u.email);
      document.getElementById('tab-usuarios').scrollIntoView({ behavior: 'smooth' });
    } else if (btn.getAttribute('data-action') === 'del') {
      const filtered = usuarios.filter(x => x.id !== id);
      write(LS.usuarios, filtered);
      renderUsuarios();
      renderDashboard();
    }
  }

  function formResetUsuario() {
    const form = document.getElementById('form-usuario');
    form.reset();
    form.classList.remove('was-validated');
    setValue('#usuario-id', '');
  }

  // 6) Control de Préstamos ----------------------------------------------
  function normalizePrestamos(list) {
    // Garantiza que cada préstamo tenga un estado (pendiente por defecto)
    return (list || []).map(p => ({ ...p, estado: p.estado || 'pendiente' }));
  }

  function renderPrestamos() {
    const tbody = document.querySelector('#tabla-prestamos tbody');
    if (!tbody) return;
    const prestamos = normalizePrestamos(read(LS.prestamos));
    tbody.innerHTML = '';
    prestamos.forEach((p, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(p.estudiante?.nombre || '')}</td>
        <td>${escapeHtml(p.estudiante?.id || '')}</td>
        <td>${escapeHtml(p.libro?.titulo || '')}</td>
        <td>${escapeHtml(p.fechas?.prestamo || '')}</td>
        <td>${escapeHtml(p.fechas?.devolucion || '')}</td>
        <td>${badgePrestamo(p.estado)}</td>
        <td class="text-end">
          <button class="btn btn-sm btn-success me-2" data-action="aprobar" data-idx="${idx}">Aprobar</button>
          <button class="btn btn-sm btn-danger" data-action="rechazar" data-idx="${idx}">Rechazar</button>
        </td>`;
      tbody.appendChild(tr);
    });
  }

  function onPrestamosTableClick(e) {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const idx = Number(btn.getAttribute('data-idx'));
    const prestamos = normalizePrestamos(read(LS.prestamos));
    if (Number.isNaN(idx) || !prestamos[idx]) return;
    const action = btn.getAttribute('data-action');
    if (action === 'aprobar') prestamos[idx].estado = 'aprobado';
    if (action === 'rechazar') prestamos[idx].estado = 'rechazado';
    write(LS.prestamos, prestamos);
    renderPrestamos();
    renderDashboard();
    renderInformes();
  }

  // 7) Informes y Estadísticas -------------------------------------------
  function renderInformes() {
    const prestamos = normalizePrestamos(read(LS.prestamos));
    const total = prestamos.length || 1; // evitar división por cero
    const aprobados = prestamos.filter(p => p.estado === 'aprobado').length;
    const rechazados = prestamos.filter(p => p.estado === 'rechazado').length;
    const pendientes = prestamos.filter(p => p.estado === 'pendiente').length;

    setText('inf-total', total === 1 && prestamos.length === 0 ? 0 : prestamos.length);
    setText('inf-aprobados', aprobados);
    setText('inf-rechazados', rechazados);
    setText('inf-pendientes', pendientes);

    // Porcentajes y actualización de barras
    const pa = Math.round(aprobados * 100 / (prestamos.length || 1));
    const pr = Math.round(rechazados * 100 / (prestamos.length || 1));
    const pp = Math.round(pendientes * 100 / (prestamos.length || 1));
    setBar('bar-aprobados', pa, `Aprobados ${pa}%`);
    setBar('bar-rechazados', pr, `Rechazados ${pr}%`);
    setBar('bar-pendientes', pp, `Pendientes ${pp}%`);
  }

  // Utilidades de UI ------------------------------------------------------
  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(text);
  }
  function setBar(id, width, label) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.width = width + '%';
    el.textContent = label;
  }
  function value(sel) {
    const el = document.querySelector(sel);
    return el ? el.value : '';
  }
  function setValue(sel, val) {
    const el = document.querySelector(sel);
    if (el) el.value = val;
  }
  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[s]));
  }
  function badgeEstado(estado) {
    const map = { disponible: 'success', prestado: 'danger', reservado: 'warning' };
    const cls = map[estado] || 'secondary';
    return `<span class="badge text-bg-${cls}">${escapeHtml(estado || 'N/D')}</span>`;
  }
  function badgePrestamo(estado) {
    const map = { aprobado: 'success', rechazado: 'danger', pendiente: 'warning' };
    const cls = map[estado] || 'secondary';
    return `<span class="badge badge-status text-bg-${cls}">${escapeHtml(estado || 'N/D')}</span>`;
  }

  // 8) Arranque -----------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    // Enlazar eventos de acceso
    const formLogin = document.getElementById('admin-login');
    const btnLogout = document.getElementById('admin-logout');

    formLogin.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!formLogin.checkValidity()) {
        e.stopPropagation();
        formLogin.classList.add('was-validated');
        return;
      }
      // Para demo: cualquier credencial no vacía es válida
      login();
      gateTabs();
      // Cambiar a Dashboard al ingresar
      const tab = new bootstrap.Tab(document.querySelector('#tab-dashboard'));
      tab.show();
    });
    btnLogout.addEventListener('click', () => {
      logout();
      gateTabs();
      // Volver a Acceso al salir
      const tab = new bootstrap.Tab(document.querySelector('#tab-acceso'));
      tab.show();
    });

    // Eventos Libros
    document.getElementById('form-libro').addEventListener('submit', onLibroFormSubmit);
    document.getElementById('libro-cancelar').addEventListener('click', formResetLibro);
    document.getElementById('tabla-libros').addEventListener('click', onLibrosTableClick);

    // Eventos Usuarios
    document.getElementById('form-usuario').addEventListener('submit', onUsuarioFormSubmit);
    document.getElementById('usuario-cancelar').addEventListener('click', formResetUsuario);
    document.getElementById('tabla-usuarios').addEventListener('click', onUsuariosTableClick);

    // Eventos Préstamos
    document.getElementById('tabla-prestamos').addEventListener('click', onPrestamosTableClick);

    // Primer render
    gateTabs();
    renderDashboard();
    renderLibros();
    renderUsuarios();
    renderPrestamos();
    renderInformes();
  });
})();
