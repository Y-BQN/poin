// ========== GLOBAL ==========
var token = localStorage.getItem('token') || '';
var user = null;
var currentRole = '';
var chartInstance = null;
var allTransaksi = [];
var displayCount = 10;

// ========== UTILITY ==========
function showToast(msg, duration) {
  var t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._hide);
  t._hide = setTimeout(function(){ t.classList.remove('show'); }, duration || 2500);
}

function showSpinner(container) {
  container.innerHTML = `<div class="loading"><div class="spinner"></div><p style="color:#4a5a72;font-weight:500;">Memuat...</p></div>`;
}

function togglePassword() {
  var input = document.getElementById('loginPassword');
  var icon = document.querySelector('.pwd-toggle');
  if (input.type === 'password') {
    input.type = 'text';
    icon.textContent = 'visibility_off';
  } else {
    input.type = 'password';
    icon.textContent = 'visibility';
  }
}

// ========== NAVIGASI ==========
function renderDashboard() {
  var container = document.getElementById('dashboardContent');
  if (!user) return;
  var role = user.role;
  var html = '';
  if (role === 'admin') {
    html = `
      <div class="menu-grid">
        <div class="menu-item" onclick="loadGrafik()"><span class="icon material-symbols-outlined">bar_chart</span><span class="label">Statistik</span></div>
        <div class="menu-item" onclick="loadKelolaUser()"><span class="icon material-symbols-outlined">group</span><span class="label">Kelola User</span></div>
        <div class="menu-item" onclick="loadRankSiswa()"><span class="icon material-symbols-outlined">emoji_events</span><span class="label">Rank Siswa</span></div>
        <div class="menu-item" onclick="loadRankPetugas()"><span class="icon material-symbols-outlined">school</span><span class="label">Rank Ust/h</span></div>
      </div>
      <div id="subContent" class="mt-8"></div>
    `;
  } else if (role === 'petugas') {
    html = `
      <div class="menu-grid">
        <div class="menu-item" onclick="loadGrafik()"><span class="icon material-symbols-outlined">bar_chart</span><span class="label">Statistik</span></div>
        <div class="menu-item" onclick="loadInputPoin()"><span class="icon material-symbols-outlined">edit</span><span class="label">Input Poin</span></div>
        <div class="menu-item" onclick="loadRiwayat()"><span class="icon material-symbols-outlined">history</span><span class="label">Riwayat</span></div>
      </div>
      <div id="subContent" class="mt-8"></div>
    `;
  } else if (role === 'walikelas') {
    var kelas = user.kelas || 'Kelas';
    html = `
      <div class="menu-grid">
        <div class="menu-item" onclick="loadGrafik()"><span class="icon material-symbols-outlined">bar_chart</span><span class="label">Statistik</span></div>
        <div class="menu-item" onclick="loadDataKelas()"><span class="icon material-symbols-outlined">class</span><span class="label">Data Poin ${kelas}</span></div>
        <div class="menu-item" onclick="loadInputPoin()"><span class="icon material-symbols-outlined">edit</span><span class="label">Input Poin</span></div>
        <div class="menu-item" onclick="loadRiwayat()"><span class="icon material-symbols-outlined">history</span><span class="label">Riwayat</span></div>
      </div>
      <div id="subContent" class="mt-8"></div>
    `;
  } else if (role === 'orangtua') {
    html = `
      <div class="menu-grid">
        <div class="menu-item" onclick="loadPoinOrangtua()"><span class="icon material-symbols-outlined">bar_chart</span><span class="label">Poin</span></div>
        <div class="menu-item" onclick="loadRiwayat()"><span class="icon material-symbols-outlined">history</span><span class="label">Riwayat Saya</span></div>
      </div>
      <div id="subContent" class="mt-8"></div>
    `;
  }
  container.innerHTML = html;

  if (role === 'petugas' || role === 'walikelas') {
    loadInputPoin();
  } else if (role !== 'orangtua') {
    loadGrafik();
  } else {
    loadPoinOrangtua();
  }
}

