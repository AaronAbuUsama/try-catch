# @dao/try-catch

[![JSR](https://jsr.io/badges/@dao/try-catch)](https://jsr.io/@dao/try-catch)
[![JSR Score](https://jsr.io/badges/@dao/try-catch/score)](https://jsr.io/@dao/try-catch)

Type-safe error handling for TypeScript. Replace try-catch blocks with discriminated unions.

## Biome Plugin

Enforce `tryCatch`/`tryCatchSync` instead of raw try-catch blocks.

```jsonc
{
  "plugins": ["@dao/try-catch/no-raw"]
}
```

## Installation

```bash
# Deno
deno add jsr:@dao/try-catch

# Bun
bunx jsr add @dao/try-catch

# npm
npx jsr add @dao/try-catch

# pnpm
pnpm dlx jsr add @dao/try-catch
```

## Why?

Traditional try-catch has problems:

1. **Errors are untyped** - `catch (e)` gives you `unknown`
2. **Control flow is implicit** - exceptions jump to catch blocks unexpectedly
3. **Easy to forget handling** - nothing forces you to handle errors
4. **Verbose** - try-catch blocks add ceremony

This library provides a `Result` type that makes error handling:

- **Type-safe** - errors are fully typed
- **Explicit** - you must check for errors before accessing data
- **Concise** - no try-catch blocks needed

## Usage

### Basic Example

```ts
import { tryCatch } from "@dao/try-catch";

const result = await tryCatch(fetch("/api/users"));

if (result.error) {
  console.error("Failed:", result.error.message);
  return;
}

// TypeScript knows result.data is Response here
const users = await result.data.json();
```

### Synchronous Operations

```ts
import { tryCatchSync } from "@dao/try-catch";

const result = tryCatchSync(() => JSON.parse(userInput));

if (result.error) {
  return { valid: false, error: "Invalid JSON" };
}

return { valid: true, data: result.data };
```

### Typed Errors

The real power comes from typed errors:

```ts
import { tryCatch, type Result } from "@dao/try-catch";

// Define your error types
class NetworkError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "NetworkError";
  }
}

class ValidationError extends Error {
  constructor(
    public field: string,
    message: string,
  ) {
    super(message);
    this.name = "ValidationError";
  }
}

// Use union types for comprehensive error handling
type ApiError = NetworkError | ValidationError;

async function createUser(data: UserInput): Promise<Result<User, ApiError>> {
  // Validate locally first
  if (!data.email.includes("@")) {
    return {
      data: null,
      error: new ValidationError("email", "Invalid email format"),
    };
  }

  // Make API call with typed error
  const result = await tryCatch<Response, NetworkError>(
    fetch("/api/users", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  );

  // Handle only the errors we expect - let unexpected ones bubble up
  if (result.error) {
    if (result.error instanceof NetworkError) {
      return result;
    }
    throw result.error; // Unexpected error, rethrow
  }

  if (!result.data.ok) {
    return {
      data: null,
      error: new NetworkError(result.data.status, "Request failed"),
    };
  }

  const jsonResult = await tryCatch<User, ValidationError>(result.data.json());

  if (jsonResult.error) {
    if (jsonResult.error instanceof ValidationError) {
      return jsonResult;
    }
    throw jsonResult.error; // Unexpected error, rethrow
  }

  return jsonResult;
}

// Usage - TypeScript knows all possible error types
const result = await createUser({ email: "test@example.com", name: "Test" });

if (result.error) {
  if (result.error instanceof ValidationError) {
    showFieldError(result.error.field, result.error.message);
  } else if (result.error instanceof NetworkError) {
    if (result.error.statusCode === 409) {
      showError("User already exists");
    } else {
      showError("Network error, please try again");
    }
  }
  return;
}

console.log("Created user:", result.data.id);
```

### Discriminated Union Errors

For exhaustive error handling, use discriminated unions:

```ts
import { tryCatchSync, type Result } from "@dao/try-catch";

// Tag-based discrimination
class NotFoundError extends Error {
  readonly _tag = "NotFoundError" as const;
}

class PermissionError extends Error {
  readonly _tag = "PermissionError" as const;
}

class RateLimitError extends Error {
  readonly _tag = "RateLimitError" as const;
  constructor(public retryAfter: number) {
    super(`Rate limited. Retry after ${retryAfter}s`);
  }
}

type AppError = NotFoundError | PermissionError | RateLimitError;

function handleError(result: Result<Data, AppError>) {
  if (!result.error) return;

  // Map of known errors to their handlers
  const handlers = {
    NotFoundError: () => redirect("/404"),
    PermissionError: () => redirect("/login"),
    RateLimitError: (e: RateLimitError) => showRetryMessage(e.retryAfter),
  } as const;

  const handler = handlers[result.error.name as keyof typeof handlers];
  if (handler) return handler(result.error);

  // Unknown error - don't swallow it, let it bubble up
  // This ensures we catch bugs where unexpected errors occur
  throw result.error;
}
```

## API Reference

### `tryCatch<T, E = Error>(promise: Promise<T>): Promise<Result<T, E>>`

Wraps an async operation and returns a `Result`.

### `tryCatchSync<T, E = Error>(fn: () => T): Result<T, E>`

Wraps a synchronous operation and returns a `Result`.

### `Result<T, E = Error>`

```ts
type Result<T, E = Error> = { data: T; error: null } | { data: null; error: E };
```

A discriminated union where either `data` is present and `error` is `null`, or `error` is present and `data` is `null`.

## License

MIT
