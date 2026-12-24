import { docs } from '../lib/docs';
import { index } from '../lib/search-index';

/** What the search looks through. */
export const GET = () => new Response(JSON.stringify(index(docs)), { headers: { 'Content-Type': 'application/json' } });
