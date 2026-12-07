import { route } from '../src/http.ts';
export default route(['GET'], async () => ({ status: 'up', time: new Date().toISOString() }));
