import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, NgZone, OnDestroy, ViewChild, inject } from '@angular/core';

/** Caja del robot en px a escala 1 (coincide con el viewBox del SVG) */
const BW = 76;
const BH = 70;
/** Radio de la pelota a escala 1 */
const BALL_R = 9;
/** Separación entre el borde de la sección y los pies del robot */
const INSET = 3;
/** Velocidades en px/s a escala 1 */
const WALK = 85;
const RUN = 140;
/** Puntos de la cuerda del cable */
const ROPE_N = 14;

/** Ángulo máximo del columpio en las lianas (rad) */
const SWING = 0.66;
const SVG_NS = 'http://www.w3.org/2000/svg';
const STAR = 'M0-8L2.1-2.9 7.6-2.5 3.4 1.1 4.7 6.5 0 3.6-4.7 6.5-3.4 1.1-7.6-2.5-2.1-2.9Z';
/** Poses que no le sueltan la mano de la liana */
const HANG_OK = ['wave', 'look-a', 'look-b', 'tired', 'sleep', 'glow', 'sparking'];

type Eyes = 'normal' | 'happy' | 'sleepy' | 'surprised' | 'dizzy';
type Act = 'stroll' | 'lap' | 'cable' | 'ball' | 'vines' | 'zip' | 'greet' | 'dance' | 'slip';
type Zone = 'floor' | 'right' | 'ceil' | 'left' | 'corner';
interface Pt { x: number; y: number; }
/** Pies del robot y cuánto está girado */
interface Pose { x: number; y: number; psi: number; }
interface Vine { x: number; th: number; w: number; driven: boolean; phase: number; el: SVGGElement; }
interface Star { x: number; y: number; on: boolean; grow: number; pop: number; back: number; phase: number; el: SVGPathElement; }
interface WalkOpts {
  speed?: number;
  pose?: string[];
  /** Tiempo máximo caminando (para perseguir algo que se mueve) */
  ms?: number;
  /** No girar hacia donde camina (caminar de espaldas) */
  keepDir?: boolean;
}

/** Qué tan seguido elige cada cosa (mayor = más frecuente) */
const WEIGHTS: Record<Act, number> = {
  stroll: 2.4, ball: 2.2, vines: 2.2, cable: 2, zip: 2, greet: 1.4, slip: 0.9, dance: 0.8, lap: 0.7
};

const SCAN_LINES = ['¡escanéame!', '¡únete!', '¡hola!', '¡vamos a jugar!', '¡escanea el código!'];
/** Lo que dice cada vez que ilumina el QR */
const PLAY_HERE = '¡Juega aquí!';

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pickOne = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const mod = (v: number, n: number) => ((v % n) + n) % n;

/**
 * Escenario del QR con un robotsito (diseño original) que recorre todo el borde de la sección:
 * camina por el piso, trepa las paredes y cruza el techo colgado de liana en liana, juntando
 * estrellitas. En el camino saca el cable de su enchufe y juega con él, encuentra la pelota y la
 * patea o hace cabecitas, lanza un gancho para cruzar volando al otro lado, saluda, baila,
 * se resbala... y cuando se cansa se duerme un rato.
 *
 * El QR queda centrado con un carril libre alrededor: ni el robot, ni la pelota, ni el cable
 * tapan nunca sus módulos. No aparece en pantallas angostas ni con "reducir movimiento".
 *
 * Todo se anima con requestAnimationFrame fuera de la zona de Angular (sin detección de cambios).
 */
@Component({
  selector: 'app-qr-stage',
  standalone: true,
  template: `
    <div #stage class="stage relative w-full h-full flex flex-col items-center gap-3 p-5">
      <div #head class="shrink-0"><ng-content select="[stageTitle]"></ng-content></div>
      <div class="qr-wrap flex-1 min-h-0 w-full flex items-center justify-center">
        <div #frame class="frame aspect-square h-full max-w-full max-h-[28rem] p-2 rounded-3xl bg-smoke shadow-2xl shadow-black/40 transition-shadow duration-500">
          <ng-content></ng-content>
        </div>
      </div>

      @if (enabled) {
        <div #scene class="absolute inset-0 overflow-hidden pointer-events-none z-[2]" aria-hidden="true">
          <svg class="absolute inset-0 w-full h-full">
            <!-- Lianas del techo y estrellitas entre ellas (las crea el código según el ancho) -->
            <g class="vines"></g>
            <g class="stars"></g>
            <!-- Gancho para cruzar volando al otro lado -->
            <g class="grapple" display="none">
              <line stroke="#B8C0DC" stroke-linecap="round"/>
              <path d="M-7-5L0 0L-7 5" fill="none" stroke="#F5F3F4" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            </g>
            <!-- Cable con su enchufe en la pared -->
            <path class="cable" fill="none" stroke="#7C89B8" stroke-linecap="round" stroke-linejoin="round"/>
            <g class="plug">
              <rect x="9" y="-2.6" width="4.5" height="1.5" rx=".5" fill="#F39C12"/>
              <rect x="9" y="1.1" width="4.5" height="1.5" rx=".5" fill="#F39C12"/>
              <rect x="0" y="-4" width="9.5" height="8" rx="2.2" fill="#F5F3F4"/>
            </g>
            <rect class="socket" rx="2" fill="#33406B" stroke="#7C89B8" stroke-width="1"/>
          </svg>

          <!-- Robot -->
          <div class="robot">
            <div class="flip">
              <svg class="bot" viewBox="-4 -4 76 70" width="76" height="70">
                <g class="all">
                  <g class="upper">
                    <g class="bob">
                      <g class="arm arm-b">
                        <rect x="44.5" y="38" width="5" height="14" rx="2.5" fill="#B5583A"/>
                        <circle cx="47" cy="53" r="3.2" fill="#F5F3F4"/>
                      </g>
                      <g class="head">
                        <line x1="34" y1="5" x2="34" y2="12" stroke="#8E4630" stroke-width="2"/>
                        <circle class="antenna" cx="34" cy="4" r="3"/>
                        <rect x="18" y="12" width="32" height="22" rx="8" fill="#D97757"/>
                        <rect x="21" y="16.5" width="26" height="13" rx="5" fill="#0B132B"/>
                        <g class="eye eyes e-normal" fill="#F5F3F4">
                          <ellipse cx="27.5" cy="23" rx="2.2" ry="3"/><ellipse cx="37.5" cy="23" rx="2.2" ry="3"/>
                        </g>
                        <g class="eye e-happy" stroke="#F5F3F4" stroke-width="1.8" fill="none" stroke-linecap="round">
                          <path d="M25 24.5 l2.5-3 l2.5 3"/><path d="M35 24.5 l2.5-3 l2.5 3"/>
                        </g>
                        <g class="eye e-sleepy" stroke="#F5F3F4" stroke-width="1.8" stroke-linecap="round">
                          <path d="M25 23.5 h5"/><path d="M35 23.5 h5"/>
                        </g>
                        <g class="eye e-surprised" fill="#F5F3F4">
                          <circle cx="27.5" cy="23" r="3.4"/><circle cx="37.5" cy="23" r="3.4"/>
                        </g>
                        <g class="eye e-dizzy" stroke="#F5F3F4" stroke-width="1.6" stroke-linecap="round">
                          <path d="M25.3 20.8 l4.4 4.4 m0-4.4 l-4.4 4.4"/><path d="M35.3 20.8 l4.4 4.4 m0-4.4 l-4.4 4.4"/>
                        </g>
                      </g>
                      <rect x="22" y="36" width="24" height="19" rx="6" fill="#C4623F"/>
                      <circle class="chest" cx="34" cy="45.5" r="3"/>
                      <g class="sparks" fill="#F39C12">
                        <path d="M12 17 l1.2 3 l3 1.2 l-3 1.2 l-1.2 3 l-1.2-3 l-3-1.2 l3-1.2z"/>
                        <path d="M14 33 l.8 2 l2 .8 l-2 .8 l-.8 2 l-.8-2 l-2-.8 l2-.8z"/>
                      </g>
                      <!-- Brazo delantero: el grupo exterior lo mueve el código (sujeta el cable) -->
                      <g class="armjs">
                        <g class="arm arm-f">
                          <rect x="18.5" y="38" width="5" height="14" rx="2.5" fill="#D97757"/>
                          <circle cx="21" cy="53" r="3.2" fill="#F5F3F4"/>
                        </g>
                      </g>
                    </g>
                  </g>
                  <rect class="leg leg-l" x="25" y="55" width="7" height="11" rx="2.5" fill="#8E4630"/>
                  <rect class="leg leg-r" x="36" y="55" width="7" height="11" rx="2.5" fill="#8E4630"/>
                </g>
              </svg>
            </div>
          </div>

          <!-- Pelota -->
          <div class="ball absolute left-0 top-0 w-[18px] h-[18px] rounded-full will-change-transform"
               style="background: radial-gradient(circle at 35% 30%, #F6B444, #F39C12 55%, #C47A08); box-shadow: inset -3px -3px 0 rgba(0,0,0,.15)">
            <div class="absolute inset-x-0 top-2 border-t-2 border-raspberry"></div>
          </div>

          <!-- Efectos que no giran con el robot. El código posiciona el contenedor;
               la animación de entrada del globo va en el span -->
          <div class="bubble absolute left-0 top-0 whitespace-nowrap font-extrabold leading-snug">
            <span class="block rounded-full bg-amber text-navy"></span>
          </div>
          <div class="float zzz absolute left-0 top-0 font-extrabold text-smoke"><span>z</span><span>z</span><span>Z</span></div>
          <div class="float notes absolute left-0 top-0 font-extrabold text-amber"><span>♪</span><span>♫</span><span>♪</span></div>
        </div>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }

    /* El layout base va con clases de Tailwind en la plantilla; aquí solo lo que cambia con el robot.
       Con robot: carril libre en los cuatro lados para que recorra el borde */
    .stage.on { padding: calc(var(--lane) + 6px) var(--lane); }
    .frame.linked { box-shadow: 0 0 0 4px rgba(243,156,18,.7), 0 0 48px rgba(243,156,18,.5); }
    /* Con robot: título y QR centrados juntos; el QR siempre cuadrado, del lado menor del espacio libre */
    @supports (width: 1cqw) {
      .stage.on { justify-content: center; }
      .stage.on .qr-wrap { flex: 0 1 28rem; container-type: size; }
      .stage.on .frame { width: min(100cqw, 100cqh); height: auto; max-width: none; max-height: none; }
    }

    /* ---------- Robot ---------- */
    .robot { position: absolute; left: 0; top: 0; width: 76px; height: 70px;
      transform-origin: 38px 70px; will-change: transform; }
    .flip { transition: transform .2s ease; }
    .right .flip { transform: scaleX(-1); }
    .bot { display: block; overflow: visible; }
    .bot g, .bot rect { transition: transform .3s ease; }
    .bot .armjs { transition: none; }

    .all { transform-origin: 34px 66px; }
    .head { transform-origin: 34px 34px; }
    .armjs, .arm-f { transform-origin: 21px 40px; }
    .arm-b { transform-origin: 47px 40px; }
    .leg { transform-box: fill-box; transform-origin: 50% 0; }

    .walk .bob { animation: bob .3s ease-in-out infinite alternate; }
    .walk .leg-l { animation: step .3s ease-in-out infinite alternate; }
    .walk .leg-r { animation: step .3s ease-in-out infinite alternate-reverse; }
    .walk .arm-f { animation: swing .3s ease-in-out infinite alternate-reverse; }
    .walk .arm-b { animation: swing .3s ease-in-out infinite alternate; }
    .walk.hold .arm-f { animation: none; }
    @keyframes bob { to { transform: translateY(-2px); } }
    @keyframes step { from { transform: rotate(20deg); } to { transform: rotate(-20deg); } }
    @keyframes swing { from { transform: rotate(24deg); } to { transform: rotate(-24deg); } }
    .run .bob, .run .leg, .run .arm { animation-duration: .19s; }
    .run .all { transform: rotate(-9deg); }

    .wave .arm-b { animation: wave .35s ease-in-out infinite alternate; }
    @keyframes wave { from { transform: rotate(-120deg); } to { transform: rotate(-165deg); } }
    .cheer .arm-f { transform: rotate(155deg); }
    .cheer .arm-b { transform: rotate(-155deg); }
    .look-a .head { transform: rotate(-12deg); }
    .look-b .head { transform: rotate(12deg); }
    .tired .head { transform: translateY(2px) rotate(-9deg); }
    .sit .upper { transform: translateY(7px); }
    .sit .leg { transform: scaleY(.3); transform-origin: 50% 100%; }
    .sleep .head { transform: translateY(2px) rotate(-14deg); }
    .sit.sleep .upper { animation: breathe 2.2s ease-in-out infinite alternate; }
    .dangle .leg-l { transform: rotate(16deg); }
    @keyframes breathe { from { transform: translateY(7px); } to { transform: translateY(8.6px); } }
    .kick .leg-l { transform: rotate(55deg); }
    .lean .all { transform: rotate(12deg); }
    .strain .all { animation: strain .11s linear infinite alternate; }
    @keyframes strain { from { transform: rotate(11deg); } to { transform: rotate(14deg); } }
    .wobble .all { animation: wobble .16s ease-in-out infinite alternate; }
    @keyframes wobble { from { transform: rotate(-9deg); } to { transform: rotate(9deg); } }
    .hop .all { animation: hop .45s ease-out 2; }
    @keyframes hop { 50% { transform: translateY(-9px); } }
    .dance .all { animation: dance .3s ease-in-out infinite alternate; }
    @keyframes dance { from { transform: rotate(-9deg); } to { transform: rotate(9deg) translateY(-4px); } }
    .dance .arm-f { transform: rotate(140deg); }
    .dance .arm-b { transform: rotate(-140deg); }
    .juggle .bob { animation: bob .22s ease-in-out infinite alternate; }

    .eye { opacity: 0; }
    .eyes-normal .e-normal, .eyes-happy .e-happy, .eyes-sleepy .e-sleepy,
    .eyes-surprised .e-surprised, .eyes-dizzy .e-dizzy { opacity: 1; }
    .eyes { animation: blink 3.4s infinite; transform-origin: 34px 23px; }
    @keyframes blink { 0%, 94%, 100% { transform: scaleY(1); } 97% { transform: scaleY(.1); } }

    .sparks { opacity: 0; }
    .sparking .sparks { animation: spark .2s steps(2) infinite; }
    @keyframes spark { 50% { opacity: 1; } }
    .antenna { fill: #F5F3F4; }
    .chest { fill: #F39C12; opacity: .5; }
    .sparking .antenna, .glow .antenna { fill: #F39C12; }
    .glow .chest { opacity: 1; }

    /* ---------- Efectos ---------- */
    .bubble, .float { display: none; font-size: calc(13px * var(--s, 1)); }
    .bubble.on, .float.on { display: block; }
    .bubble span { padding: .2em .75em; animation: pop .25s ease-out; }
    @keyframes pop { from { transform: scale(.4); opacity: 0; } }

    .float span { position: absolute; left: -.3em; top: -.6em; opacity: 0; animation: rise 2.1s ease-out infinite; }
    .float span:nth-child(2) { animation-delay: .7s; }
    .float span:nth-child(3) { animation-delay: 1.4s; }
    .notes { font-size: calc(18px * var(--s, 1)); }
    @keyframes rise { 0% { opacity: 0; transform: translate(0, 0); } 20% { opacity: 1; }
      100% { opacity: 0; transform: translate(var(--dx, 12px), var(--dy, -26px)); } }
  `]
})
export class QrStageComponent implements AfterViewInit, OnDestroy {
  @ViewChild('stage') stageRef!: ElementRef<HTMLElement>;
  @ViewChild('frame') frameRef!: ElementRef<HTMLElement>;
  @ViewChild('head') headRef!: ElementRef<HTMLElement>;
  @ViewChild('scene') sceneRef?: ElementRef<HTMLElement>;

