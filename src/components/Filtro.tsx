// Il filtro Tipflow disegnato in vettoriale, dalle proporzioni della foto vera (filtro-scontornato.png):
// bocchino avorio, tubo kraft con il logo stampato. Nitido a qualsiasi dimensione e su qualsiasi schermo.
// La linea "Chiudi qui" della slide 2 cade dove finisce il bocchino (34% della lunghezza).
export function Filtro() {
  return (
    <svg className="sx-filtro" viewBox="0 0 1000 168" role="presentation">
      <defs>
        <linearGradient id="fx-avorio" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9a290" />
          <stop offset=".14" stopColor="#f6f2e8" />
          <stop offset=".36" stopColor="#ebe5d6" />
          <stop offset=".78" stopColor="#c9c1ac" />
          <stop offset="1" stopColor="#8f8873" />
        </linearGradient>
        <linearGradient id="fx-kraft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9d917a" />
          <stop offset=".13" stopColor="#efe7d2" />
          <stop offset=".38" stopColor="#e0d5bb" />
          <stop offset=".8" stopColor="#c0b498" />
          <stop offset="1" stopColor="#857a63" />
        </linearGradient>
        {/* Ombra del cilindro sopra il logo, così la stampa segue la curva. */}
        <linearGradient id="fx-curva" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".5" />
          <stop offset=".16" stopColor="#000" stopOpacity="0" />
          <stop offset=".7" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".45" />
        </linearGradient>
        {/* Grana della carta kraft. */}
        <filter id="fx-grana" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 .35  0 0 0 0 .3  0 0 0 0 .22  0 0 0 .55 -.18" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <clipPath id="fx-tubo"><rect x="338" y="4" width="656" height="160" rx="5" /></clipPath>
      </defs>

      {/* Bocchino avorio: punta stretta, spalla, colletto pieno. */}
      <path
        d="M20 42 H254 C270 42 276 8 300 7 H342 V161 H300 C276 160 270 126 254 126 H20 C11 126 7 120 7 112 V56 C7 48 11 42 20 42 Z"
        fill="url(#fx-avorio)"
      />
      <ellipse cx="11" cy="84" rx="5" ry="40" fill="#d9d3c3" opacity=".7" />

      {/* Tubo kraft con grana e logo stampato. */}
      <g clipPath="url(#fx-tubo)">
        <rect x="338" y="4" width="656" height="160" fill="url(#fx-kraft)" />
        <rect x="338" y="4" width="656" height="160" fill="#fff" filter="url(#fx-grana)" opacity=".55" />
        <image href="/sito/logo.svg" x="420" y="12" width="470" height="150" opacity=".9" preserveAspectRatio="xMidYMid meet" />
        <rect x="338" y="4" width="656" height="160" fill="url(#fx-curva)" />
      </g>
      {/* Giunta tra bocchino e tubo. */}
      <path d="M339 6 V162" stroke="#6f6656" strokeOpacity=".55" strokeWidth="2" />
      <path d="M993 8 V160" stroke="#5f5645" strokeOpacity=".5" strokeWidth="2" />
    </svg>
  );
}
