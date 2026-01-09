import { Fragment, useMemo, useRef, useState } from "react";
import { Tab } from "@headlessui/react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  LayoutGrid,
  PencilLine,
  Shapes,
  Trash2,
  Type,
  Upload,
} from "lucide-react";
import { useFabricCanvas } from "../hooks/useFabricCanvas";

const BASE_DPI = 150;
const EXPORT_DPI = 300;
const PRINT_SIZE = { width: 12, height: 16 };
const DEFAULT_MOCKUP =
  "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1200&q=80";

const toolTabs = [
  { name: "Products", icon: LayoutGrid },
  { name: "Uploads", icon: Upload },
  { name: "Text", icon: Type },
  { name: "Layers", icon: Layers },
];

const classNames = (...classes) => classes.filter(Boolean).join(" ");

const formatDpiWarning = (dpiValue) => {
  if (!dpiValue) return null;
  return dpiValue < EXPORT_DPI
    ? `Estimated DPI: ${Math.round(dpiValue)} (below 300 DPI)`
    : `Estimated DPI: ${Math.round(dpiValue)} (ready for print)`;
};

const calculateImageDpi = ({ width, height }) => {
  const dpiWidth = width / PRINT_SIZE.width;
  const dpiHeight = height / PRINT_SIZE.height;
  return Math.min(dpiWidth, dpiHeight);
};

const downloadDataUrl = (dataUrl, filename) => {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  link.click();
};

