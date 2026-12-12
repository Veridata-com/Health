Pod::Spec.new do |s|
  s.name           = 'BackupExclusion'
  s.version        = '1.0.0'
  s.summary        = 'Keeps the encrypted database out of iCloud and device backups.'
  s.description    = 'Sets isExcludedFromBackup on a folder.'
  s.author         = ''
  s.homepage       = 'https://github.com/Veridata-com/Health'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
