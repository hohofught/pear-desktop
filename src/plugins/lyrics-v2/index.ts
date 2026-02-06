import style from './style.css?inline';
import { createPlugin } from '@/utils';
import { t } from '@/i18n';

import { renderer } from './renderer';
import { backend } from './backend';

export default createPlugin({
  name: () => 'Lyrics & TMI Overlay',
  description: () => 'AI-powered lyrics translation, pronunciation, and TMI overlay',
  authors: ['Antigravity'],
  restartNeeded: true,
  config: {
    enabled: false,
    geminiApiKey: '',
    translationEnabled: true,
    pronunciationEnabled: true,
    tmiEnabled: true,
    fontSize: '2rem',
    opacity: 0.9,
    fullscreen: false,
  },

  renderer,
  backend,
  stylesheets: [style],
});
