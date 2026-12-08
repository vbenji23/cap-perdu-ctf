/* SHA-256 : utilise WebCrypto si disponible, sinon une implémentation JS de secours. */
(function () {
  function sha256js(ascii) {
    function rr(v, a) { return (v >>> a) | (v << (32 - a)); }
    var bytes = new TextEncoder().encode(ascii);
    var K = [], H = [], isPrime = {}, n = 2, i, j;
    while (K.length < 64) {
      if (!isPrime[n]) {
        for (i = n * n; i < 400; i += n) isPrime[i] = true;
        if (H.length < 8) H.push((Math.pow(n, 1 / 2) * 4294967296) | 0);
        K.push((Math.pow(n, 1 / 3) * 4294967296) | 0);
      }
      n++;
    }
    var l = bytes.length, words = [];
    for (i = 0; i < l; i++) words[i >> 2] |= bytes[i] << ((3 - i) % 4) * 8;
    words[l >> 2] |= 0x80 << ((3 - l) % 4) * 8;
    var total = ((l + 8) >> 6) * 16 + 16;
    for (i = words.length; i < total; i++) words[i] = 0;
    words[total - 1] = l * 8;
    for (j = 0; j < total; j += 16) {
      var w = words.slice(j, j + 16), old = H.slice(0);
      for (i = 0; i < 64; i++) {
        if (i >= 16) {
          var w15 = w[i - 15], w2 = w[i - 2];
          w[i] = (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0;
        }
        var a = H[0], e = H[4];
        var t1 = H[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & H[5]) ^ (~e & H[6])) + K[i] + w[i];
        var t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & H[1]) ^ (a & H[2]) ^ (H[1] & H[2]));
        H = [(t1 + t2) | 0].concat(H);
        H[4] = (H[4] + t1) | 0;
        H.length = 8;
      }
      for (i = 0; i < 8; i++) H[i] = (H[i] + old[i]) | 0;
    }
    var out = "";
    for (i = 0; i < 8; i++) out += ("00000000" + (H[i] >>> 0).toString(16)).slice(-8);
    return out;
  }
  window.sha256 = async function (s) {
    try {
      if (window.crypto && crypto.subtle) {
        var buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
        return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
      }
    } catch (e) { /* repli */ }
    return sha256js(s);
  };
})();
