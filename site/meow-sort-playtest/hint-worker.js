'use strict';

importScripts('engine.js');

self.onmessage = ({ data: board }) => {
  const hint = self.catSortEngine.hint(board);
  self.postMessage(hint ? { kind: hint.kind, index: hint.index } : null);
};
