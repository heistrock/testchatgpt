import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fabric } from "fabric";

const DEFAULT_SAFE_ZONE_PADDING = 0.08;

const generateId = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `id_${Math.random().toString(36).slice(2, 10)}`;
};

const getObjectName = (object) => {
  if (object?.data?.displayName) return object.data.displayName;
  if (object?.type === "textbox") return "Text";
  if (object?.type === "image") return "Image";
  if (object?.type === "rect") return "Rectangle";
  if (object?.type === "circle") return "Circle";
  return "Layer";
};

export const useFabricCanvas = ({
  canvasRef,
  wrapperRef,
  baseDpi,
  exportDpi,
  printSize,
  safeZonePadding = DEFAULT_SAFE_ZONE_PADDING,
  onSelectionChange,
}) => {
  const [canvas, setCanvas] = useState(null);
  const [layers, setLayers] = useState([]);
  const [activeObjectId, setActiveObjectId] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);
  const safeZoneRef = useRef(null);

  const canvasSize = useMemo(() => {
    return {
      width: Math.round(printSize.width * baseDpi),
      height: Math.round(printSize.height * baseDpi),
    };
  }, [baseDpi, printSize.height, printSize.width]);

  const syncLayers = useCallback(
    (active = canvas?.getActiveObject()) => {
      if (!canvas) return;
      const objects = canvas
        .getObjects()
        .filter((object) => object?.data?.role !== "guide");
      const nextLayers = objects.map((object) => ({
        id: object.data?.id,
        name: getObjectName(object),
        visible: object.visible,
        type: object.type,
      }));
      setLayers(nextLayers);
      setActiveObjectId(active?.data?.id ?? null);
      if (onSelectionChange) {
        onSelectionChange(active ?? null);
      }
    },
    [canvas, onSelectionChange]
  );

  const keepObjectInBounds = useCallback(
    (object) => {
      if (!canvas || !object) return;
      const { width, height } = canvasSize;
      object.setCoords();
      const bounds = object.getBoundingRect(true, true);
      let { left, top } = object;

      if (bounds.left < 0) {
        left -= bounds.left;
      }
      if (bounds.top < 0) {
        top -= bounds.top;
      }
      if (bounds.left + bounds.width > width) {
        left -= bounds.left + bounds.width - width;
      }
      if (bounds.top + bounds.height > height) {
        top -= bounds.top + bounds.height - height;
      }

      object.set({ left, top });
      object.setCoords();
    },
    [canvas, canvasSize]
  );

  const setCanvasMessage = useCallback((message, tone = "info") => {
    setStatusMessage({ message, tone });
  }, []);

  useEffect(() => {
    if (!canvasRef.current) return;
    const instance = new fabric.Canvas(canvasRef.current, {
      width: canvasSize.width,
      height: canvasSize.height,
      backgroundColor: "#ffffff",
      preserveObjectStacking: true,
      selection: true,
    });

    instance.setControlsVisibility({ mtr: true });

    const safeZone = new fabric.Rect({
      left: canvasSize.width * safeZonePadding,
      top: canvasSize.height * safeZonePadding,
      width: canvasSize.width * (1 - safeZonePadding * 2),
      height: canvasSize.height * (1 - safeZonePadding * 2),
      fill: "rgba(0,0,0,0)",
      stroke: "#94a3b8",
      strokeDashArray: [12, 12],
      selectable: false,
      evented: false,
      hoverCursor: "default",
    });
    safeZone.data = { role: "guide" };
    safeZone.excludeFromExport = true;
    safeZoneRef.current = safeZone;
    instance.add(safeZone);
    instance.sendToBack(safeZone);

    instance.on("object:added", () => syncLayers());
    instance.on("object:removed", () => syncLayers());
    instance.on("object:modified", ({ target }) => {
      keepObjectInBounds(target);
      syncLayers();
    });
    instance.on("object:moving", ({ target }) => keepObjectInBounds(target));
    instance.on("object:scaling", ({ target }) => keepObjectInBounds(target));
    instance.on("object:rotating", ({ target }) => keepObjectInBounds(target));
    instance.on("selection:created", ({ selected }) => {
      syncLayers(selected?.[0]);
    });
    instance.on("selection:updated", ({ selected }) => {
      syncLayers(selected?.[0]);
    });
    instance.on("selection:cleared", () => {
      syncLayers(null);
    });

    setCanvas(instance);
    syncLayers();

    return () => {
      instance.dispose();
    };
  }, [canvasRef, canvasSize, keepObjectInBounds, safeZonePadding, syncLayers]);

  useEffect(() => {
    if (!canvas || !wrapperRef?.current) return;
    const wrapper = wrapperRef.current;

    const updateSize = () => {
      const width = wrapper.clientWidth;
      const height = width * (canvasSize.height / canvasSize.width);
      const scale = width / canvasSize.width;
      canvas.setDimensions({ width, height }, { cssOnly: true });
      canvas.setViewportTransform([scale, 0, 0, scale, 0, 0]);
      canvas.requestRenderAll();
    };

    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(wrapper);

    return () => observer.disconnect();
  }, [canvas, canvasSize.height, canvasSize.width, wrapperRef]);

  const addTextbox = useCallback(
    (textValue = "New Text") => {
      if (!canvas) return;
      const textbox = new fabric.Textbox(textValue, {
        left: canvasSize.width * 0.2,
        top: canvasSize.height * 0.2,
        fontSize: 64,
        fill: "#111827",
        fontFamily: "Inter, sans-serif",
      });
      textbox.data = { id: generateId(), displayName: "Text", role: "asset" };
      canvas.add(textbox);
      canvas.setActiveObject(textbox);
      canvas.requestRenderAll();
    },
    [canvas, canvasSize.height, canvasSize.width]
  );

  const addShape = useCallback(
    (shape) => {
      if (!canvas) return;
      let object = null;
      if (shape === "rect") {
        object = new fabric.Rect({
          left: canvasSize.width * 0.25,
          top: canvasSize.height * 0.25,
          width: 300,
          height: 200,
          fill: "#38bdf8",
          rx: 16,
          ry: 16,
        });
      }
      if (shape === "circle") {
        object = new fabric.Circle({
          left: canvasSize.width * 0.35,
          top: canvasSize.height * 0.3,
          radius: 140,
          fill: "#a855f7",
        });
      }
      if (!object) return;
      object.data = {
        id: generateId(),
        displayName: shape === "rect" ? "Rectangle" : "Circle",
        role: "asset",
      };
      canvas.add(object);
      canvas.setActiveObject(object);
      canvas.requestRenderAll();
    },
    [canvas, canvasSize.height, canvasSize.width]
  );

  const addImage = useCallback(
    async ({ src, name, dpiWarning }) => {
      if (!canvas) return;
      return new Promise((resolve, reject) => {
        fabric.Image.fromURL(
          src,
          (img) => {
            if (!img) {
              const error = new Error("Image could not be loaded.");
              setCanvasMessage(error.message, "error");
              reject(error);
              return;
            }
            img.set({
              left: canvasSize.width * 0.15,
              top: canvasSize.height * 0.15,
              scaleX: 0.5,
              scaleY: 0.5,
            });
            img.data = {
              id: generateId(),
              displayName: name || "Upload",
              role: "asset",
              dpiWarning,
            };
            canvas.add(img);
            canvas.setActiveObject(img);
            canvas.requestRenderAll();
            if (dpiWarning) {
              setCanvasMessage(
                "Uploaded image is below 300 DPI for the print size. Consider using a higher-resolution asset.",
                "warning"
              );
            }
            resolve(img);
          },
          { crossOrigin: "anonymous" }
        );
      });
    },
    [canvas, canvasSize.height, canvasSize.width, setCanvasMessage]
  );

  const deleteActive = useCallback(() => {
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (active) {
      canvas.remove(active);
      canvas.requestRenderAll();
    }
  }, [canvas]);

  const setActiveLayer = useCallback(
    (id) => {
      if (!canvas) return;
      const target = canvas
        .getObjects()
        .find((object) => object.data?.id === id);
      if (target) {
        canvas.setActiveObject(target);
        canvas.requestRenderAll();
      }
    },
    [canvas]
  );

  const toggleVisibility = useCallback(
    (id) => {
      if (!canvas) return;
      const target = canvas
        .getObjects()
        .find((object) => object.data?.id === id);
      if (target) {
        target.set("visible", !target.visible);
        canvas.requestRenderAll();
        syncLayers(target);
      }
    },
    [canvas, syncLayers]
  );

  const moveLayer = useCallback(
    (id, direction) => {
      if (!canvas) return;
      const objects = canvas
        .getObjects()
        .filter((object) => object?.data?.role !== "guide");
      const target = objects.find((object) => object.data?.id === id);
      if (!target) return;
      if (direction === "up") {
        canvas.bringForward(target);
      } else {
        canvas.sendBackwards(target);
      }
      canvas.requestRenderAll();
      syncLayers(target);
    },
    [canvas, syncLayers]
  );

  const deleteLayer = useCallback(
    (id) => {
      if (!canvas) return;
      const target = canvas
        .getObjects()
        .find((object) => object.data?.id === id);
      if (target) {
        canvas.remove(target);
        canvas.requestRenderAll();
      }
    },
    [canvas]
  );

  const exportDesign = useCallback(() => {
    if (!canvas) return null;
    const multiplier = exportDpi / baseDpi;
    const dataUrl = canvas.toDataURL({
      format: "png",
      multiplier,
    });
    const json = canvas.toJSON(["data", "selectable"]);
    const exportSchema = {
      metadata: {
        printSize,
        baseDpi,
        exportDpi,
      },
      objects: json.objects
        .filter((object) => object?.data?.role !== "guide")
        .map((object) => ({
          id: object.data?.id,
          name: object.data?.displayName,
          type: object.type,
          left: object.left,
          top: object.top,
          scaleX: object.scaleX,
          scaleY: object.scaleY,
          angle: object.angle,
          fill: object.fill,
          fontFamily: object.fontFamily,
          fontSize: object.fontSize,
          text: object.text,
          src: object.src,
          visible: object.visible,
        })),
    };

    return { dataUrl, json: exportSchema };
  }, [baseDpi, canvas, exportDpi, printSize]);

  const clearStatus = useCallback(() => setStatusMessage(null), []);

  return {
    canvas,
    canvasSize,
    layers,
    activeObjectId,
    addTextbox,
    addShape,
    addImage,
    deleteActive,
    exportDesign,
    setActiveLayer,
    toggleVisibility,
    moveLayer,
    deleteLayer,
    statusMessage,
    setCanvasMessage,
    clearStatus,
  };
};