export default function WebPODCustomizer({
  mockupUrl = DEFAULT_MOCKUP,
  productOptions = [
    { id: "classic-tee", name: "Classic Tee" },
    { id: "premium-hoodie", name: "Premium Hoodie" },
    { id: "tote", name: "Canvas Tote" },
  ],
  onExport,
}) {
  const canvasRef = useRef(null);
  const canvasWrapperRef = useRef(null);
  const [selectedProduct, setSelectedProduct] = useState(productOptions[0]?.id);
  const [uploadError, setUploadError] = useState(null);
  const [dpiNote, setDpiNote] = useState(null);
  const [activeTab, setActiveTab] = useState(0);

  const {
    addImage,
    addShape,
    addTextbox,
    deleteActive,
    deleteLayer,
    exportDesign,
    layers,
    activeObjectId,
    moveLayer,
    setActiveLayer,
    toggleVisibility,
    statusMessage,
    clearStatus,
  } = useFabricCanvas({
    canvasRef,
    wrapperRef: canvasWrapperRef,
    baseDpi: BASE_DPI,
    exportDpi: EXPORT_DPI,
    printSize: PRINT_SIZE,
    onSelectionChange: () => setUploadError(null),
  });

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setDpiNote(null);

    if (!file.type.startsWith("image/")) {
      setUploadError("Please upload a valid image file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const src = reader.result;
      if (typeof src !== "string") return;

      const imageElement = new Image();
      imageElement.onload = async () => {
        const dpi = calculateImageDpi({
          width: imageElement.naturalWidth,
          height: imageElement.naturalHeight,
        });
        const warning = dpi < EXPORT_DPI;
        setDpiNote(formatDpiWarning(dpi));
        try {
          await addImage({ src, name: file.name, dpiWarning: warning });
        } catch (error) {
          setUploadError("Unable to add the image. Please try again.");
        }
      };
      imageElement.onerror = () => {
        setUploadError("Image failed to load. Please try a different file.");
      };
      imageElement.src = src;
    };
    reader.onerror = () => {
      setUploadError("File could not be read. Please try again.");
    };
    reader.readAsDataURL(file);
  };

  const handleExport = () => {
    const result = exportDesign();
    if (!result) return;
    downloadDataUrl(result.dataUrl, "pod-design.png");
    if (onExport) {
      onExport(result);
    }
  };

  const sidebarTabs = useMemo(
    () =>
      toolTabs.map((tab) => ({
        ...tab,
        key: tab.name,
      })),
    []
  );

  return (
    <div className="w-full bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col lg:flex-row">
        <aside className="hidden w-72 shrink-0 border-r border-slate-200 bg-slate-50 px-4 py-6 dark:border-slate-800 dark:bg-slate-900 lg:block">
          <div className="mb-6">
            <h1 className="text-lg font-semibold">Web POD Customizer</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Production-ready design studio for print-on-demand.
            </p>
          </div>

          <Tab.Group selectedIndex={activeTab} onChange={setActiveTab}>
            <Tab.List className="flex flex-col gap-2">
              {sidebarTabs.map((tab) => (
                <Tab as={Fragment} key={tab.key}>
                  {({ selected }) => (
                    <button
                      type="button"
                      className={classNames(
                        "flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition",
                        selected
                          ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                          : "bg-white text-slate-600 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                      )}
                    >
                      <tab.icon className="h-4 w-4" />
                      {tab.name}
                    </button>
                  )}
                </Tab>
              ))}
            </Tab.List>
            <Tab.Panels className="mt-6">
              <Tab.Panel>
                <div className="space-y-4">
                  <h2 className="text-sm font-semibold">Products</h2>
                  <div className="space-y-2">
                    {productOptions.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setSelectedProduct(option.id)}
                        className={classNames(
                          "w-full rounded-lg border px-3 py-2 text-left text-sm",
                          selectedProduct === option.id
                            ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                            : "border-slate-200 bg-white text-slate-600 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        )}
                      >
                        {option.name}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Selected product controls mockup and print size presets.
                  </p>
                </div>
              </Tab.Panel>

              <Tab.Panel>
                <div className="space-y-4">
                  <h2 className="text-sm font-semibold">Uploads</h2>
                  <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-sm text-slate-500 transition hover:border-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                    <ImagePlus className="h-6 w-6" />
                    <span>Upload artwork (PNG, JPG)</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleUpload}
                    />
                  </label>
                  {uploadError && (
                    <p className="rounded-lg bg-rose-100 px-3 py-2 text-xs text-rose-700 dark:bg-rose-900/40 dark:text-rose-200">
                      {uploadError}
                    </p>
                  )}
                  {dpiNote && (
                    <p className="rounded-lg bg-amber-100 px-3 py-2 text-xs text-amber-700 dark:bg-amber-900/40 dark:text-amber-200">
                      {dpiNote}
                    </p>
                  )}
                </div>
              </Tab.Panel>

              <Tab.Panel>
                <div className="space-y-4">
                  <h2 className="text-sm font-semibold">Text & Shapes</h2>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => addTextbox()}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <Type className="h-4 w-4" />
                      Add Text
                    </button>
                    <button
                      type="button"
                      onClick={() => addShape("rect")}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <Shapes className="h-4 w-4" />
                      Rectangle
                    </button>
                    <button
                      type="button"
                      onClick={() => addShape("circle")}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <Shapes className="h-4 w-4" />
                      Circle
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={deleteActive}
                    className="flex items-center gap-2 rounded-lg bg-rose-500 px-3 py-2 text-sm font-medium text-white hover:bg-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete selected
                  </button>
                </div>
              </Tab.Panel>

              <Tab.Panel>
                <div className="space-y-4">
                  <h2 className="text-sm font-semibold">Layers</h2>
                  <div className="space-y-2">
                    {layers.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        Add an object to start layering.
                      </p>
                    ) : (
                      layers.map((layer) => (
                        <div
                          key={layer.id}
                          className={classNames(
                            "flex items-center justify-between rounded-lg border px-3 py-2 text-sm",
                            activeObjectId === layer.id
                              ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900"
                              : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveLayer(layer.id)}
                            className="flex flex-1 items-center gap-2 text-left"
                          >
                            <PencilLine className="h-4 w-4" />
                            <span>{layer.name}</span>
                          </button>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => moveLayer(layer.id, "up")}
                              className="rounded-md p-1 text-slate-500 hover:text-slate-900"
                            >
                              <ArrowUp className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveLayer(layer.id, "down")}
                              className="rounded-md p-1 text-slate-500 hover:text-slate-900"
                            >
                              <ArrowDown className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleVisibility(layer.id)}
                              className="rounded-md p-1 text-slate-500 hover:text-slate-900"
                            >
                              {layer.visible ? (
                                <Eye className="h-4 w-4" />
                              ) : (
                                <EyeOff className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteLayer(layer.id)}
                              className="rounded-md p-1 text-rose-400 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </Tab.Panel>
            </Tab.Panels>
          </Tab.Group>
        </aside>

        <main className="flex flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {selectedProduct
                  ? productOptions.find((option) => option.id === selectedProduct)
                      ?.name
                  : "Custom Product"}
              </p>
              <h2 className="text-xl font-semibold">Design Preview</h2>
            </div>
            <button
              type="button"
              onClick={handleExport}
              className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
            >
              <Upload className="h-4 w-4" />
              Export 300 DPI
            </button>
          </header>

          <div className="flex flex-1 flex-col gap-6 px-6 py-6">
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
              <div
                className="relative mx-auto aspect-[3/4] w-full max-w-3xl rounded-3xl bg-center bg-no-repeat p-6 shadow-xl"
                style={{
                  backgroundImage: `url(${mockupUrl})`,
                  backgroundSize: "cover",
                }}
              >
                <div
                  ref={canvasWrapperRef}
                  className="absolute inset-6 rounded-2xl bg-white/80 shadow-2xl backdrop-blur"
                >
                  <canvas
                    ref={canvasRef}
                    className="h-full w-full mix-blend-multiply"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-semibold">Safe Zone</h3>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  The dashed border marks the safe print zone. Keep critical
                  artwork inside this area to avoid trimming.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-semibold">Export</h3>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  Exports include a 300 DPI PNG plus JSON metadata for backend
                  re-rendering.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-semibold">Tip</h3>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  Drag, resize, or rotate any object. Use the Layers panel to
                  adjust stacking and visibility.
                </p>
              </div>
            </div>

            {statusMessage && (
              <div
                className={classNames(
                  "rounded-2xl border px-4 py-3 text-sm",
                  statusMessage.tone === "warning"
                    ? "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-700 dark:bg-amber-900/40 dark:text-amber-200"
                    : statusMessage.tone === "error"
                    ? "border-rose-200 bg-rose-100 text-rose-700 dark:border-rose-800 dark:bg-rose-900/40 dark:text-rose-200"
                    : "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                )}
              >
                <div className="flex items-center justify-between gap-4">
                  <span>{statusMessage.message}</span>
                  <button
                    type="button"
                    onClick={clearStatus}
                    className="text-xs text-slate-500 hover:text-slate-900"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      <nav className="sticky bottom-0 z-20 border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80 lg:hidden">
        <div className="flex items-center justify-between">
          {sidebarTabs.map((tab, index) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(index)}
              className={classNames(
                "flex flex-1 flex-col items-center gap-1 rounded-lg px-2 py-2 text-xs",
                activeTab === index
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "text-slate-500"
              )}
            >
              <tab.icon className="h-4 w-4" />
              {tab.name}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
