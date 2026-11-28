'use strict';

// Simplex gradient noise as used by openFrameworks ofNoise.
// Reference: https://github.com/openframeworks/openFrameworks/blob/master/libs/openFrameworks/utils/ofNoise.h
// SimplexNoise1234 by Stefan Gustavson (2003–2005). Permutation by Ken Perlin.
const simplex = (() => {
  const permutation = [
    151,160,137,91,90,15,131,13,201,95,96,53,194,233,7,225,
    140,36,103,30,69,142,8,99,37,240,21,10,23,190,6,148,
    247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,
    57,177,33,88,237,149,56,87,174,20,125,136,171,168,68,175,
    74,165,71,134,139,48,27,166,77,146,158,231,83,111,229,122,
    60,211,133,230,220,105,92,41,55,46,245,40,244,102,143,54,
    65,25,63,161,1,216,80,73,209,76,132,187,208,89,18,169,
    200,196,135,130,116,188,159,86,164,100,109,198,173,186,3,64,
    52,217,226,250,124,123,5,202,38,147,118,126,255,82,85,212,
    207,206,59,227,47,16,58,17,182,189,28,42,223,183,170,213,
    119,248,152,2,44,154,163,70,221,153,101,155,167,43,172,9,
    129,22,39,253,19,98,108,110,79,113,224,232,178,185,112,104,
    218,246,97,228,251,34,242,193,238,210,144,12,191,179,162,241,
    81,51,145,235,249,14,239,107,49,192,214,31,181,199,106,157,
    184,84,204,176,115,121,50,45,127,4,150,254,138,236,205,93,
    222,114,67,29,24,72,243,141,128,195,78,66,215,61,156,180
  ];
  const lookup = index => permutation[index & 255];
  const floor = x => x > 0 ? Math.trunc(x) : Math.trunc(x) - 1;

  function corner2(i, j, x, y) {
    const distance = .5 - x * x - y * y;
    if (distance < 0) return 0;
    const hash = lookup(i + lookup(j)) & 7;
    const u = hash < 4 ? x : y;
    const v = hash < 4 ? y : x;
    const gradient = (hash & 1 ? -u : u) + (hash & 2 ? -2 * v : 2 * v);
    return distance ** 4 * gradient;
  }

  function noise2(x, y) {
    const g = .211324865;
    const skew = (x + y) * .366025403;
    const i = floor(x + skew);
    const j = floor(y + skew);
    const unskew = (i + j) * g;
    const dx = x - i + unskew;
    const dy = y - j + unskew;
    const stepX = Number(dx > dy);
    const stepY = 1 - stepX;
    const sum = corner2(i, j, dx, dy) +
      corner2(i + stepX, j + stepY, dx - stepX + g, dy - stepY + g) +
      corner2(i + 1, j + 1, dx - 1 + 2 * g, dy - 1 + 2 * g);
    return .5 + 20 * sum;
  }

  function corner3(i, j, k, x, y, z) {
    const distance = .6 - x * x - y * y - z * z;
    if (distance < 0) return 0;
    const hash = lookup(i + lookup(j + lookup(k))) & 15;
    const u = hash < 8 ? x : y;
    const v = hash < 4 ? y : (hash === 12 || hash === 14 ? x : z);
    const gradient = (hash & 1 ? -u : u) + (hash & 2 ? -v : v);
    return distance ** 4 * gradient;
  }

  function noise3(x, y, z) {
    const skew = (x + y + z) / 3;
    const i = floor(x + skew);
    const j = floor(y + skew);
    const k = floor(z + skew);
    const unskew = (i + j + k) / 6;
    const dx = x - i + unskew;
    const dy = y - j + unskew;
    const dz = z - k + unskew;
    const rx = Number(dx >= dy) + Number(dx >= dz);
    const ry = Number(dy > dx) + Number(dy >= dz);
    const rz = Number(dz > dx) + Number(dz > dy);
    const ax = Number(rx === 2), ay = Number(ry === 2), az = Number(rz === 2);
    const bx = Number(rx > 0), by = Number(ry > 0), bz = Number(rz > 0);
    const sum = corner3(i, j, k, dx, dy, dz) +
      corner3(i + ax, j + ay, k + az, dx - ax + 1/6, dy - ay + 1/6, dz - az + 1/6) +
      corner3(i + bx, j + by, k + bz, dx - bx + 1/3, dy - by + 1/3, dz - bz + 1/3) +
      corner3(i + 1, j + 1, k + 1, dx - .5, dy - .5, dz - .5);
    return .5 + 16 * sum;
  }

  function noise1(x) {
    const i = floor(x), a = x - i, b = a - 1;
    function corner(index, d) {
      const h = lookup(index) & 15;
      const gradient = (1 + (h & 7)) * (h & 8 ? -1 : 1);
      return (1 - d * d) ** 4 * gradient * d;
    }
    return .5 + .1975 * (corner(i, a) + corner(i + 1, b));
  }
  return { noise1, noise2, noise3 };
})();
