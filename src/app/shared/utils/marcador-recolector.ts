export function crearMarcadorRecolector(
  documento: Document,
  etiqueta = 'Vehículo recolector',
): HTMLButtonElement {
  const boton = documento.createElement('button');

  boton.type = 'button';
  boton.title = etiqueta;
  boton.setAttribute('aria-label', etiqueta);

  Object.assign(boton.style, {
    width: '64px',
    height: '48px',
    padding: '0',
    border: '0',
    borderRadius: '8px',
    background: 'transparent',
    position: 'relative',
    cursor: 'pointer',
    overflow: 'visible',
  });

  boton.style.setProperty('--camion-color', '#16a34a');

  // Contenido fijo: no se inserta información del servidor en el SVG.
  boton.innerHTML = `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 80 56"
      width="64"
      height="48"
      aria-hidden="true"
      focusable="false"
      style="
        display:block;
        pointer-events:none;
        filter:drop-shadow(0 2px 2px rgba(0,0,0,.35));
      "
    >
      <g
        stroke="#ffffff"
        stroke-width="5"
        stroke-linejoin="round"
        fill="var(--camion-color)"
      >
        <path d="M7 10H42L48 36H10Z"/>
        <path d="M48 18H61L73 30V39H48Z"/>
      </g>

      <g
        stroke="#1e293b"
        stroke-width="1.5"
        stroke-linejoin="round"
        fill="var(--camion-color)"
      >
        <path d="M7 10H42L48 36H10Z"/>
        <path d="M48 18H61L73 30V39H48Z"/>
      </g>

      <path d="M53 22H59L66 29H53Z" fill="#e0f2fe"/>

      <path
        d="M5 30H12V40H5Z"
        fill="#64748b"
        stroke="#ffffff"
        stroke-width="2"
      />

      <rect
        x="10" y="36" width="64" height="5"
        rx="2" fill="#1e293b"
      />

      <path
        d="
          M21 21L26 15L30 21
          M26 15V19
          M30 23L34 29H27
          M34 29L31 26
          M24 29H17L21 23
          M17 29L21 28
        "
        fill="none"
        stroke="#ffffff"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />

      <rect x="69" y="32" width="4" height="4" fill="#fde047"/>

      <g fill="#1e293b" stroke="#ffffff" stroke-width="2">
        <circle cx="22" cy="43" r="7"/>
        <circle cx="61" cy="43" r="7"/>
      </g>

      <g fill="#cbd5e1">
        <circle cx="22" cy="43" r="2.5"/>
        <circle cx="61" cy="43" r="2.5"/>
      </g>
    </svg>
  `;

  const placa = documento.createElement('span');

  placa.setAttribute('data-placa', '');

  Object.assign(placa.style, {
    display: 'none',
    position: 'absolute',
    top: '45px',
    left: '50%',
    transform: 'translateX(-50%)',
    padding: '2px 6px',
    borderRadius: '4px',
    background: '#ffffff',
    color: '#0f172a',
    fontSize: '11px',
    fontWeight: '700',
    whiteSpace: 'nowrap',
    boxShadow: '0 1px 4px #0003',
    pointerEvents: 'none',
  });

  boton.appendChild(placa);

  return boton;
}
