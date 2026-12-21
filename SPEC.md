# Reactor toolchain

The deployed reactor, the Embedded release gate, the standard graph lane
and the two SQL conformance lanes use swift-6.4.1-RELEASE with its
matching SDK. Compiler tag, runtime archive, SDK and adapter configuration
must agree. A mismatch stops verification before compilation. Native
workspace toolchain selection is independent.

A local collection measurement owns one isolated workerd database. Bootstrap
is an explicit offline import. Preview measures each supplied change inside
one transaction and rolls it back. A committed replay at exactly the target
head is a no-op. A failed comparison propagates without progress.

A synchronous session supplies one request-local value arena and one
transaction callback. The compiled Swift program selects the transaction
boundary before issuing any operations. The host binds only declared operations,
propagates exceptions through rollback and cannot retain a request after return.
