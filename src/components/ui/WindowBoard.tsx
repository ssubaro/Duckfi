"use client";

import {
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type PointerActivationConstraint,
  type PointerSensorOptions,
  type ScreenReaderInstructions,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { saveLayout } from "@/app/(app)/layout-actions";
import { INICIO_WINDOWS, moveWindow, normalizeLayout, type WindowId } from "@/lib/domain/layout";
import { withoutKeyDown, type WindowDragHandle } from "./Window";

export interface WindowRenderProps {
  minimized: boolean;
  onToggleMinimize: () => void;
  dragHandle: WindowDragHandle;
}

export interface WindowBoardProps {
  screen: "inicio";
  /** Saved layout. Read once on mount: afterwards the local (optimistic) state is authoritative. */
  initial: { order: string[]; minimized: string[] };
  /** Window titles, for the drag handle label and the screen reader announcements. */
  titles: Record<WindowId, string>;
  windows: Record<WindowId, (props: WindowRenderProps) => ReactNode>;
  className?: string;
  /** Ventanas que no se dibujan (p. ej. vales sin cuenta); siguen en el orden guardado. */
  omit?: readonly WindowId[];
}

interface BoardLayout {
  order: WindowId[];
  minimized: WindowId[];
}

const SAVE_ERROR = "No se guardó el orden";

/**
 * PointerSensor that ignores touch: on touch the pointer event fires before touchstart, so a
 * plain PointerSensor would capture every touch and the long-press TouchSensor would never run.
 */
class MouseAndPenSensor extends PointerSensor {
  static activators = [
    {
      eventName: "onPointerDown" as const,
      handler: (
        { nativeEvent: event }: ReactPointerEvent,
        { onActivation }: PointerSensorOptions,
      ): boolean => {
        // Same checks as PointerSensor, plus: touch goes to the long-press TouchSensor.
        if (!event.isPrimary || event.button !== 0 || event.pointerType === "touch") return false;
        onActivation?.({ event });
        return true;
      },
    },
  ];
}

const TOUCH_CONSTRAINT: PointerActivationConstraint = { delay: 250, tolerance: 8 };
const POINTER_CONSTRAINT: PointerActivationConstraint = { distance: 6 };
/**
 * The bar is also the minimize button: a click up to this long after a drag ends is the drop,
 * not a toggle. dnd-kit only swallows clicks for 50 ms, and iOS may deliver it later.
 */
const DRAG_CLICK_GUARD_MS = 400;

/** Remembers when the last drag ended; only called from dnd-kit and click handlers. */
function createDragClickGuard() {
  let lastDragEnd = Number.NEGATIVE_INFINITY;
  return {
    markDragEnd() {
      lastDragEnd = Date.now();
    },
    shouldIgnoreClick() {
      return Date.now() - lastDragEnd <= DRAG_CLICK_GUARD_MS;
    },
  };
}

const SCREEN_READER_INSTRUCTIONS: ScreenReaderInstructions = {
  draggable:
    "Para mover una ventana, presiona espacio o enter, usa las flechas y presiona espacio para soltar. Escape cancela.",
};

function SortableWindow({
  id,
  title,
  render,
  minimized,
  onToggleMinimize,
  shouldIgnoreClick,
}: {
  id: WindowId;
  title: string;
  render: WindowBoardProps["windows"][WindowId];
  minimized: boolean;
  onToggleMinimize: () => void;
  shouldIgnoreClick: () => boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
  } = useSortable({ id, attributes: { roleDescription: "ventana movible" } });

  return (
    <div
      ref={setNodeRef}
      data-window-id={id}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.45 : undefined,
        // Drop target ring (mockup DashRetro): only on the window under the dragged one.
        outline: isOver && !isDragging ? "2px dashed var(--accent)" : undefined,
        outlineOffset: isOver && !isDragging ? 3 : undefined,
        position: "relative",
        zIndex: isDragging ? 1 : undefined,
      }}
    >
      {render({
        minimized,
        onToggleMinimize,
        dragHandle: {
          label: `Mover ${title}`,
          attributes,
          listeners,
          bindActivator: setActivatorNodeRef,
          // The whole bar drags too (long press / mouse drag); the keyboard stays on the grip.
          barListeners: withoutKeyDown(listeners),
          shouldIgnoreClick,
        },
      })}
    </div>
  );
}

