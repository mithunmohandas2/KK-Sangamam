import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";

export class PhotoConfigurationError extends Error {}

export async function uploadPhoto(buffer: Buffer, publicId?: string) {
  const {
    CLOUDINARY_CLOUD_NAME: cloud_name,
    CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: api_secret,
  } = process.env;
  if (!cloud_name || !api_key || !api_secret) {
    throw new PhotoConfigurationError("Photo uploads are not configured.");
  }
  cloudinary.config({ cloud_name, api_key, api_secret });

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        asset_folder: "KKSangamam",
        resource_type: "image",
        allowed_formats: ["jpg", "png", "webp"],
        ...(publicId ? { public_id: publicId } : {}),
      },
      (error, upload) => {
        if (upload) resolve(upload);
        else reject(error ?? new Error("Cloudinary returned no upload result"));
      },
    ).end(buffer);
  });
  return result.secure_url;
}
