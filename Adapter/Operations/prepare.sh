#!/bin/bash
# Compile the application declaration with the same revisions as the service.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
project="$1"
declaration="$2"
packages="$project/.build/checkouts"
storage="${STORAGE_SOURCE:-$packages/storage-kit}"
framework="${DATABASE_SOURCE:-$packages/database-framework}"
output="$project/.build/operations"
mkdir -p "$output"
work="$(mktemp -d "$output"/binding.XXXXXXXX)"
trap 'rm -rf "$work"' EXIT
cd "$work"
swiftc -print-target-info | grep -q '"swiftCompilerTag": "swift-6.4.1-RELEASE"' || {
    echo "Operation generation needs swift-6.4.1-RELEASE" >&2
    exit 1
}
swiftc -module-name RelationStore -emit-module -emit-library "$storage"/Sources/RelationStore/PreparedAccess/*.swift
swiftc -module-name CurrentSelection -emit-module -emit-library -I . -L . -lRelationStore \
  "$framework"/Sources/CurrentSelection/HostedModels/*.swift
swiftc -I . -L . -lCurrentSelection -lRelationStore -Xlinker -rpath -Xlinker "$work" -parse-as-library \
  "$here"/OperationBindings.swift "$declaration" -o emit
./emit > declarations.ts
mv declarations.ts "$output/DatabaseOperations.ts"
cp "$here/CollectionSession.ts" "$work/"; mv "$work/CollectionSession.ts" "$output/"
cp "$here/ChangeMeasurement.mjs" "$work/"
mv "$work/ChangeMeasurement.mjs" "$output/"
cp "$here/OperationSources.mjs" "$work/"
mv "$work/OperationSources.mjs" "$output/"
cp "$here/TransactionSession.ts" "$output/"
if [[ -f Commands.swift ]]; then mv Commands.swift "$output/"; fi
