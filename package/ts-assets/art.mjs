// Reproducible vector landscapes. All geometry uses a 960 × 800 canvas.
import { writeFileSync } from "node:fs";
const palettes = {
  Selene: [
    "191450",
    "6441ce",
    "ce98ed",
    "fff0da",
    "ead5ff",
    "a886f2",
    "7758d5",
    "5231a6",
    "33267c",
    "181448",
  ],
  Aurora: [
    "06293c",
    "117784",
    "a4ecc6",
    "fff9cc",
    "c7f3d9",
    "67c8bf",
    "32a5a2",
    "177e8c",
    "0b4e64",
    "04263b",
  ],
  Ember: [
    "3c1647",
    "c34564",
    "ffad71",
    "ffefb6",
    "ffd2a6",
    "f59674",
    "c9595c",
    "922f55",
    "61204e",
    "2c163e",
  ],
};
for (const [name, palette] of Object.entries(palettes)) {
  const c = palette.map((x) => "#" + x);
  let seed = name.charCodeAt(0);
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
  const stars = repeat(
    190,
    () =>
      `<circle cx="${~~(rnd() * 960)}" cy="${~~(rnd() * 490)}" r="${(0.4 + rnd() * 1.5).toFixed(1)}" opacity="${(0.3 + 0.7 * rnd()).toFixed(2)}"/>`,
  );
  const peaks = repeat(6, (i) => {
    let y = 0;
    const d = repeat(241, (j) => {
      y = y * 0.88 + (rnd() - 0.5) * 14;
      const x = j * 4,
        h =
          478 +
          i * 60 +
          Math.sin(x * 0.012 + i * 2) * 34 +
          Math.cos(x * 0.027 + i) * 11 +
          y -
          Math.abs(x - 480) * 0.27;
      return (j ? "L" : "M") + x + " " + Math.round(h);
    });
    return `<path d="${d}V800H0Z" fill="${c[4 + i]}"/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 800" fill="white">
 <defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${c[0]}"/><stop offset=".4" stop-color="${c[1]}"/><stop offset=".65" stop-color="${c[2]}"/></linearGradient>
 <radialGradient id="glow"><stop stop-color="${c[3]}" stop-opacity=".8"/><stop offset="1" stop-color="${c[2]}" stop-opacity="0"/></radialGradient>
 <linearGradient id="moon" x2=".25" y2="1"><stop stop-color="#fff"/><stop offset=".7" stop-color="${c[3]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>
 <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".65" numOctaves="3" stitchTiles="stitch"/></filter>
 <path id="star" d="M0 -17Q1 -1 12 0Q1 1 0 17Q-1 1 -12 0Q-1 -1 0 -17"/>
 </defs>
 <rect width="960" height="800" fill="url(#sky)"/>${stars}
 <circle cx="480" cy="355" r="345" fill="url(#glow)"/>
 <g fill="none" stroke="white" opacity=".52">
 <circle cx="480" cy="355" r="242" stroke-dasharray="2 7"/>
 <circle cx="480" cy="355" r="211"/>
 <path d="M480 40V610M160 355H800" opacity=".52"/>
 <ellipse cx="480" cy="355" rx="370" ry="96" transform="rotate(-24 480 355)"/>
 </g>
 <circle cx="480" cy="355" r="160" fill="url(#moon)"/>
 <path fill="none" stroke="#fff" opacity=".95" d="M151 520Q410 510 710 278"/>
 <use href="#star" x="480" y="113"/><use href="#star" x="696" y="289"/><use href="#star" x="196" y="228"/>
 <circle cx="313" cy="226" r="5"/><circle cx="696" cy="289" r="23" fill="none" stroke="#fff" opacity=".55"/>
 ${peaks}
 <rect width="960" height="800" filter="url(#grain)" opacity=".14" style="mix-blend-mode:overlay"/>
 </svg>`;
  writeFileSync(new URL(name + ".svg", import.meta.url), svg);
}
