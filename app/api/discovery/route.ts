import { db,responseError } from '@/lib/server';
import { seedCatalogue } from '@/lib/seed';
import { catalogue } from '@/lib/catalogue';
export async function GET(){try{if(!process.env.TURSO_DATABASE_URL)return Response.json(catalogue.map(s=>({id:s.id,version:1,data:s.data})),{headers:{'Cache-Control':'no-store'}});await seedCatalogue();const sources=await db().prepare("SELECT id,version,data FROM entities WHERE kind='source' AND deleted=0").all<any>();return Response.json(sources.results.map(r=>({id:r.id,version:r.version,data:JSON.parse(r.data)})),{headers:{'Cache-Control':'no-store'}});}catch(e){return responseError(e);}}
