// The app's string module imports this for the device language; the website
// only uses its types, so a declaration is enough.
declare module 'expo-localization' {
  export function getLocales(): { languageCode: string | null }[];
}
