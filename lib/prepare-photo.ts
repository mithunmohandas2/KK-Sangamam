export const photoAccept = "image/jpeg,image/png,image/webp,image/avif,.avif";
const maxSourceBytes = 20 * 1024 * 1024;
const maxUploadBytes = 4 * 1024 * 1024;
const maxEdge = 1200;

export type CropArea = { x: number; y: number; width: number; height: number };

export function checkPhoto(file: File) {
  if (!file.size || !/\.(jpe?g|png|webp|avif)$/i.test(file.name) && !photoAccept.split(",").includes(file.type)) {
    throw new Error("Choose a JPG, PNG, WebP or AVIF photo.");
  }
  if (file.size > maxSourceBytes) throw new Error("Choose a photo up to 20 MB.");
}

export async function preparePhoto(file: File, image: HTMLImageElement, area: CropArea) {
  const scale = Math.min(1, maxEdge / Math.max(area.width, area.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(area.width * scale));
  canvas.height = Math.max(1, Math.round(area.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser could not prepare the photo.");
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);

  const encode = (type: string, quality?: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  let result = await encode("image/webp", 0.76);
  if (!result || result.size > maxUploadBytes) {
    // A browser without WebP encoding may return PNG. Keep it when it fits.
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    result = await encode("image/jpeg", 0.73);
  }
  if (!result || !result.size || result.size > maxUploadBytes) {
    throw new Error("The photo could not be compressed. Choose a smaller image.");
  }

  const extension = result.type === "image/webp" ? "webp" : result.type === "image/png" ? "png" : "jpg";
  return new File([result], `${file.name.replace(/\.[^.]+$/, "") || "photo"}.${extension}`, { type: result.type });
}
