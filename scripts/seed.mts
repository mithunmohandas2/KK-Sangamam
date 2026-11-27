import { MongoClient } from 'mongodb';
import bcrypt from 'bcryptjs';

const { ADMIN_PASSWORD, ADMIN_USERNAME, MONGODB_URI, MONGODB_DATABASE } = process.env;
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) throw Error('Set strong ADMIN_PASSWORD');
if (!MONGODB_URI) throw Error('Configure MONGODB_URI');

const client = new MongoClient(MONGODB_URI);
try {
  const db = client.db(MONGODB_DATABASE || 'KKSangamam');
  await db.collection('users').createIndex({ username: 1 }, { unique: true });
  await db.collection('users').updateOne(
    { username: ADMIN_USERNAME || 'admin' },
    { $setOnInsert: { role: 'Admin', active: true, passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12) } },
    { upsert: true },
  );
  await db.collection<{ _id: string }>('events').updateOne(
    { _id: '2026' },
    {
      $setOnInsert: {
        name: 'കരിയാത്തൻ കാവിൽ',
        date: '2026-12-27',
        venue: 'Koduvally Service Co-operative operative Bank, Koduvally, Keralam 673572',
        map: 'https://maps.app.goo.gl/g7KpF5aXDgZDnvZB9',
        start: '10:00',
      },
    },
    { upsert: true },
  );
} finally {
  await client.close();
}
