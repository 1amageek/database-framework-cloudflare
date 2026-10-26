import { writeSync } from "node:fs";
import type { WasiPreview1Host } from "../src/WasiPreview1Host";

/** Captures validated per-instance output at the synchronous evidence boundary. */
export function captureRuntimeOutput(
  wasi: WasiPreview1Host
): (memory: WebAssembly.Memory) => void {
  const originalFdWrite = wasi.services.fd_write;
  if (typeof originalFdWrite !== "function") {
    throw new Error("WASI fd_write service is required for runtime evidence");
  }
  // Each instantiation retains only its own memory. Copy at the external
  // evidence boundary so output never retains borrowed WASM storage.
  let reactorMemory: WebAssembly.Memory | null = null;
  wasi.services.fd_write = (
    fileDescriptor: number,
    iovsPointer: number,
    iovsLength: number,
    bytesWrittenPointer: number
  ) => {
    const result = originalFdWrite(
      fileDescriptor, iovsPointer, iovsLength, bytesWrittenPointer
    );
    if (result === 0 && (fileDescriptor === 1 || fileDescriptor === 2)) {
      if (reactorMemory === null) {
        throw new Error("Successful WASI output preceded reactor memory capture");
      }
      const memory = reactorMemory.buffer;
      const view = new DataView(memory);
      let remaining = view.getUint32(bytesWrittenPointer, true);
      for (let index = 0; index < iovsLength && remaining > 0; index += 1) {
        const entry = iovsPointer + index * 8;
        const pointer = view.getUint32(entry, true);
        const byteCount = Math.min(view.getUint32(entry + 4, true), remaining);
        const bytes = Buffer.from(new Uint8Array(memory, pointer, byteCount));
        let offset = 0;
        while (offset < byteCount) {
          const written = writeSync(2, bytes, offset, byteCount - offset);
          if (written <= 0 || written > byteCount - offset) {
            throw new Error("Runtime evidence output did not advance");
          }
          offset += written;
        }
        remaining -= byteCount;
      }
      if (remaining !== 0) {
        throw new Error("WASI output byte count exceeded validated iovecs");
      }
    }
    return result;
  };
  return (memory) => { reactorMemory = memory; };
}
