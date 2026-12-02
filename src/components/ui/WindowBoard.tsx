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
import type { WindowDragHandle } from "./Window";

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
}: {
  id: WindowId;
  title: string;
  render: WindowBoardProps["windows"][WindowId];
  minimized: boolean;
  onToggleMinimize: () => void;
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
        },
      })}
    </div>
  );
}

/**
 * Reorderable, minimizable windows: long press on touch, drag with mouse/pen, or keyboard
 * (space, arrows, space) on the ⠿ grip. Each change is applied at once and saved with
 * saveLayout; if the latest save fails, the board returns to the last saved layout.
 */
export function WindowBoard({ screen, initial, titles, windows, className }: WindowBoardProps) {
  const [layout, setLayout] = useState<BoardLayout>(
    () => normalizeLayout(initial, INICIO_WINDOWS) as BoardLayout,
  );
  const [error, setError] = useState("");
  // Stable id: dnd-kit's own counter differs between server and client renders.
  const dndId = useId();
  // Last layout the server confirmed, and the number of the latest save sent.
  const confirmedRef = useRef(layout);
  const latestSaveRef = useRef(0);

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
    if (!over || active.id === over.id) return;
    const order = moveWindow(layout.order, String(active.id), String(over.id)) as WindowId[];
    apply({ order, minimized: layout.minimized });
  }

  const total = layout.order.length;
  const titleOf = (id: UniqueIdentifier) => titles[id as WindowId] ?? String(id);
  const positionOf = (id: UniqueIdentifier) => layout.order.indexOf(id as WindowId) + 1;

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
        accessibility={{ announcements, screenReaderInstructions: SCREEN_READER_INSTRUCTIONS }}
      >
        <SortableContext items={layout.order} strategy={verticalListSortingStrategy}>
          <div className={className ?? "flex flex-col gap-4"}>
            {layout.order.map((id) => (
              <SortableWindow
                key={id}
                id={id}
                title={titles[id]}
                render={windows[id]}
                minimized={layout.minimized.includes(id)}
                onToggleMinimize={() => toggleMinimized(id)}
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
