import serverless from 'serverless-http';
import { createApp, errorHandler } from './app.js';

/**
 * Wrap the Express API as a handler that takes Lambda-style events.
 * The app is built once per warm instance.
 */
export function createHandler(store, appOptions) {
  let ready;
  const init = async () => {
    const app = await createApp(store, appOptions);
    app.use(errorHandler);
    return serverless(app);
  };
  return async (event, context) => {
    ready ??= init().catch((err) => {
      ready = undefined; // don't cache a failed start
      throw err;
    });
    return (await ready)(event, context);
  };
}
