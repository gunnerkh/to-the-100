Pod::Spec.new do |s|
  s.name           = 'ExportShareSheet'
  s.version        = '1.0.0'
  s.summary        = 'The share sheet for "Export my data", which the app can close'
  s.description    = s.summary
  s.license        = 'UNLICENSED'
  s.author         = 'To-the-100'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
