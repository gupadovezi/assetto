// Decorative illustrations. The approved demonstration and commercial content have separate renderers.
const illustrationStyles = '/service-illustrations.css?v=49';

function identity() {
  return `
    <path class="art-grid" d="M45 61H434M45 111H434M45 161H434M45 211H434M89 37V249M166 37V249M243 37V249M320 37V249M397 37V249"/>
    <g class="identity-type">
      <path d="M68 58H277V196H68Z" fill="#172045" stroke="#7775ce"/>
      <path d="M82 76H113M82 179H178" stroke="#7478ad"/>
      <text x="91" y="152" fill="#edeaff" font-family="Sora, sans-serif" font-weight="700" font-size="72">Aa</text>
      <path d="M208 95l35 35-35 35-35-35z" fill="url(#sites-wash)" stroke="#c2bcff"/>
    </g>
    <g class="identity-palette">
      <path d="M292 81h102v152H292Z" fill="#111a37" stroke="#5478a7"/>
      <path d="M305 97h76v29h-76z" fill="#7770d1"/>
      <path d="M305 135h76v29h-76z" fill="#3479a8"/>
      <path d="M305 173h76v29h-76z" fill="#8bd9dd"/>
      <path d="M305 218h44m7 0h22" stroke="#8395ba"/>
    </g>
    <g class="identity-detail" fill="#222959" stroke="#8383d9">
      <path d="M106 211h100v27H106zM218 211h55v27h-55z"/>
      <path d="M117 223h47m63 0h26" fill="none" stroke="#c6cbf1"/>
    </g>`;
}

function softwareModule(x, y, name) {
  return `<g transform="translate(${x} ${y})"><g class="module-${name}">
    <path d="m0 0 75-34 75 34-75 35z" fill="url(#sistemas-wash)" stroke="#b1a0f7"/>
    <path d="M0 0v25l75 35V35z" fill="#26345f" stroke="#767bc9"/>
    <path d="m75 35 75-35v25L75 60z" fill="#141f42" stroke="#6477b7"/>
    <path d="m42 0 33-14 33 14-33 15z" fill="none" stroke="#c4f4fc"/>
    <path d="m105 35 21-10" stroke="#85ddd9" stroke-width="2"/>
  </g></g>`;
}

function systems() {
  return `
    <path class="art-grid" d="M43 181l194-92 195 93-195 92zM81 200l194-92m-158 111 196-93M157 237l196-92M196 256l195-92M83 162l194 93m-156-111 195 92m-155-112 195 93m-155-112 194 93"/>
    <path class="module-link" d="m106 192 92-43 84 40 82-39M237 124v-39" fill="none" stroke="#99ebed" stroke-width="2" stroke-dasharray="5 7"/>
    ${softwareModule(44, 151, 'left')}${softwareModule(286, 151, 'right')}${softwareModule(165, 94, 'top')}
    <circle cx="236" cy="215" r="5" fill="#c6fbff"/><circle cx="236" cy="215" r="13" fill="none" stroke="#84d9ef"/>`;
}

function apps() {
  return `
    <path class="app-wave" d="M38 176c59-99 92-128 168-116s121 90 234 40M36 207c102-113 136-111 223-83s132 48 177 14M56 239c66-93 165-110 238-82s99 17 140-7" fill="none" stroke="#699dda"/>
    <g class="app-message"><path d="M52 88h194q13 0 13 13v47q0 13-13 13h-92l-23 19v-19H52q-13 0-13-13v-47q0-13 13-13z" fill="#172343" stroke="#8c9de2"/><path d="M58 107h30v25H58zM59 109l14 10 14-10" fill="none" stroke="#9ed9ff"/><path d="M103 113h115m-115 16h80" stroke="#a9baf2" stroke-width="4" stroke-linecap="round"/></g>
    <g class="app-alert"><path d="M235 145h178q13 0 13 13v55q0 13-13 13H235q-13 0-13-13v-55q0-13 13-13z" fill="url(#aplicativos-wash)" stroke="#8bdfec"/><path d="M242 195h32l-4-7v-8a12 12 0 0 0-24 0v8zM255 201h6" fill="none" stroke="#bcfbf8" stroke-width="2"/><path d="M291 176h100m-100 17h61" stroke="#dbf7ff" stroke-width="4" stroke-linecap="round"/><circle cx="410" cy="151" r="7" fill="#a7f2e4"/></g>
    <circle cx="77" cy="217" r="4" fill="#90e7ff"/><circle cx="383" cy="87" r="5" fill="#b9aaff"/>`;
}

