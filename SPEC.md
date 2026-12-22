# Reactor toolchain

The deployed reactor, the Embedded release gate, the standard graph lane
and the two SQL conformance lanes use swift-6.4.1-RELEASE with its
matching SDK. Compiler tag, runtime archive, SDK and adapter configuration
must agree. A mismatch stops verification before compilation. Native
workspace toolchain selection is independent.
