/**
 * @module
 *
 * A TypeScript-first error handling library that replaces try-catch blocks with
 * type-safe Result types. Inspired by Rust's Result pattern, this library provides
 * discriminated unions for explicit error handling without exception overhead.
 *
 * @example Basic usage with async operations
 * ```ts
 * import { tryCatch } from "@dao/try-catch";
 *
 * const result = await tryCatch(fetch("/api/users"));
 *
 * if (result.error) {
 *   console.error("Failed to fetch:", result.error.message);
 *   return;
 * }
 *
 * console.log("Users:", result.data);
 * ```
 *
 * @example Type-safe error handling with custom error types
 * ```ts
 * import { tryCatch, type Result } from "@dao/try-catch";
 *
 * class NetworkError extends Error {
 *   constructor(public statusCode: number, message: string) {
 *     super(message);
 *     this.name = "NetworkError";
 *   }
 * }
 *
 * class ValidationError extends Error {
 *   constructor(public field: string, message: string) {
 *     super(message);
 *     this.name = "ValidationError";
 *   }
 * }
 *
 * type ApiError = NetworkError | ValidationError;
 *
 * async function fetchUser(id: string): Promise<Result<User, ApiError>> {
 *   const result = await tryCatch<Response, NetworkError>(
 *     fetch(`/api/users/${id}`)
 *   );
 *
 *   // Handle only expected errors - let unexpected ones bubble up
 *   if (result.error) {
 *     if (result.error instanceof NetworkError) {
 *       return result;
 *     }
 *     throw result.error; // Unexpected error, rethrow
 *   }
 *
 *   if (!result.data.ok) {
 *     return {
 *       data: null,
 *       error: new NetworkError(result.data.status, "Request failed")
 *     };
 *   }
 *
 *   const jsonResult = await tryCatch<User, ValidationError>(result.data.json());
 *
 *   if (jsonResult.error) {
 *     if (jsonResult.error instanceof ValidationError) {
 *       return jsonResult;
 *     }
 *     throw jsonResult.error; // Unexpected error, rethrow
 *   }
 *
 *   return jsonResult;
 * }
 * ```
 */

// ============================================================================
// Result Type & Utilities
// ============================================================================

/**
 * Represents a successful operation containing the resolved value.
 *
 * @typeParam T - The type of the successful data
 *
 * @example
 * ```ts
 * const success: Success<number> = { data: 42, error: null };
 * ```
 */
export type Success<T> = {
  data: T;
  error: null;
};

/**
 * Represents a failed operation containing the error.
 *
 * @typeParam E - The type of the error, defaults to Error
 *
 * @example
 * ```ts
 * const failure: Failure<NetworkError> = {
 *   data: null,
 *   error: new NetworkError(500, "Internal server error")
 * };
 * ```
 */
export type Failure<E> = {
  data: null;
  error: E;
};

/**
 * A discriminated union representing either a successful result with data
 * or a failed result with an error. This pattern enables exhaustive type
 * checking and eliminates the need for try-catch blocks.
 *
 * The `Result` type uses `null` as a discriminator, allowing TypeScript to
 * narrow the type based on checking either `data` or `error` for nullability.
 *
 * @typeParam T - The type of the successful data
 * @typeParam E - The type of the error, defaults to Error
 *
 * @example Basic type narrowing
 * ```ts
 * function handleResult(result: Result<string>) {
 *   if (result.error) {
 *     // TypeScript knows: result.data is null, result.error is Error
 *     console.error(result.error.message);
 *     return;
 *   }
 *   // TypeScript knows: result.data is string, result.error is null
 *   console.log(result.data.toUpperCase());
 * }
 * ```
 *
 * @example With custom error types
 * ```ts
 * type FetchError = { code: number; message: string };
 * type UserResult = Result<User, FetchError>;
 *
 * const result: UserResult = await fetchUser(id);
 * if (result.error) {
 *   // result.error is typed as FetchError
 *   if (result.error.code === 404) {
 *     return createUser();
 *   }
 * }
 * ```
 *
 * @example Union error types for comprehensive handling
 * ```ts
 * class NotFoundError extends Error { kind = "not_found" as const; }
 * class PermissionError extends Error { kind = "permission" as const; }
 * class ValidationError extends Error { kind = "validation" as const; }
 *
 * type AppError = NotFoundError | PermissionError | ValidationError;
 *
 * function handleError(result: Result<Data, AppError>) {
 *   if (result.error) {
 *     switch (result.error.kind) {
 *       case "not_found": return redirect("/404");
 *       case "permission": return redirect("/login");
 *       case "validation": return showErrors(result.error);
 *     }
 *   }
 * }
 * ```
 */
export type Result<T, E = Error> = Success<T> | Failure<E>;