function intelligence() {
  const fragments = [[60,63,184,93],[89,157,181,134],[111,222,185,173],[59,205,242,180],[107,89,236,92],[126,136,238,134],[155,62,293,95],[155,240,295,174],[174,192,294,134]];
  const cells = fragments.map(([x,y,endX,endY],i) =>
    `<rect class="intelligence-cell" x="${endX}" y="${endY}" width="30" height="24" rx="4" fill="${['#514e99','#315d91','#488f9c'][i%3]}" stroke="#a5c5ff" style="--dx:${x-endX}px;--dy:${y-endY}px;--delay:${i*66}ms"/>`).join('');
  return `
    <path d="M53 73c118 4 83 118 238 128M48 228c104 3 117-91 264-101M41 144c116 39 150-50 250-46" fill="none" stroke="#5977b9" opacity=".55"/>
    <path d="m161 91 104-63 110 63v111l-110 66-104-66z" fill="#172747" fill-opacity=".64" stroke="#7a9ad3"/>
    <path d="m161 91 104 65 110-65m-110 65v112m-104-66 104-67 110 67" fill="none" stroke="#5164a1"/>
    <g class="intelligence-field">${cells}</g>
    <path class="intelligence-scan" d="M176 158h183" stroke="#b2f7f7" stroke-width="2"/>
    <circle cx="80" cy="106" r="4" fill="#9defff"/><circle cx="128" cy="212" r="3" fill="#ab9aff"/>`;
}

function gear(cx, cy, radius, teeth, className, fill) {
  const outline = Array.from({ length: teeth*4 }, (_,i) => {
    const angle = (i/(teeth*4))*Math.PI*2;
    const length = (i%4===0 || i%4===3) ? radius-9 : radius;
    return (length*Math.cos(angle)).toFixed(1)+' '+(length*Math.sin(angle)).toFixed(1);
  }).join(' ');
  return `<g transform="translate(${cx} ${cy})"><g class="${className}">
    <polygon points="${outline}" fill="${fill}" stroke="#91dae1" stroke-width="1.5"/>
    <circle r="${radius-19}" fill="#13243c" stroke="#659baa"/>
    <path d="M0-18v36M-18 0h36" stroke="#8badc9" stroke-width="3"/>
    <circle r="9" fill="#9eecee"/>
  </g></g>`;
}

function automation() {
  return `<path d="M42 138h396M109 49v196m261-184v172" fill="none" stroke="#395574" stroke-dasharray="4 9"/>
    <circle cx="178" cy="136" r="91" fill="none" stroke="#426581"/><circle cx="300" cy="156" r="68" fill="none" stroke="#426581"/>
    ${gear(180,136,82,16,'automation-gear-left','url(#automacao-wash)')}${gear(301,155,56,11,'automation-gear-right','#27416b')}
    <path d="M52 218h89m203-145h84" stroke="#6081a6"/><circle cx="52" cy="218" r="4" fill="#7cf6e3"/><circle cx="428" cy="73" r="4" fill="#8eacfb"/>`;
}

function integrations() {
  return `
    <g fill="none" stroke="#5574ad"><path d="M80 111c89-46 227-46 318 0M80 181c100 41 215 41 318 0M80 146H398"/><path d="M73 151c133 19 196-19 331-3" stroke="#8b7acb"/></g>
    <g class="integration-light" fill="none" stroke="#b5f4ff" stroke-width="3">
      <path d="M80 111c89-46 227-46 318 0M80 181c100 41 215 41 318 0M80 146H398"/>
    </g>
    <g fill="url(#integracoes-wash)" stroke="#a1d9ee" stroke-width="2">
      <path d="m43 99 34-21 37 19v95l-37 22-34-22z"/><path d="m366 97 35-19 37 21v93l-37 22-35-22z"/>
    </g>
    <path d="m60 111 17-10 19 10v69l-19 10-17-10zM385 111l16-10 20 10v69l-20 10-16-10z" fill="#132946" stroke="#acfbff" stroke-width="2"/>
    <circle cx="77" cy="145" r="6" fill="#b9fffa"/><circle cx="402" cy="145" r="6" fill="#b9fffa"/>`;
}