/**
 * Reorderable, minimizable windows: long press on touch or drag with mouse/pen anywhere on the
 * title bar (or the ⠿ grip), or keyboard (space, arrows, space) on the grip. A short tap or
 * click on the bar still minimizes. Each change is applied at once and saved with
 * saveLayout; if the latest save fails, the board returns to the last saved layout.
 */
export function WindowBoard({
  screen,
  initial,
  titles,
  windows,
  className,
  omit,
}: WindowBoardProps) {
  const [layout, setLayout] = useState<BoardLayout>(
    () => normalizeLayout(initial, INICIO_WINDOWS) as BoardLayout,
  );
  const [error, setError] = useState("");
  // Stable id: dnd-kit's own counter differs between server and client renders.
  const dndId = useId();
  // Last layout the server confirmed, and the number of the latest save sent.
  const confirmedRef = useRef(layout);
  const latestSaveRef = useRef(0);
  // When the last drag ended, to ignore the click that follows a drop on the bar.
  const [dragClickGuard] = useState(createDragClickGuard);

  const sensors = useSensors(
    useSensor(TouchSensor, { activationConstraint: TOUCH_CONSTRAINT }),
    useSensor(MouseAndPenSensor, { activationConstraint: POINTER_CONSTRAINT }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function apply(next: BoardLayout) {
    setLayout(next);
    setError("");
    const seq = ++latestSaveRef.current;
    const onFailure = () => {
      // An older save failing must not undo a newer change: only the latest one reverts.
      if (seq !== latestSaveRef.current) return;
      setLayout(confirmedRef.current);
      setError(SAVE_ERROR);
    };
    saveLayout({ screen, order: next.order, minimized: next.minimized }).then((result) => {
      if (result.ok) {
        // Server Actions run one after another, so the latest success is the stored layout.
        confirmedRef.current = next;
      } else {
        onFailure();
      }
    }, onFailure);
  }

  function toggleMinimized(id: WindowId) {
    const minimized = layout.minimized.includes(id)
      ? layout.minimized.filter((m) => m !== id)
      : [...layout.minimized, id];
    apply({ order: layout.order, minimized });
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    dragClickGuard.markDragEnd();
    if (!over || active.id === over.id) return;
    const order = moveWindow(layout.order, String(active.id), String(over.id)) as WindowId[];
    apply({ order, minimized: layout.minimized });
  }

  // Lo visible: las omitidas no entran a la lista arrastrable ni a las posiciones anunciadas.
  const visible = layout.order.filter((id) => !omit?.includes(id));
  const total = visible.length;
  const titleOf = (id: UniqueIdentifier) => titles[id as WindowId] ?? String(id);
  const positionOf = (id: UniqueIdentifier) => visible.indexOf(id as WindowId) + 1;

  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Tomaste ${titleOf(active.id)}. Está en la posición ${positionOf(active.id)} de ${total}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${titleOf(active.id)} está sobre la posición ${positionOf(over.id)} de ${total}.`
        : `${titleOf(active.id)} ya no está sobre una posición.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `Moviste ${titleOf(active.id)} a la posición ${positionOf(over.id)} de ${total}`
        : `Soltaste ${titleOf(active.id)}.`,
    onDragCancel: ({ active }) =>
      `Cancelaste el movimiento. ${titleOf(active.id)} sigue en la posición ${positionOf(active.id)} de ${total}.`,
  };

  return (
    <>
      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
        onDragCancel={dragClickGuard.markDragEnd}
        accessibility={{ announcements, screenReaderInstructions: SCREEN_READER_INSTRUCTIONS }}
      >
        <SortableContext items={visible} strategy={verticalListSortingStrategy}>
          <div className={className ?? "flex flex-col gap-4"}>
            {visible.map((id) => (
              <SortableWindow
                key={id}
                id={id}
                title={titles[id]}
                render={windows[id]}
                minimized={layout.minimized.includes(id)}
                onToggleMinimize={() => toggleMinimized(id)}
                shouldIgnoreClick={dragClickGuard.shouldIgnoreClick}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <p role="status" aria-live="polite" className="text-sm font-semibold text-(--warn)">
        {error}
      </p>
    </>
  );
}
