import { movedTo } from '../lib/moved.ts';

const target = movedTo(window.location.pathname, window.location.search);
if (target) window.location.replace(target);
