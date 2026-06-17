Pod::Spec.new do |s|
  s.name             = 'MiniProgramSDK'
  s.version          = '1.0.0'
  s.summary          = 'Mini Program SDK for iOS (binary distribution).'
  s.description      = 'Run web builds as native mini programs inside your iOS host app. Distributed as a precompiled XCFramework; source is not included.'
  s.homepage         = 'https://github.com/iQbalADR/mpsdk-ios'
  s.license          = { :type => 'Proprietary', :file => 'LICENSE' }
  s.author           = { 'iQbalADR' => 'iqbal.adr@gmail.com' }
  s.source           = { :git => 'https://github.com/iQbalADR/mpsdk-ios.git', :tag => s.version.to_s }

  s.ios.deployment_target = '15.0'
  s.swift_version    = '5.9'

  # Precompiled binary — device + simulator slices. ZIPFoundation is
  # statically embedded, so no dependencies are declared.
  s.vendored_frameworks = 'MiniProgramSDK.xcframework'
end
