const q = new URLSearchParams(location.search);
if (q.has('preview')) import('./preview').then((m) => m.preview(q));
