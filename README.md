# കരിയാത്തൻ കാവിൽ
Next.js App Router family event PWA. Node 22.9 or later.

Run `npm run typecheck` to check the app, seed script, and service worker. The dev and build scripts compile `pwa/sw.ts` to `public/sw.js` for the browser.

Participant, achiever, and executive forms accept JPG, PNG, WebP, or AVIF photos up to 20 MB. Select a crop or keep the original framing. The browser reduces the image to a maximum edge of 1,200 pixels and queues the compressed file for Cloudinary. The workspace gallery shows photos attached to the selected event and lets editors reuse them in other records. The reader can share an event link, open its schedule, send feedback, and install the PWA in supported browsers. The interface uses the locally hosted Chilanka and Gayathri fonts under their Open Font Licenses in `public/fonts`.

1. Copy `.env.example` to `.env.local` and set the Atlas connection URI, a random `AUTH_SECRET`, and a strong admin password. `MONGODB_DATABASE` defaults to `KKSangamam` on the configured cluster. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the server environment. Photos go into the `KKSangamam` asset folder in a Cloudinary environment using dynamic folders. Allow your deployment IP in Atlas.
2. `npm install`, `npm run seed`, `npm run dev`. Open http://localhost:3000. For service worker testing use `npm run build && npm start` (HTTPS required outside localhost).
3. Login with configured admin credentials. Create other users and annual events in the admin interface. Initial event starts at 10:00, editable in Events. No real participant or program data is included.
4. Excel import uses first worksheet, exact lowercase field headers shown in the UI. Programs use minutes; participant and event names are free text. Import appends records.
5. Open the production app online once so the service worker can cache the offline page. If the server becomes unreachable, use **Try again** to reload the requested page or **Open cached app** to access previously cached data. Cached data and queued edits are stored in IndexedDB. Sync on reconnect, reopen or manually. Photo uploads are queued as files. Keep the same account until synchronization finishes. Public feedback is queued separately from authenticated operations.

## Limitations / deployment checks
Verify authentication, roles, photo uploads, mobile drag/drop, PWA installation and offline behavior before use. UI Malayalam translation is partial; remaining labels and validation messages need translation. The hero is CSS artwork, not a cultural photograph. Navigation uses one app shell rather than separate URL routes. Styling uses CSS rather than Tailwind. Auth uses signed cookies rather than Auth.js. Offline cache is device-local and not encrypted; use trusted devices only. Concurrent edits use last-write-wins, not conflict resolution; operation deduplication is not transactional. Public feedback needs production rate limiting and abuse protection. Photo URLs are public Cloudinary URLs; obtain consent. Add automated tests, transactional sync, account lifecycle safeguards and production monitoring before deployment. No automatic background sync when app is closed.

## Coordinator permissions
Coordinators can add, edit, delete and import participants and programs from Excel, and manage achievers. Excel imports and offline replay use the same authorized save endpoint. Executive members, events, users and feedback administration remain Admin-only. All authenticated roles can reorder and complete programs.
