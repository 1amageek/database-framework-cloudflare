import Foundation

/// Enforces compiler and SDK parity between local checks and the hosted service.
@main struct RuntimeToolchain {
    enum Failure: Error { case mismatch(String) }

    static func main() throws {
        let tag = "swift-6.4.1-RELEASE"
        let files = ["Adapter/sweb.json", "Package.swift", "Verification/SQLConformance/Package.swift",
                     "scripts/verify-runtime-feasibility.sh", "scripts/verify-sql-conformance.sh",
                     "scripts/verify-standard-wasm-graph.sh", "Adapter/Operations/prepare.sh"]
        for file in files {
            let text = try String(contentsOfFile: file, encoding: .utf8)
            guard text.contains(tag), !text.contains("swift-6.4.0-RELEASE") else {
                throw Failure.mismatch(file)
            }
            if file == files.first {
                let json = try JSONSerialization.jsonObject(with: Data(text.utf8))
                guard let root = json as? [String: Any],
                      let services = root["services"] as? [String: Any],
                      let database = services["database"] as? [String: Any],
                      let variables = database["variables"] as? [String: String],
                      variables["swiftToolchain"] == "org.swift.641202610071a",
                      variables["swiftSDK"] == tag + "_wasm-embedded",
                      variables["swiftSnapshot"] == tag else { throw Failure.mismatch(file) }
            }
        }
    }
}
