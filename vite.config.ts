import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {readFileSync} from 'node:fs';
import {defineConfig, loadEnv, type Plugin} from 'vite';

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

// Mirror the isolated runner's mandatory response sandbox in local Vite dev/preview.
function isolatedRunnerHeaders():Plugin {
  const config=JSON.parse(readFileSync(path.resolve(__dirname,'vercel.json'),'utf8'));
  const runner=config.headers.find((rule:{source:string})=>rule.source==='/assets/isolated-runner-v1.html');
  if(!runner)throw Error('Missing isolated runner HTTP policy');
  const apply=(req:any,res:any,next:()=>void)=>{
    if(req.url?.split('?')[0]===runner.source)for(const header of runner.headers)res.setHeader(header.key,header.value);
    next();
  };
  return {name:'isolated-runner-headers',configureServer(server){server.middlewares.use(apply)},configurePreviewServer(server){server.middlewares.use(apply)}};
}

export default defineConfig(({mode}) => {
  // Browser variables must be explicitly public. Never substitute server
  // credentials into the client bundle; reject misleading secret-like names.
  const browserEnv=loadEnv(mode,process.cwd(),['VITE_','INTIL_PUBLIC_']);
  const secretName=/(?:^|_)(?:API_?KEYS?|SECRET_?KEYS?|SECRET|TOKEN|PASSWORD|PRIVATE_KEY|ACCESS_KEY|IDENTITY_KEY|SIGNING_KEY|SERVICE_ROLE_KEY|KEY)(?:$|_)/i;
  if(Object.entries(browserEnv).some(([name,value])=>value&&secretName.test(name)))throw new Error('Secret-like client environment variable; build blocked.');
  return {
    envPrefix:'INTIL_PUBLIC_',

    plugins: [react(), tailwindcss(), offlineShellRoutes(), isolatedRunnerHeaders()],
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
