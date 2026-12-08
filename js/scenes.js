/* Piece by Piece: scene painter.
 * Every week of the semester owns one 400x260 slice of a single long landscape.
 * The slices share the same sky, mountains, hills and ground, so they line up
 * into one panorama at the end of the semester. The sky moves from sunrise
 * (week 1) to a starry night with fireworks (last week).
 */
(function (global) {
  'use strict';

  const W = 400;
  const H = 260;
  let uidCounter = 0;

  // ---------- small helpers ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const f = (n) => (Math.round(n * 10) / 10).toString();
  const groundY = (x) => 205 + 5 * Math.sin(x / 61) + 3 * Math.sin(x / 23 + 1.3);
  const hillY = (x) => 172 + 12 * Math.sin(x / 130 + 0.5) + 7 * Math.sin(x / 47);
  const mountY = (x) => 122 + 26 * Math.sin(x / 210) + 15 * Math.sin(x / 83 + 2) + 6 * Math.sin(x / 29);

  function hex2rgb(h) { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); }
  function rgb2hex(c) { return '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join(''); }
  function mix(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * t)); }
  function keyframe(frames, t) {
    for (let i = 1; i < frames.length; i++) {
      if (t <= frames[i][0]) {
        const [t0, a] = frames[i - 1], [t1, b] = frames[i];
        const u = (t - t0) / (t1 - t0 || 1);
        return typeof a === 'number' ? a + (b - a) * u : mix(a, b, u);
      }
    }
    return frames[frames.length - 1][1];
  }
  const SKY_TOP = [[0, '#ffb3cc'], [0.18, '#ff9ec4'], [0.45, '#5fbfff'], [0.65, '#ffbfd3'], [0.78, '#ff8fa8'], [0.9, '#6b2a45'], [1, '#151b36']];
  const SKY_BOT = [[0, '#ffc6d9'], [0.18, '#ffe9f2'], [0.45, '#dff3ff'], [0.65, '#ffd3e2'], [0.78, '#ff9bb8'], [0.9, '#e07a92'], [1, '#3d2a3c']];
  const NIGHT = [[0, 0.06], [0.15, 0], [0.62, 0], [0.78, 0.1], [0.9, 0.3], [1, 0.42]];
  const tOf = (i, weeks) => (weeks > 1 ? i / (weeks - 1) : 0.5);

  function areaPath(fn, x0, x1, bottom, step) {
    step = step || 8;
    let d = `M${f(x0)} ${bottom} L${f(x0)} ${f(fn(x0))}`;
    for (let x = x0 + step; x < x1; x += step) d += ` L${f(x)} ${f(fn(x))}`;
    d += ` L${f(x1)} ${f(fn(x1))} L${f(x1)} ${bottom} Z`;
    return d;
  }
  function linePath(fn, x0, x1, step) {
    step = step || 8;
    let d = `M${f(x0)} ${f(fn(x0))}`;
    for (let x = x0 + step; x <= x1; x += step) d += ` L${f(x)} ${f(fn(x))}`;
    return d;
  }

  // ---------- reusable props ----------
  function heart(x, y, s) {
    return `M${f(x)} ${f(y + 3 * s)} C${f(x - 7 * s)} ${f(y - 2 * s)} ${f(x - 4 * s)} ${f(y - 8 * s)} ${f(x)} ${f(y - 4 * s)} C${f(x + 4 * s)} ${f(y - 8 * s)} ${f(x + 7 * s)} ${f(y - 2 * s)} ${f(x)} ${f(y + 3 * s)} Z`;
  }
  function pine(x, y, s, c) {
    c = c || '#2f6b45';
    let o = `<rect x="${f(x - 2 * s)}" y="${f(y - 8 * s)}" width="${f(4 * s)}" height="${f(9 * s)}" fill="#6b4a2f"/>`;
    for (let i = 0; i < 3; i++) {
      const w = (16 - i * 4) * s, bot = y - 6 * s - i * 9 * s, top = y - 26 * s - i * 9 * s;
      o += `<polygon points="${f(x - w)},${f(bot)} ${f(x + w)},${f(bot)} ${f(x)},${f(top)}" fill="${c}"/>`;
    }
    return o;
  }
  function roundTree(x, y, s, c, r, fruit) {
    let o = `<rect x="${f(x - 3 * s)}" y="${f(y - 22 * s)}" width="${f(6 * s)}" height="${f(23 * s)}" fill="#7a5233"/>`;
    o += `<circle cx="${f(x - 9 * s)}" cy="${f(y - 28 * s)}" r="${f(12 * s)}" fill="${c}"/>`;
    o += `<circle cx="${f(x + 9 * s)}" cy="${f(y - 29 * s)}" r="${f(12 * s)}" fill="${c}"/>`;
    o += `<circle cx="${f(x)}" cy="${f(y - 40 * s)}" r="${f(14 * s)}" fill="${mix(c, '#ffffff', 0.12)}"/>`;
    if (fruit && r) {
      for (let i = 0; i < 7; i++) {
        const a = r() * Math.PI * 2, d = r() * 15 * s;
        o += `<circle cx="${f(x + Math.cos(a) * d)}" cy="${f(y - 33 * s + Math.sin(a) * d * 0.7)}" r="${f(2.3 * s)}" fill="${fruit}"/>`;
      }
    }
    return o;
  }
  function bush(x, y, s, c) {
    return `<ellipse cx="${f(x)}" cy="${f(y - 4 * s)}" rx="${f(12 * s)}" ry="${f(8 * s)}" fill="${c}"/>` +
      `<ellipse cx="${f(x + 8 * s)}" cy="${f(y - 2 * s)}" rx="${f(8 * s)}" ry="${f(6 * s)}" fill="${mix(c, '#000000', 0.12)}"/>`;
  }
  function cloud(x, y, s, op) {
    op = op == null ? 0.9 : op;
    return `<g opacity="${op}" fill="#ffffff"><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(22 * s)}" ry="${f(9 * s)}"/>` +
      `<ellipse cx="${f(x - 12 * s)}" cy="${f(y - 5 * s)}" rx="${f(12 * s)}" ry="${f(9 * s)}"/>` +
      `<ellipse cx="${f(x + 8 * s)}" cy="${f(y - 9 * s)}" rx="${f(14 * s)}" ry="${f(11 * s)}"/></g>`;
  }
  // A house returns base shapes plus a glow layer (lit windows) drawn above the night shade.
  function house(x, y, w, h, wall, roof, n) {
    let b = `<rect x="${f(x)}" y="${f(y - h)}" width="${f(w)}" height="${f(h + 4)}" fill="${wall}"/>`;
    b += `<polygon points="${f(x - 6)},${f(y - h)} ${f(x + w + 6)},${f(y - h)} ${f(x + w / 2)},${f(y - h - h * 0.65)}" fill="${roof}"/>`;
    b += `<rect x="${f(x + w * 0.41)}" y="${f(y - h * 0.5)}" width="${f(w * 0.18)}" height="${f(h * 0.5 + 4)}" rx="2" fill="#6b4a2f"/>`;
    let g = '';
    const ww = w * 0.18, wh = h * 0.28, wy = y - h * 0.72;
    for (const wx of [x + w * 0.12, x + w * 0.7]) {
      b += `<rect x="${f(wx)}" y="${f(wy)}" width="${f(ww)}" height="${f(wh)}" fill="#bfe1f5" stroke="#ffffff" stroke-width="1.2"/>`;
      g += `<rect x="${f(wx)}" y="${f(wy)}" width="${f(ww)}" height="${f(wh)}" fill="#ffd66b" opacity="${f(n)}"/>`;
    }
    return { b, g };
  }
  function flowers(r, gy, count, x0, x1, colors) {
    let o = '';
    for (let i = 0; i < count; i++) {
      const x = x0 + r() * (x1 - x0), y = gy(x) + 6 + r() * (H - gy(x) - 10);
      const c = colors[Math.floor(r() * colors.length)];
      o += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(x)}" y2="${f(y + 5)}" stroke="#3f7d3a" stroke-width="1"/><circle cx="${f(x)}" cy="${f(y)}" r="2.2" fill="${c}"/>`;
    }
    return o;
  }

  // ---------- the weekly scenes ----------
  // Each returns { base, glow } in local coordinates (0..400).
  const THEMES = [
    {
      name: 'Blossom Meadow',
      draw({ r, gy }) {
        let b = roundTree(60, gy(60), 1.15, '#ffb3cf') + roundTree(340, gy(340), 0.95, '#ffc7dc');
        for (let x = 128; x <= 290; x += 18) b += `<rect x="${f(x - 2)}" y="${f(gy(x) - 22)}" width="4" height="25" fill="#f3ead8" stroke="#bfae8f" stroke-width=".6"/>`;
        b += `<path d="${linePath((x) => gy(x) - 17, 128, 290, 6)}" stroke="#f3ead8" stroke-width="3" fill="none"/>`;
        b += `<path d="${linePath((x) => gy(x) - 8, 128, 290, 6)}" stroke="#f3ead8" stroke-width="3" fill="none"/>`;
        b += flowers(r, gy, 46, 0, 400, ['#ff6fa8', '#ffd1e6', '#ffffff', '#ffd166', '#ff94c2']);
        for (const [x, y] of [[180, 150], [240, 132]]) {
          b += `<g transform="translate(${x},${y})"><ellipse cx="-4" cy="0" rx="4" ry="6" fill="#ffd166" transform="rotate(-25)"/><ellipse cx="4" cy="0" rx="4" ry="6" fill="#ffd166" transform="rotate(25)"/><rect x="-0.6" y="-5" width="1.2" height="9" fill="#333"/>` +
            `<animateTransform attributeName="transform" type="translate" values="${x},${y};${x + 6},${y - 5};${x},${y}" dur="4s" repeatCount="indefinite"/></g>`;
        }
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Whispering Pines',
      draw({ r, gy, hy }) {
        let b = '';
        for (let i = 0; i < 9; i++) { const x = 10 + i * 46 + r() * 14; b += pine(x, hy(x) + 4, 0.65 + r() * 0.2, '#2b5a3f'); }
        for (let i = 0; i < 7; i++) { const x = 20 + i * 60 + r() * 20; b += pine(x, gy(x) + 3, 1.0 + r() * 0.35, i % 2 ? '#2f6b45' : '#367a4d'); }
        for (let i = 0; i < 5; i++) {
          const x = 30 + r() * 340, y = gy(x) + 18 + r() * 25;
          b += `<rect x="${f(x - 1.5)}" y="${f(y - 5)}" width="3" height="6" fill="#f4ecdc"/><path d="M${f(x - 6)} ${f(y - 4)} Q${f(x)} ${f(y - 13)} ${f(x + 6)} ${f(y - 4)} Z" fill="#d94b3d"/><circle cx="${f(x - 2)}" cy="${f(y - 7)}" r="1" fill="#fff"/>`;
        }
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Rose Cottage',
      draw({ r, gy, n }) {
        const y = gy(150);
        let b = roundTree(55, gy(55), 1.2, '#ffb3cf');
        b += `<rect x="198" y="${f(y - 112)}" width="12" height="26" fill="#e8749e"/>`;
        const h = house(130, y, 110, 60, '#fff0f5', '#ff6fa8', n);
        b += h.b;
        for (let i = 0; i < 4; i++) b += `<circle cx="${f(206 + i * 7)}" cy="${f(y - 120 - i * 12)}" r="${f(5 + i * 2)}" fill="#ffffff" opacity="${f(0.6 - i * 0.12)}"/>`;
        b += `<path d="M178 ${f(y + 4)} L198 ${f(y + 4)} L230 ${H} L150 ${H} Z" fill="#d9c49a"/>`;
        for (let row = 0; row < 3; row++) {
          const yy = gy(320) + 12 + row * 14;
          b += `<rect x="270" y="${f(yy)}" width="100" height="7" rx="3" fill="#8a5a3b"/>`;
          for (let i = 0; i < 7; i++) b += `<circle cx="${f(276 + i * 14)}" cy="${f(yy - 1)}" r="3.4" fill="${row === 1 ? '#ff5c8a' : '#ff9cc2'}"/>`;
        }
        b += `<rect x="252" y="${f(gy(252) - 20)}" width="3" height="22" fill="#6b4a2f"/><rect x="246" y="${f(gy(252) - 28)}" width="15" height="10" rx="3" fill="#ff8fab"/>`;
        return { base: b, glow: h.g };
      },
    },
    {
      name: 'Lily Pad Lake',
      draw({ r, gy }) {
        const cy = gy(200) + 30;
        let b = `<ellipse cx="200" cy="${f(cy)}" rx="178" ry="25" fill="#4f9fd6"/><ellipse cx="200" cy="${f(cy - 3)}" rx="160" ry="17" fill="#6bb4e3"/>`;
        for (let i = 0; i < 7; i++) { const x = 70 + r() * 250, y = cy - 12 + r() * 24; b += `<line x1="${f(x)}" y1="${f(y)}" x2="${f(x + 18 + r() * 14)}" y2="${f(y)}" stroke="#ffffff" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round"/>`; }
        const bx = 175, by = cy - 4;
        b += `<g><animateTransform attributeName="transform" type="translate" values="0,0;14,0;0,0" dur="9s" repeatCount="indefinite"/>` +
          `<polygon points="${bx - 22},${f(by)} ${bx + 22},${f(by)} ${bx + 15},${f(by + 8)} ${bx - 15},${f(by + 8)}" fill="#8a4b2f"/>` +
          `<rect x="${bx - 1}" y="${f(by - 44)}" width="2" height="44" fill="#5a3a22"/>` +
          `<polygon points="${bx + 1},${f(by - 42)} ${bx + 24},${f(by - 4)} ${bx + 1},${f(by - 4)}" fill="#ffffff"/>` +
          `<polygon points="${bx - 1},${f(by - 36)} ${bx - 18},${f(by - 4)} ${bx - 1},${f(by - 4)}" fill="#ff9cc2"/></g>`;
        for (const x of [24, 36, 362, 374, 384]) b += `<path d="M${x} ${f(gy(x) + 26)} Q${x - 3} ${f(gy(x) + 8)} ${x + 2} ${f(gy(x) - 4)}" stroke="#4f7d33" stroke-width="2" fill="none"/><ellipse cx="${x + 2}" cy="${f(gy(x) - 2)}" rx="2" ry="5" fill="#7a4a2a"/>`;
        b += roundTree(375, gy(375) - 2, 0.8, '#ffc7dc');
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Strawberry Windmill',
      draw({ gy }) {
        let b = `<path d="${areaPath((x) => gy(x) + 2, 175, 400, H, 6)}" fill="#ffd0e1"/>`;
        for (let x = 180; x < 400; x += 9) b += `<line x1="${x}" y1="${f(gy(x) + 6)}" x2="${x - 14}" y2="${H}" stroke="#ff9cc2" stroke-width="1.2"/>`;
        const x = 110, y = gy(110);
        b += `<polygon points="${x - 22},${f(y + 2)} ${x + 22},${f(y + 2)} ${x + 13},${f(y - 88)} ${x - 13},${f(y - 88)}" fill="#efe3cf" stroke="#cbb89a"/>`;
        b += `<polygon points="${x - 17},${f(y - 86)} ${x + 17},${f(y - 86)} ${x},${f(y - 106)}" fill="#ff5c8a"/>`;
        b += `<rect x="${x - 7}" y="${f(y - 20)}" width="14" height="22" rx="7" fill="#7a5233"/><rect x="${x - 5}" y="${f(y - 60)}" width="10" height="12" fill="#bfe1f5"/>`;
        let blades = '';
        for (let k = 0; k < 4; k++) blades += `<g transform="rotate(${k * 90})"><rect x="-2" y="-60" width="4" height="60" fill="#6b4a2f"/><rect x="2" y="-58" width="13" height="44" fill="#f7f1e3" stroke="#bfae8f" stroke-width=".8"/></g>`;
        b += `<g transform="translate(${x},${f(y - 88)})"><g>${blades}<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="14s" repeatCount="indefinite"/></g><circle r="4" fill="#5a3a22"/></g>`;
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Balloon Festival',
      draw({ r, gy }) {
        let b = cloud(70, 62, 1) + cloud(320, 92, 0.8);
        const balloon = (x, y, s, c1, c2, dur) =>
          `<g><animateTransform attributeName="transform" type="translate" values="0,0;0,-8;0,0" dur="${dur}s" repeatCount="indefinite"/>` +
          `<ellipse cx="${x}" cy="${y}" rx="${f(18 * s)}" ry="${f(22 * s)}" fill="${c1}"/>` +
          `<ellipse cx="${x}" cy="${y}" rx="${f(11 * s)}" ry="${f(22 * s)}" fill="${c2}"/>` +
          `<ellipse cx="${x}" cy="${y}" rx="${f(4 * s)}" ry="${f(22 * s)}" fill="${c1}"/>` +
          `<line x1="${f(x - 12 * s)}" y1="${f(y + 15 * s)}" x2="${f(x - 5 * s)}" y2="${f(y + 31 * s)}" stroke="#5a3a22" stroke-width=".8"/>` +
          `<line x1="${f(x + 12 * s)}" y1="${f(y + 15 * s)}" x2="${f(x + 5 * s)}" y2="${f(y + 31 * s)}" stroke="#5a3a22" stroke-width=".8"/>` +
          `<rect x="${f(x - 6 * s)}" y="${f(y + 31 * s)}" width="${f(12 * s)}" height="${f(8 * s)}" fill="#8a5a3b"/></g>`;
        b += balloon(110, 95, 1.3, '#ff4f9a', '#ffd1e6', 5) + balloon(225, 60, 1, '#7fd1e8', '#ffffff', 6.5) + balloon(310, 135, 0.8, '#ffb000', '#fff2a8', 4.5);
        for (let i = 0; i < 6; i++) { const x = 20 + i * 70 + r() * 20; b += bush(x, gy(x) + 4, 1 + r() * 0.4, '#f7a8c8'); }
        b += flowers(r, gy, 20, 0, 400, ['#ff6fa8', '#ffffff']);
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Fairy Falls',
      draw({ r, gy }) {
        const top = gy(300) - 105;
        let b = `<polygon points="215,${f(gy(215) + 2)} 245,${f(top + 8)} 268,${f(top)} 360,${f(top - 6)} 380,${f(top + 30)} 398,${f(gy(398) + 2)}" fill="#e7c6cf"/>`;
        for (let i = 1; i < 5; i++) b += `<line x1="${f(250 + i * 4)}" y1="${f(top + i * 20)}" x2="${f(385 - i * 2)}" y2="${f(top + i * 20 + 4)}" stroke="#d9a9b8" stroke-width="2"/>`;
        b += pine(300, top, 0.7, '#2f6b45') + pine(335, top - 4, 0.85, '#367a4d');
        b += `<rect x="256" y="${f(top + 2)}" width="22" height="${f(gy(266) - top + 6)}" fill="#a8dcf5"/>`;
        for (let i = 0; i < 4; i++) {
          b += `<line x1="${f(260 + i * 5)}" y1="${f(top + 4)}" x2="${f(260 + i * 5)}" y2="${f(gy(266) + 6)}" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="10 8" opacity=".8"><animate attributeName="stroke-dashoffset" from="0" to="-36" dur="${f(0.9 + i * 0.15)}s" repeatCount="indefinite"/></line>`;
        }
        b += `<ellipse cx="262" cy="${f(gy(262) + 18)}" rx="58" ry="13" fill="#6bb4e3"/><ellipse cx="266" cy="${f(gy(262) + 10)}" rx="26" ry="6" fill="#ffffff" opacity=".7"/>`;
        b += pine(60, gy(60) + 3, 1.2) + pine(120, gy(120) + 3, 0.95, '#367a4d') + bush(175, gy(175) + 4, 1.2, '#f7a8c8');
        for (const [x, y] of [[230, gy(230) + 30], [300, gy(300) + 34]]) b += `<ellipse cx="${x}" cy="${f(y)}" rx="10" ry="5" fill="#9aa0a8"/>`;
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Sweetheart Bridge',
      draw({ gy, hy }) {
        let b = `<path d="M182 ${f(hy(182) + 2)} C175 ${f(gy(180))}, 160 ${f(gy(180) + 30)}, 150 ${H} L258 ${H} C246 ${f(gy(240) + 30)}, 228 ${f(gy(230))}, 214 ${f(hy(214) + 2)} Z" fill="#5aa7dc"/>`;
        b += `<path d="M172 ${f(gy(170) + 30)} Q 200 ${f(gy(200) + 26)} 236 ${f(gy(236) + 32)}" stroke="#ffffff" stroke-opacity=".5" fill="none" stroke-width="1.5"/>`;
        const y = gy(200) + 6;
        b += `<path d="M118 ${f(y - 22)} L282 ${f(y - 22)} L282 ${f(y + 18)} L256 ${f(y + 18)} Q 200 ${f(y - 34)} 144 ${f(y + 18)} L118 ${f(y + 18)} Z" fill="#ffc2da"/>`;
        for (let x = 124; x < 280; x += 14) b += `<rect x="${x}" y="${f(y - 30)}" width="9" height="9" rx="1.5" fill="#ff9cc2"/>`;
        b += `<line x1="118" y1="${f(y - 21)}" x2="282" y2="${f(y - 21)}" stroke="#e8749e" stroke-width="2"/>`;
        b += roundTree(60, gy(60), 1.1, '#ffb3cf') + roundTree(345, gy(345), 1.2, '#ffc7dc') + bush(100, gy(100) + 6, 1, '#f7a8c8') + bush(305, gy(305) + 6, 1.1, '#f7a8c8');
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Pink Lighthouse',
      draw({ gy, n }) {
        let b = `<path d="M178 ${f(gy(178) + 2)} Q 280 ${f(gy(280) - 4)} 395 ${f(gy(395) + 2)} L400 ${H} L160 ${H} Z" fill="#3d8fc9"/>`;
        for (let i = 0; i < 6; i++) { const x = 200 + (i % 3) * 60, y = gy(260) + 14 + Math.floor(i / 3) * 22; b += `<path d="M${x} ${f(y)} q 8 -6 16 0 t 16 0" stroke="#ffffff" stroke-opacity=".6" fill="none" stroke-width="1.6"/>`; }
        b += `<path d="M70 ${f(gy(70) + 4)} Q 120 ${f(gy(120) - 18)} 200 ${f(gy(200) + 16)} L200 ${H} L70 ${H} Z" fill="#8d8a86"/>`;
        const x = 132, y = gy(132) - 10;
        b += `<polygon points="${x - 15},${f(y)} ${x + 15},${f(y)} ${x + 9},${f(y - 92)} ${x - 9},${f(y - 92)}" fill="#ffffff"/>`;
        for (let k = 0; k < 3; k++) { const a = y - 14 - k * 28, bb = a - 12; const wa = 15 - (y - a) * (6 / 92), wb = 15 - (y - bb) * (6 / 92); b += `<polygon points="${f(x - wa)},${f(a)} ${f(x + wa)},${f(a)} ${f(x + wb)},${f(bb)} ${f(x - wb)},${f(bb)}" fill="#ff4f9a"/>`; }
        b += `<rect x="${x - 11}" y="${f(y - 96)}" width="22" height="4" fill="#3a3a3a"/><rect x="${x - 7}" y="${f(y - 110)}" width="14" height="14" fill="#fff3b0" stroke="#3a3a3a" stroke-width="1.5"/><polygon points="${x - 10},${f(y - 110)} ${x + 10},${f(y - 110)} ${x},${f(y - 122)}" fill="#3a3a3a"/>`;
        b += `<path d="M250 70 q5 -5 10 0 q5 -5 10 0" stroke="#333" fill="none" stroke-width="1.4"/><path d="M300 52 q4 -4 8 0 q4 -4 8 0" stroke="#333" fill="none" stroke-width="1.2"/>`;
        const g = `<polygon points="${x},${f(y - 103)} 400,${f(y - 140)} 400,${f(y - 70)}" fill="#fff6c2" opacity="${f(0.15 + 0.45 * n)}"><animate attributeName="opacity" values="${f(0.1 + 0.45 * n)};${f(0.02 + 0.2 * n)};${f(0.1 + 0.45 * n)}" dur="3s" repeatCount="indefinite"/></polygon>`;
        return { base: b, glow: g };
      },
    },
    {
      name: 'Cherry Orchard',
      draw({ r, gy }) {
        let b = '';
        for (let i = 0; i < 5; i++) { const x = 30 + i * 85; b += roundTree(x, gy(x) - 12, 0.75, '#ffc7dc', r, '#e0245e'); }
        for (let i = 0; i < 4; i++) { const x = 70 + i * 90; b += roundTree(x, gy(x) + 14, 1.05, '#ffb3cf', r, '#e0245e'); }
        b += `<g transform="translate(176,${f(gy(176) + 14)}) rotate(-14)"><rect x="0" y="-46" width="3" height="48" fill="#a0784f"/><rect x="14" y="-46" width="3" height="48" fill="#a0784f"/>` +
          [0, 1, 2, 3].map((k) => `<rect x="0" y="${-40 + k * 11}" width="17" height="2.5" fill="#a0784f"/>`).join('') + '</g>';
        const bx = 300, by = gy(300) + 34;
        b += `<path d="M${bx - 14} ${f(by - 10)} L${bx + 14} ${f(by - 10)} L${bx + 10} ${f(by + 4)} L${bx - 10} ${f(by + 4)} Z" fill="#b07a45"/>`;
        for (let i = 0; i < 5; i++) b += `<circle cx="${bx - 9 + i * 4.5}" cy="${f(by - 12)}" r="3" fill="#e2463a"/>`;
        return { base: b, glow: '' };
      },
    },
    {
      name: 'Princess Castle',
      draw({ gy, n }) {
        const y = gy(200) - 22;
        let b = `<ellipse cx="200" cy="${f(gy(200) + 6)}" rx="190" ry="32" fill="#86d492"/>`;
        b += `<rect x="130" y="${f(y - 46)}" width="140" height="50" fill="#ffe0ec"/>`;
        for (let x = 130; x < 270; x += 12) b += `<rect x="${x}" y="${f(y - 54)}" width="7" height="9" fill="#ffe0ec"/>`;
        b += `<rect x="176" y="${f(y - 92)}" width="48" height="96" fill="#ffd1e3"/>`;
        for (let x = 176; x < 224; x += 10) b += `<rect x="${x}" y="${f(y - 100)}" width="6" height="9" fill="#ffd1e3"/>`;
        for (const tx of [112, 268]) {
          b += `<rect x="${tx}" y="${f(y - 74)}" width="22" height="78" fill="#ffc2da"/><polygon points="${tx - 3},${f(y - 74)} ${tx + 25},${f(y - 74)} ${tx + 11},${f(y - 100)}" fill="#ff8fb8"/>`;
          b += `<line x1="${tx + 11}" y1="${f(y - 100)}" x2="${tx + 11}" y2="${f(y - 116)}" stroke="#555"/><polygon points="${tx + 11},${f(y - 116)} ${tx + 25},${f(y - 112)} ${tx + 11},${f(y - 108)}" fill="#ff4f9a"><animate attributeName="points" values="${tx + 11},${f(y - 116)} ${tx + 25},${f(y - 112)} ${tx + 11},${f(y - 108)};${tx + 11},${f(y - 116)} ${tx + 23},${f(y - 110)} ${tx + 11},${f(y - 108)};${tx + 11},${f(y - 116)} ${tx + 25},${f(y - 112)} ${tx + 11},${f(y - 108)}" dur="1.6s" repeatCount="indefinite"/></polygon>`;
        }
        b += `<path d="M188 ${f(y + 4)} L188 ${f(y - 16)} Q 200 ${f(y - 30)} 212 ${f(y - 16)} L212 ${f(y + 4)} Z" fill="#6b4a2f"/>`;
        let g = '';
        for (const [wx, wy] of [[194, y - 70], [118, y - 52], [274, y - 52], [150, y - 30], [244, y - 30]]) {
          b += `<rect x="${f(wx)}" y="${f(wy)}" width="9" height="13" rx="4" fill="#4a4a52"/>`;
          g += `<rect x="${f(wx)}" y="${f(wy)}" width="9" height="13" rx="4" fill="#ffd66b" opacity="${f(n)}"/>`;
        }
        return { base: b, glow: g };
      },
    },
    {
      name: 'Petal Village',
      draw({ gy, n }) {
        let b = `<path d="${linePath((x) => gy(x) + 16, 0, 400, 8)}" stroke="#ffd6e7" stroke-width="12" fill="none"/>`;
        let g = '';
        const homes = [[14, 70, 52, '#ffe0ec', '#ff6fa8'], [104, 60, 66, '#e6f6ff', '#ff7a8a'], [194, 78, 48, '#fff4d6', '#ffb000'], [300, 66, 58, '#d9fbe8', '#12b5a5']];
        for (const [x, w, h, wall, roof] of homes) { const r = house(x, gy(x + w / 2) + 2, w, h, wall, roof, n); b += r.b; g += r.g; }
        for (const lx of [90, 182, 288, 385]) {
          const ly = gy(lx) + 24;
          b += `<rect x="${lx - 1.5}" y="${f(ly - 36)}" width="3" height="36" fill="#3a3a3a"/><rect x="${lx - 5}" y="${f(ly - 44)}" width="10" height="9" rx="2" fill="#3a3a3a"/>`;
          g += `<circle cx="${lx}" cy="${f(ly - 40)}" r="${f(4 + 10 * n)}" fill="#ffe08a" opacity="${f(0.35 + 0.5 * n)}"/>`;
        }
        return { base: b, glow: g };
      },
    },
    {
      name: 'Glamping Night',
      draw({ gy, n }) {
        let b = pine(25, gy(25) + 3, 1.2) + pine(375, gy(375) + 3, 1.3, '#367a4d') + pine(345, gy(345) - 6, 0.9, '#2b5a3f');
        const tx = 115, ty = gy(115) + 10;
        b += `<polygon points="${tx - 50},${f(ty)} ${tx + 50},${f(ty)} ${tx},${f(ty - 62)}" fill="#ff7eb3"/><polygon points="${tx - 14},${f(ty)} ${tx + 14},${f(ty)} ${tx},${f(ty - 38)}" fill="#5a3a22"/><line x1="${tx}" y1="${f(ty - 62)}" x2="${tx}" y2="${f(ty - 70)}" stroke="#5a3a22" stroke-width="2"/>`;
        const fx = 240, fy = gy(240) + 26;
        b += `<rect x="${fx - 18}" y="${f(fy - 3)}" width="36" height="6" rx="3" fill="#6b4a2f" transform="rotate(18 ${fx} ${f(fy)})"/><rect x="${fx - 18}" y="${f(fy - 3)}" width="36" height="6" rx="3" fill="#7a5233" transform="rotate(-18 ${fx} ${f(fy)})"/>`;
        for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; b += `<ellipse cx="${f(fx + Math.cos(a) * 24)}" cy="${f(fy + 4 + Math.sin(a) * 8)}" rx="5" ry="3.5" fill="#9aa0a8"/>`; }
        b += `<rect x="290" y="${f(fy - 4)}" width="44" height="12" rx="6" fill="#7a5233"/>`;
        for (let i = 0; i < 3; i++) b += `<circle cx="${f(fx + i * 6)}" cy="${f(fy - 40 - i * 14)}" r="${f(5 + i * 2)}" fill="#ffffff" opacity="${f(0.35 - i * 0.08)}"/>`;
        const flame = (s, c, dur) => `<path d="M${f(-10 * s)} 0 Q ${f(-12 * s)} ${f(-18 * s)} 0 ${f(-32 * s)} Q ${f(12 * s)} ${f(-18 * s)} ${f(10 * s)} 0 Z" fill="${c}"><animateTransform attributeName="transform" type="scale" values="1 1;1 1.1;1 0.94;1 1" dur="${dur}s" repeatCount="indefinite"/></path>`;
        const g = `<circle cx="${fx}" cy="${f(fy - 10)}" r="${f(26 + 30 * n)}" fill="#ffb347" opacity="${f(0.12 + 0.25 * n)}"/>` +
          `<g transform="translate(${fx},${f(fy)})">${flame(1, '#ff7a1a', 0.7)}${flame(0.65, '#ffd166', 0.5)}</g>`;
        return { base: b, glow: g };
      },
    },
    {
      name: 'Stargazer Observatory',
      draw({ gy, n }) {
        let b = `<ellipse cx="230" cy="${f(gy(230) + 8)}" rx="150" ry="24" fill="#86d492"/>`;
        const x = 230, y = gy(230) - 12;
        b += `<rect x="${x - 40}" y="${f(y - 40)}" width="80" height="44" fill="#e8e4dc"/><path d="M${x - 44} ${f(y - 40)} A 44 40 0 0 1 ${x + 44} ${f(y - 40)} Z" fill="#ffd6e3"/>`;
        b += `<path d="M${x - 6} ${f(y - 78)} L${x + 6} ${f(y - 78)} L${x + 6} ${f(y - 40)} L${x - 6} ${f(y - 40)} Z" fill="#3a3f52"/>`;
        b += `<rect x="${x - 3}" y="${f(y - 104)}" width="8" height="34" rx="2" fill="#6d7384" transform="rotate(30 ${x} ${f(y - 72)})"/>`;
        b += `<rect x="${x - 8}" y="${f(y - 16)}" width="16" height="20" rx="2" fill="#5a4e6b"/>`;
        const tx = 100, ty = gy(100) + 14;
        b += `<line x1="${tx}" y1="${f(ty - 22)}" x2="${tx - 10}" y2="${f(ty)}" stroke="#444" stroke-width="2"/><line x1="${tx}" y1="${f(ty - 22)}" x2="${tx + 10}" y2="${f(ty)}" stroke="#444" stroke-width="2"/><line x1="${tx}" y1="${f(ty - 22)}" x2="${tx}" y2="${f(ty)}" stroke="#444" stroke-width="2"/>`;
        b += `<rect x="${tx - 4}" y="${f(ty - 46)}" width="8" height="30" rx="3" fill="#ff4f9a" transform="rotate(-40 ${tx} ${f(ty - 24)})"/>`;
        let g = '';
        for (const wx of [x - 30, x + 20]) { b += `<rect x="${wx}" y="${f(y - 30)}" width="10" height="10" fill="#4a4a52"/>`; g += `<rect x="${wx}" y="${f(y - 30)}" width="10" height="10" fill="#ffd66b" opacity="${f(n)}"/>`; }
        b += pine(360, gy(360) + 3, 1.1, '#2b5a3f') + pine(30, gy(30) + 3, 0.9, '#2f6b45');
        return { base: b, glow: g };
      },
    },
    {
      name: 'Moonlight Express',
      draw({ gy, n }) {
        const ty = (x) => gy(x) + 16;
        let b = '';
        for (let x = 0; x <= 400; x += 12) b += `<rect x="${x}" y="${f(ty(x) - 2)}" width="6" height="6" fill="#7a5233"/>`;
        b += `<path d="${linePath((x) => ty(x) - 2, 0, 400, 8)}" stroke="#6b6f78" stroke-width="2" fill="none"/><path d="${linePath((x) => ty(x) + 3, 0, 400, 8)}" stroke="#6b6f78" stroke-width="2" fill="none"/>`;
        b += `<rect x="20" y="${f(gy(20) - 8)}" width="70" height="8" fill="#b9a993"/><rect x="40" y="${f(gy(40) - 44)}" width="3" height="36" fill="#444"/><rect x="28" y="${f(gy(40) - 58)}" width="30" height="14" rx="2" fill="#2f6b45"/>`;
        const y = ty(240) - 6;
        let g = '';
        const car = (x, w, c) => {
          let o = `<rect x="${x}" y="${f(y - 30)}" width="${w}" height="26" rx="3" fill="${c}"/><rect x="${x}" y="${f(y - 34)}" width="${w}" height="5" rx="2" fill="#333"/>`;
          for (let k = 0; k < 3; k++) { o += `<rect x="${x + 7 + k * (w - 14) / 3}" y="${f(y - 25)}" width="${f((w - 14) / 3 - 4)}" height="9" fill="#bfe1f5"/>`; g += `<rect x="${x + 7 + k * (w - 14) / 3}" y="${f(y - 25)}" width="${f((w - 14) / 3 - 4)}" height="9" fill="#ffd66b" opacity="${f(n)}"/>`; }
          o += `<circle cx="${x + 10}" cy="${f(y)}" r="5" fill="#333"/><circle cx="${x + w - 10}" cy="${f(y)}" r="5" fill="#333"/>`;
          return o;
        };
        b += car(130, 62, '#7fd1e8') + car(196, 62, '#ff8fb8');
        b += `<rect x="262" y="${f(y - 26)}" width="64" height="22" rx="4" fill="#ff4f9a"/><rect x="262" y="${f(y - 46)}" width="26" height="22" fill="#d6337a"/><rect x="304" y="${f(y - 42)}" width="10" height="16" fill="#333"/><polygon points="326,${f(y - 4)} 340,${f(y + 2)} 326,${f(y + 2)}" fill="#444"/>`;
        b += `<circle cx="276" cy="${f(y)}" r="7" fill="#333"/><circle cx="296" cy="${f(y)}" r="7" fill="#333"/><circle cx="316" cy="${f(y)}" r="7" fill="#333"/>`;
        for (let i = 0; i < 4; i++) b += `<circle cx="${f(309 - i * 14)}" cy="${f(y - 54 - i * 8)}" r="${f(6 + i * 3)}" fill="#ffffff" opacity="${f(0.7 - i * 0.14)}"/>`;
        g += `<circle cx="328" cy="${f(y - 18)}" r="${f(4 + 8 * n)}" fill="#fff3b0" opacity="${f(0.5 + 0.5 * n)}"/>`;
        return { base: b, glow: g };
      },
    },
  ];
  const FINALE = {
    name: 'Finals Fireworks',
    draw({ r, gy, n }) {
      let b = '', g = '';
      let x = 0;
      while (x < 400) {
        const w = 26 + r() * 30, h = 40 + r() * 70, y = gy(x + w / 2) + 6;
        const c = ['#2b2f4a', '#363b5c', '#23263f'][Math.floor(r() * 3)];
        b += `<rect x="${f(x)}" y="${f(y - h)}" width="${f(w)}" height="${f(h + 10)}" fill="${c}"/>`;
        for (let wy = y - h + 8; wy < y - 6; wy += 11) for (let wx = x + 5; wx < x + w - 6; wx += 9) if (r() < 0.45) g += `<rect x="${f(wx)}" y="${f(wy)}" width="4" height="5" fill="#ffd66b" opacity="${f(0.4 + 0.6 * n)}"/>`;
        x += w + 2;
      }
      const burst = (cx, cy, rad, c, begin) => {
        let o = `<g opacity="0"><animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.1;.45;.7;1" dur="3s" begin="${begin}s" repeatCount="indefinite"/>`;
        for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; o += `<line x1="${f(cx + Math.cos(a) * rad * 0.25)}" y1="${f(cy + Math.sin(a) * rad * 0.25)}" x2="${f(cx + Math.cos(a) * rad)}" y2="${f(cy + Math.sin(a) * rad)}" stroke="${c}" stroke-width="2" stroke-linecap="round"/><circle cx="${f(cx + Math.cos(a) * rad * 1.12)}" cy="${f(cy + Math.sin(a) * rad * 1.12)}" r="1.6" fill="${c}"/>`; }
        return o + '</g>';
      };
      g += burst(90, 60, 30, '#ff6fa8', 0) + burst(210, 42, 38, '#ffd166', 0.8) + burst(320, 70, 28, '#7fd1e8', 1.6) + burst(150, 100, 20, '#ffb3d1', 2.2) + burst(370, 34, 18, '#ffffff', 1.2);
      return { base: b, glow: g };
    },
  };

  function themeFor(i, weeks) {
    if (i === weeks - 1 && weeks > 1) return FINALE;
    return THEMES[i % THEMES.length];
  }

  // Split a week's picture into puzzle pieces and deal them out to the week's tasks.
  // Task k (0..n-1) always owns the same cells, so ticking it uncovers the same spot.
  function tiles(weekIdx, n, seed) {
    if (n <= 0) return [];
    const cols = Math.max(1, Math.ceil(Math.sqrt((n * W) / H)));
    const rows = Math.max(1, Math.ceil(n / cols));
    const cw = W / cols, ch = H / rows;
    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ x: weekIdx * W + c * cw, y: r * ch, w: cw, h: ch });
    const rng = mulberry32((seed || 7) * 31 + weekIdx * 101 + n);
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    cells.forEach((cell, k) => { cell.owner = Math.floor((k * n) / cells.length); });
    return cells;
  }

  /* render(o)
   *  o.weeks   total weeks in the semester
   *  o.from,o.to  week indexes (0-based, inclusive) to draw
   *  o.reveal(i) -> { mode:'full' } | { mode:'tiles', cells, revealed:Set<owner>, labels:[string] } | { mode:'hidden', label }
   *  o.flash   optional list of cells to flash (just uncovered)
   *  o.seed    number for stable randomness
   */
  function render(o) {
    const id = 'pbp' + ++uidCounter;
    const weeks = o.weeks, from = o.from, to = o.to;
    const x0 = from * W, x1 = (to + 1) * W, total = weeks * W, wv = x1 - x0;
    const seed = o.seed || 7;
    const panorama = to > from;

    const stops = (fn) => {
      let s = '';
      for (let i = 0; i < weeks; i++) s += `<stop offset="${((i + 0.5) / weeks).toFixed(4)}" ${fn(tOf(i, weeks))}/>`;
      return s;
    };
    const hg = (name, fn) => `<linearGradient id="${id}${name}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${total}" y2="0">${stops(fn)}</linearGradient>`;
    let defs = hg('top', (t) => `stop-color="${keyframe(SKY_TOP, t)}"`) +
      hg('bot', (t) => `stop-color="${keyframe(SKY_BOT, t)}"`) +
      hg('mnt', (t) => `stop-color="${mix(keyframe(SKY_BOT, t), '#e8a5bd', 0.5)}"`) +
      hg('ngt', (t) => `stop-color="#141a33" stop-opacity="${keyframe(NIGHT, t).toFixed(3)}"`) +
      `<linearGradient id="${id}vf" gradientUnits="userSpaceOnUse" x1="0" y1="10" x2="0" y2="190"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity="1"/></linearGradient>` +
      `<mask id="${id}vm" maskUnits="userSpaceOnUse" x="${x0}" y="0" width="${wv}" height="${H}"><rect x="${x0}" y="0" width="${wv}" height="${H}" fill="url(#${id}vf)"/></mask>` +
      `<radialGradient id="${id}sun"><stop offset="0" stop-color="#fff7d6"/><stop offset=".45" stop-color="#ffe08a"/><stop offset="1" stop-color="#ffe08a" stop-opacity="0"/></radialGradient>`;

    let scene = `<rect x="${x0}" y="0" width="${wv}" height="${H}" fill="url(#${id}top)"/><rect x="${x0}" y="0" width="${wv}" height="${H}" fill="url(#${id}bot)" mask="url(#${id}vm)"/>`;

    // sun / moon
    const sunAt = (gx, t) => {
      const u = Math.min(t / 0.8, 1);
      const y = 135 - 95 * Math.sin(Math.PI * u);
      return `<circle cx="${f(gx)}" cy="${f(y)}" r="34" fill="url(#${id}sun)"/><circle cx="${f(gx)}" cy="${f(y)}" r="14" fill="${mix('#ffb35c', '#fff6c9', Math.sin(Math.PI * u))}"/>`;
    };
    const moonAt = (gx, y, op) => `<g opacity="${f(op)}"><circle cx="${f(gx)}" cy="${y}" r="22" fill="#f4f1de" opacity=".15"/><circle cx="${f(gx)}" cy="${y}" r="12" fill="#f4f1de"/><circle cx="${f(gx - 4)}" cy="${y - 3}" r="2.5" fill="#dcd7bd"/><circle cx="${f(gx + 4)}" cy="${y + 4}" r="1.8" fill="#dcd7bd"/></g>`;
    let late = '';
    if (!panorama) {
      const t = tOf(from, weeks);
      if (t < 0.84) scene += sunAt(x0 + 300, t);
      else late += moonAt(x0 + 310, 48, Math.min(1, (t - 0.8) / 0.12));
    } else {
      // one sun setting about two-thirds through, one moon at the end
      let si = Math.round(0.72 * (weeks - 1));
      if (si >= from && si <= to) scene += sunAt(si * W + 200, tOf(si, weeks));
      const mi = weeks - 2 >= 0 ? weeks - 2 : 0;
      if (mi >= from && mi <= to && tOf(mi, weeks) > 0.84) late += moonAt(mi * W + 260, 44, 1);
    }

    // stars
    for (let i = from; i <= to; i++) {
      const t = tOf(i, weeks);
      if (t <= 0.8) continue;
      const r = mulberry32(seed * 13 + i * 7);
      const op = Math.min(1, (t - 0.8) / 0.15);
      for (let k = 0; k < 22; k++) {
        const sx = i * W + r() * W, sy = 6 + r() * 66, sr = 0.6 + r() * 1.1;
        late += `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(sr)}" fill="#ffffff" opacity="${f(op * (0.5 + r() * 0.5))}">${k % 5 === 0 ? `<animate attributeName="opacity" values="${f(op)};${f(op * 0.2)};${f(op)}" dur="${f(2 + r() * 2)}s" repeatCount="indefinite"/>` : ''}</circle>`;
      }
    }

    scene += `<path d="${areaPath(mountY, x0 - 2, x1 + 2, H, 10)}" fill="url(#${id}mnt)"/>`;
    scene += `<path d="${areaPath(hillY, x0 - 2, x1 + 2, H, 8)}" fill="#7fd08c"/>`;
    scene += `<path d="${areaPath(groundY, x0 - 2, x1 + 2, H, 6)}" fill="#9fe08f"/><path d="${linePath(groundY, x0 - 2, x1 + 2, 6)}" stroke="#86d27a" stroke-width="2" fill="none"/>`;

    let glow = '';
    for (let i = from; i <= to; i++) {
      const t = tOf(i, weeks);
      const theme = themeFor(i, weeks);
      const gx = i * W;
      const res = theme.draw({
        r: mulberry32(seed + i * 997),
        gy: (x) => groundY(gx + x),
        hy: (x) => hillY(gx + x),
        t,
        n: Math.min(1, keyframe(NIGHT, t) / 0.5),
      });
      scene += `<g transform="translate(${gx},0)">${res.base}</g>`;
      const hr = mulberry32(seed * 7 + i * 31);
      for (let k = 0; k < 3; k++) {
        const hx = gx + 20 + hr() * 360, hy = 18 + hr() * 60, hs = 0.5 + hr() * 0.5;
        scene += `<path d="${heart(hx, hy, hs)}" fill="${['#ff8fb8', '#ffffff', '#ffc2da'][k]}" opacity=".85"><animateTransform attributeName="transform" type="translate" values="0,0;0,-5;0,0" dur="${f(3 + hr() * 2)}s" repeatCount="indefinite"/></path>`;
      }
      if (res.glow) glow += `<g transform="translate(${gx},0)">${res.glow}</g>`;
    }
    scene += `<rect x="${x0}" y="0" width="${wv}" height="${H}" fill="url(#${id}ngt)"/>` + late + glow;

    // ---- reveal ----
    let under = '', maskBody = '', over = '', allFull = true;
    for (let i = from; i <= to; i++) {
      const rv = o.reveal ? o.reveal(i) : { mode: 'full' };
      const gx = i * W;
      if (rv.mode === 'full') { maskBody += `<rect x="${gx - 0.5}" y="0" width="${W + 1}" height="${H}" fill="#fff"/>`; continue; }
      allFull = false;
      under += `<rect x="${gx}" y="0" width="${W}" height="${H}" fill="#ffe3ef" class="pc-bg"/>`;
      if (rv.mode === 'hidden') {
        under += `<text x="${gx + W / 2}" y="${H / 2 + 14}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="44" font-weight="700" fill="#ffb3d1" class="pc-heart">&#9829;</text>`;
        if (rv.label) under += `<text x="${gx + W / 2}" y="${H / 2 + 44}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" fill="#d36b9a" class="pc-label">${rv.label}</text>`;
        continue;
      }
      const tr = mulberry32(seed + i * 3);
      for (const c of rv.cells) {
        if (rv.revealed.has(c.owner)) {
          maskBody += `<rect x="${f(c.x - 0.5)}" y="${f(c.y - 0.5)}" width="${f(c.w + 1)}" height="${f(c.h + 1)}" fill="#fff"/>`;
        } else {
          const tone = mix('#fff0f6', '#ffdcea', tr());
          under += `<rect x="${f(c.x)}" y="${f(c.y)}" width="${f(c.w)}" height="${f(c.h)}" fill="${tone}" stroke="#ffc2da" stroke-width="1.5" class="pc-tile"/>`;
          if (c.w > 34 && c.h > 30) under += `<text x="${f(c.x + c.w / 2)}" y="${f(c.y + c.h / 2 + 6)}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="${f(Math.min(22, c.h / 3))}" font-weight="700" fill="#ffb3d1" class="pc-heart">&#9829;</text>`;
          if (rv.labels && rv.labels[c.owner]) over += `<rect x="${f(c.x)}" y="${f(c.y)}" width="${f(c.w)}" height="${f(c.h)}" fill="transparent"><title>${rv.labels[c.owner]}</title></rect>`;
        }
      }
    }
    if (o.flash && o.flash.length) {
      for (const c of o.flash) over += `<rect x="${f(c.x)}" y="${f(c.y)}" width="${f(c.w)}" height="${f(c.h)}" fill="#ffffff" opacity="0"><animate attributeName="opacity" values="0.95;0" dur="1.1s" fill="freeze"/></rect>`;
    }

    let content;
    if (allFull) content = scene;
    else {
      defs += `<mask id="${id}rv" maskUnits="userSpaceOnUse" x="${x0}" y="0" width="${wv}" height="${H}">${maskBody}</mask>`;
      content = under + `<g mask="url(#${id}rv)">${scene}</g>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} 0 ${wv} ${H}" class="${o.className || ''}" role="img" aria-label="${o.ariaLabel || 'Semester picture'}"><defs>${defs}</defs>${content}${over}</svg>`;
  }

  global.PBPScenes = { W, H, render, tiles, themeName: (i, weeks) => themeFor(i, weeks).name };
})(window);
