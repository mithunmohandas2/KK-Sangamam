"use client";

import { useState } from "react";

const letters = typeof Intl.Segmenter === "function" ? new Intl.Segmenter() : undefined;

export default function PersonAvatar({ name, photo, onPreview }: {
  name?: string;
  photo?: string;
  onPreview?: () => void;
}) {
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const text = name?.trim() || "?";
  const initial = (letters?.segment(text).containing(0)?.segment || Array.from(text)[0]).toUpperCase();
  if (photo && photo !== failedPhoto) {
    const image = <img src={photo} alt="" loading="lazy" onError={() => setFailedPhoto(photo)} />;
    if (onPreview) {
      return <button type="button" className="person-avatar" title={`View photo of ${text}`}
        aria-label={`View photo of ${text}`} onClick={onPreview}>{image}</button>;
    }
    return <span className="person-avatar" aria-hidden="true">{image}</span>;
  }
  return <span className="person-avatar" aria-hidden="true">{initial}</span>;
}
