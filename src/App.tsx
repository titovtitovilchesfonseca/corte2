import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";

type View = "proyecto" | "plano" | "sobrantes" | "compartir";
type SourceType = "board" | "remnant";

type PieceDefinition = {
  id: string;
  name: string;
  width: number;
  height: number;
  quantity: number;
  grainLocked: boolean;
};

type ExpandedPiece = {
  instanceId: string;
  originalId: string;
  name: string;
  width: number;
  height: number;
  allowRotate: boolean;
};

type Rect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type Placement = {
  id: string;
  originalId: string;
  name: string;
  width: number;
  height: number;
  x: number;
  y: number;
  rotated: boolean;
  sourceId: string;
  sourceLabel: string;
  sourceType: SourceType;
  color: string;
};

type Source = {
  id: string;
  type: SourceType;
  label: string;
  width: number;
  height: number;
  freeRects: Rect[];
  placements: Placement[];
  remnantId?: string;
};

type Remnant = {
  id: string;
  label: string;
  width: number;
  height: number;
  createdAt: string;
  notes?: string;
};

type Leftover = Rect & {
  id: string;
  sourceId: string;
  sourceLabel: string;
  sourceType: SourceType;
};

type OptimizationMetrics = {
  requestedPieces: number;
  placedPieces: number;
  usedArea: number;
  sourceArea: number;
  wasteArea: number;
  efficiency: number;
  boardCount: number;
  remnantCount: number;
};

type Candidate = {
  sourceIndex: number;
  rectIndex: number;
  width: number;
  height: number;
  rotated: boolean;
  score: number;
};

type OptimizationResult = {
  sources: Source[];
  leftovers: Leftover[];
  unplaced: ExpandedPiece[];
  usedRemnantIds: string[];
  metrics: OptimizationMetrics;
  summary: string;
};

type ProjectSnapshot = {
  boardWidth: number;
  boardHeight: number;
  kerf: number;
  allowRotation: boolean;
  useRemnants: boolean;
  minRemnantSide: number;
  minRemnantArea: number;
  pieces: PieceDefinition[];
};

const PROJECT_STORAGE_KEY = "corte-seguro-project";
const REMNANTS_STORAGE_KEY = "corte-seguro-remnants";
const COLORS = [
  "#14b8a6",
  "#0ea5e9",
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#ef4444",
  "#06b6d4",
];

const SAMPLE_PIECES: PieceDefinition[] = [
  { id: "sample-1", name: "Lateral", width: 600, height: 400, quantity: 4, grainLocked: false },
  { id: "sample-2", name: "Tapa", width: 1200, height: 500, quantity: 2, grainLocked: true },
  { id: "sample-3", name: "Entrepaño", width: 800, height: 300, quantity: 3, grainLocked: false },
  { id: "sample-4", name: "Puerta", width: 720, height: 450, quantity: 2, grainLocked: true },
];

const PROJECT_TEMPLATES = [
  {
    id: "mueble-cocina",
    name: "Mueble de cocina",
    summary: "Caso práctico para melamina con laterales, tapas, entrepaños y puertas.",
    focus: "Ideal para demostrar cortes funcionales con veta controlada.",
    boardWidth: 2440,
    boardHeight: 1830,
    kerf: 3,
    pieces: [
      { name: "Lateral", width: 600, height: 400, quantity: 4, grainLocked: false },
      { name: "Tapa", width: 1200, height: 500, quantity: 2, grainLocked: true },
      { name: "Entrepaño", width: 800, height: 300, quantity: 3, grainLocked: false },
      { name: "Puerta", width: 720, height: 450, quantity: 2, grainLocked: true },
    ],
    remnants: [{ label: "Retal blanco 18 mm", width: 320, height: 1830, notes: "Proyecto anterior" }],
  },
  {
    id: "closet-modular",
    name: "Closet modular",
    summary: "Plantilla para laterales altos, divisiones internas y repisas repetidas.",
    focus: "Pensada para validar cuando conviene usar más de un tablero.",
    boardWidth: 2440,
    boardHeight: 1830,
    kerf: 3,
    pieces: [
      { name: "Costado alto", width: 2200, height: 550, quantity: 2, grainLocked: true },
      { name: "División", width: 2100, height: 500, quantity: 2, grainLocked: true },
      { name: "Repisas", width: 600, height: 500, quantity: 6, grainLocked: false },
      { name: "Puerta", width: 2100, height: 450, quantity: 2, grainLocked: true },
    ],
    remnants: [{ label: "Sobrante nogal", width: 650, height: 600, notes: "Útil para repisas o cajones" }],
  },
  {
    id: "corte-libre",
    name: "Tablero multiuso",
    summary: "Escenario flexible para muebles pequeños, repisas y piezas sueltas de taller.",
    focus: "Excelente para probar ahorro con sobrantes y giros automáticos.",
    boardWidth: 2440,
    boardHeight: 1830,
    kerf: 4,
    pieces: [
      { name: "Base", width: 900, height: 450, quantity: 2, grainLocked: false },
      { name: "Costado", width: 720, height: 400, quantity: 4, grainLocked: false },
      { name: "Faja", width: 1200, height: 120, quantity: 4, grainLocked: false },
      { name: "Puerta corta", width: 700, height: 300, quantity: 2, grainLocked: true },
    ],
    remnants: [
      { label: "Excedente gris", width: 300, height: 1200, notes: "Guardado para frentes o zócalos" },
      { label: "Retazo canto libre", width: 450, height: 500, notes: "Apto para cajonería" },
    ],
  },
] satisfies Array<{
  id: string;
  name: string;
  summary: string;
  focus: string;
  boardWidth: number;
  boardHeight: number;
  kerf: number;
  pieces: Array<Omit<PieceDefinition, "id">>;
  remnants: Array<Omit<Remnant, "id" | "createdAt">>;
}>;

const LANDING_FEATURES = [
  {
    title: "Ingreso claro de medidas",
    description: "Configura tableros, piezas, cantidades y vetas en milímetros con un flujo práctico para taller o producción.",
    accent: "from-emerald-400 to-green-500",
  },
  {
    title: "Optimización inteligente",
    description: "La heurística tipo guillotine prioriza mejor encaje, menos desperdicio y reutilización de sobrantes antes de abrir tableros nuevos.",
    accent: "from-sky-400 to-cyan-500",
  },
  {
    title: "Plano visual listo para cortar",
    description: "Cada tablero muestra piezas, giros y excedentes útiles con colores diferenciados para tomar decisiones más rápido.",
    accent: "from-violet-400 to-indigo-500",
  },
  {
    title: "Biblioteca de excedentes",
    description: "Guarda restos valiosos, consulta su tamaño y vuélvelos a usar en proyectos futuros para mejorar el rendimiento global.",
    accent: "from-amber-400 to-orange-500",
  },
  {
    title: "Compartir, imprimir y exportar",
    description: "Genera resumen, exporta CSV e imprime o guarda PDF para correo, WhatsApp, Facebook, X o trabajo en planta.",
    accent: "from-pink-400 to-rose-500",
  },
  {
    title: "Pensado para Android",
    description: "La landing explica el camino completo: demo web, diseño nativo en Kotlin + Jetpack Compose e instalación desde PC al smartphone.",
    accent: "from-slate-500 to-slate-700",
  },
];

const DELIVERY_STEPS = [
  "Definir tablero base, espesor de sierra, giro automático y reglas de sobrantes.",
  "Ingresar piezas del proyecto o cargar una plantilla práctica para cocina, closet o tablero multiuso.",
  "Calcular la mejor distribución y revisar piezas, tableros usados y excedentes recuperables.",
  "Guardar restos útiles en biblioteca para reutilizarlos automáticamente en siguientes trabajos.",
  "Compartir, imprimir o exportar el resultado y seguir la guía para instalar la versión Android desde tu PC.",
];

const ANDROID_DELIVERY = [
  "Frontend móvil sugerido: Kotlin + Jetpack Compose para una interfaz rápida, clara y mantenible.",
  "Persistencia local: Room Database para proyectos, cortes y biblioteca de sobrantes.",
  "Visualización técnica: Canvas de Compose para dibujar piezas, cortes y excedentes reutilizables.",
  "Distribución: APK para instalación directa o AAB para publicación formal en Google Play.",
];

const FAQ_ITEMS = [
  {
    question: "¿Sirve solo para melamina?",
    answer: "No. También funciona para MDF, terciado, tableros aglomerados y cualquier corte rectangular donde importe optimizar el material.",
  },
  {
    question: "¿Puedo ver el excedente para reutilizarlo?",
    answer: "Sí. Corte Seguro destaca excedentes útiles, permite guardarlos y volver a considerarlos antes de usar una plancha nueva.",
  },
  {
    question: "¿Se puede usar desde el móvil?",
    answer: "Sí. Esta versión web puede añadirse a la pantalla de inicio y además incluye la guía para instalar una versión Android desde tu PC.",
  },
];

