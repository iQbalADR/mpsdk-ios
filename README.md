# MPSDK for iOS — `MiniProgramSDK.xcframework`

Binary distribution of the Mini Program SDK for iOS, shipped as a
hardened `XCFramework` that bundles both device and simulator slices:

| Slice | Platform |
|-------|----------|
| `ios-arm64` | iOS device (arm64) |
| `ios-arm64_x86_64-simulator` | iOS Simulator (Apple Silicon + Intel) |

> **Proprietary software.** © 2026 iQbalADR (iqbal.adr@gmail.com). All rights
> reserved. Use is subject to a separate written agreement. See `LICENSE`.

---

## Requirements

- iOS 15.0+
- Xcode 15+ / Swift 5.9+

## Installation

### Swift Package Manager

This repo ships a `Package.swift` whose `binaryTarget` points at the bundled
`MiniProgramSDK.xcframework`. Just add the repo:

```
https://github.com/iQbalADR/mpsdk-ios
```

(Or use the GitHub-Release variant — `url:` + `checksum:` — commented in
`Package.swift`. The checksum for this build is in `checksum.txt`.)

### CocoaPods

```ruby
pod 'MiniProgramSDK', :git => 'https://github.com/iQbalADR/mpsdk-ios.git', :tag => '1.0.0'
```

### Manual

Drag `MiniProgramSDK.xcframework` into your target and set it to
**Embed & Sign** (it links UIKit/AVFoundation/CoreNFC/WebKit and carries its
JS resources, so it must be embedded, not linked statically).

No extra dependencies: **ZIPFoundation is statically embedded** in the
binary.

```swift
import MiniProgramSDK

let container = MiniProgramContainer(/* ... */)
```

Public entry points: `MiniProgramSDK`, `MiniProgramContainer`,
`MiniProgramBridge`, `MiniProgramAppConfigStore`, `MiniProgramDebugger`.

---

## How this was built (reproducing from source)

`MiniProgramSDK` is a SwiftPM *library* product, which `xcodebuild archive`
emits as a static lib (no `.framework`) — so it can't be fed straight into
`-create-xcframework`. The build tooling lives in the **source** repo
(`mpsdk-source-ios`, under `xcf-build/`) and wraps the same sources as a
dynamic-framework target with [xcodegen](https://github.com/yonaskolb/XcodeGen):

```bash
brew install xcodegen
./xcf-build/build.sh /path/to/MiniProgramSDK
# -> out/MiniProgramSDK.xcframework  (ios-arm64 + ios-arm64_x86_64-simulator)
#    out/MiniProgramSDK.xcframework.zip + out/checksum.txt
```

Build details:
- Two archives (`generic/platform=iOS` + `…iOS Simulator`) with
  `BUILD_LIBRARY_FOR_DISTRIBUTION=YES`, merged via `-create-xcframework`. A
  stable `.swiftinterface` is emitted so the binary survives consumer
  compiler drift.
- A build-only `Bundle.module` shim restores SwiftPM's resource accessor so
  the bundled JS (`bridge.js`, `console-capture.js`, `network-capture.js`)
  resolves from the framework bundle.
- ZIPFoundation is statically linked in — the artifact is self-contained.

---

## Hardening with iXGuard

This binary is intended to be processed by [Guardsquare
iXGuard](https://www.guardsquare.com/ixguard) before distribution.
iXGuard protects the **compiled** XCFramework — no source is shared or
required.

Run it against the built artifact:

```bash
ixguard -config ixguard.yml \
        -output MiniProgramSDK-protected.xcframework \
        MiniProgramSDK.xcframework
```

### `ixguard.yml`

A starting configuration is in [`ixguard.yml`](ixguard.yml). The shape:

```yaml
# ixguard.yml  —  verify exact directive names against your licensed
# iXGuard reference (Guardsquare > iXGuard > Configuration); keys vary by
# iXGuard major version.

# --- Code obfuscation ---
control-flow-obfuscation: high        # flatten / branch-flood control flow
arithmetic-obfuscation: enabled       # rewrite arithmetic into equivalents
string-encryption: enabled            # encrypt literal strings, decrypt at runtime

# --- Symbol renaming ---
# Rename internals, but KEEP the public SDK API so consumers can call it.
symbol-obfuscation:
  enabled: true
  keep:
    - "MiniProgramSDK"
    - "MiniProgramContainer"
    - "MiniProgramBridge"
    - "MiniProgramAppConfigStore"
    - "MiniProgramDebugger"
    # Keep anything a host app references by name (delegates, public enums).

# --- Runtime Application Self-Protection (RASP) ---
rasp:
  jailbreak-detection: enabled
  debugger-detection: enabled
  hook-detection: enabled             # blocks method swizzling / fishhook
  repackaging-detection: enabled      # code-integrity / signature check
  # Wire a reaction callback in the host app rather than hard-crashing an SDK.
```

### SDK-specific notes

- **Keep the public surface.** Because this is an SDK (not an app),
  symbol obfuscation MUST exclude every type/selector a host app calls by
  name — otherwise consumers can't link. The `keep` list above is the
  minimum; extend it for any public delegate protocols and `@objc` members.
- **Resources.** The framework ships a processed resource bundle
  (`MiniProgramSDK_MiniProgramSDK.bundle`). Don't rename resource-lookup
  keys; keep bundle access intact.
- **RASP reactions belong to the host.** Don't let the SDK terminate the
  process on detection — expose the signal and let the integrating app
  decide. Configure the reaction hook accordingly.
- **Run on the unprotected XCFramework**, then re-zip and re-checksum the
  *protected* output before publishing a release.

Full directive reference: <https://www.guardsquare.com/ixguard> (docs are
license-gated; the keys above are categorical and may need exact-name
adjustment for your iXGuard version).
