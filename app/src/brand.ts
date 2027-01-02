// Name and logo may still change, so the app takes them from here. The name is also in app.json and public/manifest.json,
// and "npm run icons" draws the icon files from the logo. The colours are in global.css.
export const NAME = 'BeeLive'
export const ANDROID_APP = 'https://github.com/gururafiki/beelive/releases/latest/download/beelive.apk' // always the newest one
export const LOGO = '<path d="M3.500 15.500L17 3.500l13.500 12V31h-27z" fill="#0F4C43" stroke="#0F4C43" stroke-width="2.500" stroke-linejoin="round"/>'
  + '<path d="M17 13l6 3.460v6.930l-6 3.460-6-3.460v-6.930z" fill="#FFC83D"/>'
export const LOGO_AT_NIGHT = LOGO.replaceAll('#0F4C43', '#FFFFFF') // the sky is dark blue then
