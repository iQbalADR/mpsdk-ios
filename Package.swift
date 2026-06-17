// swift-tools-version: 5.9
// Distribution manifest for the binary Mini Program SDK.
// Ships ONLY the compiled MiniProgramSDK.xcframework — no source.
// ZIPFoundation is statically embedded in the binary, so there are no
// external dependencies for consumers to add.
import PackageDescription

let package = Package(
    name: "MiniProgramSDK",
    platforms: [.iOS(.v15)],
    products: [
        .library(name: "MiniProgramSDK", targets: ["MiniProgramSDK"])
    ],
    targets: [
        // Option A — binary committed in this repo (simplest; 5.4 MB):
        .binaryTarget(
            name: "MiniProgramSDK",
            path: "MiniProgramSDK.xcframework"
        )

        // Option B — host the zip as a GitHub Release asset instead of
        // committing the binary (swap the target above for this):
        //
        // .binaryTarget(
        //     name: "MiniProgramSDK",
        //     url: "https://github.com/iQbalADR/mpsdk-ios/releases/download/1.0.0/MiniProgramSDK.xcframework.zip",
        //     checksum: "41591a048994025aa4b1bbb7fd1eed982da4649d94eac880992e4b312707008a"
        // )
    ]
)