const VISUAL_GALLERY = [
  {
    title: "Vista de taller con optimización en vivo",
    description: "Una presentación más profesional de la app, pensada para mostrar valor inmediato a carpinteros, fabricantes y estudiantes.",
    image: "/images/corte-seguro-hero.png",
    tag: "Hero visual",
  },
  {
    title: "Plano de corte y excedentes útiles",
    description: "Representación clara del tablero, las piezas colocadas y el material que conviene guardar para trabajos futuros.",
    image: "/images/corte-seguro-plano.png",
    tag: "Mapa de corte",
  },
  {
    title: "Uso e instalación en Android",
    description: "Material visual orientado a la futura app móvil y a la instalación desde PC o acceso rápido desde el smartphone.",
    image: "/images/corte-seguro-android.png",
    tag: "Android",
  },
];

const VIDEO_TUTORIALS = [
  {
    id: "uso-movil",
    title: "Optimizador de cortes de tableros para móvil",
    description: "Video de referencia para entender un flujo real de optimización de piezas, tableros y parámetros de corte desde móvil.",
    embedUrl: "https://www.youtube.com/embed/ZGu2J3jN2so",
    watchUrl: "https://www.youtube.com/watch?v=ZGu2J3jN2so",
    category: "Uso y flujo",
  },
  {
    id: "optimizacion-carpinteria",
    title: "Optimización de cortes para proyectos de carpintería",
    description: "Recurso útil para comprender cómo planificar placas y reducir desperdicio antes de pasar a la sierra o al seccionado.",
    embedUrl: "https://www.youtube.com/embed/TdNdpUr7xX4",
    watchUrl: "https://www.youtube.com/watch?v=TdNdpUr7xX4",
    category: "Planificación",
  },
  {
    id: "instalacion-apk-adb",
    title: "Instalar aplicaciones Android desde la PC / ADB",
    description: "Tutorial externo para apoyar la instalación de una futura APK de Corte Seguro desde computador mediante USB o ADB.",
    embedUrl: "https://www.youtube.com/embed/hDHkYHV9gN8",
    watchUrl: "https://www.youtube.com/watch?v=hDHkYHV9gN8",
    category: "Android",
  },
];

const HOW_TO_USE_STEPS = [
  {
    title: "1. Configura el tablero base",
    detail: "Ingresa ancho, alto y espesor de corte. Activa la rotación solo cuando la veta o el acabado lo permitan.",
  },
  {
    title: "2. Carga piezas o una plantilla",
    detail: "Agrega medidas, cantidades y bloqueo de veta, o usa una plantilla de cocina, closet o tablero multiuso para empezar más rápido.",
  },
  {
    title: "3. Calcula y revisa el plano",
    detail: "Verifica piezas ubicadas, tableros consumidos, restos detectados y sugerencias de mejora antes de cortar el material real.",
  },
  {
    title: "4. Guarda, comparte e instala",
    detail: "Guarda sobrantes útiles, exporta el resumen, imprime el plano y sigue la guía para llevar la solución a Android.",
  },
];