// ========== LOGIN / LOGOUT ==========
async function login() {
  var username = document.getElementById('loginUsername').value.trim();
  var password = document.getElementById('loginPassword').value.trim();
  if (!username || !password) { showToast('Isi username dan password'); return; }

  try {
    var result = await api.login(username, password);
    if (result.success) {
      token = result.token;
      user = result;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      document.getElementById('loginPage').classList.add('hidden');
      document.getElementById('mainApp').classList.remove('hidden');
      var roleMap = { admin:'admin', petugas:'petugas', walikelas:'walikelas', orangtua:'orang tua' };
      document.getElementById('userName').textContent = user.name + ' (' + (roleMap[user.role] || user.role) + ')';
      currentRole = user.role;
      renderDashboard();
      showToast('Selamat datang, ' + user.name);
    } else {
      showToast(result.message || 'Login gagal');
    }
  } catch (err) {
    showToast('Terjadi kesalahan: ' + err.message);
  }
}

async function logout() {
  if (token) {
    try { await api.logout(token); } catch(e) {}
  }
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  token = '';
  user = null;
  document.getElementById('loginPage').classList.remove('hidden');
  document.getElementById('mainApp').classList.add('hidden');
  showToast('Anda telah keluar');
}

function checkSession() {
  var saved = localStorage.getItem('user');
  if (saved) {
    try {
      user = JSON.parse(saved);
      token = localStorage.getItem('token') || '';
      if (token && user) {
        document.getElementById('loginPage').classList.add('hidden');
        document.getElementById('mainApp').classList.remove('hidden');
        var roleMap = { admin:'admin', petugas:'petugas', walikelas:'walikelas', orangtua:'orang tua' };
        document.getElementById('userName').textContent = user.name + ' (' + (roleMap[user.role] || user.role) + ')';
        currentRole = user.role;
        renderDashboard();
        return;
      }
    } catch(e) {}
  }
  document.getElementById('loginPage').classList.remove('hidden');
  document.getElementById('mainApp').classList.add('hidden');
  document.getElementById('copyrightYear').textContent = new Date().getFullYear();
}

// ========== GRAFIK ==========
async function loadGrafik() {
  var container = document.getElementById('subContent');
  if (!container) return;
  showSpinner(container);
  try {
    var data = await api.getTotalPoinPerKelas(token);
    if (data.error) {
      container.innerHTML = '<div class="text-muted">' + data.error + '</div>';
      return;
    }
    renderGrafik(container, data);
  } catch (err) {
    container.innerHTML = '<div class="text-muted">Gagal memuat grafik: ' + err.message + '</div>';
  }
}

function renderGrafik(container, data) {
  var labels = data.map(function(d) { return d.kelas; });
  var totals = data.map(function(d) { return d.total; });
  var html = `
    <div class="card">
      <h3 style="margin-bottom:8px;color:#1a2b4a;">📊 Total Poin per Kelas</h3>
      <div class="chart-container" style="height:280px; position:relative;">
        <canvas id="poinChart" style="width:100%; height:100%;"></canvas>
      </div>
    </div>
  `;
  container.innerHTML = html;

  setTimeout(function() {
    var canvas = document.getElementById('poinChart');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    if (chartInstance) { chartInstance.destroy(); chartInstance = null; }
    chartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Total Poin',
          data: totals,
          backgroundColor: 'rgba(59, 130, 246, 0.6)',
          borderColor: 'rgba(59, 130, 246, 1)',
          borderWidth: 2,
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.04)' } } }
      }
    });
  }, 100);
}

// ========== RANK SISWA ==========
async function loadRankSiswa() {
  var container = document.getElementById('subContent');
  if (!container) return;
  showSpinner(container);
  try {
    var data = await api.getRankSiswa(token);
    if (data.error) { container.innerHTML = '<div class="text-muted">' + data.error + '</div>'; return; }
    renderRank(container, data, '🏆 Rank Siswa');
  } catch (err) {
    container.innerHTML = '<div class="text-muted">Gagal: ' + err.message + '</div>';
  }
}

