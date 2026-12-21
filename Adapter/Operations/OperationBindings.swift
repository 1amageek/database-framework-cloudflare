import CurrentSelection
import Foundation

/// Emits a closed set of invocations for a metered synchronous owner.
/// Neither the statement nor the binding count is an input to a request.
public enum OperationBindings {
    public static func source(for catalog: OperationCatalog) throws -> String {
        var lines = ["""
        // Generated from the checked model declarations. Do not edit.
        type Lease<A,R> = ((text:string,...args:A[]) => R) | {exec(text:string,...args:A[]):R}
        function operation(text:string, count:number) {
          return function invoke<A,R>(lease:Lease<A,R>, ...args:NoInfer<A>[]):R {
            if (args.length !== count) throw new Error("invalid_binding_count");
            return typeof lease === "function" ? lease(text,...args) : lease.exec(text,...args);
          };
        }
        export const database = Object.freeze({
        """]
        for (name,operation) in catalog.operations.sorted(by: { $0.key < $1.key }) {
            try catalog.validate(name, arguments: operation.bindings)
            let string = try JSONEncoder().encode(operation.statement)
            let literal = String(decoding:string,as:UTF8.self)
            lines.append("  \(name): operation(\(literal),\(operation.bindings)),")
        }
        lines.append("});")
        return lines.joined(separator:"\n") + "\n"
    }
}

extension OperationBindings {
    /// Emits only the names in the closed catalog, in the same order as the lease.
    public static func transactionSource(for catalog: OperationCatalog) throws -> String {
        let commands = try catalog.transactionCommands()
        let entries = commands.map { "    case `\($0.name)`" }
        let bindings = commands.map { "        case .`\($0.name)`: return \"\($0.name)\"" }
        let cases = ["enum Command: Equatable {"] + entries
        let body = ["    var binding: Value {", "        switch self {"] + bindings
        return (cases + body + ["        }","    }","}"]).joined(separator:"\n")
    }
}
