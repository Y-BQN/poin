/**
 * API Wrapper untuk Poin BQN
 * Menghubungi Google Apps Script backend via fetch POST (text/plain untuk skip CORS preflight)
 *
 * ⚠️ GANTI API_URL dengan URL deployment GAS Anda!
 */
const API_URL = 'https://script.google.com/macros/s/AKfycbyLuhVCxTLhq9wt9J8E1Ioa20TVKnuomPBA-e1kFm5OWTQA0bTEe52pvze1ti922y0ecQ/exec';

/**
 * Panggil API GAS
 * @param {string} action - nama fungsi backend
 * @param {...any} params - parameter sesuai urutan fungsi backend
 * @returns {Promise<any>}
 */
async function apiCall(action, ...params) {
  const response = await fetch(API_URL, {
    method: 'POST',
    // text/plain = "simple request" → tidak trigger preflight OPTIONS
    // (GAS tidak support OPTIONS, jadi trik ini wajib)
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, params }),
    redirect: 'follow'
  });
  if (!response.ok) {
    throw new Error('HTTP ' + response.status);
  }
  return response.json();
}

// ==== Wrapper fungsi-fungsi API (biar rapi) ====
const api = {
  login:               (u, p)          => apiCall('login', u, p),
  verifyToken:         (t)             => apiCall('verifyToken', t),
  logout:              (t)             => apiCall('logout', t),
  getSiswa:            ()              => apiCall('getSiswa'),
  getMasterPoin:       ()              => apiCall('getMasterPoin'),
  getTransaksi:        (t, f)          => apiCall('getTransaksi', t, f),
  insertTransaksi:     (t, row)        => apiCall('insertTransaksi', t, row),
  updateTransaksi:     (t, idx, row)   => apiCall('updateTransaksi', t, idx, row),
  deleteTransaksi:     (t, idx)        => apiCall('deleteTransaksi', t, idx),
  getUsers:            (t)             => apiCall('getUsers', t),
  addUser:             (t, data)       => apiCall('addUser', t, data),
  updateUser:          (t, un, data)   => apiCall('updateUser', t, un, data),
  deleteUser:          (t, un)         => apiCall('deleteUser', t, un),
  getSiswaAndMaster:   (t)             => apiCall('getSiswaAndMaster', t),
  getTotalPoinPerKelas:(t)             => apiCall('getTotalPoinPerKelas', t),
  getRankSiswa:        (t)             => apiCall('getRankSiswa', t),
  getRankPetugas:      (t)             => apiCall('getRankPetugas', t),
  getTransaksiWaliKelas:(t, f)         => apiCall('getTransaksiWaliKelas', t, f),
  updateUserKelas:     (t, un, k)      => apiCall('updateUserKelas', t, un, k)
};