/* ==========================================================================
   COLOUR THEMES  -  pick one in config/store.config.js  (theme.preset)
   Add your own: copy a block, rename it, change the colours.
   Each colour name maps to a CSS variable:  primary -> --c-primary
   ========================================================================== */
window.SHOP_THEMES = {

  terracotta: {
    label: 'Terracotta (warm)',
    colors: {
      'bg': '#faf7f2', 'surface': '#ffffff', 'surface-2': '#f3eee6',
      'ink': '#1f1b16', 'ink-2': '#5c544a', 'muted': '#6f665a', 'line': '#e6dfd3',
      'primary': '#b4532a', 'primary-ink': '#ffffff', 'primary-hover': '#96421f', 'primary-soft': '#f6e6dd',
      'accent': '#2f4a3c', 'accent-ink': '#ffffff', 'accent-soft': '#e3ece6'
    },
    darkColors: {
      'bg': '#17140f', 'surface': '#211d17', 'surface-2': '#2b261e',
      'ink': '#f3ede3', 'ink-2': '#c9bfb0', 'muted': '#978c7c', 'line': '#3a3329',
      'primary': '#e07a4d', 'primary-ink': '#1a0f08', 'primary-hover': '#ec8f66', 'primary-soft': '#3a241a',
      'accent': '#8fb8a1', 'accent-ink': '#0f1a14', 'accent-soft': '#22302a'
    },
    radius: '10px',
    fontDisplay: '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
  },

  ocean: {
    label: 'Ocean (cool blue)',
    colors: {
      'bg': '#f5f8fa', 'surface': '#ffffff', 'surface-2': '#e9f0f4',
      'ink': '#10202b', 'ink-2': '#44586a', 'muted': '#5a6d7c', 'line': '#d9e3ea',
      'primary': '#0f6e9c', 'primary-ink': '#ffffff', 'primary-hover': '#0b587d', 'primary-soft': '#dcedf5',
      'accent': '#ad4a1a', 'accent-ink': '#ffffff', 'accent-soft': '#fbe9df'
    },
    darkColors: {
      'bg': '#0c151b', 'surface': '#131f27', 'surface-2': '#1b2a34',
      'ink': '#e8f0f5', 'ink-2': '#b3c4d0', 'muted': '#7f93a1', 'line': '#273843',
      'primary': '#4fb3e0', 'primary-ink': '#06202d', 'primary-hover': '#74c5ea', 'primary-soft': '#14303f',
      'accent': '#f0946a', 'accent-ink': '#2a1206', 'accent-soft': '#3a2418'
    },
    radius: '8px',
    fontDisplay: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
  },

  forest: {
    label: 'Forest (green)',
    colors: {
      'bg': '#f6f7f2', 'surface': '#ffffff', 'surface-2': '#ebeee3',
      'ink': '#18201a', 'ink-2': '#4c584d', 'muted': '#5f6b5e', 'line': '#dde2d5',
      'primary': '#2f6b4a', 'primary-ink': '#ffffff', 'primary-hover': '#24553a', 'primary-soft': '#deebe2',
      'accent': '#96531f', 'accent-ink': '#ffffff', 'accent-soft': '#f3e6da'
    },
    darkColors: {
      'bg': '#0f1410', 'surface': '#171e18', 'surface-2': '#202920',
      'ink': '#ebf1ea', 'ink-2': '#bac6ba', 'muted': '#869486', 'line': '#2d382e',
      'primary': '#6dbb8f', 'primary-ink': '#08190f', 'primary-hover': '#8acda7', 'primary-soft': '#1b3024',
      'accent': '#d99a66', 'accent-ink': '#241204', 'accent-soft': '#35271a'
    },
    radius: '14px',
    fontDisplay: 'Georgia, "Times New Roman", serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
  },

  mono: {
    label: 'Mono (black and white)',
    colors: {
      'bg': '#ffffff', 'surface': '#ffffff', 'surface-2': '#f4f4f4',
      'ink': '#111111', 'ink-2': '#444444', 'muted': '#6b6b6b', 'line': '#e2e2e2',
      'primary': '#111111', 'primary-ink': '#ffffff', 'primary-hover': '#333333', 'primary-soft': '#eeeeee',
      'accent': '#111111', 'accent-ink': '#ffffff', 'accent-soft': '#eeeeee'
    },
    darkColors: {
      'bg': '#0d0d0d', 'surface': '#161616', 'surface-2': '#202020',
      'ink': '#f5f5f5', 'ink-2': '#c4c4c4', 'muted': '#8c8c8c', 'line': '#303030',
      'primary': '#f5f5f5', 'primary-ink': '#111111', 'primary-hover': '#d6d6d6', 'primary-soft': '#2a2a2a',
      'accent': '#f5f5f5', 'accent-ink': '#111111', 'accent-soft': '#2a2a2a'
    },
    radius: '0px',
    fontDisplay: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    fontBody: '"Helvetica Neue", Helvetica, Arial, sans-serif'
  },

  berry: {
    label: 'Berry (bold pink-purple)',
    colors: {
      'bg': '#fbf7fa', 'surface': '#ffffff', 'surface-2': '#f4eaf1',
      'ink': '#231722', 'ink-2': '#5b4a59', 'muted': '#735f6d', 'line': '#e9dce5',
      'primary': '#a3246b', 'primary-ink': '#ffffff', 'primary-hover': '#861b57', 'primary-soft': '#f7dfec',
      'accent': '#3d3a8c', 'accent-ink': '#ffffff', 'accent-soft': '#e4e3f5'
    },
    darkColors: {
      'bg': '#160f15', 'surface': '#20161f', 'surface-2': '#2b1e29',
      'ink': '#f4eaf1', 'ink-2': '#cdbcc9', 'muted': '#9a8795', 'line': '#3b2b38',
      'primary': '#ec6fb0', 'primary-ink': '#2a0619', 'primary-hover': '#f28fc3', 'primary-soft': '#3d1a2e',
      'accent': '#a5a2ee', 'accent-ink': '#0f0d33', 'accent-soft': '#26254a'
    },
    radius: '18px',
    fontDisplay: 'Georgia, "Times New Roman", serif',
    fontBody: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
  }
};
