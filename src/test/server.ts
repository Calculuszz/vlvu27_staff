import { setupServer } from "msw/node";

/** Add handlers per test with `server.use(...)`; requests without one fail the test. */
export const server = setupServer();
