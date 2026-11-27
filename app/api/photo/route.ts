import { session, sameOrigin } from '../../../lib/server';
import { NextResponse } from 'next/server';
import { PhotoConfigurationError, uploadPhoto } from '../../../lib/cloudinary-photo';

export async function POST(req: Request) {
  const user = await session();
  if (!sameOrigin(req) || !user || user.role === 'Member') {
    return NextResponse.json({}, { status: 403 });
  }

  const file = (await req.formData()).get('photo');
  if (!(file instanceof File) || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5000000) {
    return NextResponse.json({ error: 'Invalid image' }, { status: 400 });
  }

  try {
    const url = await uploadPhoto(Buffer.from(await file.arrayBuffer()));
    return NextResponse.json({ url });
  } catch (error) {
    if (error instanceof PhotoConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    throw error;
  }
}