function analytics() {
  const cells = Array.from({ length: 16 }, (_,i) => {
    const x = 240 + (i%4)*41;
    const y = 67 + Math.floor(i/4)*39;
    const fromX = 53 + ((i*37)%120);
    const fromY = 59 + ((i*79)%169);
    return `<rect class="analytic-tile" x="${x}" y="${y}" width="31" height="28" rx="4" fill="${['#2e5794','#3a708d','#535a9d'][i%3]}" stroke="#8ccee4" style="--dx:${fromX-x}px;--dy:${fromY-y}px;--delay:${i*48}ms"/>`;
  }).join('');
  return `
    <path d="M54 103h80l66 46h37M69 190h81l50-41M83 234l82-38" fill="none" stroke="#5278a6" stroke-dasharray="3 6"/>
    <path d="m211 65 21 23v131l-21 22h-26l21-25V91l-21-26z" fill="url(#dados-wash)" stroke="#a2d9e4"/>
    <path d="M237 47h167M237 229h167M415 67v143" fill="none" stroke="#5773a1" stroke-dasharray="4 4"/>
    ${cells}
    <path class="analytic-check" d="m365 234 11 11 26-28" fill="none" stroke="#9df4df" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function cloud() {
  return `
    <path d="m240 130-125 86m125-86v108m0-108 125 86M96 213l144 44 145-44" fill="none" stroke="#597da8" stroke-dasharray="3 6"/>
    <path class="cloud-signal" d="m240 130-125 86m125-86v108m0-108 125 86" fill="none" stroke="#a1e7fa" stroke-width="2"/>
    <g class="cloud-body">
      <path d="M122 164c-30 0-49-19-49-41 0-24 20-42 44-43 7-24 31-42 64-42 28 0 51 15 63 38 9-4 18-6 29-6 25 0 46 17 51 36 15 1 32 13 32 29 0 19-17 29-38 29Z" fill="url(#cloud-wash)" stroke="#a1d4f8" stroke-width="2" transform="translate(24 0)"/>
      <path d="M144 141h199M166 118h121" stroke="#c7edff" opacity=".5" stroke-linecap="round"/>
    </g>
    <g fill="#213e60" stroke="#82c8e9" stroke-width="2">
      <path d="m78 218 37-17 37 17-37 18z"/><path d="m203 241 37-17 37 17-37 18z"/><path d="m328 218 37-17 37 17-37 18z"/>
    </g>
    <g fill="#adf5ff"><circle cx="115" cy="218" r="5"/><circle cx="240" cy="241" r="5"/><circle cx="365" cy="218" r="5"/></g>`;
}

function compass() {
  const marks = Array.from({length: 32}, (_,i) =>
    `<path d="M240 49v${i%4===0?14:6}" transform="rotate(${i*11.25} 240 150)" stroke="${i%4===0?'#b5a0d8':'#756893'}"/>`).join('');
  return `
    <path d="M38 220c62-31 111-11 166-61s114-58 234-55M42 179C103 115 147 139 215 104s150-62 221-32M68 246c113-44 154 3 225-35s91-54 140-47" fill="none" stroke="#4f416c"/>
    <circle cx="240" cy="150" r="102" fill="#18192f" fill-opacity=".88" stroke="#8a78b2"/>
    <circle cx="240" cy="150" r="76" fill="none" stroke="#51496d"/>
    ${marks}
    <path d="M240 83v134m-67-67h134" stroke="#524b6e"/>
    <g class="compass-needle">
      <path d="m280 100-28 62-52 38 28-62z" fill="url(#consultoria-wash)" stroke="#eed9ff" stroke-width="1.5"/>
      <path d="m280 100-40 50 12 12z" fill="#a1f1e9"/>
      <circle cx="240" cy="150" r="5" fill="#f4dcff"/>
    </g>
    <path class="compass-route" d="M293 105q36-55 112-47" fill="none" stroke="#99e7dd" stroke-dasharray="4 6" stroke-width="2"/>
    <circle cx="405" cy="58" r="6" fill="#9de9e1"/>`;
}

const illustrations = {
  sites: identity, sistemas: systems, aplicativos: apps, ia: intelligence,
  automacao: automation, integracoes: integrations, dados: analytics,
  cloud, consultoria: compass,
};

export function serviceIllustration(section, slug) {
  if (!Object.hasOwn(illustrations, slug)) return;
  if (!document.querySelector('link[data-illustration-styles]')) {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = illustrationStyles;
    stylesheet.dataset.illustrationStyles = '';
    document.head.append(stylesheet);
  }
  const figure = document.createElement('figure');
  figure.className = 'service-illustration illustration-' + slug;
  figure.dataset.contentField = 'illustration';
  figure.setAttribute('aria-hidden', 'true');
  figure.innerHTML = `<svg viewBox="0 0 480 300" aria-hidden="true" focusable="false" data-media-original>
    <defs><linearGradient id="${slug}-wash" x2="1" y2="1">
      <stop stop-color="var(--illustration-light, #736bc6)"/>
      <stop offset="1" stop-color="var(--illustration-dark, #182544)"/>
    </linearGradient></defs>
    ${illustrations[slug]()}
  </svg>`;
  section.classList.add('illustrated-section');
  section.append(figure);

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      figure.classList.add('illustration-visible');
      observer.disconnect();
    }, { threshold: .3 });
    observer.observe(figure);
  }
}
