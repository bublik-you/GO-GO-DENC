import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { cityCenter, citySize, type Point } from "../data/city";
import { useLocalStorage } from "./useLocalStorage";

type View = Point & { zoom: number };
type Size = { width: number; height: number };
type Pointer = { start: Point; current: Point };

const overview: View = { ...cityCenter, zoom: 1 };
const zoomLimit = 4;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

function readView(value: unknown): View | null {
  const point = value as Partial<View> | null;
  if (typeof point?.x !== "number" || typeof point.y !== "number" || typeof point.zoom !== "number"
    || !Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(point.zoom)) return null;
  return { x: point.x, y: point.y, zoom: clamp(point.zoom, 1, zoomLimit) };
}

function fitScale(size: Size) {
  return Math.min(size.width / citySize.width, size.height / citySize.height);
}

function restrict(view: View, size: Size): View {
  const zoom = clamp(view.zoom, 1, zoomLimit);
  const scale = fitScale(size) * zoom;
  const halfWidth = Math.min(cityCenter.x, size.width / (2 * scale));
  const halfHeight = Math.min(cityCenter.y, size.height / (2 * scale));
  return {
    x: clamp(view.x, halfWidth, citySize.width - halfWidth),
    y: clamp(view.y, halfHeight, citySize.height - halfHeight),
    zoom,
  };
}

function initialView(size: Size): View {
  if (size.width >= 560) return overview;
  return { x: 374, y: cityCenter.y, zoom: clamp(size.height / (fitScale(size) * citySize.height), 2.18, 2.55) };
}

function zoomAround(view: View, size: Size, start: Point, end: Point, factor: number) {
  const nextZoom = clamp(view.zoom * factor, 1, zoomLimit);
  const fit = fitScale(size);
  const scale = fit * view.zoom;
  const nextScale = fit * nextZoom;
  const center = { x: size.width / 2, y: size.height / 2 };
  return restrict({
    x: view.x + (start.x - center.x) / scale - (end.x - center.x) / nextScale,
    y: view.y + (start.y - center.y) / scale - (end.y - center.y) / nextScale,
    zoom: nextZoom,
  }, size);
}

const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function useCityCamera(focus?: Point) {
  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>({ width: 960, height: 560 });
  const [saved, save] = useLocalStorage<View | null>("denc.city.view", null, readView);
  const [dragView, setDragView] = useState<View | null>(null);
  const [moving, setMoving] = useState(false);
  const base = restrict(dragView ?? saved ?? initialView(size), size);
  const latest = useRef(base);
  latest.current = base;
  const pointers = useRef(new Map<number, Pointer>());
  const dragged = useRef(false);
  const center = { x: size.width / 2, y: size.height / 2 };
  const focusZoom = size.width < 560 ? 2.94 : 1.48;
  const view = focus ? restrict({ ...focus, zoom: Math.max(base.zoom, focusZoom) }, size) : base;
  const scale = fitScale(size) * view.zoom;
  const transform = `translate(${center.x - view.x * scale}px, ${center.y - view.y * scale}px) scale(${scale})`;

  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    function measure() {
      if (!element) return;
      const { clientWidth: width, clientHeight: height } = element;
      if (width && height) setSize((old) => old.width === width && old.height === height ? old : { width, height });
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const focused = Boolean(focus);
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    function wheel(event: WheelEvent) {
      event.preventDefault();
      if (focused || pointers.current.size) return;
      const bounds = element!.getBoundingClientRect();
      const point = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      const next = zoomAround(latest.current, size, point, point, Math.exp(-delta * .0017));
      latest.current = next;
      save(next);
    }
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [focused, size, save]);

  function change(next: View, persist: boolean) {
    const clipped = restrict(next, size);
    latest.current = clipped;
    if (persist) {
      save(clipped);
      setDragView(null);
    } else {
      setDragView(clipped);
    }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (focus || (event.pointerType === "mouse" && event.button !== 0)) return;
    if (!pointers.current.size) dragged.current = false;
    const point = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, { start: point, current: point });
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const pointer = pointers.current.get(event.pointerId);
    if (!pointer || focus) return;
    const current = { x: event.clientX, y: event.clientY };
    const previous = pointer.current;
    pointer.current = current;
    const partner = [...pointers.current.entries()].find(([id]) => id !== event.pointerId)?.[1];

    if (!dragged.current && !partner && distance(pointer.start, current) < 5) return;
    if (!dragged.current) {
      dragged.current = true;
      setMoving(true);
    }
    event.currentTarget.setPointerCapture(event.pointerId);

    const view = latest.current;
    if (partner) {
      const bounds = event.currentTarget.getBoundingClientRect();
      const oldCenter = midpoint(previous, partner.current);
      const newCenter = midpoint(current, partner.current);
      const start = { x: oldCenter.x - bounds.left, y: oldCenter.y - bounds.top };
      const end = { x: newCenter.x - bounds.left, y: newCenter.y - bounds.top };
      const factor = distance(current, partner.current) / Math.max(1, distance(previous, partner.current));
      change(zoomAround(view, size, start, end, factor), false);
    } else {
      const px = fitScale(size) * view.zoom;
      change({ ...view, x: view.x - (current.x - previous.x) / px, y: view.y - (current.y - previous.y) / px }, false);
    }
  }

  function endPointer(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(event.pointerId) || pointers.current.size || !dragged.current) return;
    change(latest.current, true);
    setMoving(false);
  }

  function onClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (event.detail && dragged.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function zoom(factor: number) {
    change(zoomAround(latest.current, size, center, center, factor), true);
  }

  function locate(point: Point) {
    change({ ...point, zoom: Math.max(latest.current.zoom, focusZoom) }, true);
  }

  function makeVisible(point: Point) {
    const view = latest.current;
    const px = fitScale(size) * view.zoom;
    if (Math.abs(point.x - view.x) * px > size.width / 2 - 30
      || Math.abs(point.y - view.y) * px > size.height / 2 - 40) locate(point);
  }

  function reset() {
    change(overview, true);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (focus) return;
    const view = latest.current;
    const step = 55 / (fitScale(size) * view.zoom);
    switch (event.key) {
      case "ArrowLeft": change({ ...view, x: view.x - step }, true); break;
      case "ArrowRight": change({ ...view, x: view.x + step }, true); break;
      case "ArrowUp": change({ ...view, y: view.y - step }, true); break;
      case "ArrowDown": change({ ...view, y: view.y + step }, true); break;
      case "+": case "=": zoom(1.23); break;
      case "-": zoom(1 / 1.23); break;
      case "Home": reset(); break;
      default: return;
    }
    event.preventDefault();
  }

  return {
    viewport, view, transform, moving, zoom, locate, makeVisible, reset,
    canZoomIn: view.zoom < zoomLimit,
    canZoomOut: view.zoom > 1,
    handlers: {
      onPointerDown, onPointerMove, onPointerUp: endPointer, onPointerCancel: endPointer,
      onLostPointerCapture: (event: PointerEvent<HTMLDivElement>) => {
        if (event.target === event.currentTarget) endPointer(event);
      },
      onClickCapture, onKeyDown,
      onPointerLeave: (event: PointerEvent<HTMLDivElement>) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) endPointer(event);
      },
    },
  };
}
