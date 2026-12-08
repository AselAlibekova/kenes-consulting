/** Иллюстрация первого экрана: документы с печатью «Оплачено» и чек об оплате. */
export function HeroScene() {
  const f = 'Onest,sans-serif';
  return (
    <svg className="scene" viewBox="0 0 520 440" role="img" aria-label="Документы с печатью «Оплачено» и платёжный чек">
      <defs>
        <path id="ring" d="M380 250 m-62 0 a62 62 0 1 1 124 0 a62 62 0 1 1 -124 0" />
      </defs>
      <ellipse cx="270" cy="412" rx="210" ry="16" fill="#0b1660" opacity=".45" />
      <g transform="rotate(-7 260 220)"><rect x="96" y="40" width="300" height="370" rx="10" fill="#c9d1ff" /></g>
      <g transform="rotate(3 260 220)"><rect x="110" y="34" width="300" height="370" rx="10" fill="#e8ecff" /></g>
      <rect x="120" y="30" width="300" height="370" rx="10" fill="#fff" />
      <rect x="120" y="30" width="300" height="56" rx="10" fill="#f2f4fa" />
      <rect x="120" y="76" width="300" height="10" fill="#f2f4fa" />
      <rect x="146" y="50" width="150" height="14" rx="4" fill="#2338c4" />
      <g fill="#d6dbea">
        {[[112, 240], [132, 210], [152, 228], [192, 240], [212, 180], [232, 220], [252, 120]].map(([y, w]) => (
          <rect key={y} x="146" y={y} width={w} height="9" rx="4" />
        ))}
      </g>
      <rect x="140" y="186" width="190" height="21" rx="3" fill="#ffe45c" opacity=".8" />
      <rect x="146" y="192" width="170" height="9" rx="4" fill="#9aa3bf" />
      <path d="M150 340c18-26 28 8 40-8s12-22 22-4 16 10 30-6" fill="none" stroke="#14161c" strokeWidth="3" strokeLinecap="round" />
      <rect x="146" y="352" width="120" height="2" fill="#c3c9da" />
      <g opacity=".92" transform="rotate(-14 380 250)">
        <circle cx="380" cy="250" r="74" fill="none" stroke="#2338c4" strokeWidth="5" />
        <circle cx="380" cy="250" r="50" fill="none" stroke="#2338c4" strokeWidth="2" />
        <text fontFamily={f} fontWeight="800" fontSize="13" letterSpacing="3" fill="#2338c4">
          <textPath href="#ring">ОПЛАЧЕНО · КЕҢЕС · ОПЛАЧЕНО · КЕҢЕС ·</textPath>
        </text>
        <path d="M358 250l15 15 30-32" fill="none" stroke="#2338c4" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g transform="translate(18 250) rotate(-4)">
        <rect x="6" y="8" width="190" height="130" rx="12" fill="#0b1660" opacity=".35" />
        <rect width="190" height="130" rx="12" fill="#fff" />
        <text x="18" y="30" fontFamily={f} fontSize="13" fill="#596075">Консультация юриста</text>
        <text x="18" y="62" fontFamily={f} fontWeight="800" fontSize="26" fill="#14161c">15 000 ₸</text>
        <rect x="18" y="82" width="154" height="32" rx="8" fill="#e5f6ec" />
        <circle cx="36" cy="98" r="8" fill="#178a51" />
        <path d="M32 98l3 3 6-6" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <text x="52" y="103" fontFamily={f} fontWeight="600" fontSize="13" fill="#178a51">Оплачено Kaspi</text>
      </g>
    </svg>
  );
}

export function Stamp({ size = 96 }: { size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <circle cx="50" cy="50" r="44" fill="none" stroke="var(--blue)" strokeWidth="5" />
      <circle cx="50" cy="50" r="33" fill="none" stroke="var(--blue)" strokeWidth="2" strokeDasharray="3 3" />
      <path d="M34 51l11 11 22-24" fill="none" stroke="var(--blue)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