function uid(prefix = "id") {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`;
}

function safeLoad<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function rectArea(rect: Rect) {
  return rect.width * rect.height;
}

function formatMm(value: number) {
  return `${Math.round(value).toLocaleString("es-CL")} mm`;
}

function formatArea(value: number) {
  return `${(value / 1_000_000).toFixed(2)} m²`;
}

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-CL", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function containsRect(outer: Rect, inner: Rect) {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

function pruneFreeRects(rects: Rect[]) {
  const filtered = rects.filter((rect) => rect.width > 0 && rect.height > 0);

  return filtered.filter((rect, index) => {
    return !filtered.some((other, otherIndex) => {
      if (index === otherIndex) return false;
      return containsRect(other, rect);
    });
  });
}

function splitFreeRect(free: Rect, usedWidth: number, usedHeight: number, kerf: number) {
  const verticalFirst: Rect[] = [
    {
      x: free.x + usedWidth + kerf,
      y: free.y,
      width: free.width - usedWidth - kerf,
      height: free.height,
    },
    {
      x: free.x,
      y: free.y + usedHeight + kerf,
      width: usedWidth,
      height: free.height - usedHeight - kerf,
    },
  ].filter((rect) => rect.width > 0 && rect.height > 0);

  const horizontalFirst: Rect[] = [
    {
      x: free.x + usedWidth + kerf,
      y: free.y,
      width: free.width - usedWidth - kerf,
      height: usedHeight,
    },
    {
      x: free.x,
      y: free.y + usedHeight + kerf,
      width: free.width,
      height: free.height - usedHeight - kerf,
    },
  ].filter((rect) => rect.width > 0 && rect.height > 0);

  const verticalLargest = Math.max(0, ...verticalFirst.map(rectArea));
  const horizontalLargest = Math.max(0, ...horizontalFirst.map(rectArea));

  return verticalLargest >= horizontalLargest ? verticalFirst : horizontalFirst;
}

function expandPieces(pieces: PieceDefinition[]) {
  return pieces
    .flatMap((piece) =>
      Array.from({ length: piece.quantity }, (_, index): ExpandedPiece => ({
        instanceId: `${piece.id}-${index + 1}`,
        originalId: piece.id,
        name: piece.quantity > 1 ? `${piece.name} ${index + 1}` : piece.name,
        width: piece.width,
        height: piece.height,
        allowRotate: !piece.grainLocked,
      }))
    )
    .sort((a, b) => b.width * b.height - a.width * a.height);
}

function getOrientations(piece: ExpandedPiece, allowRotation: boolean) {
  const base = [{ width: piece.width, height: piece.height, rotated: false }];

  if (allowRotation && piece.allowRotate && piece.width !== piece.height) {
    base.push({ width: piece.height, height: piece.width, rotated: true });
  }

  return base;
}

function canFitOnBoard(
  piece: ExpandedPiece,
  boardWidth: number,
  boardHeight: number,
  allowRotation: boolean
) {
  return getOrientations(piece, allowRotation).some(
    (orientation) => orientation.width <= boardWidth && orientation.height <= boardHeight
  );
}

function buildSummary(
  result: OptimizationResult,
  boardWidth: number,
  boardHeight: number,
  kerf: number
) {
  const lines = [
    "Corte Seguro - Resumen de optimización",
    `Tablero base: ${formatMm(boardWidth)} x ${formatMm(boardHeight)}`,
    `Espesor de corte: ${formatMm(kerf)}`,
    `Piezas colocadas: ${result.metrics.placedPieces} de ${result.metrics.requestedPieces}`,
    `Tableros nuevos usados: ${result.metrics.boardCount}`,
    `Sobrantes reutilizados: ${result.metrics.remnantCount}`,
    `Aprovechamiento: ${formatPercent(result.metrics.efficiency)}`,
    `Material utilizado: ${formatArea(result.metrics.usedArea)}`,
    `Excedente útil detectado: ${result.leftovers.length} resto(s)`,
  ];

  if (result.unplaced.length > 0) {
    lines.push(`Piezas sin ubicar: ${result.unplaced.map((piece) => piece.name).join(", ")}`);
  }

  lines.push("Detalle:");
  result.sources.forEach((source) => {
    lines.push(`- ${source.label}: ${source.placements.length} pieza(s)`);
  });

  return lines.join("\n");
}

function optimizeCutting({
  boardWidth,
  boardHeight,
  kerf,
  allowRotation,
  useRemnants,
  minRemnantSide,
  minRemnantArea,
  pieces,
  remnants,
}: {
  boardWidth: number;
  boardHeight: number;
  kerf: number;
  allowRotation: boolean;
  useRemnants: boolean;
  minRemnantSide: number;
  minRemnantArea: number;
  pieces: PieceDefinition[];
  remnants: Remnant[];
}): OptimizationResult {
  const expandedPieces = expandPieces(pieces);
  const sources: Source[] = useRemnants
    ? remnants.map((remnant) => ({
        id: `source-${remnant.id}`,
        type: "remnant",
        label: remnant.label,
        width: remnant.width,
        height: remnant.height,
        placements: [],
        freeRects: [{ x: 0, y: 0, width: remnant.width, height: remnant.height }],
        remnantId: remnant.id,
      }))
    : [];

  const unplaced: ExpandedPiece[] = [];
  let boardCounter = 0;

  const createBoardSource = (): Source => {
    boardCounter += 1;
    return {
      id: `board-${boardCounter}`,
      type: "board",
      label: `Tablero ${boardCounter}`,
      width: boardWidth,
      height: boardHeight,
      placements: [],
      freeRects: [{ x: 0, y: 0, width: boardWidth, height: boardHeight }],
    };
  };

  const findBestCandidate = (piece: ExpandedPiece): Candidate | null => {
    let best: Candidate | null = null;

    sources.forEach((source, sourceIndex) => {
      source.freeRects.forEach((rect, rectIndex) => {
        getOrientations(piece, allowRotation).forEach((orientation) => {
          if (orientation.width <= rect.width && orientation.height <= rect.height) {
            const waste = rectArea(rect) - orientation.width * orientation.height;
            const shortSideFit = Math.min(
              rect.width - orientation.width,
              rect.height - orientation.height
            );
            const sourceBias = source.type === "remnant" ? -250_000 : 0;
            const score = waste + shortSideFit * 2 + sourceBias;

            if (!best || score < best.score) {
              best = {
                sourceIndex,
                rectIndex,
                width: orientation.width,
                height: orientation.height,
                rotated: orientation.rotated,
                score,
              };
            }
          }
        });
      });
    });

    return best;
  };

  expandedPieces.forEach((piece, index) => {
    const candidate: Candidate | null = (() => {
      const existing = findBestCandidate(piece);
      if (existing) return existing;

      if (!canFitOnBoard(piece, boardWidth, boardHeight, allowRotation)) {
        return null;
      }

      sources.push(createBoardSource());
      return findBestCandidate(piece);
    })();

    if (!candidate) {
      unplaced.push(piece);
      return;
    }

    const source = sources[candidate.sourceIndex];
    const freeRect = source.freeRects[candidate.rectIndex];

    const placement: Placement = {
      id: uid("placement"),
      originalId: piece.originalId,
      name: piece.name,
      width: candidate.width,
      height: candidate.height,
      x: freeRect.x,
      y: freeRect.y,
      rotated: candidate.rotated,
      sourceId: source.id,
      sourceLabel: source.label,
      sourceType: source.type,
      color: COLORS[index % COLORS.length],
    };

    const nextFreeRects = splitFreeRect(freeRect, candidate.width, candidate.height, kerf);
    source.placements.push(placement);
    source.freeRects = pruneFreeRects([
      ...source.freeRects.filter((_, rectIndex) => rectIndex !== candidate.rectIndex),
      ...nextFreeRects,
    ]);
  });

  const usedSources = sources.filter((source) => source.placements.length > 0);
  const leftovers: Leftover[] = usedSources.flatMap((source) =>
    source.freeRects
      .filter(
        (rect) =>
          rect.width >= minRemnantSide &&
          rect.height >= minRemnantSide &&
          rectArea(rect) >= minRemnantArea
      )
      .map((rect) => ({
        ...rect,
        id: uid("leftover"),
        sourceId: source.id,
        sourceLabel: source.label,
        sourceType: source.type,
      }))
  );

  const metrics: OptimizationMetrics = {
    requestedPieces: expandedPieces.length,
    placedPieces: expandedPieces.length - unplaced.length,
    usedArea: usedSources.reduce(
      (total, source) =>
        total + source.placements.reduce((sum, placement) => sum + placement.width * placement.height, 0),
      0
    ),
    sourceArea: usedSources.reduce((total, source) => total + source.width * source.height, 0),
    wasteArea: usedSources.reduce(
      (total, source) => total + source.freeRects.reduce((sum, rect) => sum + rectArea(rect), 0),
      0
    ),
    efficiency: 0,
    boardCount: usedSources.filter((source) => source.type === "board").length,
    remnantCount: usedSources.filter((source) => source.type === "remnant").length,
  };

  metrics.efficiency = metrics.sourceArea > 0 ? (metrics.usedArea / metrics.sourceArea) * 100 : 0;

  const result: OptimizationResult = {
    sources: usedSources,
    leftovers,
    unplaced,
    usedRemnantIds: usedSources
      .filter((source) => source.type === "remnant" && source.remnantId)
      .map((source) => source.remnantId as string),
    metrics,
    summary: "",
  };

  result.summary = buildSummary(result, boardWidth, boardHeight, kerf);

  return result;
}

function SectionCard({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-white/60 bg-white/90 p-5 shadow-lg shadow-slate-200/50 backdrop-blur sm:p-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
          {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

function MetricCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">{label}</div>
      <div className="mt-2 flex items-center gap-2">
        <span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: accent }} />
        <span className="text-2xl font-semibold text-slate-900">{value}</span>
      </div>
    </div>
  );
}

function SourcePreview({ source }: { source: Source }) {
  const maxWidth = 560;
  const maxHeight = 360;
  const scale = Math.min(maxWidth / source.width, maxHeight / source.height, 1);
  const boardStyle: CSSProperties = {
    width: `${source.width * scale}px`,
    height: `${source.height * scale}px`,
  };

  return (
    <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-900">{source.label}</h3>
          <p className="text-sm text-slate-500">
            {source.type === "remnant" ? "Sobrante reutilizado" : "Tablero nuevo"} · {formatMm(source.width)} x {formatMm(source.height)}
          </p>
        </div>
        <div
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            source.type === "remnant"
              ? "bg-amber-100 text-amber-900"
              : "bg-emerald-100 text-emerald-900"
          }`}
        >
          {source.placements.length} corte(s)
        </div>
      </div>

      <div className="overflow-auto rounded-2xl border border-slate-200 bg-white p-3">
        <div className="relative rounded-2xl bg-slate-200/70 shadow-inner" style={boardStyle}>
          {source.freeRects.map((rect) => (
            <div
              key={`${source.id}-free-${rect.x}-${rect.y}-${rect.width}-${rect.height}`}
              className="absolute overflow-hidden rounded-lg border border-dashed border-slate-400/90 bg-slate-100/80"
              style={{
                left: rect.x * scale,
                top: rect.y * scale,
                width: rect.width * scale,
                height: rect.height * scale,
              }}
              title={`Excedente ${formatMm(rect.width)} x ${formatMm(rect.height)}`}
            >
              {rect.width * scale > 72 && rect.height * scale > 28 ? (
                <span className="block px-1 py-0.5 text-[10px] font-medium text-slate-600">
                  {Math.round(rect.width)}x{Math.round(rect.height)}
                </span>
              ) : null}
            </div>
          ))}

          {source.placements.map((placement) => (
            <div
              key={placement.id}
              className="absolute overflow-hidden rounded-xl border border-white/70 p-1 text-white shadow-lg"
              style={{
                left: placement.x * scale,
                top: placement.y * scale,
                width: placement.width * scale,
                height: placement.height * scale,
                backgroundColor: placement.sourceType === "remnant" ? "#f59e0b" : placement.color,
              }}
              title={`${placement.name} · ${formatMm(placement.width)} x ${formatMm(placement.height)}${
                placement.rotated ? " · girada" : ""
              }`}
            >
              {placement.width * scale > 70 && placement.height * scale > 34 ? (
                <div className="text-[10px] font-semibold leading-tight drop-shadow-sm sm:text-xs">
                  <div>{placement.name}</div>
                  <div>
                    {Math.round(placement.width)}x{Math.round(placement.height)}
                    {placement.rotated ? " ↺" : ""}
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const initialProject = safeLoad<ProjectSnapshot | null>(PROJECT_STORAGE_KEY, null);
  const initialRemnants = safeLoad<Remnant[]>(REMNANTS_STORAGE_KEY, []);
  const initialPieces = initialProject?.pieces?.length ? initialProject.pieces : SAMPLE_PIECES;
  const initialBoardWidth = initialProject?.boardWidth ?? 2440;
  const initialBoardHeight = initialProject?.boardHeight ?? 1830;
  const initialKerf = initialProject?.kerf ?? 3;
  const initialAllowRotation = initialProject?.allowRotation ?? true;
  const initialUseRemnants = initialProject?.useRemnants ?? true;
  const initialMinRemnantSide = initialProject?.minRemnantSide ?? 120;
  const initialMinRemnantArea = initialProject?.minRemnantArea ?? 25_000;

  const [activeView, setActiveView] = useState<View>("proyecto");
  const [boardWidth, setBoardWidth] = useState(initialBoardWidth);
  const [boardHeight, setBoardHeight] = useState(initialBoardHeight);
  const [kerf, setKerf] = useState(initialKerf);
  const [allowRotation, setAllowRotation] = useState(initialAllowRotation);
  const [useRemnants, setUseRemnants] = useState(initialUseRemnants);
  const [minRemnantSide, setMinRemnantSide] = useState(initialMinRemnantSide);
  const [minRemnantArea, setMinRemnantArea] = useState(initialMinRemnantArea);
  const [pieces, setPieces] = useState<PieceDefinition[]>(initialPieces);
  const [remnants, setRemnants] = useState<Remnant[]>(initialRemnants);
  const [notice, setNotice] = useState<string>("");
  const [result, setResult] = useState<OptimizationResult | null>(() =>
    optimizeCutting({
      boardWidth: initialBoardWidth,
      boardHeight: initialBoardHeight,
      kerf: initialKerf,
      allowRotation: initialAllowRotation,
      useRemnants: initialUseRemnants,
      minRemnantSide: initialMinRemnantSide,
      minRemnantArea: initialMinRemnantArea,
      pieces: initialPieces,
      remnants: initialRemnants,
    })
  );

  const [pieceForm, setPieceForm] = useState({
    name: "",
    width: "600",
    height: "400",
    quantity: "1",
    grainLocked: false,
  });

  const [remnantForm, setRemnantForm] = useState({
    label: "",
    width: "300",
    height: "1830",
    notes: "",
  });
  const [autoOptimize, setAutoOptimize] = useState(true);
  const [remnantSearch, setRemnantSearch] = useState("");
  const [selectedVideoId, setSelectedVideoId] = useState(VIDEO_TUTORIALS[0]?.id ?? "");

  useEffect(() => {
    const timer = window.setTimeout(() => setNotice(""), 2800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    localStorage.setItem(
      PROJECT_STORAGE_KEY,
      JSON.stringify({
        boardWidth,
        boardHeight,
        kerf,
        allowRotation,
        useRemnants,
        minRemnantSide,
        minRemnantArea,
        pieces,
      } satisfies ProjectSnapshot)
    );
  }, [
    allowRotation,
    boardHeight,
    boardWidth,
    kerf,
    minRemnantArea,
    minRemnantSide,
    pieces,
    useRemnants,
  ]);

  useEffect(() => {
    localStorage.setItem(REMNANTS_STORAGE_KEY, JSON.stringify(remnants));
  }, [remnants]);

  const requestTotals = useMemo(() => {
    return pieces.reduce(
      (totals, piece) => {
        totals.quantity += piece.quantity;
        totals.area += piece.width * piece.height * piece.quantity;
        return totals;
      },
      { quantity: 0, area: 0 }
    );
  }, [pieces]);

  const filteredRemnants = useMemo(() => {
    const query = remnantSearch.trim().toLowerCase();
    if (!query) return remnants;

    return remnants.filter((remnant) =>
      [remnant.label, remnant.notes ?? "", String(remnant.width), String(remnant.height)]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [remnantSearch, remnants]);

  const strategicInsights = useMemo(() => {
    const insights: string[] = [];

    if (requestTotals.quantity === 0) {
      insights.push("Carga piezas o usa una plantilla para obtener un plano de corte inmediato.");
    }

    if (result) {
      if (result.unplaced.length > 0) {
        insights.push("Hay piezas sin ubicar: revisa dimensiones, usa más tableros o habilita giros cuando sea posible.");
      }

      if (result.metrics.efficiency >= 85) {
        insights.push("El rendimiento actual es alto: el patrón de corte está aprovechando muy bien el material disponible.");
      } else if (result.metrics.efficiency > 0) {
        insights.push("Puedes mejorar el aprovechamiento ajustando el espesor de corte, activando giros o usando más sobrantes.");
      }

      if (result.leftovers.length > 0) {
        insights.push("Se detectaron excedentes útiles; guárdalos en la biblioteca para futuros proyectos.");
      }
    }

    if (useRemnants && remnants.length === 0) {
      insights.push("La reutilización está activa, pero tu biblioteca aún está vacía. Agrega o guarda sobrantes para aumentar el ahorro.");
    }

    if (!allowRotation) {
      insights.push("El bloqueo global de giro puede bajar el rendimiento, aunque es útil cuando necesitas respetar veta o acabado.");
    }

    return insights.slice(0, 4);
  }, [allowRotation, remnants.length, requestTotals.quantity, result, useRemnants]);

  const selectedVideo =
    VIDEO_TUTORIALS.find((video) => video.id === selectedVideoId) ?? VIDEO_TUTORIALS[0];

  const shareText = result?.summary ?? "Corte Seguro - optimizador de cortes para melamina y tableros.";

  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const openWorkspaceView = (view: View) => {
    setActiveView(view);
    window.setTimeout(() => scrollToSection("workspace"), 40);
  };

  const applyTemplate = (templateId: string) => {
    const template = PROJECT_TEMPLATES.find((item) => item.id === templateId);
    if (!template) return;

    const nextPieces: PieceDefinition[] = template.pieces.map((piece) => ({
      id: uid("template-piece"),
      ...piece,
    }));

    const nextRemnants: Remnant[] = template.remnants.map((remnant) => ({
      id: uid("template-remnant"),
      createdAt: new Date().toISOString(),
      ...remnant,
    }));

    setBoardWidth(template.boardWidth);
    setBoardHeight(template.boardHeight);
    setKerf(template.kerf);
    setAllowRotation(true);
    setUseRemnants(true);
    setPieces(nextPieces);
    setRemnants(nextRemnants);

    const nextResult = optimizeCutting({
      boardWidth: template.boardWidth,
      boardHeight: template.boardHeight,
      kerf: template.kerf,
      allowRotation: true,
      useRemnants: true,
      minRemnantSide,
      minRemnantArea,
      pieces: nextPieces,
      remnants: nextRemnants,
    });

    setResult(nextResult);
    setActiveView("proyecto");
    setNotice(`Plantilla cargada: ${template.name}.`);
    window.setTimeout(() => scrollToSection("workspace"), 40);
  };

  useEffect(() => {
    if (!autoOptimize) return;

    const timer = window.setTimeout(() => {
      setResult(
        optimizeCutting({
          boardWidth,
          boardHeight,
          kerf,
          allowRotation,
          useRemnants,
          minRemnantSide,
          minRemnantArea,
          pieces,
          remnants,
        })
      );
    }, 180);

    return () => window.clearTimeout(timer);
  }, [
    allowRotation,
    autoOptimize,
    boardHeight,
    boardWidth,
    kerf,
    minRemnantArea,
    minRemnantSide,
    pieces,
    remnants,
    useRemnants,
  ]);

  const runOptimization = () => {
    const nextResult = optimizeCutting({
      boardWidth,
      boardHeight,
      kerf,
      allowRotation,
      useRemnants,
      minRemnantSide,
      minRemnantArea,
      pieces,
      remnants,
    });

    setResult(nextResult);
    setActiveView("plano");
    setNotice("Plano actualizado con la mejor distribución encontrada.");
  };

  const loadExample = () => {
    applyTemplate("mueble-cocina");
  };

  const addPiece = () => {
    const width = Number(pieceForm.width);
    const height = Number(pieceForm.height);
    const quantity = Number(pieceForm.quantity);

    if (!pieceForm.name.trim() || width <= 0 || height <= 0 || quantity <= 0) {
      setNotice("Completa nombre, ancho, alto y cantidad con valores válidos.");
      return;
    }

    setPieces((current) => [
      ...current,
      {
        id: uid("piece"),
        name: pieceForm.name.trim(),
        width,
        height,
        quantity,
        grainLocked: pieceForm.grainLocked,
      },
    ]);

    setPieceForm((current) => ({ ...current, name: "", width: "600", height: "400", quantity: "1" }));
    setNotice("Pieza agregada al proyecto.");
  };

  const removePiece = (pieceId: string) => {
    setPieces((current) => current.filter((piece) => piece.id !== pieceId));
    setNotice("Pieza eliminada.");
  };

  const updateQuantity = (pieceId: string, nextQuantity: number) => {
    setPieces((current) =>
      current.map((piece) =>
        piece.id === pieceId
          ? { ...piece, quantity: Math.max(1, nextQuantity) }
          : piece
      )
    );
  };

  const addRemnant = () => {
    const width = Number(remnantForm.width);
    const height = Number(remnantForm.height);

    if (!remnantForm.label.trim() || width <= 0 || height <= 0) {
      setNotice("Ingresa una etiqueta y medidas válidas para el sobrante.");
      return;
    }

    setRemnants((current) => [
      {
        id: uid("remnant"),
        label: remnantForm.label.trim(),
        width,
        height,
        notes: remnantForm.notes.trim(),
        createdAt: new Date().toISOString(),
      },
      ...current,
    ]);

    setRemnantForm({ label: "", width: "300", height: "1830", notes: "" });
    setNotice("Sobrante guardado en la biblioteca.");
  };

  const deleteRemnant = (remnantId: string) => {
    setRemnants((current) => current.filter((remnant) => remnant.id !== remnantId));
    setNotice("Sobrante eliminado de la biblioteca.");
  };

  const saveLeftoversToLibrary = () => {
    if (!result) {
      setNotice("Primero calcula un plano para guardar los excedentes.");
      return;
    }

    const leftoverRemnants: Remnant[] = result.leftovers.map((leftover, index) => ({
      id: uid("saved"),
      label: `${leftover.sourceLabel} · Excedente ${index + 1}`,
      width: leftover.width,
      height: leftover.height,
      notes: `Generado desde ${leftover.sourceType === "remnant" ? "sobrante" : "tablero nuevo"}`,
      createdAt: new Date().toISOString(),
    }));

    if (leftoverRemnants.length === 0) {
      setNotice("No se encontraron excedentes útiles para guardar.");
      return;
    }

    setRemnants((current) => {
      const preserved = current.filter((remnant) => !result.usedRemnantIds.includes(remnant.id));
      return [...leftoverRemnants, ...preserved];
    });

    setNotice("Biblioteca actualizada con los excedentes del último corte.");
    setActiveView("sobrantes");
  };

  const downloadCsv = () => {
    if (!result) {
      setNotice("No hay un plano calculado para exportar.");
      return;
    }

    const header = ["Fuente", "Tipo", "Pieza", "Ancho_mm", "Alto_mm", "X_mm", "Y_mm", "Girado"];
    const rows = result.sources.flatMap((source) =>
      source.placements.map((placement) => [
        source.label,
        source.type,
        placement.name,
        placement.width,
        placement.height,
        placement.x,
        placement.y,
        placement.rotated ? "Si" : "No",
      ])
    );

    const csv = [header, ...rows].map((row) => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "corte-seguro-cortes.csv";
    link.click();
    URL.revokeObjectURL(url);
    setNotice("CSV exportado correctamente.");
  };

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setNotice("Resumen copiado al portapapeles.");
    } catch {
      setNotice("No fue posible copiar automáticamente el resumen.");
    }
  };

  const nativeShare = async () => {
    const shareApi = navigator as Navigator & {
      share?: (data: { title?: string; text?: string; url?: string }) => Promise<void>;
    };

    if (shareApi.share) {
      try {
        await shareApi.share({
          title: "Corte Seguro",
          text: shareText,
          url: window.location.href,
        });
        setNotice("Resumen compartido desde el dispositivo.");
        return;
      } catch {
        setNotice("Se canceló el menú de compartir.");
        return;
      }
    }

    copySummary();
  };

  const openShareChannel = (channel: "email" | "whatsapp" | "facebook" | "x") => {
    const encodedText = encodeURIComponent(shareText);
    const encodedUrl = encodeURIComponent(window.location.href);
    const urlMap = {
      email: `mailto:?subject=${encodeURIComponent("Plano de corte - Corte Seguro")}&body=${encodedText}`,
      whatsapp: `https://wa.me/?text=${encodedText}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
      x: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
    };

    window.open(urlMap[channel], "_blank", "noopener,noreferrer");
  };

  const printPlan = () => {
    setActiveView("plano");
    window.setTimeout(() => window.print(), 80);
  };

  const clearProject = () => {
    setPieces([]);
    setResult(null);
    setNotice("Proyecto reiniciado.");
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.18),_transparent_30%),linear-gradient(180deg,_#f8fafc_0%,_#eef2ff_45%,_#f8fafc_100%)] text-slate-900">
      <div className="no-print sticky top-0 z-40 border-b border-white/60 bg-slate-950/85 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 text-white sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => scrollToSection("inicio")}
            className="inline-flex items-center gap-2 text-left"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-300">✦</span>
            <span>
              <span className="block text-sm font-semibold">Corte Seguro</span>
              <span className="block text-xs text-slate-300">Landing + demo funcional</span>
            </span>
          </button>

          <div className="hidden items-center gap-5 text-sm text-slate-200 lg:flex">
            <a href="#funcionalidades" className="transition hover:text-white">Funciones</a>
            <a href="#galeria" className="transition hover:text-white">Imágenes</a>
            <a href="#videos" className="transition hover:text-white">Videos</a>
            <a href="#plantillas" className="transition hover:text-white">Plantillas</a>
            <a href="#roadmap" className="transition hover:text-white">Android</a>
            <a href="#workspace" className="transition hover:text-white">Optimizador</a>
          </div>

          <button
            type="button"
            onClick={() => openWorkspaceView("proyecto")}
            className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-300"
          >
            Probar ahora
          </button>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <header id="inicio" className="overflow-hidden rounded-[2rem] border border-white/60 bg-slate-950 px-6 py-6 text-white shadow-2xl shadow-slate-300/60 sm:px-8 sm:py-8">
          <div className="grid gap-8 xl:grid-cols-[1.15fr_0.85fr] xl:items-center">
            <div className="max-w-3xl space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-200">
                Hoy · apps funcionales y prácticas para dimensionar, calcular y optimizar cortes
              </div>
              <div>
                <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
                  Corte Seguro convierte tableros, melamina y excedentes en decisiones de corte más inteligentes.
                </h1>
                <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
                  Diseñé esta landing y demo interactiva para mostrar cómo una app profesional puede
                  dimensionar planchas, calcular la mejor distribución para corte, reducir desperdicio y
                  mantener una biblioteca real de sobrantes reutilizables para otros usos.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => openWorkspaceView("proyecto")}
                  className="rounded-full bg-emerald-400 px-5 py-3 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-300"
                >
                  Abrir optimizador
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("funcionalidades")}
                  className="rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Ver funcionalidades clave
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("videos")}
                  className="rounded-full border border-sky-400/30 bg-sky-400/10 px-5 py-3 text-sm font-semibold text-sky-100 transition hover:bg-sky-400/20"
                >
                  Ver videos de uso
                </button>
                <button
                  type="button"
                  onClick={() => openWorkspaceView("compartir")}
                  className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-5 py-3 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-400/20"
                >
                  Instalar en Android
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="text-xs uppercase tracking-[0.16em] text-slate-400">Proyecto</div>
                  <div className="mt-2 text-2xl font-semibold">{pieces.length}</div>
                  <div className="text-sm text-slate-300">tipos de piezas activas</div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="text-xs uppercase tracking-[0.16em] text-slate-400">Unidades</div>
                  <div className="mt-2 text-2xl font-semibold">{requestTotals.quantity}</div>
                  <div className="text-sm text-slate-300">cortes solicitados</div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="text-xs uppercase tracking-[0.16em] text-slate-400">Rendimiento</div>
                  <div className="mt-2 text-2xl font-semibold">{result ? formatPercent(result.metrics.efficiency) : "--"}</div>
                  <div className="text-sm text-slate-300">último cálculo</div>
                </div>
              </div>
            </div>

            <div className="grid gap-4">
              <div className="overflow-hidden rounded-[1.75rem] border border-white/10 bg-white/5 backdrop-blur">
                <img
                  src="/images/corte-seguro-hero.png"
                  alt="Taller moderno usando Corte Seguro para optimizar tableros y cortes"
                  className="h-64 w-full object-cover"
                  loading="eager"
                />
                <div className="p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-white">Qué resuelve Corte Seguro</div>
                      <div className="mt-1 text-sm text-slate-300">Del ingreso de piezas hasta el mapa de corte y la reutilización.</div>
                    </div>
                    <div className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200">Demo activa</div>
                  </div>
                  <div className="mt-4 space-y-3 text-sm text-slate-200">
                    <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4">Optimización tipo guillotine para tableros y sobrantes reutilizados.</div>
                    <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4">Plano visual, exportación CSV, impresión/PDF y canales de compartir.</div>
                    <div className="rounded-2xl border border-white/10 bg-slate-900/40 p-4">Ruta recomendada para app Android con Kotlin, Jetpack Compose y Room.</div>
                  </div>
                </div>
              </div>

              <div className="rounded-[1.75rem] border border-emerald-300/20 bg-gradient-to-br from-emerald-400/15 to-cyan-400/10 p-5">
                <div className="text-sm font-semibold text-white">Mejoras incorporadas</div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                  {strategicInsights.length > 0 ? (
                    strategicInsights.map((insight) => (
                      <div key={insight} className="rounded-2xl border border-white/10 bg-slate-950/40 p-4 text-sm text-slate-100">
                        {insight}
                      </div>
                    ))
                  ) : (
                    <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-4 text-sm text-slate-100">
                      Carga una plantilla o agrega piezas para ver recomendaciones automáticas de mejora.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </header>

        <section id="funcionalidades" className="no-print grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {LANDING_FEATURES.map((feature) => (
            <article key={feature.title} className="rounded-3xl border border-white/60 bg-white/85 p-5 shadow-lg shadow-slate-200/50 backdrop-blur">
              <div className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${feature.accent} text-lg text-white shadow-lg`}>
                ●
              </div>
              <h2 className="mt-4 text-lg font-semibold text-slate-900">{feature.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{feature.description}</p>
            </article>
          ))}
        </section>

        <section id="galeria" className="no-print grid gap-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">Galería visual</div>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">Imágenes mejoradas para explicar el valor de la app</h2>
            </div>
            <button
              type="button"
              onClick={() => scrollToSection("videos")}
              className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Ver videos relacionados
            </button>
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            {VISUAL_GALLERY.map((item) => (
              <article
                key={item.title}
                className="group overflow-hidden rounded-[2rem] border border-white/60 bg-white/90 shadow-lg shadow-slate-200/50 backdrop-blur transition hover:-translate-y-1 hover:shadow-xl"
              >
                <div className="relative">
                  <img
                    src={item.image}
                    alt={item.title}
                    loading="lazy"
                    className="h-64 w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute left-4 top-4 rounded-full bg-slate-950/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-white">
                    {item.tag}
                  </div>
                </div>
                <div className="p-5">
                  <h3 className="text-lg font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="videos" className="no-print grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[2rem] border border-slate-200 bg-slate-950 p-4 shadow-xl shadow-slate-300/50 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">Videos relacionados</div>
                <h2 className="mt-2 text-2xl font-semibold text-white">Cómo usar la app y cómo llevarla a Android</h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                  Selecciona un video de referencia para ver flujos de optimización, planificación de cortes o instalación Android desde PC.
                </p>
              </div>
              <a
                href={selectedVideo.watchUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-300"
              >
                Abrir en YouTube
              </a>
            </div>

            <div className="mt-6 overflow-hidden rounded-[1.5rem] border border-white/10 bg-black">
              <iframe
                src={selectedVideo.embedUrl}
                title={selectedVideo.title}
                className="h-[260px] w-full sm:h-[360px] xl:h-[420px]"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>

            <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-emerald-200">
                  {selectedVideo.category}
                </span>
                <span className="text-sm text-slate-400">Videos externos de referencia integrados en la landing</span>
              </div>
              <h3 className="mt-3 text-lg font-semibold text-white">{selectedVideo.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-300">{selectedVideo.description}</p>
            </div>
          </div>

          <div className="grid gap-6">
            <div className="rounded-[2rem] border border-white/60 bg-white/90 p-6 shadow-lg shadow-slate-200/50 backdrop-blur">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-600">Playlist de apoyo</div>
              <div className="mt-5 space-y-3">
                {VIDEO_TUTORIALS.map((video) => {
                  const selected = video.id === selectedVideo.id;
                  return (
                    <button
                      key={video.id}
                      type="button"
                      onClick={() => setSelectedVideoId(video.id)}
                      className={`w-full rounded-3xl border p-4 text-left transition ${
                        selected
                          ? "border-emerald-300 bg-emerald-50 shadow-sm"
                          : "border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-white">
                          {video.category}
                        </span>
                        {selected ? (
                          <span className="text-xs font-semibold text-emerald-700">Reproduciendo</span>
                        ) : null}
                      </div>
                      <h3 className="mt-3 text-base font-semibold text-slate-900">{video.title}</h3>
                      <p className="mt-2 text-sm leading-6 text-slate-600">{video.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-[2rem] border border-white/60 bg-white/90 p-6 shadow-lg shadow-slate-200/50 backdrop-blur">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-600">Cómo usar Corte Seguro</div>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">Guía rápida de uso dentro de la landing</h2>
              <div className="mt-5 space-y-3">
                {HOW_TO_USE_STEPS.map((step) => (
                  <div key={step.title} className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="font-semibold text-slate-900">{step.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{step.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="plantillas" className="no-print grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[2rem] border border-white/60 bg-white/90 p-6 shadow-lg shadow-slate-200/50 backdrop-blur">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">Plantillas de arranque</div>
                <h2 className="mt-2 text-2xl font-semibold text-slate-900">Casos reales para empezar en segundos</h2>
              </div>
              <button
                type="button"
                onClick={loadExample}
                className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Cargar ejemplo recomendado
              </button>
            </div>

            <div className="mt-6 grid gap-4 xl:grid-cols-3">
              {PROJECT_TEMPLATES.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => applyTemplate(template.id)}
                  className="group rounded-3xl border border-slate-200 bg-slate-50 p-5 text-left transition hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-white hover:shadow-lg"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold text-slate-900">{template.name}</h3>
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">{template.boardWidth}×{template.boardHeight}</span>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{template.summary}</p>
                  <p className="mt-3 text-sm font-medium text-slate-800">{template.focus}</p>
                  <div className="mt-4 text-sm font-semibold text-emerald-700 group-hover:text-emerald-600">Usar plantilla →</div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-slate-200 bg-slate-950 p-6 text-white shadow-xl shadow-slate-300/50">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">Propuesta de valor</div>
            <h2 className="mt-2 text-2xl font-semibold">Más funcionalidad, mejor eficiencia y una interfaz visualmente atractiva</h2>
            <div className="mt-5 space-y-4 text-sm leading-6 text-slate-300">
              <p>
                Esta versión web muestra cómo presentar profesionalmente la solución: una landing clara
                para captar interés y una demo real para validar la utilidad inmediata del producto.
              </p>
              <p>
                Además del algoritmo, incorpora mejoras visibles: plantillas listas, auto-optimización,
                biblioteca filtrable de sobrantes, exportación rápida y guía de instalación Android.
              </p>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="text-xs uppercase tracking-[0.16em] text-slate-400">Sobrantes</div>
                <div className="mt-2 text-2xl font-semibold">{remnants.length}</div>
                <div className="text-sm text-slate-300">disponibles hoy</div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="text-xs uppercase tracking-[0.16em] text-slate-400">Excedentes</div>
                <div className="mt-2 text-2xl font-semibold">{result ? result.leftovers.length : 0}</div>
                <div className="text-sm text-slate-300">útiles detectados</div>
              </div>
            </div>
          </div>
        </section>

        <section id="roadmap" className="no-print grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-[2rem] border border-white/60 bg-white/90 p-6 shadow-lg shadow-slate-200/50 backdrop-blur">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-600">Flujo recomendado</div>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">De la idea a una app funcional y práctica</h2>
            <div className="mt-6 space-y-3 text-sm text-slate-600">
              {DELIVERY_STEPS.map((step, index) => (
                <div key={step} className="flex gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                    {index + 1}
                  </div>
                  <div className="leading-6">{step}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-6">
            <div className="rounded-[2rem] border border-white/60 bg-white/90 p-6 shadow-lg shadow-slate-200/50 backdrop-blur">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-600">Camino Android</div>
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">Stack recomendado para la app nativa</h2>
              <div className="mt-5 space-y-3 text-sm text-slate-600">
                {ANDROID_DELIVERY.map((item) => (
                  <div key={item} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 leading-6">
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[2rem] border border-white/60 bg-white/90 p-6 shadow-lg shadow-slate-200/50 backdrop-blur">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-600">Preguntas frecuentes</div>
              <div className="mt-5 space-y-3">
                {FAQ_ITEMS.map((item) => (
                  <div key={item.question} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="font-semibold text-slate-900">{item.question}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{item.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <nav id="workspace" className="no-print grid grid-cols-2 gap-3 rounded-3xl border border-white/60 bg-white/85 p-3 shadow-lg shadow-slate-200/50 backdrop-blur lg:grid-cols-4">
          {[
            { id: "proyecto", label: "Proyecto", description: "Medidas, piezas y parámetros" },
            { id: "plano", label: "Plano", description: "Distribución y excedentes" },
            { id: "sobrantes", label: "Sobrantes", description: "Biblioteca reutilizable" },
            { id: "compartir", label: "Compartir / Instalar", description: "Enviar, imprimir y Android" },
          ].map((item) => {
            const selected = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openWorkspaceView(item.id as View)}
                className={`rounded-2xl border px-4 py-3 text-left transition ${
                  selected
                    ? "border-emerald-300 bg-emerald-50 shadow-sm"
                    : "border-transparent bg-slate-50 hover:border-slate-200 hover:bg-white"
                }`}
              >
                <div className="font-semibold text-slate-900">{item.label}</div>
                <div className="mt-1 text-sm text-slate-500">{item.description}</div>
              </button>
            );
          })}
        </nav>

        <section className="grid gap-4 lg:grid-cols-4">
          <MetricCard label="Tablero base" value={`${boardWidth}×${boardHeight}`} accent="#10b981" />
          <MetricCard label="Espesor de sierra" value={`${kerf} mm`} accent="#0ea5e9" />
          <MetricCard label="Área pedida" value={formatArea(requestTotals.area)} accent="#8b5cf6" />
          <MetricCard
            label="Excedentes útiles"
            value={result ? String(result.leftovers.length) : "0"}
            accent="#f59e0b"
          />
        </section>

        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-6 print-area">
            {activeView === "proyecto" ? (
              <>
                <SectionCard
                  title="1. Configuración del tablero"
                  subtitle="Ajusta la plancha base, el espesor de corte y las reglas para reutilizar sobrantes."
                  actions={
                    <>
                      <button
                        type="button"
                        onClick={loadExample}
                        className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                      >
                        Cargar ejemplo
                      </button>
                      <button
                        type="button"
                        onClick={runOptimization}
                        className="rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400"
                      >
                        Calcular plano
                      </button>
                    </>
                  }
                >
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <label className="space-y-2 text-sm font-medium text-slate-700">
                      Ancho tablero (mm)
                      <input
                        type="number"
                        min={100}
                        value={boardWidth}
                        onChange={(event) => setBoardWidth(Number(event.target.value) || 0)}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none ring-0 transition focus:border-emerald-400"
                      />
                    </label>
                    <label className="space-y-2 text-sm font-medium text-slate-700">
                      Alto tablero (mm)
                      <input
                        type="number"
                        min={100}
                        value={boardHeight}
                        onChange={(event) => setBoardHeight(Number(event.target.value) || 0)}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-400"
                      />
                    </label>
                    <label className="space-y-2 text-sm font-medium text-slate-700">
                      Espesor de corte (mm)
                      <input
                        type="number"
                        min={0}
                        value={kerf}
                        onChange={(event) => setKerf(Number(event.target.value) || 0)}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-400"
                      />
                    </label>
                    <label className="space-y-2 text-sm font-medium text-slate-700">
                      Lado mínimo para guardar sobrantes (mm)
                      <input
                        type="number"
                        min={0}
                        value={minRemnantSide}
                        onChange={(event) => setMinRemnantSide(Number(event.target.value) || 0)}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-400"
                      />
                    </label>
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-3">
                    <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={allowRotation}
                        onChange={(event) => setAllowRotation(event.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-500"
                      />
                      <span>
                        <strong className="block text-slate-900">Permitir giros automáticos</strong>
                        El algoritmo gira las piezas que no tengan veta bloqueada para mejorar el aprovechamiento.
                      </span>
                    </label>
                    <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={useRemnants}
                        onChange={(event) => setUseRemnants(event.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-500"
                      />
                      <span>
                        <strong className="block text-slate-900">Usar biblioteca de sobrantes</strong>
                        Intenta primero acomodar piezas dentro de los restos guardados antes de abrir un tablero nuevo.
                      </span>
                    </label>
                    <label className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
                      <input
                        type="checkbox"
                        checked={autoOptimize}
                        onChange={(event) => setAutoOptimize(event.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-emerald-300 text-emerald-600"
                      />
                      <span>
                        <strong className="block text-emerald-950">Auto-optimización</strong>
                        Recalcula el plano automáticamente al cambiar medidas, piezas o sobrantes para trabajar más rápido.
                      </span>
                    </label>
                  </div>

                  <label className="mt-4 block space-y-2 text-sm font-medium text-slate-700">
                    Área mínima para guardar excedentes (mm²)
                    <input
                      type="number"
                      min={0}
                      value={minRemnantArea}
                      onChange={(event) => setMinRemnantArea(Number(event.target.value) || 0)}
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-400"
                    />
                  </label>
                </SectionCard>

                <SectionCard
                  title="2. Piezas a cortar"
                  subtitle="Agrega piezas con cantidad, dimensiones y bloqueo de giro para respetar vetas o acabados."
                  actions={
                    <>
                      <button
                        type="button"
                        onClick={clearProject}
                        className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        Reiniciar
                      </button>
                      <button
                        type="button"
                        onClick={addPiece}
                        className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                      >
                        Agregar pieza
                      </button>
                    </>
                  }
                >
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                    <label className="space-y-2 text-sm font-medium text-slate-700 xl:col-span-2">
                      Nombre de la pieza
                      <input
                        type="text"
                        value={pieceForm.name}
                        onChange={(event) => setPieceForm((current) => ({ ...current, name: event.target.value }))}
                        placeholder="Ej: Lateral izquierdo"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-400"
                      />
                    </label>
                    <label className="space-y-2 text-sm font-medium text-slate-700">
                      Ancho (mm)
                      <input
                        type="number"
                        min={1}
                        value={pieceForm.width}
                        onChange={(event) => setPieceForm((current) => ({ ...current, width: event.target.value }))}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-400"
                      />
                    </label>
                    <label className="space-y-2 text-sm font-medium text-slate-700">
                      Alto (mm)
                      <input
                        type="number"
                        min={1}
                        value={pieceForm.height}
                        onChange={(event) => setPieceForm((current) => ({ ...current, height: event.target.value }))}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-400"
                      />
                    </label>
                    <label className="space-y-2 text-sm font-medium text-slate-700">
                      Cantidad
                      <input
                        type="number"
                        min={1}
                        value={pieceForm.quantity}
                        onChange={(event) => setPieceForm((current) => ({ ...current, quantity: event.target.value }))}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-400"
                      />
                    </label>
                  </div>

                  <label className="mt-4 flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={pieceForm.grainLocked}
                      onChange={(event) =>
                        setPieceForm((current) => ({ ...current, grainLocked: event.target.checked }))
                      }
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-500"
                    />
                    <span>
                      <strong className="block text-slate-900">Bloquear giro / respetar veta</strong>
                      Actívalo cuando la pieza no deba rotarse por sentido de veta, acabado o mecanizado.
                    </span>
                  </label>

                  <div className="mt-5 space-y-3">
                    {pieces.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                        Aún no hay piezas cargadas. Usa el formulario superior o el ejemplo rápido.
                      </div>
                    ) : (
                      pieces.map((piece) => (
                        <div
                          key={piece.id}
                          className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">{piece.name}</div>
                            <div className="mt-1 text-sm text-slate-500">
                              {formatMm(piece.width)} x {formatMm(piece.height)} · {piece.grainLocked ? "sin giro" : "girable"}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <div className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1">
                              <button
                                type="button"
                                onClick={() => updateQuantity(piece.id, piece.quantity - 1)}
                                className="rounded-full px-3 py-1 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                              >
                                −
                              </button>
                              <span className="px-3 text-sm font-semibold text-slate-900">{piece.quantity}</span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(piece.id, piece.quantity + 1)}
                                className="rounded-full px-3 py-1 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                              >
                                +
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => removePiece(piece.id)}
                              className="rounded-full border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
                            >
                              Quitar
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </SectionCard>
              </>
            ) : null}

            {activeView === "plano" ? (
              <>
                <SectionCard
                  title="3. Plano de corte optimizado"
                  subtitle="El algoritmo guillotine ubica primero los sobrantes compatibles y luego abre nuevos tableros sólo cuando hace falta."
                  actions={
                    <>
                      <button
                        type="button"
                        onClick={runOptimization}
                        className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                      >
                        Recalcular
                      </button>
                      <button
                        type="button"
                        onClick={saveLeftoversToLibrary}
                        className="rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-amber-950 transition hover:bg-amber-300"
                      >
                        Guardar excedentes
                      </button>
                    </>
                  }
                >
                  {result ? (
                    <div className="space-y-6">
                      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                        <MetricCard
                          label="Aprovechamiento"
                          value={formatPercent(result.metrics.efficiency)}
                          accent="#10b981"
                        />
                        <MetricCard
                          label="Material usado"
                          value={formatArea(result.metrics.usedArea)}
                          accent="#0ea5e9"
                        />
                        <MetricCard
                          label="Tableros nuevos"
                          value={String(result.metrics.boardCount)}
                          accent="#8b5cf6"
                        />
                        <MetricCard
                          label="Sobrantes reutilizados"
                          value={String(result.metrics.remnantCount)}
                          accent="#f59e0b"
                        />
                      </div>

                      {result.sources.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
                          Todavía no se generó un plano válido. Revisa medidas o carga piezas de ejemplo.
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {result.sources.map((source) => (
                            <SourcePreview key={source.id} source={source} />
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-500">
                      Presiona “Calcular plano” para crear la distribución óptima.
                    </div>
                  )}
                </SectionCard>

                {result ? (
                  <SectionCard
                    title="4. Excedentes y alertas"
                    subtitle="Los excedentes útiles se pueden guardar para proyectos futuros y las piezas no ubicadas quedan listadas para revisión."
                  >
                    <div className="grid gap-5 xl:grid-cols-2">
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <h3 className="font-semibold text-slate-900">Excedentes útiles detectados</h3>
                        <div className="mt-3 space-y-3">
                          {result.leftovers.length === 0 ? (
                            <p className="text-sm text-slate-500">No hay excedentes que superen el filtro configurado.</p>
                          ) : (
                            result.leftovers.map((leftover, index) => (
                              <div
                                key={leftover.id}
                                className="rounded-2xl border border-slate-200 bg-white p-3 text-sm"
                              >
                                <div className="font-semibold text-slate-900">Excedente {index + 1}</div>
                                <div className="mt-1 text-slate-600">
                                  {formatMm(leftover.width)} x {formatMm(leftover.height)} · origen: {leftover.sourceLabel}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <h3 className="font-semibold text-slate-900">Piezas sin ubicar</h3>
                        <div className="mt-3 space-y-3">
                          {result.unplaced.length === 0 ? (
                            <p className="text-sm text-slate-500">Todas las piezas fueron asignadas correctamente.</p>
                          ) : (
                            result.unplaced.map((piece) => (
                              <div
                                key={piece.instanceId}
                                className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"
                              >
                                {piece.name} · {formatMm(piece.width)} x {formatMm(piece.height)}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </SectionCard>
                ) : null}
              </>
            ) : null}

            {activeView === "sobrantes" ? (
              <>
                <SectionCard
                  title="5. Biblioteca de sobrantes"
                  subtitle="Registra manualmente restos útiles o guarda los excedentes detectados en el último plano para reutilizarlos automáticamente."
                  actions={
                    <button
                      type="button"
                      onClick={addRemnant}
                      className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                    >
                      Guardar sobrante
                    </button>
                  }
                >
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <label className="space-y-2 text-sm font-medium text-slate-700 xl:col-span-2">
                      Etiqueta
                      <input
                        type="text"
                        value={remnantForm.label}
                        onChange={(event) => setRemnantForm((current) => ({ ...current, label: event.target.value }))}
                        placeholder="Ej: Lateral sobrante cocina"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-400"
                      />
                    </label>
                    <label className="space-y-2 text-sm font-medium text-slate-700">
                      Ancho (mm)
                      <input
                        type="number"
                        min={1}
                        value={remnantForm.width}
                        onChange={(event) => setRemnantForm((current) => ({ ...current, width: event.target.value }))}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-400"
                      />
                    </label>
                    <label className="space-y-2 text-sm font-medium text-slate-700">
                      Alto (mm)
                      <input
                        type="number"
                        min={1}
                        value={remnantForm.height}
                        onChange={(event) => setRemnantForm((current) => ({ ...current, height: event.target.value }))}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-400"
                      />
                    </label>
                  </div>

                  <label className="mt-4 block space-y-2 text-sm font-medium text-slate-700">
                    Notas
                    <textarea
                      value={remnantForm.notes}
                      onChange={(event) => setRemnantForm((current) => ({ ...current, notes: event.target.value }))}
                      placeholder="Color, espesor, proyecto de origen o cualquier observación útil."
                      rows={3}
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-400"
                    />
                  </label>
                </SectionCard>

                <SectionCard
                  title="Inventario disponible"
                  subtitle="Estos restos se consideran automáticamente al calcular el mejor plan si la opción de reutilización está activa."
                >
                  <div className="space-y-4">
                    <label className="block space-y-2 text-sm font-medium text-slate-700">
                      Buscar sobrantes
                      <input
                        type="text"
                        value={remnantSearch}
                        onChange={(event) => setRemnantSearch(event.target.value)}
                        placeholder="Filtra por etiqueta, nota o medida"
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-400"
                      />
                    </label>

                    {remnants.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                        La biblioteca está vacía. Guarda excedentes del plano o agrega sobrantes manualmente.
                      </div>
                    ) : filteredRemnants.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                        No hay coincidencias para el filtro actual.
                      </div>
                    ) : (
                      filteredRemnants.map((remnant) => (
                        <div
                          key={remnant.id}
                          className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">{remnant.label}</div>
                            <div className="mt-1 text-sm text-slate-500">
                              {formatMm(remnant.width)} x {formatMm(remnant.height)} · guardado {formatDate(remnant.createdAt)}
                            </div>
                            {remnant.notes ? (
                              <div className="mt-1 text-sm text-slate-600">{remnant.notes}</div>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteRemnant(remnant.id)}
                            className="rounded-full border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
                          >
                            Eliminar
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </SectionCard>
              </>
            ) : null}

            {activeView === "compartir" ? (
              <>
                <SectionCard
                  title="6. Compartir, imprimir y exportar"
                  subtitle="Envía el resumen del corte por los canales que más uses o genera un archivo para revisar desde tu taller."
                  actions={
                    <>
                      <button
                        type="button"
                        onClick={printPlan}
                        className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                      >
                        Imprimir / Guardar PDF
                      </button>
                      <button
                        type="button"
                        onClick={downloadCsv}
                        className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        Exportar CSV
                      </button>
                    </>
                  }
                >
                  <div className="grid gap-5 xl:grid-cols-[1fr_0.9fr]">
                    <div className="space-y-4">
                      <textarea
                        value={shareText}
                        readOnly
                        rows={14}
                        className="w-full rounded-3xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-700 outline-none"
                      />
                      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        <button
                          type="button"
                          onClick={nativeShare}
                          className="rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400"
                        >
                          Compartir
                        </button>
                        <button
                          type="button"
                          onClick={copySummary}
                          className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          Copiar resumen
                        </button>
                        <button
                          type="button"
                          onClick={() => openShareChannel("email")}
                          className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          Correo
                        </button>
                        <button
                          type="button"
                          onClick={() => openShareChannel("whatsapp")}
                          className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() => openShareChannel("facebook")}
                          className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          Facebook
                        </button>
                        <button
                          type="button"
                          onClick={() => openShareChannel("x")}
                          className="rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          X
                        </button>
                      </div>
                    </div>

                    <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                      <h3 className="text-lg font-semibold text-slate-900">Cómo instalar la app en un smartphone desde tu PC</h3>
                      <div className="mt-4 space-y-4 text-sm leading-6 text-slate-600">
                        <div className="rounded-2xl border border-slate-200 bg-white p-4">
                          <strong className="block text-slate-900">Opción A · Instalar un APK Android</strong>
                          <ol className="mt-2 list-decimal space-y-2 pl-5">
                            <li>Genera el APK desde Android Studio: <span className="font-medium text-slate-900">Build → Build APK(s)</span>.</li>
                            <li>Conecta tu teléfono por USB y activa <span className="font-medium text-slate-900">Transferencia de archivos</span>.</li>
                            <li>Copia el archivo <span className="font-medium text-slate-900">.apk</span> al móvil, por ejemplo en Descargas.</li>
                            <li>En Android habilita <span className="font-medium text-slate-900">Instalar apps desconocidas</span> para tu gestor de archivos.</li>
                            <li>Abre el APK en el teléfono y confirma la instalación.</li>
                          </ol>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-4">
                          <strong className="block text-slate-900">Opción B · Instalar por ADB desde el PC</strong>
                          <ol className="mt-2 list-decimal space-y-2 pl-5">
                            <li>Activa <span className="font-medium text-slate-900">Opciones de desarrollador</span> y <span className="font-medium text-slate-900">Depuración USB</span>.</li>
                            <li>Abre una terminal donde tengas el APK.</li>
                            <li>Ejecuta el comando <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-900">adb install app-debug.apk</code>.</li>
                            <li>Espera el mensaje <span className="font-medium text-slate-900">Success</span> y busca “Corte Seguro” en tu teléfono.</li>
                          </ol>
                        </div>

                        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
                          <strong className="block">Consejo práctico</strong>
                          Si usarás esta versión web, también puedes abrirla en Chrome Android y elegir
                          <span className="font-semibold"> “Añadir a pantalla de inicio”</span> para tener acceso rápido como si fuera una app.
                        </div>
                      </div>
                    </div>
                  </div>
                </SectionCard>
              </>
            ) : null}
          </div>

          <aside className="space-y-6 no-print">
            <SectionCard
              title="Resumen rápido"
              subtitle="Una vista clara de lo que estás cortando, del ahorro obtenido y del material disponible."
            >
              <div className="space-y-4">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <div className="text-sm text-slate-500">Piezas solicitadas</div>
                  <div className="mt-2 text-3xl font-semibold text-slate-900">{requestTotals.quantity}</div>
                  <div className="mt-1 text-sm text-slate-600">Área total: {formatArea(requestTotals.area)}</div>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4">
                  <div className="text-sm text-slate-500">Último cálculo</div>
                  <div className="mt-2 text-lg font-semibold text-slate-900">
                    {result ? `${result.metrics.placedPieces}/${result.metrics.requestedPieces} piezas ubicadas` : "Aún sin cálculo"}
                  </div>
                  <div className="mt-1 text-sm text-slate-600">
                    {result
                      ? `Desperdicio estimado: ${formatArea(result.metrics.wasteArea)}`
                      : "Calcula un plano para ver rendimiento, tableros y excedentes."}
                  </div>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4">
                  <div className="text-sm text-slate-500">Biblioteca reutilizable</div>
                  <div className="mt-2 text-3xl font-semibold text-slate-900">{remnants.length}</div>
                  <div className="mt-1 text-sm text-slate-600">
                    Sobrantes disponibles para reaprovechar antes de cortar un tablero nuevo.
                  </div>
                </div>
              </div>
            </SectionCard>

            <SectionCard
              title="Flujo recomendado"
              subtitle="Úsalo como guía rápida para trabajar con la app desde el diseño hasta la instalación en el móvil."
            >
              <div className="space-y-3 text-sm text-slate-600">
                {[
                  "Define tablero base, espesor de corte y reglas de reutilización.",
                  "Carga las piezas del proyecto con cantidad y bloqueo de veta cuando corresponda.",
                  "Calcula el plano, revisa tableros usados y guarda excedentes útiles.",
                  "Comparte el resumen, imprímelo o expórtalo a CSV para taller y producción.",
                  "Si trabajas con Android nativo, usa la guía para instalar el APK desde tu PC.",
                ].map((step, index) => (
                  <div key={step} className="flex gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                      {index + 1}
                    </div>
                    <div>{step}</div>
                  </div>
                ))}
              </div>
            </SectionCard>
          </aside>
        </div>
      </div>

      {notice ? (
        <div className="no-print fixed bottom-4 right-4 z-50 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-2xl shadow-slate-900/25">
          {notice}
        </div>
      ) : null}
    </div>
  );
}
