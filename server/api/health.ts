import { route } from '../src/http.js';
export default route(['GET'], async () => ({ status: 'up', time: new Date().toISOString() }));
