import { session, sameOrigin } from '../../../lib/server';
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const user = await session();
  if (!sameOrigin(req) || !user || user.role === 'Member') {
    return NextResponse.json({}, { status: 403 });
  }

  const file = (await req.formData()).get('photo');
  if (!(file instanceof File) || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5000000) {
    return NextResponse.json({ error: 'Invalid image' }, { status: 400 });
  }

  const {
    CLOUDINARY_CLOUD_NAME: cloud_name,
    CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: api_secret,
  } = process.env;
  if (!cloud_name || !api_key || !api_secret) {
    return NextResponse.json({ error: 'Photo uploads are not configured' }, { status: 503 });
  }
  cloudinary.config({ cloud_name, api_key, api_secret });

  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        asset_folder: 'KKSangamam',
        resource_type: 'image',
        allowed_formats: ['jpg', 'png', 'webp'],
      },
      (error, upload) => {
        if (upload) resolve(upload);
        else reject(error ?? new Error('Cloudinary returned no upload result'));
      },
    ).end(buffer);
  });
  return NextResponse.json({ url: result.secure_url });
}
