import { solve } from './logic.js'
self.onmessage = ({ data }) => self.postMessage(solve(data))