  private zone = inject(NgZone);
  private cdr = inject(ChangeDetectorRef);

  /** Hay pantalla y permiso de movimiento para mostrar al robot */
  enabled = false;

  // Elementos de la escena
  private robotEl!: HTMLElement;
  private armEl!: SVGGElement;
  private ballEl!: HTMLElement;
  private cableEl!: SVGPathElement;
  private plugEl!: SVGGElement;
  private socketEl!: SVGRectElement;
  private bubbleEl!: HTMLElement;
  private zzzEl!: HTMLElement;
  private notesEl!: HTMLElement;
  private vinesEl!: SVGGElement;
  private starsEl!: SVGGElement;
  private grappleEl!: SVGGElement;

  // Geometría (px de la escena)
  private W = 0;
  private H = 0;
  /** Escala del robot según el tamaño de la sección */
  private S = 1;
  /** Radio de las esquinas del recorrido */
  private r = 0;
  /** Largo de piso/techo, de cada pared, de cada esquina y del recorrido completo */
  private Lf = 0;
  private Lw = 0;
  private arc = 0;
  private L = 1;
  /** Tope de cada pared: entre `cA` (derecha) y `cB` (izquierda) el techo se cruza por las lianas */
  private cA = 0;
  private cB = 0;
  /** Marco del QR y bloque del título dentro de la escena */
  private q = { l: 0, t: 0, r: 0, b: 0 };
  private head = { l: 0, t: 0, r: 0, b: 0 };
  /** Punto de la pared de donde sale el cable */
  private anchor: Pt = { x: 0, y: 0 };
  /** La sección tiene tamaño suficiente para jugar */
  private fits = false;

  // Lianas y estrellitas
  private vines: Vine[] = [];
  private stars: Star[] = [];
  /** Del techo a la mano del robot */
  private vineLen = 0;
  /** Lo que tarda un columpio de lado a lado */
  private swingMs = 430;
  private planted = '';
  private starCount = 0;

  // Estado del robot
  /** Posición a lo largo del recorrido: 0 = inicio del piso; crece hacia la derecha, sube por la
   *  pared derecha, cruza el techo hacia la izquierda y baja por la pared izquierda */
  private s = 0;
  /** Hacia dónde mira: +1 = sentido en que crece `s` (colgado de una liana: +1 = derecha) */
  private dir: 1 | -1 = 1;
  /** Posición libre (colgado, saltando, volando o cayendo), fuera del recorrido */
  private free: Pose | null = null;
  /** Va por las lianas: cuelga de la mano delantera, con el cuerpo derecho */
  private hanging = false;
  /** Liana de la que cuelga (-1 = ninguna: en el aire entre dos) */
  private vine = -1;
  /** De qué lado del cuerpo queda la liana (sigue a `dir` suavemente) */
  private grip = 1;
  /** Gancho lanzado: punto donde se clava y cuánto ha salido (0 a 1) */
  private zip: { x: number; y: number; k: number } | null = null;
  private zipShown = false;
  private pose: string[] = [];
  private eyes: Eyes = 'normal';
  private move: { left: number; speed: number; ms: number; done: () => void } | null = null;
  /** Brazo delantero controlado por código: ángulo en grados (0 = colgando, 90 = al frente) */
  private armOn = false;
  private armTarget = 0;
  private armNow = 0;
  private armShake: { amp: number; hz: number } | null = null;

