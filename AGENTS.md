# AGENTS.md

## Responsibility

- This package hosts one application-specific database-framework runtime as a
  persistent WASI reactor inside a Database Durable Object.
- TypeScript owns Durable Object lifecycle, FIFO admission, opaque RPC byte
  transfer, completion correlation, limits, and the synchronous storage host
  ABI.
- Swift opens `DBContainer` with the application-selected framework features
  and delegates opaque context and request bytes to an application-owned
  session. It does not interpret DatabaseWire, authentication principals,
  remote operations, persistent server jobs, or server administration.
- This package depends on `database-framework` and `storage-kit`. It must not
  depend on any `database-server` product or link Hummingbird, native TLS,
  credential files, signals, or process lifecycle.

## Naming

- Name declarations for their runtime-host responsibility, observable behavior, event, ownership, or lifecycle contract.
- Follow language API conventions at every access level, including tests and generated host support.
- Do not encode implementation language, calling convention, module identity, binary format, toolchain, build mode, or memory-layout strategy in ordinary names.
- Keep fixed import and export spellings only in ABI constants or attributes. Give Swift and TypeScript wrappers semantic names.
- Name callbacks for the call completion or lifecycle transition they deliver. Names such as `regular`, `legacy`, `impl`, `helper`, `manager`, or a bare `callback` are invalid.
- Distinguish owned host frames from borrowed WebAssembly memory ranges.

## Lifecycle, Data, and Error Contracts

- Bootstrap only SQLite migration, reactor instantiation, and DBContainer initialization under blockConcurrencyWhile.
- Retain one reactor and DBContainer for the Durable Object instance. Serialize entry through the explicit FIFO queue and do not permit concurrent reactor invocation.
- Clear a failed cached initialization so a later request can retry bootstrap.
- Validate request, response, host frame, key, value, aggregate mutation, memory, startup, and execution limits before use.
- Borrow WebAssembly memory only synchronously. Copy once into the final owner whenever data must outlive that borrow; never retain an escaped pointer.
- Every accepted call must resolve or reject exactly once with a typed error. Do not return stale or synthetic success.
- The private reactor boundary is ABI v3. Application context and request are
  separate opaque owned buffers.

## Verification

- Run the Native package tests with the pinned `org.swift.64202608141a`
  toolchain through `build-for-testing` and `test-without-building`. Inject the
  toolchain's `usr/lib/swift/macosx/testing` directory into every test target's
  `TestingEnvironmentVariables.DYLD_LIBRARY_PATH`. Exact native counts are
  owned by `scripts/xcode-test-harness`, which derives them from selected
  traits. Select the isolated `MultiBase` graph with
  `DATABASE_CLOUDFLARE_TEST_TRAITS=MultiBase` and the complete feature graph with
  `DATABASE_CLOUDFLARE_TEST_TRAITS=AllRuntimeFeatures`. The latter includes the
  VectorIndexes capability-admission contracts. Every run requires zero failures, skips,
  expected failures, or runtime warnings. Never reuse DerivedData across trait
  graphs.
- Run `npm test` in `Workers/CloudflareDatabaseRuntime` and require exactly 120
  passed TypeScript tests with zero failures, cancellations, skips, or todos.
- Run `node scripts/verify-service-adapter.mjs` and require generated Wrangler
  binding types, TypeScript checking, and the complete dry-run deployment-size
  gate to pass from a rendered isolated service workspace.
- Run `scripts/verify-runtime-feasibility.sh` with the fixed Swift 6.4.1
  release toolchain and its `swift-6.4.1-RELEASE_wasm-embedded` SDK, the same
  pair `Adapter/sweb.json` uses for deployed reactors. The gate
  must compile and link every selected runtime product, reject forbidden host
  adapters, verify the reactor ABI, enforce artifact and address-space limits,
  instantiate the reactor, and complete the workerd restart-persistence smoke
  test.
- Run `scripts/verify-standard-wasm-graph.sh` with the fixed Swift 6.4.1
  release toolchain and its matching `swift-6.4.1-RELEASE_wasm` SDK. It builds
  the verification reactor for standard WASI with only `GraphIndexes` and
  requires the `sql:graph` invocation to report five verified SQL/SPARQL cases.
  It owns standard WASI graph evidence; the Embedded feasibility gate runs the
  same `sql:graph` invocation without debug information, because graph-enabled
  Embedded debug builds did not terminate with Swift 6.4.0
  (swiftlang/swift#93133).
- Run `scripts/verify-sql-conformance.sh` with the same Swift 6.4.1 release
  and its `_wasm` and `_wasm-embedded` SDKs. It builds the measurement package
  in `Verification/SQLConformance` for both lanes and requires every portable
  SQL group from S05 through S17, including the reactor reopen checks, to
  report its verified response.
- Release verification uses URL dependencies only. A local package path may
  diagnose a failure but is not release evidence.