// ========== RANK USTADZ/H ==========
async function loadRankPetugas() {
  var container = document.getElementById('subContent');
  if (!container) return;
  showSpinner(container);
  try {
    var data = await api.getRankPetugas(token);
    if (data.error) { container.innerHTML = '<div class="text-muted">' + data.error + '</div>'; return; }
    var formatted = data.map(function(row) {
      return { 'No': row.No || '', 'Nama PTK': row['Nama PTK'] || '', 'Frekuensi': parseFloat(row.Frekuensi) || 0 };
    });
    formatted.sort(function(a, b) { return b.Frekuensi - a.Frekuensi; });
    renderRank(container, formatted.slice(0, 10), '📋 Rank Ustadz/h');
  } catch (err) {
    container.innerHTML = '<div class="text-muted">Gagal: ' + err.message + '</div>';
  }
}

function renderRank(container, data, title) {
  if (!data || data.length === 0) {
    container.innerHTML = '<div class="text-muted">Tidak ada data rank.</div>';
    return;
  }
  var html = '<h3 style="color:#1a2b4a;margin-bottom:8px;">' + title + '</h3><div class="table-wrap"><table><thead><tr>';
  var headers = Object.keys(data[0]);
  headers.forEach(function(h) { html += '<th>' + h + '</th>'; });
  html += '</tr></thead><tbody>';
  data.forEach(function(row) {
    html += '<tr>';
    headers.forEach(function(h) { html += '<td>' + (row[h] !== undefined ? row[h] : '') + '</td>'; });
    html += '</tr>';
  });
  html += '</tbody></table></div>';
  container.innerHTML = html;
}

