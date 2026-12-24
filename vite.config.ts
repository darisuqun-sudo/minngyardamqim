import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

// These routes used to be part of the offline app shell. Keep their chunks in
// the service worker's atomic shell cache, without module-preloading them on
// the main thread. Include every public tool and on-demand modal, never admin.
function offlineShellRoutes(): Plugin {
  const routeNames = new Set([
    'BlueprintView', 'AssistantChatView', 'CalendarView', 'KnowledgeBaseView',
    'ProjectsHubView', 'HabitsAndFinanceView', 'ProductivityView', 'FocusToolsView',
    'DailyStandupView', 'PromptLabView', 'VoiceMemosView', 'OKRGoalsView', 'MindfulnessView',
    'AnalyticsView', 'CodingStudioView', 'ImageStudioView', 'LanguageTutorView', 'ContractBuilderView',
    'WebReaderView', 'DocExporterView', 'FlashcardsView', 'MindMapView', 'CloudSyncView', 'SettingsSyncView',
    'CommandPaletteModal', 'VoiceAssistantModal', 'MorningBriefingModal', 'GoogleDriveModal',
  ]);
  return {
    name: 'offline-shell-routes',
    transformIndexHtml: {
      order: 'post',
      handler(_html, context) {
        const bundle = context.bundle;
        if (!bundle) return [];
        const assets = new Set<string>();
        function collect(fileName: string) {
          if (assets.has(fileName)) return;
          const chunk = bundle![fileName];
          if (!chunk || chunk.type !== 'chunk') return;
          assets.add(fileName);
          chunk.imports.forEach(collect);
          chunk.viteMetadata?.importedCss.forEach(file => assets.add(file));
        }
        for (const output of Object.values(bundle)) {
          if (output.type === 'chunk' && output.facadeModuleId &&
              routeNames.has(path.basename(output.facadeModuleId, '.tsx'))) collect(output.fileName);
        }
        return [...assets].sort().map(file => ({
          tag: 'meta', attrs: { name: 'offline-shell-asset', content: '/' + file }, injectTo: 'head' as const,
        }));
      },
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), offlineShellRoutes()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
