import express from 'express';
import { buildApp } from './bootstrap.js';

const app = express();
let innerPromise;

function getInner() {
  if (!innerPromise) {
    innerPromise = buildApp().catch((err) => {
      innerPromise = null;
      throw err;
    });
  }
  return innerPromise;
}

app.use(async (req, res, next) => {
  try {
    const inner = await getInner();
    inner(req, res, next);
  } catch (err) {
    next(err);
  }
});

export default app;