/**
 * Wraps an async operation and returns a discriminated union containing either
 * the resolved value or the captured error. Eliminates try-catch blocks and
 * encourages explicit handling of both success and failure cases.
 *
 * @typeParam T - The type of the resolved promise value
 * @typeParam E - The type of the error, defaults to Error
 *
 * @param promise - The promise to wrap
 * @returns A promise that resolves to a Result containing either data or error
 *
 * @example Basic fetch with error handling
 * ```ts
 * const result = await tryCatch(fetch("/api/data"));
 *
 * if (result.error) {
 *   console.error("Network error:", result.error);
 *   return;
 * }
 *
 * const data = await result.data.json();
 * ```
 *
 * @example Typed errors for API calls
 * ```ts
 * interface ApiError {
 *   code: string;
 *   message: string;
 *   details?: Record<string, string[]>;
 * }
 *
 * const result = await tryCatch<User, ApiError>(
 *   api.getUser(userId)
 * );
 *
 * if (result.error) {
 *   // result.error is typed as ApiError
 *   if (result.error.code === "USER_NOT_FOUND") {
 *     return null;
 *   }
 *   throw result.error;
 * }
 *
 * // result.data is typed as User
 * return result.data;
 * ```
 *
 * @example Chaining multiple async operations
 * ```ts
 * async function processOrder(orderId: string) {
 *   const orderResult = await tryCatch(fetchOrder(orderId));
 *   if (orderResult.error) {
 *     return { success: false, error: "Failed to fetch order" };
 *   }
 *
 *   const paymentResult = await tryCatch(
 *     processPayment(orderResult.data.total)
 *   );
 *   if (paymentResult.error) {
 *     return { success: false, error: "Payment failed" };
 *   }
 *
 *   const shipResult = await tryCatch(
 *     scheduleShipment(orderResult.data.items)
 *   );
 *   if (shipResult.error) {
 *     await refundPayment(paymentResult.data.transactionId);
 *     return { success: false, error: "Shipment scheduling failed" };
 *   }
 *
 *   return { success: true, data: shipResult.data };
 * }
 * ```
 *
 * @example With async/await and destructuring
 * ```ts
 * const { data: user, error } = await tryCatch(getUser(id));
 *
 * if (error) {
 *   logger.error("Failed to get user", { id, error });
 *   return null;
 * }
 *
 * return user;
 * ```
 */
export async function tryCatch<T, E = Error>(
  promise: Promise<T>,
): Promise<Result<T, E>> {
  try {
    const data = await promise;
    return { data, error: null };
  } catch (error) {
    return { data: null, error: error as E };
  }
}

/**
 * Synchronous counterpart to tryCatch. Evaluates a function and returns
 * its value or the thrown error as a Result without bubbling exceptions.
 *
 * @typeParam T - The return type of the function
 * @typeParam E - The type of the error, defaults to Error
 *
 * @param fn - The function to execute
 * @returns A Result containing either the return value or the thrown error
 *
 * @example Parsing JSON safely
 * ```ts
 * const result = tryCatchSync(() => JSON.parse(userInput));
 *
 * if (result.error) {
 *   console.error("Invalid JSON:", result.error.message);
 *   return defaultConfig;
 * }
 *
 * return result.data;
 * ```
 *
 * @example With typed errors for validation
 * ```ts
 * class ValidationError extends Error {
 *   constructor(public field: string, message: string) {
 *     super(message);
 *   }
 * }
 *
 * function validateEmail(email: string): string {
 *   if (!email.includes("@")) {
 *     throw new ValidationError("email", "Invalid email format");
 *   }
 *   return email.toLowerCase().trim();
 * }
 *
 * const result = tryCatchSync<string, ValidationError>(
 *   () => validateEmail(input)
 * );
 *
 * if (result.error) {
 *   // result.error is typed as ValidationError
 *   showFieldError(result.error.field, result.error.message);
 *   return;
 * }
 *
 * submitForm({ email: result.data });
 * ```
 *
 * @example File operations with Bun
 * ```ts
 * const result = tryCatchSync(() =>
 *   JSON.parse(Bun.file("config.json").text())
 * );
 *
 * if (result.error) {
 *   console.warn("Config not found, using defaults");
 *   return defaultConfig;
 * }
 *
 * return { ...defaultConfig, ...result.data };
 * ```
 *
 * @example Type narrowing with union errors
 * ```ts
 * class ParseError extends Error { readonly _tag = "ParseError"; }
 * class RangeError extends Error { readonly _tag = "RangeError"; }
 *
 * type ConfigError = ParseError | RangeError;
 *
 * function loadPort(): number {
 *   const raw = Bun.env.PORT;
 *   if (!raw) throw new ParseError("PORT not set");
 *
 *   const port = Number.parseInt(raw, 10);
 *   if (Number.isNaN(port)) throw new ParseError("PORT is not a number");
 *   if (port < 1 || port > 65535) throw new RangeError("PORT out of range");
 *
 *   return port;
 * }
 *
 * const result = tryCatchSync<number, ConfigError>(loadPort);
 *
 * if (result.error) {
 *   switch (result.error._tag) {
 *     case "ParseError":
 *       console.error("Configuration error:", result.error.message);
 *       break;
 *     case "RangeError":
 *       console.error("Invalid port range:", result.error.message);
 *       break;
 *   }
 *   process.exit(1);
 * }
 *
 * console.log(`Starting server on port ${result.data}`);
 * ```
 */
export function tryCatchSync<T, E = Error>(fn: () => T): Result<T, E> {
  try {
    const data = fn();
    return { data, error: null };
  } catch (error) {
    return { data: null, error: error as E };
  }
}
