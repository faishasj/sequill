/**
 * @jest-environment jsdom
 */
import { toLoggedError, watchErrors } from "@utils";

describe("toLoggedError", () => {
  it("takes an error's name, message and stack", () => {
    const error = new TypeError("x is undefined");
    expect(toLoggedError(error)).toEqual({ message: "TypeError: x is undefined", stack: error.stack });
  });

  it("writes anything else as a message", () => {
    expect(toLoggedError("Oops")).toEqual({ message: "Oops" });
    expect(toLoggedError({ code: 3 })).toEqual({ message: '{"code":3}' });
    expect(toLoggedError(undefined)).toEqual({ message: "undefined" });
  });
});

describe("watchErrors", () => {
  const dispatchError = (init: ErrorEventInit) => window.dispatchEvent(new ErrorEvent("error", init));

  it("logs uncaught errors and unhandled rejections until stopped", () => {
    const log = jest.fn();
    const stop = watchErrors(window, log);
    const error = new Error("Boom");
    dispatchError({ error, message: "Uncaught Error: Boom" });
    const rejection = new Event("unhandledrejection") as PromiseRejectionEvent;
    Object.defineProperty(rejection, "reason", { value: "No file" });
    window.dispatchEvent(rejection);
    stop();
    dispatchError({ message: "After" });
    expect(log.mock.calls).toEqual([[{ message: "Error: Boom", stack: error.stack }], [{ message: "No file" }]]);
  });

  it("falls back to the event's message, and skips ResizeObserver loops", () => {
    const log = jest.fn();
    const stop = watchErrors(window, log);
    dispatchError({ message: "Script error." });
    dispatchError({ message: "ResizeObserver loop completed with undelivered notifications." });
    stop();
    expect(log.mock.calls).toEqual([[{ message: "Script error." }]]);
  });
});
