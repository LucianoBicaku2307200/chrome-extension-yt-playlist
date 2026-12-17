import { defineConfig } from 'wxt'

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'YT Playlist + Volume Mixer',
    description: 'Save YouTube videos to a local tagged playlist and set the volume of each YouTube tab.',
    permissions: ['sidePanel', 'storage', 'contextMenus', 'tabs', 'scripting'],
    host_permissions: ['*://*.youtube.com/*'],
    action: { default_title: 'Open playlist' },
    commands: {
      'save-video': {
        suggested_key: { default: 'Alt+Shift+S' },
        description: 'Save the current YouTube video',
      },
    },
  },
})