  private ball = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, rest: true, juggle: false, hits: 0, pop: 0 };
  private rope = {
    x: new Array<number>(ROPE_N).fill(0), y: new Array<number>(ROPE_N).fill(0),
    px: new Array<number>(ROPE_N).fill(0), py: new Array<number>(ROPE_N).fill(0),
    len: 0, max: 0, active: false, held: false
  };

  private bubbleText = '';
  private bubbleSize = { w: 0, h: 0 };

  // Reloj propio: avanza con cada cuadro (se pausa solo cuando la pestaña no está visible)
  private time = 0;
  private prev = 0;
  private raf = 0;
  private tasks: { left: number; total: number; fn?: (k: number) => void; done: () => void }[] = [];

  private alive = true;
  private last: Act | null = null;
  private startTimer?: ReturnType<typeof setTimeout>;
  private resize?: ResizeObserver;

  ngAfterViewInit() {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const wide = window.matchMedia?.('(min-width: 768px)').matches;
    if (reduced || !wide || typeof ResizeObserver === 'undefined') return;

    // Activar en el siguiente ciclo (evita cambiar el estado durante la verificación de la vista)
    this.startTimer = setTimeout(() => {
      if (!this.alive) return;
      this.enabled = true;
      this.cdr.detectChanges();
      this.zone.runOutsideAngular(() => this.start());
    }, 0);
  }

  ngOnDestroy() {
    this.alive = false;
    clearTimeout(this.startTimer);
    cancelAnimationFrame(this.raf);
    this.resize?.disconnect();
  }

  private start() {
    const scene = this.sceneRef!.nativeElement;
    const find = <T extends Element>(selector: string) => scene.querySelector(selector) as T;
    this.robotEl = find('.robot');
    this.armEl = find('.armjs');
    this.ballEl = find('.ball');
    this.cableEl = find('.cable');
    this.plugEl = find('.plug');
    this.socketEl = find('.socket');
    this.bubbleEl = find('.bubble');
    this.zzzEl = find('.zzz');
    this.notesEl = find('.notes');
    this.vinesEl = find('.vines');
    this.starsEl = find('.stars');
    this.grappleEl = find('.grapple');

    // Empieza colgado de una liana: lo primero que hace es recorrer el borde hasta su cable
    this.hanging = true;
    this.vine = 0;
    this.dir = this.grip = -1;
    this.armOn = true;
    this.armTarget = this.armNow = 180;
    this.measure();
    if (this.vines.length) {
      this.vine = Math.round((this.vines.length - 1) * rand(0.55, 0.75));
      this.s = this.sVine(this.vine);
    }
    this.ball.x = this.W * rand(0.5, 0.75);
    this.ball.y = this.H - INSET - BALL_R * this.S;
    this.applyPose();

    this.resize = new ResizeObserver(() => this.measure());
    this.resize.observe(this.stageRef.nativeElement);
    this.resize.observe(this.frameRef.nativeElement);

    this.raf = requestAnimationFrame(this.tick);
    void this.run();
  }

  // ------------------------------------------------------------------
  // Geometría del recorrido
  // ------------------------------------------------------------------

  private measure() {
    const stage = this.stageRef.nativeElement;
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const scene = this.sceneRef!.nativeElement;

    this.fits = W >= 520 && H >= 440;
    stage.classList.toggle('on', this.fits);
    scene.style.display = this.fits ? '' : 'none';
    if (!this.fits) return;

    const S = clamp(Math.min(W, H) / 560, 0.85, 1.5);
    stage.style.setProperty('--lane', `${Math.round(BH * S + 8)}px`);
    stage.style.setProperty('--s', S.toFixed(3));

    const oldL = this.L;
    this.W = W;
    this.H = H;
    this.S = S;
    this.r = 30 * S;
    this.Lf = W - 2 * INSET - 2 * this.r;
    this.Lw = H - 2 * INSET - 2 * this.r;
    this.arc = (Math.PI * this.r) / 2;
    this.L = 2 * this.Lf + 2 * this.Lw + 4 * this.arc;
    this.cA = this.Lf + this.arc + this.Lw;
    this.cB = this.cA + 2 * this.arc + this.Lf;
    // Si cambió el tamaño, conservar la posición relativa
    this.s = (this.s / oldL) * this.L;

    // Marco del QR (con un pequeño margen de seguridad) y bloque del título
    const a = stage.getBoundingClientRect();
    const f = this.frameRef.nativeElement.getBoundingClientRect();
    const h = this.headRef.nativeElement.getBoundingClientRect();
    this.q = { l: f.left - a.left - 2, t: f.top - a.top - 2, r: f.right - a.left + 2, b: f.bottom - a.top + 2 };
    this.head = h.height > 0
      ? { l: h.left - a.left, t: h.top - a.top, r: h.right - a.left, b: h.bottom - a.top }
      : { l: this.q.l, t: this.q.t, r: this.q.r, b: this.q.t };

    // Lianas tan largas como deje el espacio libre sobre el título (colgado mide 39 de mano a pies)
    this.vineLen = clamp(Math.min(this.head.t, this.q.t) - INSET - 39 * S - 4, 34 * S, 72 * S);
    this.swingMs = 430 * Math.sqrt(this.vineLen / (38 * S));
    this.plant();
    if (this.hanging) {
      if (this.vine >= 0) {
        this.vine = Math.min(this.vine, this.vines.length - 1);
        this.s = this.sVine(this.vine);
      }
    } else if (this.s > this.cA && this.s < this.cB) {
      // El techo no se camina: al tope de la pared más cercana
      this.s = this.s - this.cA < this.cB - this.s ? this.cA : this.cB;
    }
    scene.querySelector('.grapple line')!.setAttribute('stroke-width', (1.6 * S).toFixed(1));

    // Enchufe en la pared izquierda, a la altura de la mano del robot
    this.anchor = { x: 4 * S, y: H - INSET - 26 * S };
    this.socketEl.setAttribute('x', '0');
    this.socketEl.setAttribute('y', (this.anchor.y - 9 * S).toFixed(1));
    this.socketEl.setAttribute('width', (4 * S).toFixed(1));
    this.socketEl.setAttribute('height', (18 * S).toFixed(1));
    this.cableEl.setAttribute('stroke-width', (2.6 * S).toFixed(1));
    this.rope.max = Math.min(this.Lf * 0.5, 380 * S);
    // El cable vuelve a su sitio y la pelota queda dentro
    this.rope.active = this.rope.held = false;
    this.rope.len = 0;
    this.drawRope();
    this.ball.x = clamp(this.ball.x, INSET + BALL_R * S, W - INSET - BALL_R * S);
    this.ball.y = Math.min(this.ball.y, H - INSET - BALL_R * S);
    if (this.ball.rest) this.ball.y = H - INSET - BALL_R * S;
  }

  /** Cuelga las lianas a lo ancho del techo, con una estrellita entre cada par */
  private plant() {
    const S = this.S;
    const len = this.vineLen;
    const reach = len * Math.sin(SWING);
    const from = INSET + reach + 46 * S;
    const to = this.W - INSET - reach - 46 * S;
    const n = Math.max(2, Math.floor((to - from) / (2 * reach + 50 * S)) + 1);
    const key = [n, len, this.W, S].map(v => v.toFixed(1)).join();
    if (key === this.planted) return;
    this.planted = key;

    const total = len + 16 * S;
    const leaf = (at: number, side: number) =>
      `<path transform="translate(0 ${(total * at).toFixed(1)}) scale(${(side * S).toFixed(2)} ${S.toFixed(2)}) rotate(24)"` +
      ` d="M0 0q6-5 11 0q-5 5-11 0z" fill="#5DBB86"/>`;
    const drawing =
      `<path d="M0 0C${(4 * S).toFixed(1)} ${(total * 0.3).toFixed(1)} ${(-4 * S).toFixed(1)} ${(total * 0.65).toFixed(1)} 0 ${total.toFixed(1)}"` +
      ` fill="none" stroke="#3E9E6E" stroke-width="${(2.8 * S).toFixed(1)}" stroke-linecap="round"/>` +
      leaf(0.28, 1) + leaf(0.55, -1) + leaf(0.97, 1) +
      `<circle r="${(3.2 * S).toFixed(1)}" fill="#33406B" stroke="#7C89B8"/>`;

    this.vinesEl.replaceChildren();
    this.starsEl.replaceChildren();
    this.vines = [];
    this.stars = [];
    for (let i = 0; i < n; i++) {
      const el = document.createElementNS(SVG_NS, 'g');
      el.innerHTML = drawing;
      this.vinesEl.appendChild(el);
      this.vines.push({ x: from + ((to - from) * i) / (n - 1), th: 0, w: 0, driven: false, phase: i * 1.9, el });
    }
    // Las estrellitas quedan a la altura por donde pasa al saltar de una liana a otra
    const y = INSET + len * Math.cos(SWING) + 6 * S;
    for (let i = 0; i < n - 1; i++) {
      const el = document.createElementNS(SVG_NS, 'path');
      el.setAttribute('d', STAR);
      el.setAttribute('fill', '#F6B444');
      el.setAttribute('stroke', '#F39C12');
      el.setAttribute('stroke-linejoin', 'round');
      this.starsEl.appendChild(el);
      this.stars.push({
        x: (this.vines[i].x + this.vines[i + 1].x) / 2, y: y + rand(-8, 8) * S,
        on: true, grow: 1, pop: 1, back: 0, phase: i * 2.3, el
      });
    }
  }

  /**
   * Punto del recorrido y su orientación.
   * `psi` es cuánto gira el robot (rad): 0 en el piso, π/2 en la pared derecha, π en el techo...
   */
  private at(s: number) {
    const { W, H, r, Lf, Lw, arc } = this;
    const m = INSET;
    const corner = (cx: number, cy: number, base: number, d: number) => {
      const psi = base + (d / arc) * (Math.PI / 2);
      return { x: cx + r * Math.sin(psi), y: cy + r * Math.cos(psi), psi };
    };
    s = mod(s, this.L);
    if (s < Lf) return { x: m + r + s, y: H - m, psi: 0 };
    if ((s -= Lf) < arc) return corner(W - m - r, H - m - r, 0, s);
    if ((s -= arc) < Lw) return { x: W - m, y: H - m - r - s, psi: Math.PI / 2 };
    if ((s -= Lw) < arc) return corner(W - m - r, m + r, Math.PI / 2, s);
    if ((s -= arc) < Lf) return { x: W - m - r - s, y: m, psi: Math.PI };
    if ((s -= Lf) < arc) return corner(m + r, m + r, Math.PI, s);
    if ((s -= arc) < Lw) return { x: m, y: m + r + s, psi: Math.PI * 1.5 };
    return corner(m + r, H - m - r, Math.PI * 1.5, s - Lw);
  }

  private where(): Zone {
    const { Lf, Lw, arc } = this;
    let s = mod(this.s, this.L);
    if (s <= Lf) return 'floor';
    if ((s -= Lf) < arc) return 'corner';
    if ((s -= arc) <= Lw) return 'right';
    if ((s -= Lw) < arc) return 'corner';
    if ((s -= arc) <= Lf) return 'ceil';
    if ((s -= Lf) < arc) return 'corner';
    if ((s -= arc) <= Lw) return 'left';
    return 'corner';
  }

  /** Posición del recorrido para una x sobre el piso */
  private sFloor(x: number) {
    return clamp(x - INSET - this.r, 0, this.Lf);
  }

  /** Posición del recorrido para una x bajo el techo */
  private sCeil(x: number) {
    return this.Lf + this.Lw + 2 * this.arc + clamp(this.W - INSET - this.r - x, 0, this.Lf);
  }

  /** Posición del recorrido que corresponde a una liana */
  private sVine(i: number) {
    return this.sCeil(this.vines[i].x);
  }

  /** Pies del robot */
  private P(): Pose {
    return this.free ?? this.at(this.s);
  }

  /** Centro del cuerpo */
  private center(p = this.P()): Pt {
    const half = 33 * this.S;
    return { x: p.x - half * Math.sin(p.psi), y: p.y - half * Math.cos(p.psi) };
  }

  /** Pose colgado de una liana (en `x`) inclinada `th` rad; `side` = de qué lado queda la mano */
  private hangPose(x: number, th: number, side = this.grip): Pose {
    const S = this.S;
    const cos = Math.cos(th);
    const sin = Math.sin(th);
    // La mano levantada queda 13 al frente y 39 sobre los pies
    const lx = side * 13;
    const ly = 39;
    return {
      x: x + this.vineLen * sin - S * (lx * cos - ly * sin),
      y: INSET + this.vineLen * cos + S * (lx * sin + ly * cos),
      psi: th
    };
  }

  /** Punto del robot en la escena: `lx` hacia donde crece el recorrido, `ly` hacia la cabeza */
  private local(lx: number, ly: number): Pt {
    const p = this.P();
    const cos = Math.cos(p.psi);
    const sin = Math.sin(p.psi);
    return {
      x: p.x + this.S * (lx * cos - ly * sin),
      y: p.y + this.S * (-lx * sin - ly * cos)
    };
  }

  /** Mano del brazo delantero (donde sujeta el cable) */
  private hand(): Pt {
    const a = (this.armAngle() * Math.PI) / 180;
    // Coordenadas del dibujo (mira a la izquierda), relativas a los pies
    let x = 21 - 13 * Math.sin(a) - 34;
    let y = 40 + 13 * Math.cos(a) - 66;
    if (this.pose.includes('lean')) {
      const t = (12 * Math.PI) / 180;
      [x, y] = [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
    }
    return this.local(-this.dir * x, -y);
  }

  private armAngle() {
    const shake = this.armShake;
    return this.armNow + (shake ? shake.amp * Math.sin(this.time * shake.hz * 2 * Math.PI) : 0);
  }

  /** Ángulo del brazo delantero para apuntar a un punto */
  private aim(target: Pt) {
    const p = this.P();
    const shoulder = this.local(this.dir * 13, 26);
    const vx = target.x - shoulder.x;
    const vy = target.y - shoulder.y;
    const forward = (vx * Math.cos(p.psi) - vy * Math.sin(p.psi)) * this.dir;
    const up = -vx * Math.sin(p.psi) - vy * Math.cos(p.psi);
    return (Math.atan2(forward, -up) * 180) / Math.PI;
  }

  /** El punto taparía el QR o el título si el cuerpo pasara por ahí */
  private blocked(x: number, y: number) {
    const a = 36 * this.S;
    const b = 28 * this.S;
    const q = this.q;
    const h = this.head;
    return (x > q.l - a && x < q.r + a && y > q.t - a && y < q.b + a)
      || (x > h.l - b && x < h.r + b && y > h.t - b && y < h.b + b);
  }

  // ------------------------------------------------------------------
  // Cuadro a cuadro
  // ------------------------------------------------------------------

  private tick = (now: number) => {
    if (!this.alive) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.prev) / 1000);
    this.prev = now;
    if (!this.fits || !(dt > 0)) return;
    this.time += dt;

    this.stepTasks(dt);
    this.stepVines(dt);
    this.stepMove(dt);
    this.armNow += (this.armTarget - this.armNow) * (1 - Math.exp(-12 * dt));
    this.stepBall(dt);
    this.stepRope(dt);
    this.stepStars(dt);
    this.draw();
  };

  /** Las lianas sueltas se mecen solas; la que sujeta el robot lo lleva colgado */
  private stepVines(dt: number) {
    const stiff = (Math.PI / (this.swingMs / 1000)) ** 2;
    const held = this.vines[this.vine];
    for (const v of this.vines) {
      if (v.driven) {
        v.w = 0;
      } else {
        const rest = 0.05 * Math.sin(this.time * 1.4 + v.phase);
        v.w += (-stiff * (v.th - rest) - (v === held ? 1.3 : 2.6) * v.w) * dt;
        v.th += v.w * dt;
      }
      v.el.setAttribute('transform',
        `translate(${v.x.toFixed(1)} ${INSET}) rotate(${((-v.th * 180) / Math.PI).toFixed(1)})`);
    }
    this.grip += (this.dir - this.grip) * (1 - Math.exp(-10 * dt));
    if (this.hanging && held) this.free = this.hangPose(held.x, held.th);
  }

  /** Estrellitas: titilan, se recogen al pasar y vuelven a salir al rato */
  private stepStars(dt: number) {
    const S = this.S;
    const c = this.center();
    for (const st of this.stars) {
      const dist = Math.hypot(c.x - st.x, c.y - st.y);
      let scale = 0;
      let opacity = 0;
      if (st.on) {
        if (dist < 30 * S) {
          st.on = false;
          st.pop = 0;
          st.back = rand(9, 16);
          this.starCount++;
        }
        st.grow = Math.min(1, st.grow + dt * 2.5);
        scale = st.grow * (0.86 + 0.14 * Math.sin(this.time * 3 + st.phase));
        opacity = st.grow;
      } else if (st.pop < 0.35) {
        // Recién recogida: crece y se desvanece
        st.pop += dt;
        scale = 1 + (st.pop / 0.35) * 1.3;
        opacity = Math.max(0, 1 - st.pop / 0.35);
      } else if ((st.back -= dt) <= 0 && dist > 90 * S) {
        st.on = true;
        st.grow = 0;
      }
      st.el.setAttribute('transform', `translate(${st.x.toFixed(1)} ${st.y.toFixed(1)}) scale(${(scale * S).toFixed(3)})`);
      st.el.setAttribute('opacity', opacity.toFixed(2));
    }
  }

  private stepTasks(dt: number) {
    for (let i = this.tasks.length - 1; i >= 0; i--) {
      const task = this.tasks[i];
      task.left -= dt * 1000;
      task.fn?.(clamp(1 - task.left / task.total, 0, 1));
      if (task.left <= 0) {
        this.tasks.splice(i, 1);
        task.done();
      }
    }
  }

  private stepMove(dt: number) {
    const mv = this.move;
    if (!mv) return;
    const sign = Math.sign(mv.left);
    // Trepar cuesta un poco más que bajar
    const zone = this.where();
    const climbing = (zone === 'right' && sign > 0) || (zone === 'left' && sign < 0);
    const descending = (zone === 'right' && sign < 0) || (zone === 'left' && sign > 0);
    const step = mv.speed * (climbing ? 0.8 : descending ? 1.15 : 1) * dt;
    mv.ms -= dt * 1000;
    if (step >= Math.abs(mv.left)) {
      this.s = mod(this.s + mv.left, this.L);
      mv.left = 0;
    } else {
      this.s = mod(this.s + sign * step, this.L);
      mv.left -= sign * step;
    }
    if (mv.left === 0 || mv.ms <= 0) {
      this.move = null;
      mv.done();
    }
  }

  private stepBall(dt: number) {
    const b = this.ball;
    if (b.rest) return;
    const S = this.S;
    const R = BALL_R * S;
    const G = 1700 * S;
    const m = INSET;

    b.vy += G * dt;
    b.y += b.vy * dt;

    if (b.juggle) {
      // Cabecitas: rebota sobre la antena del robot
      const head = this.local(0, 65);
      b.x += (head.x - b.x) * (1 - Math.exp(-12 * dt));
      b.rot += 220 * dt;
      if (b.vy > 0 && b.y >= head.y - R) {
        b.y = head.y - R;
        b.vy = -b.pop;
        b.hits++;
      }
      return;
    }

    b.x += b.vx * dt;
    b.rot += (b.vx / R) * dt * (180 / Math.PI);

    // El marco del QR es sólido: la pelota nunca lo tapa
    const q = this.q;
    if (b.x > q.l - R && b.x < q.r + R && b.y > q.t - R && b.y < q.b + R) {
      const left = b.x - (q.l - R);
      const right = q.r + R - b.x;
      const top = b.y - (q.t - R);
      const bottom = q.b + R - b.y;
      const least = Math.min(left, right, top, bottom);
      if (least === top) {
        // Encima del marco: rebota y rueda hacia el lado más cercano
        b.y = q.t - R;
        b.vy = b.vy > 90 * S ? -b.vy * 0.5 : 0;
        b.vx += (b.x < (q.l + q.r) / 2 ? -1 : 1) * 320 * S * dt;
      } else if (least === bottom) {
        b.y = q.b + R;
        b.vy = Math.abs(b.vy) * 0.5;
      } else if (least === left) {
        b.x = q.l - R;
        b.vx = -Math.abs(b.vx) * 0.6;
      } else {
        b.x = q.r + R;
        b.vx = Math.abs(b.vx) * 0.6;
      }
    }

    if (b.x < m + R) { b.x = m + R; b.vx = Math.abs(b.vx) * 0.7; }
    if (b.x > this.W - m - R) { b.x = this.W - m - R; b.vx = -Math.abs(b.vx) * 0.7; }
    if (b.y < m + R) { b.y = m + R; b.vy = Math.abs(b.vy) * 0.6; }

    const floor = this.H - m - R;
    if (b.y >= floor) {
      b.y = floor;
      if (b.vy > 90 * S) {
        b.vy = -b.vy * 0.55;
      } else {
        b.vy = 0;
        b.vx *= Math.exp(-1.8 * dt);
        if (Math.abs(b.vx) < 8 * S) {
          b.vx = 0;
          b.rest = true;
        }
      }
    }
  }

  private stepRope(dt: number) {
    const R = this.rope;
    if (!R.active) return;
    const S = this.S;
    const a = this.anchor;
    const last = ROPE_N - 1;
    let end: Pt | null = null;

    if (R.held) {
      // Sale del enchufe a medida que el robot se aleja, con algo de holgura
      end = this.hand();
      const need = Math.hypot(end.x - a.x, end.y - a.y);
      const want = Math.max(need, Math.min(R.max, need * 1.12 + 10 * S));
      const step = 600 * S * dt;
      R.len = Math.max(need, R.len + clamp(want - R.len, -step, step));
    } else {
      // Suelto: el enchufe lo recoge
      R.len -= 900 * S * dt;
      if (R.len <= 1) {
        R.active = false;
        R.len = 0;
        this.drawRope();
        return;
      }
    }

    const seg = R.len / last;
    const gravity = 1500 * S * dt * dt;
    for (let i = 1; i <= last; i++) {
      const vx = (R.x[i] - R.px[i]) * 0.985;
      const vy = (R.y[i] - R.py[i]) * 0.985;
      R.px[i] = R.x[i];
      R.py[i] = R.y[i];
      R.x[i] += vx;
      R.y[i] += vy + gravity;
    }

    const floor = this.H - INSET - 2 * S;
    const q = this.q;
    for (let k = 0; k < 40; k++) {
      R.x[0] = a.x;
      R.y[0] = a.y;
      if (end) {
        R.x[last] = end.x;
        R.y[last] = end.y;
      }
      for (let i = 0; i < last; i++) {
        const dx = R.x[i + 1] - R.x[i];
        const dy = R.y[i + 1] - R.y[i];
        const d = Math.hypot(dx, dy) || 0.001;
        const fix = ((d - seg) / d) * 0.5;
        R.x[i] += dx * fix;
        R.y[i] += dy * fix;
        R.x[i + 1] -= dx * fix;
        R.y[i + 1] -= dy * fix;
      }
      for (let i = 1; i <= last; i++) {
        if (R.y[i] > floor) R.y[i] = floor;
        if (R.x[i] < a.x) R.x[i] = a.x;
        if (R.x[i] > this.W - INSET) R.x[i] = this.W - INSET;
        // Nunca sobre el QR: pasa por debajo
        if (R.x[i] > q.l && R.x[i] < q.r && R.y[i] > q.t && R.y[i] < q.b + 2) R.y[i] = q.b + 2;
      }
    }
    R.x[0] = a.x;
    R.y[0] = a.y;
    if (end) {
      R.x[last] = end.x;
      R.y[last] = end.y;
    }
    this.drawRope();
  }

  private draw() {
    const S = this.S;
    const p = this.P();
    this.robotEl.style.transform =
      `translate(${(p.x - BW / 2).toFixed(1)}px,${(p.y - BH).toFixed(1)}px) rotate(${(-p.psi * 180 / Math.PI).toFixed(1)}deg) scale(${S.toFixed(3)})`;
    this.armEl.style.transform = `rotate(${this.armAngle().toFixed(1)}deg)`;

    const b = this.ball;
    this.ballEl.style.transform =
      `translate(${(b.x - BALL_R).toFixed(1)}px,${(b.y - BALL_R).toFixed(1)}px) rotate(${b.rot.toFixed(0)}deg) scale(${S.toFixed(3)})`;

    // Gancho: del robot hasta la punta (colgado lo dispara desde el pecho: la mano sujeta la liana)
    const z = this.zip;
    if (!!z !== this.zipShown) {
      this.zipShown = !!z;
      this.grappleEl.setAttribute('display', z ? 'inline' : 'none');
    }
    if (z) {
      const from = this.hanging ? this.local(0, 21) : this.hand();
      const x = from.x + (z.x - from.x) * z.k;
      const y = from.y + (z.y - from.y) * z.k;
      const line = this.grappleEl.firstElementChild!;
      line.setAttribute('x1', from.x.toFixed(1));
      line.setAttribute('y1', from.y.toFixed(1));
      line.setAttribute('x2', x.toFixed(1));
      line.setAttribute('y2', y.toFixed(1));
      const angle = (Math.atan2(z.y - from.y, z.x - from.x) * 180) / Math.PI;
      this.grappleEl.lastElementChild!.setAttribute('transform',
        `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)}) scale(${S.toFixed(3)})`);
    }

    if (this.bubbleText) this.placeBubble();
  }

  private drawRope() {
    const R = this.rope;
    const S = this.S;
    const a = this.anchor;
    if (!R.active) {
      // Recogido: solo asoma la clavija en el enchufe
      this.cableEl.setAttribute('d', '');
      this.plugEl.setAttribute('transform', `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)}) scale(${S.toFixed(3)})`);
      return;
    }
    const last = ROPE_N - 1;
    let d = `M${R.x[0].toFixed(1)} ${R.y[0].toFixed(1)}`;
    for (let i = 1; i < last; i++) {
      const mx = (R.x[i] + R.x[i + 1]) / 2;
      const my = (R.y[i] + R.y[i + 1]) / 2;
      d += `Q${R.x[i].toFixed(1)} ${R.y[i].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
    }
    d += `L${R.x[last].toFixed(1)} ${R.y[last].toFixed(1)}`;
    this.cableEl.setAttribute('d', d);

    // La clavija sigue la dirección de la punta; la mano la toma por el centro
    let ux = R.x[last] - R.x[last - 1];
    let uy = R.y[last] - R.y[last - 1];
    const u = Math.hypot(ux, uy);
    if (u < 0.5 || R.len < 14 * S) { ux = 1; uy = 0; } else { ux /= u; uy /= u; }
    const x = R.x[last] - ux * 4.5 * S;
    const y = R.y[last] - uy * 4.5 * S;
    const angle = (Math.atan2(uy, ux) * 180) / Math.PI;
    this.plugEl.setAttribute('transform',
      `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)}) scale(${S.toFixed(3)})`);
  }

  /** Coloca el globo al lado de la cabeza, dentro de la sección y sin tapar el QR */
  private placeBubble() {
    const { w, h } = this.bubbleSize;
    const p = this.P();
    const head = this.local(0, 44);
    const tx = Math.cos(p.psi);
    const ty = -Math.sin(p.psi);
    const reach = 38 * this.S + 6 + Math.abs(tx) * w / 2 + Math.abs(ty) * h / 2;
    let best = { x: 0, y: 0, cover: Infinity };
    // Primero del lado hacia donde mira; si ahí tapa el QR o el título, o se sale, del otro
    for (const side of [this.dir, -this.dir]) {
      const cx = head.x + tx * side * reach;
      const cy = head.y + ty * side * reach;
      const x = clamp(cx - w / 2, 4, this.W - w - 4);
      const y = clamp(cy - h / 2, 4, this.H - h - 4);
      let cover = Math.abs(x + w / 2 - cx) + Math.abs(y + h / 2 - cy);
      for (const box of [this.q, this.head]) {
        const overlapX = Math.min(x + w, box.r) - Math.max(x, box.l);
        const overlapY = Math.min(y + h, box.b) - Math.max(y, box.t);
        cover += Math.max(0, overlapX) * Math.max(0, overlapY);
      }
      if (cover < best.cover) best = { x, y, cover };
    }
    this.bubbleEl.style.transform = `translate(${best.x.toFixed(1)}px,${best.y.toFixed(1)}px)`;
  }

  // ------------------------------------------------------------------
  // Utilidades de las rutinas
  // ------------------------------------------------------------------

  /** Espera según el reloj de la animación; si el componente se destruye, nunca se resuelve */
  private wait(ms: number) {
    return new Promise<void>(done => this.tasks.push({ left: ms, total: ms, done }));
  }

  /** Llama a `fn` cada cuadro con el avance de 0 a 1 */
  private tween(ms: number, fn: (k: number) => void) {
    return new Promise<void>(done => this.tasks.push({ left: ms, total: ms, fn, done }));
  }

  /** Espera hasta que se cumpla la condición (o pase el tiempo máximo) */
  private async until(condition: () => boolean, maxMs: number) {
    const limit = this.time + maxMs / 1000;
    while (!condition() && this.time < limit) await this.wait(60);
  }

  private applyPose() {
    // Colgado solo valen las poses que no mueven la mano que sujeta la liana
    const pose = this.hanging ? ['dangle', ...this.pose.filter(p => HANG_OK.includes(p))] : this.pose;
    const classes = ['robot', `eyes-${this.eyes}`, ...pose];
    if (this.dir === 1) classes.push('right');
    if (this.armOn) classes.push('hold');
    this.robotEl.className = classes.join(' ');
  }

  private setPose(...names: string[]) {
    this.pose = names;
    this.applyPose();
  }

  private setEyes(eyes: Eyes) {
    this.eyes = eyes;
    this.applyPose();
  }

  private face(dir: number) {
    this.dir = dir > 0 ? 1 : -1;
    this.applyPose();
  }

  /** Mueve el brazo delantero a un ángulo; `null` lo deja colgando (en las lianas siempre va arriba) */
  private armTo(angle: number | null) {
    if (this.hanging) angle = 180;
    this.armOn = angle !== null;
    this.armTarget = angle ?? 0;
    if (angle === null) this.armShake = null;
    this.applyPose();
  }

  private glow(on: boolean) {
    this.frameRef.nativeElement.classList.toggle('linked', on);
  }

  private async say(text: string, ms: number) {
    const el = this.bubbleEl;
    this.bubbleText = text;
    el.firstElementChild!.textContent = text;
    el.classList.remove('on');
    void el.offsetWidth; // reinicia la animación de entrada
    el.classList.add('on');
    this.bubbleSize = { w: el.offsetWidth, h: el.offsetHeight };
    this.placeBubble();
    await this.wait(ms);
    if (this.bubbleText === text) {
      this.bubbleText = '';
      el.classList.remove('on');
    }
  }

  /** Zzz o notas musicales que salen de la cabeza, alejándose del borde */
  private float(el: HTMLElement, on: boolean) {
    if (on) {
      const p = this.P();
      const from = this.local(10, 58);
      const drift = 24 * this.S;
      el.style.transform = `translate(${from.x.toFixed(1)}px,${from.y.toFixed(1)}px)`;
      el.style.setProperty('--dx', `${(-Math.sin(p.psi) * drift + Math.cos(p.psi) * 10).toFixed(1)}px`);
      el.style.setProperty('--dy', `${(-Math.cos(p.psi) * drift - Math.sin(p.psi) * 10).toFixed(1)}px`);
    }
    el.classList.toggle('on', on);
  }

  /**
   * Avanza `d` px por el recorrido (negativo = en sentido contrario).
   * Piso y paredes los camina; el techo lo cruza colgado de liana en liana.
   */
  private async walk(d: number, o: WalkOpts = {}) {
    let left = Math.abs(d);
    if (left < 2) return;
    const sign = d > 0 ? 1 : -1;
    const quick = clamp((o.speed ?? WALK) / WALK, 0.8, 1.6);

    while (left > 1) {
      if (this.hanging) {
        left = await this.swingAlong(sign, left, quick);
        continue;
      }
      // Camina hasta donde llegue o hasta el tope de la pared, donde empiezan las lianas
      let edge = sign > 0 ? mod(this.cA - this.s, this.L) : mod(this.s - this.cB, this.L);
      if (edge > this.L - 2) edge = 0;
      const step = Math.min(left, edge);
      if (step > 0.5) {
        if (!o.keepDir) this.dir = sign;
        this.setPose(...(o.pose ?? ['walk']));
        await new Promise<void>(done => {
          this.move = { left: sign * step, speed: (o.speed ?? WALK) * this.S, ms: o.ms ?? Infinity, done };
        });
        this.setPose();
        if (o.ms !== undefined) return;
      }
      left -= step;
      if (left > 1) {
        const top = sign > 0 ? this.cA : this.cB;
        await this.mount(sign > 0 ? this.vines.length - 1 : 0, -sign as 1 | -1);
        left -= Math.abs(this.s - top);
      }
    }
    // Si se quedó colgado, la liana se mece sola hasta calmarse
    const held = this.vines[this.vine];
    if (held) held.driven = false;
  }

  /**
   * Cruza el techo de liana en liana (`sign` = sentido del recorrido).
   * @returns lo que falta por caminar al bajar a la pared; 0 si se queda colgado
   */
  private async swingAlong(sign: 1 | -1, left: number, quick: number): Promise<number> {
    const here = this.vines[this.vine];
    if (!here) return 0;
    const g = -sign as 1 | -1; // en el techo el recorrido crece hacia la izquierda
    const n = this.vines.length;
    const exit = Math.abs((sign > 0 ? this.cB : this.cA) - this.s);
    let goal = g > 0 ? n : -1; // más allá de la última: baja a la pared
    if (left < exit - 1) {
      const gap = (this.vines[n - 1].x - this.vines[0].x) / (n - 1);
      goal = clamp(Math.round((here.x + g * left - this.vines[0].x) / gap), 0, n - 1);
    }
    if (goal === this.vine) return 0;

    this.dir = g;
    this.setPose();
    if (Math.abs(here.th + g * SWING) > 0.3) {
      // Desde quieto toma impulso hacia atrás
      here.driven = true;
      const a = here.th;
      const b = -g * SWING * 0.8;
      await this.tween((300 + (260 * Math.abs(b - a)) / SWING) / quick, k => { here.th = a + (b - a) * k * k * (3 - 2 * k); });
    }
    for (;;) {
      await this.swing(g, quick);
      const next = this.vine + g;
      if (next < 0 || next >= this.vines.length) {
        await this.dismount(g);
        return Math.max(0, left - exit);
      }
      await this.leap(next, g, quick);
      if (next === goal) return 0;
    }
  }

  /** Se columpia en su liana hasta el punto de soltarse (pasa rápido por abajo y no llega a frenar) */
  private async swing(g: 1 | -1, quick: number) {
    const v = this.vines[this.vine];
    if (!v) return;
    v.driven = true;
    const a = v.th;
    const b = g * SWING;
    const ms = (this.swingMs * (0.4 + (0.6 * Math.abs(b - a)) / (2 * SWING))) / quick;
    await this.tween(ms, k => { v.th = a + (b - a) * (Math.sin((k - 0.5) * 2.0944) / 1.7321 + 0.5); });
  }

  /** Suelta su liana y vuela hasta la siguiente, que se inclina a recibirlo */
  private async leap(next: number, g: 1 | -1, quick: number) {
    const S = this.S;
    const a = this.vines[this.vine];
    const b = this.vines[next];
    const to = this.hangPose(b.x, -g * SWING, g);
    this.vine = -1;
    if (a) {
      a.driven = false;
      a.w = g * 1.5;
    }
    b.driven = true;
    const from = b.th;
    const ms = clamp((Math.abs(to.x - this.P().x) / (175 * S)) * 1000, 200, 520) / quick;
    const lift = clamp(this.vineLen * Math.cos(SWING) - 27 * S, 0, 14 * S);
    await Promise.all([
      this.fly(to, ms, { lift }),
      this.tween(ms, k => { b.th = from + (-g * SWING - from) * k * k * (3 - 2 * k); })
    ]);
    this.vine = Math.min(next, this.vines.length - 1);
    this.s = this.sVine(this.vine);
  }

  /** Del tope de la pared salta a la primera liana */
  private async mount(i: number, g: 1 | -1) {
    const v = this.vines[i];
    this.free = { ...this.at(this.s) };
    this.hanging = true;
    this.dir = this.grip = g;
    this.armTo(180);
    v.driven = true;
    const from = v.th;
    const th = -g * SWING;
    await Promise.all([
      this.fly(this.hangPose(v.x, th, g), 340, { lift: 5 * this.S }),
      this.tween(340, k => { v.th = from + (th - from) * k; })
    ]);
    this.vine = Math.min(i, this.vines.length - 1);
    this.s = this.sVine(this.vine);
  }

  /** De la última liana salta al tope de la pared */
  private async dismount(g: 1 | -1) {
    const v = this.vines[this.vine];
    const top = g > 0 ? this.cA : this.cB;
    this.vine = -1;
    if (v) {
      v.driven = false;
      v.w = g * 1.5;
    }
    await this.fly(this.at(top), 320, { lift: 4 * this.S });
    this.land(top);
    this.dir = -g as 1 | -1;
    this.applyPose();
  }

  /** Vuelve al recorrido en la posición `s` */
  private land(s: number) {
    this.free = null;
    this.hanging = false;
    this.vine = -1;
    this.s = mod(s, this.L);
    this.armTo(null);
  }

  /** Vuela hasta una pose llevando el centro del cuerpo en línea recta mientras gira */
  private fly(to: Pose, ms: number, o: { lift?: number; ease?: (k: number) => number; each?: (k: number) => void } = {}) {
    const from = this.P();
    const half = 33 * this.S;
    const a = this.center(from);
    const b = this.center(to);
    const turn = mod(to.psi - from.psi + Math.PI, 2 * Math.PI) - Math.PI;
    return this.tween(ms, k => {
      const e = o.ease ? o.ease(k) : k;
      const psi = from.psi + turn * e;
      this.free = {
        psi,
        x: a.x + (b.x - a.x) * e + half * Math.sin(psi),
        y: a.y + (b.y - a.y) * e - Math.sin(Math.PI * k) * (o.lift ?? 0) + half * Math.cos(psi)
      };
      o.each?.(k);
    });
  }

  /** Camina hasta un punto del recorrido por el lado más corto */
  private goTo(target: number, o: WalkOpts = {}) {
    const d = mod(target - this.s + this.L / 2, this.L) - this.L / 2;
    return this.walk(d, o);
  }

  private async lookAround() {
    this.setPose('look-a');
    await this.wait(rand(350, 600));
    this.setPose('look-b');
    await this.wait(rand(350, 600));
    this.setPose();
  }

  private grabCable() {
    const R = this.rope;
    const a = this.anchor;
    const h = this.hand();
    for (let i = 0; i < ROPE_N; i++) {
      const k = i / (ROPE_N - 1);
      R.x[i] = R.px[i] = a.x + (h.x - a.x) * k;
      R.y[i] = R.py[i] = a.y + (h.y - a.y) * k;
    }
    R.len = Math.hypot(h.x - a.x, h.y - a.y);
    R.active = R.held = true;
  }

  /** Tramos del piso (o techo) a los lados del QR donde el robot cabe sin acercarse al código */
  private sideSpots(clear: number): [number, number][] {
    const lo = Math.max(INSET + this.r, clear);
    const hi = Math.min(this.W - INSET - this.r, this.W - clear);
    const spots: [number, number][] = [[lo, this.q.l - clear], [this.q.r + clear, hi]];
    return spots.filter(([from, to]) => to - from > 4);
  }

  // ------------------------------------------------------------------
  // Rutina principal
  // ------------------------------------------------------------------

  private async run() {
    await this.wait(600);
    await this.lookAround();

    // Para empezar: baja por el borde hasta su cable, luego encuentra la pelota
    const opening: Act[] = ['cable', 'ball'];
    let energy = Math.round(rand(5, 7));

    while (this.alive) {
      const next = opening.shift() ?? this.choose();
      this.last = next;
      await this.acts[next]();
      this.reset();
      await this.wait(rand(400, 1300));

      // Cada cierto tiempo se cansa y se duerme
      if (--energy <= 0) {
        await this.nap();
        this.reset();
        energy = Math.round(rand(4, 7));
        await this.wait(rand(300, 800));
      }
    }
  }

  private reset() {
    this.setPose();
    this.setEyes('normal');
    this.armTo(null);
    this.glow(false);
    this.float(this.zzzEl, false);
    this.float(this.notesEl, false);
    this.rope.held = false;
    this.ball.juggle = false;
    this.zip = null;
  }

  private choose(): Act {
    const options = (Object.keys(WEIGHTS) as Act[]).filter(a => a !== this.last);
    let roll = Math.random() * options.reduce((sum, a) => sum + WEIGHTS[a], 0);
    for (const a of options) {
      roll -= WEIGHTS[a];
      if (roll <= 0) return a;
    }
    return options[0];
  }

  /**
   * Va hasta la pelota y se para a su lado, mirándola.
   * @returns hacia qué lado quedó la pelota (+1 derecha, -1 izquierda) o null si no la alcanzó
   */
  private async besideBall(o: WalkOpts = {}): Promise<1 | -1 | null> {
    const b = this.ball;
    await this.until(() => b.rest, 5000);
    if (!b.rest) return null;
    const gap = 22 * this.S;
    const from = INSET + this.r;
    const to = this.W - INSET - this.r;
    // Del lado por donde viene; si no cabe (pelota en un rincón), del otro
    const coming = this.where() === 'floor' ? this.P().x : mod(this.s, this.L) < this.L / 2 ? this.W : 0;
    let side = coming < b.x ? -1 : 1;
    if (b.x + side * gap < from || b.x + side * gap > to) side = -side;
    await this.goTo(this.sFloor(b.x + side * gap), o);
    this.face(-side);
    return side < 0 ? 1 : -1;
  }

  private async kick(toBall: 1 | -1) {
    const b = this.ball;
    const S = this.S;
    this.setPose('kick');
    await this.wait(170);
    b.vx = toBall * rand(260, 520) * S;
    b.vy = -rand(220, 560) * S;
    b.rest = false;
    this.setPose();

    if (Math.random() < 0.4) {
      this.setPose('cheer');
      this.setEyes('happy');
      await this.say(pickOne(['¡gol!', '¡wiii!', '¡toma!']), 1000);
      return;
    }
    // La persigue corriendo mientras rebota
    const run: WalkOpts = { speed: RUN, pose: ['walk', 'run'] };
    await this.wait(350);
    const limit = this.time + 6;
    while (!b.rest && this.time < limit) {
      const side = this.P().x < b.x ? -1 : 1;
      await this.goTo(this.sFloor(b.x + side * 22 * S), { ...run, ms: 250 });
      await this.wait(40);
    }
    await this.besideBall(run);
    this.setEyes('happy');
    await this.wait(500);
  }

  /** Cabecitas con la pelota */
  private async juggle(toBall: 1 | -1) {
    const b = this.ball;
    const S = this.S;
    const R = BALL_R * S;
    const G = 1700 * S;
    const p = this.P();
    // Espacio libre sobre la cabeza (bajo el QR casi no hay)
    const roof = p.x > this.q.l - R && p.x < this.q.r + R ? this.q.b : INSET;
    const room = p.y - 65 * S - roof - 2 * R - 4;
    if (room < 14 * S) return this.kick(toBall);

    const height = Math.min(room, rand(24, 42) * S);
    this.setPose('kick');
    await this.wait(150);
    b.pop = Math.sqrt(2 * G * height);
    b.vy = -Math.sqrt(2 * G * (65 * S + height));
    b.vx = 0;
    b.hits = 0;
    b.juggle = true;
    b.rest = false;
    this.setPose('juggle');
    this.setEyes('happy');
    void this.say('¡mira!', 900);

    const hits = 4 + Math.floor(Math.random() * 4);
    await this.until(() => b.hits >= hits, 9000);
    b.juggle = false;
    b.vx = pickOne([-1, 1]) * rand(120, 260) * S;
    b.vy = -300 * S;
    this.setPose();
    this.setEyes('surprised');
    await this.say('ups', 800);
  }

  /** Se le escapa la liana: cae pataleando hasta el piso y rebota */
  private async drop() {
    const S = this.S;
    const from = { ...this.P() };
    const floor = this.H - INSET;
    const v = this.vines[this.vine];
    if (v) v.w = pickOne([-1, 1]) * 2.5;
    this.land(this.sFloor(from.x));
    this.free = from;
    this.setPose('cheer');
    const fallMs = Math.sqrt((2 * (floor - from.y)) / (1500 * S)) * 1000;
    await this.tween(fallMs, k => {
      this.free = { x: from.x, y: from.y + (floor - from.y) * k * k, psi: from.psi * (1 - k) };
    });
    this.setEyes('dizzy');
    await this.tween(300, k => { this.free = { x: from.x, y: floor - Math.sin(Math.PI * k) * 12 * S, psi: 0 }; });
    this.free = null;
  }

  /**
   * Lanza un gancho a otro lado del borde (o a una liana) y cruza volando por el cable.
   * @returns false si desde donde está no hay a dónde lanzarlo sin pasar sobre el QR
   */
  private async grapple(): Promise<boolean> {
    const S = this.S;
    const c = this.center();
    const onFloor = !this.hanging && this.where() === 'floor';
    const spots: { pose: Pose; anchor: Pt; s: number; vine: number; side: 1 | -1; dist: number }[] = [];
    const add = (pose: Pose, anchor: Pt, s: number, vine: number, side: 1 | -1) => {
      const to = this.center(pose);
      const dist = Math.hypot(to.x - c.x, to.y - c.y);
      if (dist < 200 * S) return;
      for (let k = 0; k <= 1; k += 0.04) {
        if (this.blocked(c.x + (to.x - c.x) * k, c.y + (to.y - c.y) * k)) return;
      }
      spots.push({ pose, anchor, s, vine, side, dist });
    };
    // Puntos del piso y las paredes (del piso no se lanza al mismo piso)
    for (let s = onFloor ? this.Lf : 0; s < this.L; s += 30 * S) {
      if (s > this.cA - 20 * S && s < this.cB + 20 * S) continue;
      const pose = this.at(s);
      add(pose, pose, s, -1, 1);
    }
    // Y las lianas: llega y queda colgado
    this.vines.forEach((v, i) => {
      const side = v.x > c.x ? 1 : -1;
      if (i !== this.vine) add(this.hangPose(v.x, 0, side), { x: v.x, y: INSET }, 0, i, side);
    });
    if (!spots.length) return false;

    // Cuanto más lejos, más le gusta
    let roll = Math.random() * spots.reduce((sum, t) => sum + t.dist * t.dist, 0);
    const t = spots.find(o => (roll -= o.dist * o.dist) <= 0) ?? spots[0];

    // Apunta...
    const p = this.P();
    this.face((t.anchor.x - c.x) * Math.cos(p.psi) - (t.anchor.y - c.y) * Math.sin(p.psi));
    this.armTo(this.aim(t.anchor));
    if (Math.random() < 0.5) void this.say('¡allá voy!', 900);
    await this.wait(420);

    // ...dispara el gancho...
    this.zip = { x: t.anchor.x, y: t.anchor.y, k: 0 };
    const out = this.zip;
    await this.tween(clamp(t.dist / (1.7 * S), 120, 380), k => { out.k = k; });
    this.setEyes('happy');
    await this.wait(240);

    // ...y el cable lo jala volando
    const v = this.vines[this.vine];
    if (v) v.w = -this.dir * 2;
    this.free = { ...this.P() };
    this.hanging = false;
    this.vine = -1;
    this.setPose('dangle');
    await this.fly(t.pose, clamp(t.dist / (0.95 * S), 260, 950), {
      ease: k => Math.pow(k, 1.7),
      each: k => { if (k < 0.8) this.armNow = this.armTarget = this.aim(t.anchor); }
    });
    this.zip = null;

    const target = this.vines[t.vine];
    if (target) {
      // Se agarra de la liana, que se mece con el envión
      this.hanging = true;
      this.vine = t.vine;
      this.dir = this.grip = t.side;
      this.s = this.sVine(t.vine);
      this.armTo(180);
      target.w = t.side * 2.2;
    } else {
      this.land(t.s);
    }
    this.setPose();
    return true;
  }

  /** Se cansa, busca dónde echarse y duerme un rato */
  private async nap() {
    this.setPose('tired');
    this.setEyes('sleepy');
    await this.say('qué sueño…', 1300);

    // Si el piso le queda cerca se echa ahí (a un lado del QR si hay sitio);
    // si está lejos, o a veces porque sí, se duerme donde está: en la pared o colgado de su liana
    const spots = this.sideSpots(44 * this.S);
    const [from, to] = spots.length ? pickOne(spots) : [INSET + this.r, this.W - INSET - this.r];
    const bed = this.sFloor(rand(from, to));
    const far = Math.abs(mod(bed - this.s + this.L / 2, this.L) - this.L / 2) > this.L * 0.22;
    if (!far && Math.random() < 0.85) {
      await this.goTo(bed, { speed: 60, pose: ['walk', 'tired'] });
    }
    this.setPose('sit', 'sleep');
    this.float(this.zzzEl, true);
    await this.wait(rand(4200, 6500));

    // Despierta sin decir nada: se estira y mira alrededor
    this.float(this.zzzEl, false);
    this.setEyes('normal');
    this.setPose('cheer');
    await this.wait(700);
    await this.lookAround();
  }

  private acts: Record<Act, () => Promise<void>> = {
    /** Pasea por el borde: sube, baja, cruza el techo por las lianas */
    stroll: async () => {
      await this.walk(pickOne([1, -1]) * rand(0.15, 0.42) * this.L);
      if (Math.random() < 0.6) await this.lookAround();
    },

    /** Vuelta completa corriendo */
    lap: async () => {
      const sign = pickOne([1, -1]);
      const run: WalkOpts = { speed: RUN, pose: ['walk', 'run'] };
      this.setEyes('happy');
      await this.say('¡a correr!', 800);
      await this.walk(sign * this.L * 0.5, run);
      if (Math.random() < 0.5) {
        this.setPose('wave');
        await this.say('¡hola!', 1000);
      }
      await this.walk(sign * this.L * 0.5, run);
      this.setPose('tired');
      this.setEyes('normal');
      await this.say('uf…', 1000);
    },

    /** Saca el cable de su enchufe y juega con él */
    cable: async () => {
      const R = this.rope;
      const S = this.S;
      // Junto al enchufe, de cara a la pared
      await this.goTo(this.sFloor(34.5 * S));
      this.face(-1);
      this.armTo(90);
      await this.wait(450);
      this.grabCable();
      this.setEyes('happy');
      await this.wait(500);

      // Lo saca caminando y se voltea a mirarlo
      this.armTo(-60);
      await this.walk(R.max * rand(0.45, 0.65));
      this.face(-1);
      this.armTo(85);
      await this.wait(450);

      const games = ['whip', 'charge', 'tug'].sort(() => Math.random() - 0.5).slice(0, Math.random() < 0.5 ? 1 : 2);
      // El tirón termina soltando el cable: siempre al final
      games.sort((a, b) => Number(a === 'tug') - Number(b === 'tug'));
      for (const game of games) {
        if (game === 'whip') {
          // Lo sacude: las ondas viajan por el cable
          this.armShake = { amp: 50, hz: 2.4 };
          this.setEyes('happy');
          await this.say('¡wiii!', 1000);
          await this.wait(1600);
          this.armShake = null;
          await this.wait(350);
        } else if (game === 'charge') {
          // Se lo enchufa en la cabeza: se conecta con el QR y lo ilumina
          this.armTo(172);
          await this.wait(500);
          this.setPose('glow', 'sparking');
          this.setEyes('happy');
          this.glow(true);
          await this.say(PLAY_HERE, 1800);
          this.setPose('glow', 'hop');
          await this.wait(900);
          this.glow(false);
          this.setPose();
          this.armTo(85);
          await this.wait(350);
        } else {
          // Tira de espaldas hasta tensarlo; se le escapa y cae sentado
          const h = this.hand();
          const slack = R.max - Math.hypot(h.x - this.anchor.x, h.y - this.anchor.y);
          this.setEyes('normal');
          await this.walk(Math.max(0, slack), { speed: 45, pose: ['walk', 'lean'], keepDir: true });
          this.setPose('lean', 'strain');
          void this.say('¡uff!', 1100);
          await this.wait(1300);
          R.held = false;
          this.armTo(null);
          this.setEyes('surprised');
          await this.walk(16 * S, { speed: 170, pose: ['sit'], keepDir: true });
          this.setPose('sit');
          await this.say('¡ay!', 1000);
          return;
        }
      }
      // Lo suelta y el enchufe lo recoge
      R.held = false;
      this.armTo(null);
      this.setPose('wave');
      await this.say('¡adiós, cable!', 1100);
    },

    /** Encuentra la pelota: la patea, la persigue o hace cabecitas */
    ball: async () => {
      let toBall = await this.besideBall();
      if (!toBall) return;
      if (Math.random() < 0.5) {
        this.setEyes('happy');
        await this.say('¡una pelota!', 900);
      }
      const rounds = Math.random() < 0.6 ? 2 : 1;
      for (let i = 0; i < rounds && toBall; i++) {
        if (Math.random() < 0.45) await this.juggle(toBall);
        else await this.kick(toBall);
        this.setPose();
        this.setEyes('normal');
        if (i < rounds - 1) toBall = await this.besideBall();
      }
    },

    /** Cruza todo el techo de liana en liana juntando estrellitas */
    vines: async () => {
      const S = this.S;
      let sign: 1 | -1;
      if (this.hanging) {
        // Ya está colgado: va hacia la pared que le queda más lejos
        sign = this.cB - this.s > this.s - this.cA ? 1 : -1;
      } else {
        // Sube por la pared más cercana
        const viaRight = mod(this.cA - this.s, this.L);
        const viaLeft = mod(this.s - this.cB, this.L);
        sign = viaRight <= viaLeft ? 1 : -1;
        const d = Math.min(viaRight, viaLeft);
        await this.walk(sign * d, d > 420 * S ? { speed: RUN, pose: ['walk', 'run'] } : {});
      }
      this.starCount = 0;
      this.setEyes('happy');
      void this.say('¡aaa-ah-aaah!', 1500);
      const across = sign > 0 ? mod(this.cB - this.s, this.L) : mod(this.s - this.cA, this.L);
      await this.walk(sign * (across + 30 * S));
      const n = this.starCount;
      if (n > 0) {
        this.setPose('cheer');
        await this.say(n === 1 ? '¡1 estrellita!' : `¡${n} estrellitas!`, 1500);
      }
    },

    /** Lanza el gancho y cruza volando; a veces encadena un segundo vuelo */
    zip: async () => {
      const flights = Math.random() < 0.45 ? 2 : 1;
      for (let i = 0; i < flights; i++) {
        if (!(await this.grapple())) {
          if (i === 0) await this.acts.stroll();
          return;
        }
        await this.wait(rand(350, 700));
      }
    },

    /** Saluda al público invitando a escanear; a veces ilumina el QR */
    greet: async () => {
      if (Math.random() < 0.5) await this.walk(pickOne([1, -1]) * rand(60, 220) * this.S);
      this.setPose('wave');
      this.setEyes('happy');
      if (Math.random() < 0.45) {
        this.glow(true);
        await this.say(PLAY_HERE, 2000);
        this.glow(false);
      } else {
        await this.say(pickOne(SCAN_LINES), 2000);
      }
    },

    /** Baila con notas musicales (colgado de una liana, se columpia al ritmo) */
    dance: async () => {
      this.setEyes('happy');
      this.float(this.notesEl, true);
      const v = this.vines[this.vine];
      if (this.hanging && v) {
        v.driven = true;
        await this.tween(3300, k => { v.th = 0.5 * Math.sin(k * 6 * Math.PI) * Math.sin(Math.PI * k); });
        v.driven = false;
      } else {
        this.setPose('dance');
        for (let i = 0; i < 6; i++) {
          await this.wait(550);
          this.face(-this.dir);
        }
      }
      this.float(this.notesEl, false);
    },

    /** Trepa, pierde el agarre y se viene abajo */
    slip: async () => {
      const S = this.S;
      const { Lf, Lw, arc } = this;
      // Lianas a los lados del QR: de ahí puede caer sin taparlo
      const spots = this.sideSpots(54 * S);
      const clear = this.vines.map((_, i) => i)
        .filter(i => spots.some(([from, to]) => this.vines[i].x > from && this.vines[i].x < to));
      const rightWall = Math.random() < 0.5;

      if (clear.length && Math.random() < 0.5) {
        await this.goTo(this.sVine(pickOne(clear)));
      } else if (rightWall) {
        await this.goTo(Lf + arc + Lw * rand(0.45, 0.9));
      } else {
        await this.goTo(2 * Lf + Lw + 3 * arc + Lw * rand(0.1, 0.55));
      }

      this.setPose('wobble');
      this.setEyes('surprised');
      await this.say('¡uy!', 800);
      if (this.hanging) {
        await this.drop();
      } else {
        // Resbala pared abajo hasta el piso
        await this.goTo(rightWall ? Lf - 24 * S : 24 * S, { speed: 520, pose: ['cheer'] });
        this.setEyes('dizzy');
      }
      this.setPose('sit');
      await this.say('¡ay!', 1200);
      this.setPose();
      this.setEyes('normal');
      await this.lookAround();
    }
  };
}