// ========== POIN ORANGTUA ==========
async function loadPoinOrangtua() {
  var container = document.getElementById('subContent');
  if (!container) return;
  showSpinner(container);
  try {
    var data = await api.getTransaksi(token);
    if (data.error) { container.innerHTML = '<div class="text-muted">' + data.error + '</div>'; return; }
    var prestasi = 0, pelanggaran = 0;
    data.forEach(function(row) {
      var poin = parseFloat(row.Poin) || 0;
      if (poin > 0) prestasi += poin;
      else if (poin < 0) pelanggaran += poin;
    });
    var total = prestasi + pelanggaran;
    container.innerHTML = `
      <div class="stat-grid">
        <div class="stat-item"><div class="value" style="color:#10b981;">${prestasi}</div><div class="label">🌟 Prestasi</div></div>
        <div class="stat-item"><div class="value" style="color:#ef4444;">${pelanggaran}</div><div class="label">⚠️ Pelanggaran</div></div>
        <div class="stat-item"><div class="value" style="color:#1a2b4a;">${total}</div><div class="label">📌 Total</div></div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = '<div class="text-muted">Gagal memuat data: ' + err.message + '</div>';
  }
}

// ========== DATA KELAS (Wali Kelas) ==========
function loadDataKelas() {
  var container = document.getElementById('subContent');
  if (!container) return;
  container.innerHTML = `
    <div class="card">
      <div class="filter-row">
        <div class="form-group"><input type="text" id="filterBulanKelas" placeholder="Bulan (contoh: Jul)" /></div>
        <div class="form-group"><input type="text" id="filterNISNKelas" placeholder="NISN" /></div>
        <button class="btn btn-sm btn-primary" onclick="loadDataKelasFilter()">Filter</button>
        <button class="btn btn-sm btn-outline" onclick="loadDataKelas()">Reset</button>
      </div>
    </div>
    <div id="dataKelasContainer"></div>
  `;
  loadDataKelasFilter();
}

async function loadDataKelasFilter() {
  var bulan = document.getElementById('filterBulanKelas') ? document.getElementById('filterBulanKelas').value.trim() : '';
  var nisn = document.getElementById('filterNISNKelas') ? document.getElementById('filterNISNKelas').value.trim() : '';
  var container = document.getElementById('dataKelasContainer');
  if (!container) { container = document.getElementById('subContent'); if (!container) return; }
  showSpinner(container);
  var filter = {};
  if (bulan) filter.bulan = bulan;
  if (nisn) filter.nisn = nisn;
  try {
    var data = await api.getTransaksiWaliKelas(token, filter);
    if (data.error) { container.innerHTML = '<div class="text-muted">' + data.error + '</div>'; return; }
    renderDataKelas(container, data);
  } catch (err) {
    container.innerHTML = '<div class="text-muted">Gagal: ' + err.message + '</div>';
  }
}

function renderDataKelas(container, agregatData) {
  if (!agregatData || agregatData.length === 0) {
    container.innerHTML = '<div class="text-muted">Tidak ada data untuk kelas ini.</div>';
    return;
  }
  var html = '<div class="table-wrap"><table><thead><tr><th>NISN</th><th>Nama</th><th>Kelas</th><th>Total Poin</th></tr></thead><tbody>';
  agregatData.forEach(function(item) {
    html += '<tr><td>' + item.NISN + '</td><td>' + item.Nama + '</td><td>' + item.Kelas + '</td><td>' + item.totalPoin + '</td></tr>';
  });
  html += '</tbody></table></div>';
  container.innerHTML = html;
}

// ========== RIWAYAT ==========
async function loadRiwayat() {
  var container = document.getElementById('subContent');
  if (!container) return;
  showSpinner(container);
  try {
    var data = await api.getTransaksi(token);
    if (data.error) { container.innerHTML = '<div class="text-muted">' + data.error + '</div>'; return; }
    allTransaksi = data.slice();
    displayCount = 10;
    renderRiwayat(container);
  } catch (err) {
    container.innerHTML = '<div class="text-muted">Gagal: ' + err.message + '</div>';
  }
}

function renderRiwayat(container) {
  if (!allTransaksi || allTransaksi.length === 0) {
    container.innerHTML = '<div class="text-muted">Tidak ada transaksi.</div>';
    return;
  }
  allTransaksi.sort(function(a, b) {
    return new Date(b.Tanggal) - new Date(a.Tanggal);
  });
  var slice = allTransaksi.slice(0, displayCount);
  var html = '<div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Nama</th><th>Deskripsi</th><th>Poin</th><th>Petugas</th></tr></thead><tbody>';
  slice.forEach(function(row) {
    var cls = row.Poin >= 0 ? 'badge-prestasi' : 'badge-pelanggaran';
    html += '<tr><td>' + (row.Tanggal || '') + '</td><td>' + (row.Nama || '') + '</td><td>' + (row.Deskripsi || '').substring(0, 30) + '</td><td><span class="badge ' + cls + '">' + row.Poin + '</span></td><td>' + (row.Petugas || '') + '</td></tr>';
  });
  html += '</tbody></table></div>';
  if (allTransaksi.length > displayCount) {
    html += '<button class="btn-load-more" onclick="loadMoreRiwayat()">Tampilkan lebih banyak</button>';
  }
  container.innerHTML = html;
}

function loadMoreRiwayat() {
  displayCount += 10;
  var container = document.getElementById('subContent');
  if (container) renderRiwayat(container);
}

// ========== INPUT POIN ==========
var siswaList = [];
var masterList = [];

async function loadInputPoin() {
  var container = document.getElementById('subContent');
  if (!container) return;
  showSpinner(container);
  try {
    var result = await api.getSiswaAndMaster(token);
    if (result.error) { container.innerHTML = '<div class="text-muted">' + result.error + '</div>'; return; }
    siswaList = result.siswa || [];
    masterList = result.master || [];
    renderInputForm(container);
  } catch (err) {
    container.innerHTML = '<div class="text-muted">Gagal memuat data: ' + err.message + '</div>';
  }
}

function renderInputForm(container) {
  var kelasSet = new Set();
  siswaList.forEach(function(s) { if (s.Kelas) kelasSet.add(s.Kelas); });
  var kelasArray = Array.from(kelasSet).sort();
  var html = `
    <div class="card">
      <div class="form-group">
        <select id="inputKelas" onchange="updateSiswaByKelas()">
          <option value="">Pilih Kelas</option>
          ${kelasArray.map(k => `<option value="${k}">${k}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <select id="inputSiswa"><option value="">Pilih Nama</option></select>
      </div>
      <div class="form-group">
        <select id="inputBidang" onchange="filterMasterPoin()">
          <option value="">Pilih Bidang</option>
          ${[...new Set(masterList.map(m => m['Bidang']))].map(b => `<option value="${b}">${b}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <select id="inputJenis" onchange="filterMasterPoin()">
          <option value="">Pilih Jenis</option>
          ${[...new Set(masterList.map(m => m['Jenis Poin']))].map(j => `<option value="${j}">${j}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <select id="inputLevel" onchange="filterMasterPoin()">
          <option value="">Pilih Level</option>
        </select>
      </div>
      <div class="form-group">
        <select id="inputDeskripsi"><option value="">Pilih Deskripsi</option></select>
      </div>
      <div class="form-group">
        <textarea id="inputCatatan" rows="2" placeholder="Catatan penanganan (opsional)"></textarea>
      </div>
      <button class="btn btn-success" onclick="submitPoin()">💾 Simpan Poin</button>
    </div>
  `;
  container.innerHTML = html;
  window._masterList = masterList;
  window._siswaList = siswaList;
  filterMasterPoin();
}

function updateSiswaByKelas() {
  var kelas = document.getElementById('inputKelas').value;
  var selectSiswa = document.getElementById('inputSiswa');
  selectSiswa.innerHTML = '<option value="">Pilih Nama</option>';
  if (!kelas) return;
  siswaList.filter(function(s) { return s.Kelas === kelas; }).forEach(function(s) {
    var opt = document.createElement('option');
    opt.value = s.NISN;
    opt.textContent = s.Nama;
    selectSiswa.appendChild(opt);
  });
}

function filterMasterPoin() {
  var bidang = document.getElementById('inputBidang').value;
  var jenis = document.getElementById('inputJenis').value;
  var level = document.getElementById('inputLevel').value;
  var deskripsi = document.getElementById('inputDeskripsi').value;
  var master = window._masterList || [];

  var filteredByBidangJenis = master.filter(function(m) {
    return (!bidang || m['Bidang'] === bidang) && (!jenis || m['Jenis Poin'] === jenis);
  });

  var levelSelect = document.getElementById('inputLevel');
  levelSelect.innerHTML = '<option value="">Pilih Level</option>';
  var levelSet = new Set();
  filteredByBidangJenis.forEach(function(m) { if (m['Level']) levelSet.add(m['Level']); });
  levelSet.forEach(function(lvl) {
    var opt = document.createElement('option');
    opt.value = lvl; opt.textContent = lvl;
    levelSelect.appendChild(opt);
  });

  if (level && levelSet.has(level)) {
    levelSelect.value = level;
  } else {
    levelSelect.value = '';
    document.getElementById('inputDeskripsi').innerHTML = '<option value="">Pilih Deskripsi</option>';
    return;
  }

  var filteredFinal = master.filter(function(m) {
    return (!bidang || m['Bidang'] === bidang) && (!jenis || m['Jenis Poin'] === jenis) && (!level || m['Level'] === level);
  });

  var deskSelect = document.getElementById('inputDeskripsi');
  deskSelect.innerHTML = '<option value="">Pilih Deskripsi</option>';
  var descSet = new Set();
  filteredFinal.forEach(function(m) {
    var key = m['Deskripsi'];
    if (!descSet.has(key)) {
      descSet.add(key);
      var opt = document.createElement('option');
      opt.value = key;
      opt.textContent = key + ' (' + m['Poin'] + ' poin)';
      deskSelect.appendChild(opt);
    }
  });

  if (deskripsi && descSet.has(deskripsi)) deskSelect.value = deskripsi;
  else deskSelect.value = '';
}

async function submitPoin() {
  var kelas = document.getElementById('inputKelas').value;
  var nisn = document.getElementById('inputSiswa').value;
  var bidang = document.getElementById('inputBidang').value;
  var jenis = document.getElementById('inputJenis').value;
  var level = document.getElementById('inputLevel').value;
  var deskripsi = document.getElementById('inputDeskripsi').value;
  var catatan = document.getElementById('inputCatatan').value;

  if (!kelas || !nisn || !bidang || !jenis || !level || !deskripsi) {
    showToast('Lengkapi semua field (termasuk Level)');
    return;
  }

  var master = window._masterList || [];
  var matched = master.find(function(m) {
    return m['Bidang'] === bidang && m['Jenis Poin'] === jenis &&
           m['Level'] === level && m['Deskripsi'] === deskripsi;
  });
  if (!matched) { showToast('Data poin tidak ditemukan untuk kombinasi ini'); return; }

  var poin = matched['Poin'];
  var siswaObj = siswaList.find(function(s) { return s.NISN == nisn; });
  var nama = siswaObj ? siswaObj.Nama : '';
  var today = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  var petugas = user ? user.name : '';
  var nisnStr = String(nisn);
  var rowData = [today, kelas, nama, nisnStr, bidang, jenis, level, deskripsi, poin, '', petugas, catatan];

  var btn = document.querySelector('.btn-success');
  var originalText = btn.textContent;
  btn.textContent = '⏳ Menyimpan...';
  btn.disabled = true;

  try {
    var result = await api.insertTransaksi(token, rowData);
    btn.textContent = originalText;
    btn.disabled = false;
    if (result.success) {
      showToast('✅ Poin berhasil disimpan');
      var newTrans = {
        Tanggal: today, Kelas: kelas, Nama: nama, NISN: nisnStr,
        Bidang: bidang, 'Jenis Poin': jenis, Level: level, Deskripsi: deskripsi,
        Poin: poin, Keterangan: '', Petugas: petugas, Catatan: catatan
      };
      if (allTransaksi.length === 0) allTransaksi = [newTrans];
      else allTransaksi.push(newTrans);

      var container = document.getElementById('subContent');
      if (container) renderRiwayat(container);

      document.getElementById('inputKelas').value = '';
      document.getElementById('inputSiswa').innerHTML = '<option value="">Pilih Nama</option>';
      document.getElementById('inputBidang').value = '';
      document.getElementById('inputJenis').value = '';
      document.getElementById('inputLevel').innerHTML = '<option value="">Pilih Level</option>';
      document.getElementById('inputDeskripsi').innerHTML = '<option value="">Pilih Deskripsi</option>';
      document.getElementById('inputCatatan').value = '';
    } else {
      showToast('❌ Gagal: ' + (result.error || ''));
    }
  } catch (err) {
    btn.textContent = originalText;
    btn.disabled = false;
    showToast('❌ Error: ' + err.message);
  }
}

// ========== KELOLA USER (Admin) ==========
async function loadKelolaUser() {
  var container = document.getElementById('subContent');
  if (!container) return;
  showSpinner(container);
  try {
    var data = await api.getUsers(token);
    if (data.error) { container.innerHTML = '<div class="text-muted">' + data.error + '</div>'; return; }
    renderKelolaUser(container, data);
  } catch (err) {
    container.innerHTML = '<div class="text-muted">Gagal: ' + err.message + '</div>';
  }
}

function renderKelolaUser(container, users) {
  var html = `
    <div class="card">
      <h3 style="color:#1a2b4a;margin-bottom:8px;">➕ Tambah User</h3>
      <div class="form-group"><input id="newUsername" placeholder="Username" /></div>
      <div class="form-group"><input id="newPassword" type="password" placeholder="Password" /></div>
      <div class="form-group">
        <select id="newRole" onchange="toggleNisnField()">
          <option value="admin">Admin</option>
          <option value="petugas">Petugas</option>
          <option value="walikelas">Wali Kelas</option>
          <option value="orangtua">Orang Tua</option>
        </select>
      </div>
      <div class="form-group"><input id="newName" placeholder="Nama Lengkap" /></div>
      <div class="form-group" id="nisnGroup" style="display:none;"><input id="newNisn" placeholder="NISN" /></div>
      <div class="form-group" id="kelasWaliGroup" style="display:none;"><input id="newKelas" placeholder="Kelas yang diampu (contoh: 8A)" /></div>
      <button class="btn btn-success btn-block" onclick="tambahUser()">Tambah User</button>
    </div>
    <h3 style="color:#1a2b4a;margin:12px 0 8px;">📋 Daftar User</h3>
    <div class="table-wrap"><table><thead><tr><th>Username</th><th>Nama</th><th>Role</th><th>Kelas</th><th>Aksi</th></tr></thead><tbody>
  `;
  users.forEach(function(u) {
    html += `<tr><td>${u.username}</td><td>${u.name}</td><td>${u.role}</td><td>${u.kelas || ''}</td>
      <td><button class="btn btn-danger btn-sm" onclick="hapusUser('${u.username}')">Hapus</button></td></tr>`;
  });
  html += '</tbody></table></div>';
  container.innerHTML = html;
  toggleNisnField();
  document.getElementById('newRole').addEventListener('change', function() {
    toggleNisnField();
    var show = (this.value === 'walikelas');
    document.getElementById('kelasWaliGroup').style.display = show ? 'block' : 'none';
  });
}

function toggleNisnField() {
  var role = document.getElementById('newRole').value;
  var show = (role === 'orangtua');
  document.getElementById('nisnGroup').style.display = show ? 'block' : 'none';
}

async function tambahUser() {
  var username = document.getElementById('newUsername').value.trim();
  var password = document.getElementById('newPassword').value.trim();
  var role = document.getElementById('newRole').value;
  var name = document.getElementById('newName').value.trim();
  var nisn = document.getElementById('newNisn') ? document.getElementById('newNisn').value.trim() : '';
  var kelas = document.getElementById('newKelas') ? document.getElementById('newKelas').value.trim() : '';
  if (!username || !password || !name) { showToast('Lengkapi data'); return; }
  var userData = { username, password, role, name, nisn, kelas };

  var btn = document.querySelector('.btn-success.btn-block');
  var originalText = btn.textContent;
  btn.textContent = '⏳ Menyimpan...';
  btn.disabled = true;

  try {
    var result = await api.addUser(token, userData);
    btn.textContent = originalText;
    btn.disabled = false;
    if (result.success) { showToast('User ditambahkan'); loadKelolaUser(); }
    else { showToast('❌ Gagal: ' + (result.error || '')); }
  } catch (err) {
    btn.textContent = originalText;
    btn.disabled = false;
    showToast('❌ Error: ' + err.message);
  }
}

async function hapusUser(username) {
  if (!confirm('Hapus user ' + username + '?')) return;
  try {
    var result = await api.deleteUser(token, username);
    if (result.success) { showToast('User dihapus'); loadKelolaUser(); }
    else { showToast('❌ Gagal: ' + (result.error || '')); }
  } catch (err) {
    showToast('❌ Error: ' + err.message);
  }
}

// ========== INISIALISASI ==========
window.onload = function() {
  checkSession();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js')
      .then(function(reg) { console.log('✅ SW registered:', reg.scope); })
      .catch(function(err) { console.warn('SW registration failed:', err); });
  }
};