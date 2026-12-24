// Makes the sounds beside the game, so that nothing stutters. main thread: { id, v } -> { id, v, data }.
import { make } from './recipes.js';
onmessage = ({ data: { id, v } }) => { const data = make(id, v); postMessage({ id, v, data }, [data.buffer]); };
