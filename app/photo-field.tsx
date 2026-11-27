"use client";

import { ImagePlus, Maximize2, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import toast from "react-hot-toast";
import { checkPhoto, photoAccept, preparePhoto, type CropArea } from "../lib/prepare-photo";
import Dialog from "./dialog";

const aspects = { "1:1": 1, "4:5": 4 / 5, "4:3": 4 / 3, "3:2": 3 / 2, "16:9": 16 / 9, "9:16": 9 / 16, "Free": 0, "Original": 0 } as const;
type Aspect = keyof typeof aspects;
type PhotoSource = { url: string; name: string };
const clamp = (value: number) => Math.max(0, Math.min(1, value));

function usePreview(file?: File) {
  const [source, setSource] = useState<{ file: File; url: string }>();
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setSource({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return file && source?.file === file ? source.url : "";
}

function CropDialog({ file, onClose, onPrepared }: {
  file: File;
  onClose: () => void;
  onPrepared: (file: File) => void;
}) {
  const titleId = useId();
  const source = usePreview(file);
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [size, setSize] = useState<{ width: number; height: number }>();
  const [aspect, setAspect] = useState<Aspect>("1:1");
  const [zoom, setZoom] = useState(1);
  const [freeSize, setFreeSize] = useState({ width: 0.8, height: 0.8 });
  const [position, setPosition] = useState({ x: 0.5, y: 0.5 });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const ratio = aspects[aspect];
  const cropping = aspect !== "Original";
  const free = aspect === "Free";
  let area: CropArea | undefined;
  if (size) {
    const width = free ? size.width * freeSize.width : ratio ? Math.min(size.width, size.height * ratio) / zoom : size.width;
    const height = free ? size.height * freeSize.height : ratio ? width / ratio : size.height;
    area = { x: (size.width - width) * position.x, y: (size.height - height) * position.y, width, height };
  }
  const previewScale = area ? Math.min(1, area.width / area.height) : 1;

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current || !area || !size || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const scale = event.currentTarget.clientWidth / area.width;
    const xRange = (size.width - area.width) * scale;
    const yRange = (size.height - area.height) * scale;
    const start = drag.current;
    setPosition({
      x: xRange ? clamp(start.x - (event.clientX - start.left) / xRange) : start.x,
      y: yRange ? clamp(start.y - (event.clientY - start.top) / yRange) : start.y,
    });
  }

  async function apply() {
    if (!area || !image.current || busy || failed) return;
    setBusy(true);
    setErrorMessage("");
    try {
      onPrepared(await preparePhoto(file, image.current, area));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not prepare the photo.");
      setBusy(false);
    }
  }

  return (
    <Dialog titleId={titleId} className="crop-dialog" onClose={() => { if (!busy) onClose(); }}>
      <div className="dialog-content">
        <div className="dialog-heading">
          <h2 id={titleId}>Crop photo</h2>
          <button type="button" className="icon-button" aria-label="Close crop editor" onClick={onClose} disabled={busy}><X /></button>
        </div>
        <label>Aspect ratio
          <select value={aspect} onChange={(event) => setAspect(event.target.value as Aspect)} disabled={busy}>
            {Object.keys(aspects).map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <div className="crop-preview" data-cropping={cropping}
          style={{ width: `min(100%, ${22 * previewScale}rem, ${40 * previewScale}dvh)`, aspectRatio: area ? area.width / area.height : 1 }}
          onPointerDown={(event) => {
            if (!cropping || !area || !event.isPrimary || event.button !== 0 || busy) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { ...position, left: event.clientX, top: event.clientY };
          }}
          onPointerMove={move} onLostPointerCapture={() => { drag.current = null; }}>
          {source && <img ref={image} src={source} alt="Photo crop preview" draggable={false}
            onLoad={(event) => setSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            onError={() => setFailed(true)}
            style={area && size ? {
              width: `${size.width / area.width * 100}%`,
              height: `${size.height / area.height * 100}%`,
              left: `${-area.x / area.width * 100}%`,
              top: `${-area.y / area.height * 100}%`,
            } : { visibility: "hidden" }} />}
        </div>
        {failed && <p role="alert">This photo could not be opened. Choose another file.</p>}
        {errorMessage && <p role="alert">{errorMessage}</p>}
        {cropping && <fieldset className="crop-controls" disabled={!area || busy || failed}>
          {free ? <>
            <label>Crop width <input type="range" min="0.05" max="1" step="0.01" value={freeSize.width}
              onChange={(event) => setFreeSize({ ...freeSize, width: Number(event.target.value) })} /></label>
            <label>Crop height <input type="range" min="0.05" max="1" step="0.01" value={freeSize.height}
              onChange={(event) => setFreeSize({ ...freeSize, height: Number(event.target.value) })} /></label>
          </> : <label>Zoom <input type="range" min="1" max="4" step="0.01" value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))} /></label>}
          <label>Horizontal position <input type="range" min="0" max="1" step="0.01" value={position.x}
            disabled={size?.width === area?.width}
            onChange={(event) => setPosition({ ...position, x: Number(event.target.value) })} /></label>
          <label>Vertical position <input type="range" min="0" max="1" step="0.01" value={position.y}
            disabled={size?.height === area?.height}
            onChange={(event) => setPosition({ ...position, y: Number(event.target.value) })} /></label>
        </fieldset>}
        <div className="form-actions">
          <button type="button" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="primary" disabled={!area || busy || failed} onClick={apply}>
            {busy ? "Preparing…" : "Use photo"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export function PhotoViewer({ photo, onClose }: { photo: PhotoSource; onClose: () => void }) {
  const titleId = useId();
  return (
    <Dialog titleId={titleId} className="photo-viewer" onClose={onClose}>
      <div className="photo-viewer-content">
        <div className="dialog-heading">
          <h2 id={titleId}>{photo.name}</h2>
          <button type="button" className="icon-button" aria-label="Close photo" onClick={onClose}><X /></button>
        </div>
        <img src={photo.url} alt={photo.name} />
      </div>
    </Dialog>
  );
}

export default function PhotoField({ existing, prepared, photos, onPrepare, onUse }: {
  existing?: string;
  prepared?: File;
  photos: PhotoSource[];
  onPrepare: (file?: File) => void;
  onUse: (url: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [crop, setCrop] = useState<File>();
  const [view, setView] = useState<PhotoSource>();
  const preview = usePreview(prepared) || existing;

  return (
    <fieldset className="photo-field">
      <legend>Photo</legend>
      <div className="photo-field-row">
        {preview && <button type="button" className="photo-preview" aria-label="View photo"
          onClick={() => setView({ url: preview, name: "Photo preview" })}>
          <img src={preview} alt="" /><Maximize2 size={14} aria-hidden="true" />
        </button>}
        <div className="photo-field-controls">
          <input ref={input} type="file" accept={photoAccept} hidden onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (!file) return;
            try { checkPhoto(file); setCrop(file); }
            catch (error) { toast.error(error instanceof Error ? error.message : "Choose another photo."); }
          }} />
          <div className="form-actions">
            <button type="button" onClick={() => input.current?.click()}>
              <ImagePlus size={16} aria-hidden="true" /> {preview ? "Replace photo" : "Choose photo"}
            </button>
            {preview && <button type="button" onClick={() => prepared ? onPrepare(undefined) : onUse("")}>
              {prepared && existing ? "Keep previous" : "Remove"}
            </button>}
          </div>
          {prepared && <small>{Math.max(1, Math.round(prepared.size / 1024))} KB · Ready to save</small>}
          {photos.length > 0 && <label>Choose from gallery
            <select value="" onChange={(event) => { if (event.target.value) onUse(event.target.value); }}>
              <option value="">Select a photo</option>
              {photos.map((photo) => <option key={photo.url} value={photo.url}>{photo.name}</option>)}
            </select>
          </label>}
        </div>
      </div>
      {crop && <CropDialog file={crop} onClose={() => setCrop(undefined)}
        onPrepared={(file) => { onPrepare(file); setCrop(undefined); }} />}
      {view && <PhotoViewer photo={view} onClose={() => setView(undefined)} />}
    </fieldset>
  );
}
